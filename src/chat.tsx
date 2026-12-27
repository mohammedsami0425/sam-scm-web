import { useEffect, useRef, useState } from 'react';
import { Send, Sparkles, Trash2, History } from 'lucide-react';

export interface Msg { role: 'user' | 'assistant'; content: string }

const KEY = (mode: string) => `sam-scm-history-${mode}`;

function load(mode: string): Msg[] {
  try {
    const raw = localStorage.getItem(KEY(mode));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string') : [];
  } catch { return []; }
}

async function streamChat(messages: Msg[], mode: string, onToken: (t: string) => void) {
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages: messages.slice(-12), mode }),
  });
  if (!res.body) throw new Error('No response stream');
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const payload = trimmed.slice(5).trim();
      if (payload === '[DONE]') return;
      try {
        const json = JSON.parse(payload);
        const token = json.choices?.[0]?.delta?.content || '';
        if (token) onToken(token);
      } catch { /* partial */ }
    }
  }
}

export function ChatView({ mode, title, subtitle, suggestions, seed }: {
  mode: string; title: string; subtitle: string; suggestions: string[]; seed?: string;
}) {
  const [messages, setMessages] = useState<Msg[]>(() => load(mode));
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const seeded = useRef(false);

  useEffect(() => { setMessages(load(mode)); seeded.current = false; }, [mode]);
  useEffect(() => {
    try { localStorage.setItem(KEY(mode), JSON.stringify(messages.slice(-100))); } catch { /* quota */ }
  }, [messages, mode]);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, busy]);
  useEffect(() => {
    if (seed && !seeded.current) { seeded.current = true; send(seed); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seed]);

  async function send(text: string) {
    const q = text.trim();
    if (!q || busy) return;
    setInput('');
    const history = [...messages, { role: 'user' as const, content: q }];
    setMessages([...history, { role: 'assistant', content: '' }]);
    setBusy(true);
    try {
      await streamChat(history, mode, (token) => {
        setMessages((prev) => {
          const next = [...prev];
          next[next.length - 1] = { role: 'assistant', content: next[next.length - 1].content + token };
          return next;
        });
      });
    } catch {
      setMessages((prev) => {
        const next = [...prev];
        next[next.length - 1] = { role: 'assistant', content: '⚠️ Could not reach the AI engine. All calculators, control tower and tools keep working regardless.' };
        return next;
      });
    } finally { setBusy(false); }
  }

  function clear() {
    setMessages([]);
    try { localStorage.removeItem(KEY(mode)); } catch { /* noop */ }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-4 border-b border-sand bg-white/60 px-8 py-5">
        <div>
          <h2 className="font-display text-2xl font-bold text-teal">{title}</h2>
          <p className="text-sm text-ink/60">{subtitle}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="hidden items-center gap-1.5 rounded-full bg-cream px-3 py-1.5 text-xs font-extrabold text-ink/50 sm:flex">
            <History size={13} /> History saved on this device
          </span>
          {messages.length > 0 && (
            <button onClick={clear} className="flex items-center gap-1.5 rounded-full border border-sand bg-white px-3.5 py-1.5 text-xs font-extrabold text-clay transition hover:border-clay">
              <Trash2 size={13} /> Clear
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-8 py-6">
        <div className="mx-auto max-w-3xl space-y-5">
          {messages.length === 0 && (
            <div className="rise rounded-3xl border border-sand bg-white p-8 shadow-cozy">
              <div className="mb-3 flex items-center gap-2 text-amber">
                <Sparkles size={20} /><span className="text-xs font-extrabold uppercase tracking-widest">Try asking</span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {suggestions.map((s) => (
                  <button key={s} onClick={() => send(s)} className="rounded-2xl border border-sand bg-cream px-4 py-3 text-left text-sm font-semibold text-teal transition hover:border-amber hover:shadow-cozy">{s}</button>
                ))}
              </div>
            </div>
          )}
          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[80%] whitespace-pre-wrap rounded-3xl px-5 py-4 text-[15px] leading-relaxed shadow-cozy ${
                m.role === 'user' ? 'rounded-br-md bg-teal text-cream' : 'rounded-bl-md border border-sand bg-white text-ink'}`}>
                {m.content || (
                  <span className="flex gap-1 py-1">
                    <span className="typing-dot h-2 w-2 rounded-full bg-amber" />
                    <span className="typing-dot h-2 w-2 rounded-full bg-amber" />
                    <span className="typing-dot h-2 w-2 rounded-full bg-amber" />
                  </span>
                )}
              </div>
            </div>
          ))}
          <div ref={bottomRef} />
        </div>
      </div>

      <div className="border-t border-sand bg-white/70 px-8 py-4">
        <form className="mx-auto flex max-w-3xl items-center gap-3" onSubmit={(e) => { e.preventDefault(); send(input); }}>
          <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask ORBIT SCM anything…"
            className="flex-1 rounded-full border border-sand bg-white px-5 py-3.5 text-[15px] outline-none transition focus:border-amber focus:ring-4 focus:ring-amber/20" />
          <button type="submit" disabled={busy || !input.trim()} aria-label="Send"
            className="flex h-12 w-12 items-center justify-center rounded-full bg-amber text-teal-deep shadow-cozy transition hover:bg-amber-soft disabled:opacity-40">
            <Send size={20} />
          </button>
        </form>
      </div>
    </div>
  );
}
