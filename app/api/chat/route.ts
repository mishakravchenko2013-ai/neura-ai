import { NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabase-server';
import { isOwner } from '@/lib/admin';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const supabase = await supabaseServer();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const owner = isOwner(user.email);
    const today = new Date().toISOString().slice(0, 10);
    const { count } = await supabase
      .from('usage')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .gte('created_at', today + 'T00:00:00.000Z');

    const limit = Number(process.env.DAILY_USER_LIMIT || 15);
    return NextResponse.json({ used: count || 0, limit: owner ? null : limit, owner });
  } catch {
    return NextResponse.json({ used: 0, limit: null, owner: false });
  }
}

export async function POST(req: Request) {
  try {
    const supabase = await supabaseServer();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Войдите в аккаунт.' }, { status: 401 });

    const owner = isOwner(user.email);
    const body = await req.json();
    const messages = Array.isArray(body.messages) ? body.messages : [];

    const cleaned = messages
      .slice(-20)
      .map((m: any) => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: String(m.content || '').slice(0, 8000),
      }))
      .filter((m: any) => m.content.trim());

    if (!cleaned.length) {
      return NextResponse.json({ error: 'Пустое сообщение.' }, { status: 400 });
    }

    const today = new Date().toISOString().slice(0, 10);
    const { count } = await supabase
      .from('usage')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .gte('created_at', today + 'T00:00:00.000Z');

    const limit = Number(process.env.DAILY_USER_LIMIT || 15);
    if (!owner && (count || 0) >= limit) {
      return NextResponse.json({ error: `Дневной лимит исчерпан (${limit} запросов).` }, { status: 429 });
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('blocked, daily_limit')
      .eq('id', user.id)
      .maybeSingle();

    if (profile?.blocked && !owner) {
      return NextResponse.json({ error: 'Ваш аккаунт ограничен администрацией.' }, { status: 403 });
    }

    const userLimit = profile?.daily_limit || limit;
    if (!owner && (count || 0) >= userLimit) {
      return NextResponse.json({ error: `Ваш персональный лимит — ${userLimit} запросов в день.` }, { status: 429 });
    }

    if (!process.env.VEAI_API_KEY) {
      return NextResponse.json({ error: 'AI API пока не подключён. Добавьте VEAI_API_KEY в переменные окружения.' }, { status: 503 });
    }

    const response = await fetch('https://api.veai.ru/openai/api/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.VEAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: process.env.VEAI_MODEL || 'free',
        messages: [
          {
            role: 'system',
            content: 'Ты NEURA AI — дружелюбный, точный и полезный русскоязычный помощник. Отвечай понятно и структурированно. Не выдумывай факты.'
          },
          ...cleaned,
        ],
        temperature: 0.7,
        max_tokens: 1200,
      }),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      console.error('VEAI ERROR:', response.status, errText);
      return NextResponse.json({ error: 'AI-провайдер временно недоступен.' }, { status: 502 });
    }

    const result = await response.json();
    const reply = result.choices?.[0]?.message?.content || 'Не удалось сформировать ответ.';

    await supabase.from('usage').insert({ user_id: user.id });
    await supabase.from('messages').insert([
      { user_id: user.id, role: 'user', content: cleaned[cleaned.length - 1].content },
      { user_id: user.id, role: 'assistant', content: reply },
    ]);

    return NextResponse.json({ reply, used: (count || 0) + 1, limit: owner ? null : userLimit });
  } catch (e) {
    console.error('CHAT ERROR:', e);
    return NextResponse.json({ error: 'Внутренняя ошибка сервера.' }, { status: 500 });
  }
}