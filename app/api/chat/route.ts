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
    const contentType = req.headers.get('content-type') || '';

    let messages: any[] = [];
    let question = '';
    let photo: File | null = null;

    if (contentType.includes('multipart/form-data')) {
      const fd = await req.formData();
      question = String(fd.get('question') || '').trim();

      const raw = fd.get('messages');
      if (typeof raw === 'string') {
        try {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) messages = parsed;
        } catch {}
      }

      const f = fd.get('photo');
      if (f && typeof f === 'object' && 'arrayBuffer' in f) {
        photo = f as File;
      }
    } else {
      const body = await req.json();
      if (Array.isArray(body.messages)) messages = body.messages;
      question = String(body.question || '').trim();
    }

    if (!messages.length && question) messages = [{ role: 'user', content: question }];
    if (!question && messages.length) {
      const last = messages[messages.length - 1];
      if (last && typeof last.content === 'string') question = last.content.trim();
    }
    if (!question && photo) question = 'Опиши, что на этом изображении.';
    if (!question && !photo) {
      return NextResponse.json({ error: 'Пустое сообщение.' }, { status: 400 });
    }

    const cleaned = messages
      .slice(-20)
      .map((m: any) => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: String(m.content || '').slice(0, 8000),
      }))
      .filter((m: any) => m.content.trim());

    if (!cleaned.length) cleaned.push({ role: 'user', content: question });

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

    let content: any = question;

    if (photo) {
      const buf = Buffer.from(await photo.arrayBuffer());
      const base64 = buf.toString('base64');
      const mime = photo.type || 'image/jpeg';
      content = [
        { type: 'image_url', image_url: { url: `data:${mime};base64,${base64}` } },
        { type: 'text', text: question },
      ];
    }

    const finalMessages: any[] = [
      {
        role: 'system',
        content: 'Ты NEURA AI — дружелюбный, точный и полезный русскоязычный помощник. Отвечай понятно и структурированно. Не выдумывай факты. Если на изображении есть текст или задание — реши его и объясни.',
      },
      ...cleaned.slice(0, -1),
      { role: 'user', content },
    ];

    const response = await fetch('https://api.veai.ru/openai/api/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.VEAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: process.env.VEAI_MODEL || 'free',
        messages: finalMessages,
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
      { user_id: user.id, role: 'user', content: photo ? `${question} [фото]` : question },
      { user_id: user.id, role: 'assistant', content: reply },
    ]);

    return NextResponse.json({ reply, used: (count || 0) + 1, limit: owner ? null : userLimit });
  } catch (e) {
    console.error('CHAT ERROR:', e);
    return NextResponse.json({ error: 'Внутренняя ошибка сервера.' }, { status: 500 });
  }
}