'use client';

import { useEffect, useState, useRef } from 'react';
import { supabaseBrowser } from '@/lib/supabase-browser';
import { Bot, Send, Sparkles, LogOut, Shield, Plus, MessageSquare, Trash2 } from 'lucide-react';

type Msg = { role: 'user' | 'assistant'; content: string; image?: string };

const SUGGESTIONS = [
  'Объясни сложную тему простыми словами',
  'Придумай 10 идей для проекта',
  'Помоги написать красивый текст',
  'Составь план на неделю',
];

export default function Chat({ email, owner }: { email: string; owner: boolean }) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [used, setUsed] = useState<number | null>(null);
  const [limit, setLimit] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch('/api/chat')
      .then((r) => r.json())
      .then((d) => {
        if (d.used !== undefined) setUsed(d.used);
        if (d.limit !== undefined) setLimit(d.limit);
      })
      .catch(() => {});
  }, []);

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0] || null;
    setFile(f);
    if (f) {
      const url = URL.createObjectURL(f);
      setPreview(url);
    } else {
      setPreview(null);
    }
  }

  async function send() {
    if (busy) return;
    if (!value.trim() && !file) return;
    setError('');
    const text = value.trim();
    const image = preview || undefined;
    const next: Msg[] = [...messages, { role: 'user', content: text, image }];
    setMessages(next);
    setValue('');
    setBusy(true);

    try {
      let res: Response;

      if (file) {
        const fd = new FormData();
        fd.append('question', text);
        fd.append('messages', JSON.stringify(next.map(({ role, content }) => ({ role, content }))));
        fd.append('photo', file);
        res = await fetch('/api/chat', { method: 'POST', body: fd });
      } else {
        res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ messages: next }),
        });
      }

      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'Не удалось получить ответ');

      setMessages([...next, { role: 'assistant', content: d.reply }]);
      setUsed(d.used ?? used);
      setLimit(d.limit ?? limit);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ошибка запроса');
    } finally {
      setBusy(false);
      setFile(null);
      setPreview(null);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function logout() {
    const supabase = await supabaseBrowser();
    await supabase.auth.signOut();
    location.href = '/login';
  }

  return (
    <main className="chat-app">
      <aside className="sidebar">
        <div className="brand">
          <a href="/">
            <span className="brand-icon">
              <Sparkles size={19} />
            </span>
            NEURA<span>AI</span>
          </a>
        </div>
        <button className="new-chat" onClick={() => setMessages([])}>
          <Plus size={17} /> Новый чат
        </button>
        <div className="side-label">ПРОСТРАНСТВО</div>
        <div className="side-ink active">
          <MessageSquare size={17} /> AI-помощник
        </div>
        <div className="side-bottom">
          {owner && (
            <a className="side-link" href="/admin">
              <Shield size={17} /> Администрирование
            </a>
          )}
          <a className="side-link" href="/install">
            <Sparkles size={17} /> Установить приложение
          </a>
          <div className="user-info">
            <span className="avatar">{(email || 'U').slice(0, 1).toUpperCase()}</span>
            <div>
              <b>{owner ? 'Владелец' : 'Пользователь'}</b>
              <small>{email}</small>
            </div>
            <button onClick={logout} title="Выйти">
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>

      <section className="main">
        <header className="topbar">
          <div>
            <span className="online-dot" />
            NEURA AI <span className="badge">AI ASSISTANT</span>
          </div>
          <div className="top-actions">
            <span className="owner-pill">
              {owner ? 'OWNER · БЕЗ ЛИМИТА' : `ЛИМИТ: ${used ?? 0} / ${limit ?? '...'}`}
            </span>
            {owner && (
              <a href="/admin" className="admin-shortcut">
                <Shield size={16} /> Админка
              </a>
            )}
          </div>
        </header>

        <div className="chat-area">
          {messages.length === 0 ? (
            <div className="welcome">
              <div className="hero-orb">
                <Sparkles size={28} />
              </div>
              <div className="eyebrow">ВАШ ИНТЕЛЛЕКТУАЛЬНЫЙ ПОМОЩНИК</div>
              <h1>
                Чем займёмся <span>сегодня?</span>
              </h1>
              <p>Идеи, знания и решения — в одном диалоге.</p>
              <div className="suggestions">
                {SUGGESTIONS.map((s) => (
                  <button key={s} onClick={() => setValue(s)}>
                    <Sparkles size={15} /> {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="messages">
              {messages.map((m, i) => (
                <div key={i} className={`msg ${m.role}`}>
                  <div className="msg-avatar">{m.role === 'user' ? (email || 'U').slice(0, 1).toUpperCase() : '✦'}</div>
                  <div className="msg-body">
                    <div className="msg-name">{m.role === 'user' ? 'Вы' : 'NEURA AI'}</div>
                    {m.image && <img src={m.image} alt="upload" className="msg-image" />}
                    <div className="msg-text">{m.content}</div>
                  </div>
                </div>
              ))}
              {busy && <div className="msg assistant"><div className="msg-body"><div className="msg-text">Печатает...</div></div></div>}
            </div>
          )}
        </div>

        <div className="composer-wrap">
          {error && <div className="alert">{error}</div>}
          <div className="composer">
            <button
              type="button"
              className="attach-btn"
              onClick={() => fileRef.current?.click()}
              title="Прикрепить фото"
            >
              📎
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={onFile}
            />
            {preview && (
              <div className="preview">
                <img src={preview} alt="preview" />
                <button onClick={() => { setFile(null); setPreview(null); }}>
                  ✕
                </button>
              </div>
            )}
            <input
              className="composer-input"
              placeholder="Спросите о чём угодно..."
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
            />
            <button className="send-btn" onClick={send} disabled={busy}>
              <Send size={18} />
            </button>
          </div>
          <p className="disclaimer">NEURA AI может ошибаться. Проверяйте важную информацию.</p>
        </div>
      </section>
    </main>
  );
}