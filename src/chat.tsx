import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { Send, Sparkles, Trash2, History, ShieldCheck, ShieldOff, ClipboardList, Presentation, AlertTriangle, Swords } from 'lucide-react';
import { redactForAi, logAudit } from './shock';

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
  // Server caps: 12 messages, 4000 chars each, 20000 total. Truncate long
  // history entries so one long assistant reply can't poison later sends.
  const capped = messages.slice(-12).map((m) => ({ role: m.role, content: m.content.slice(0, 3800) }));
  while (capped.reduce((s, m) => s + m.content.length, 0) > 19000 && capped.length > 1) capped.shift();
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages: capped, mode }),
  });
  if (!res.ok) {
    const detail = await res.json().catch(() => null);
    throw new Error(detail?.error || `Chat request failed (${res.status})`);
  }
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

/* ---- Safe Markdown rendering ---------------------------------------------
   Builds React elements only — never dangerouslySetInnerHTML — so model
   output cannot inject markup. Supports headings, bullet/numbered lists,
   bold, italic, strikethrough, inline code, code fences, blockquotes,
   horizontal rules, links (http/https/mailto only) and basic tables. */

const INLINE_RE = /(`[^`\n]+`)|(\*\*[^*\n]+?\*\*)|((?<![A-Za-z0-9])__[^_\n]+?__(?![A-Za-z0-9]))|(\*[^*\n]+?\*)|((?<![A-Za-z0-9])_[^_\n]+?_(?![A-Za-z0-9]))|(\[[^\]\n]+?\]\([^)\s]+?\))|(~~[^~\n]+?~~)/;

function renderInline(text: string, keyPrefix = 'i'): ReactNode[] {
  const nodes: ReactNode[] = [];
  let rest = text;
  let k = 0;
  while (rest) {
    const m = INLINE_RE.exec(rest);
    if (!m) { nodes.push(rest); break; }
    if (m.index > 0) nodes.push(rest.slice(0, m.index));
    const tok = m[0];
    const key = `${keyPrefix}-${k++}`;
    if (tok.startsWith('`')) {
      nodes.push(
        <code key={key} className="rounded-md bg-cream px-1.5 py-0.5 font-mono text-[0.85em] font-semibold text-teal">
          {tok.slice(1, -1)}
        </code>,
      );
    } else if (tok.startsWith('**') || tok.startsWith('__')) {
      nodes.push(<strong key={key} className="font-extrabold text-teal">{renderInline(tok.slice(2, -2), key)}</strong>);
    } else if (tok.startsWith('~~')) {
      nodes.push(<del key={key}>{renderInline(tok.slice(2, -2), key)}</del>);
    } else if (tok.startsWith('[')) {
      const close = tok.indexOf('](');
      const label = tok.slice(1, close);
      const url = tok.slice(close + 2, -1);
      if (/^(https?:\/\/|mailto:)/i.test(url)) {
        nodes.push(
          <a key={key} href={url} target="_blank" rel="noopener noreferrer"
            className="font-bold text-aurora-violet underline decoration-aurora-violet/40 underline-offset-2 hover:decoration-aurora-violet">
            {renderInline(label, key)}
          </a>,
        );
      } else {
        nodes.push(tok); // unsafe scheme (javascript:, data:, …) stays literal text
      }
    } else {
      nodes.push(<em key={key}>{renderInline(tok.slice(1, -1), key)}</em>);
    }
    rest = rest.slice(m.index + tok.length);
  }
  return nodes;
}

const HEADING_CLS = [
  'font-display text-xl font-bold text-teal',
  'font-display text-lg font-bold text-teal',
  'font-display text-base font-bold text-teal',
  'text-sm font-extrabold uppercase tracking-wide text-teal',
  'text-sm font-extrabold text-teal',
  'text-sm font-bold text-teal',
];

function splitRow(line: string): string[] {
  return line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
}
function isTableSeparator(line: string | undefined): boolean {
  return !!line && line.includes('-') && /^\s*\|?[\s:|-]+\|?\s*$/.test(line);
}
function isBlockStart(lines: string[], i: number): boolean {
  const line = lines[i];
  return /^#{1,6}\s+/.test(line) || /^```/.test(line) || /^\s*[-*+]\s+/.test(line)
    || /^\s*\d+[.)]\s+/.test(line) || /^>\s?/.test(line)
    || /^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)
    || (line.includes('|') && isTableSeparator(lines[i + 1]));
}

export function Markdown({ text }: { text: string }) {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const blocks: ReactNode[] = [];
  let i = 0;
  let b = 0;
  while (i < lines.length) {
    const line = lines[i];
    const key = `b${b++}`;
    if (!line.trim()) { i++; continue; }

    const fence = line.match(/^```\s*([\w-]*)\s*$/);
    if (fence) {
      const buf: string[] = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) { buf.push(lines[i]); i++; }
      i++; // closing fence (or past end while streaming)
      blocks.push(
        <pre key={key} className="overflow-x-auto rounded-2xl bg-teal-deep px-4 py-3 text-[13px] leading-relaxed text-cream">
          <code className="whitespace-pre font-mono">{buf.join('\n')}</code>
        </pre>,
      );
      continue;
    }

    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      const Tag = `h${heading[1].length}` as 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
      blocks.push(<Tag key={key} className={HEADING_CLS[heading[1].length - 1]}>{renderInline(heading[2].trim(), key)}</Tag>);
      i++;
      continue;
    }

    if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
      blocks.push(<hr key={key} className="border-sand" />);
      i++;
      continue;
    }

    if (line.includes('|') && isTableSeparator(lines[i + 1])) {
      const head = splitRow(line);
      const aligns = splitRow(lines[i + 1]).map((c) =>
        c.startsWith(':') && c.endsWith(':') ? 'center' as const : c.endsWith(':') ? 'right' as const : 'left' as const);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) { rows.push(splitRow(lines[i])); i++; }
      blocks.push(
        <div key={key} className="overflow-x-auto rounded-2xl border border-sand">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="bg-cream">
                {head.map((c, ci) => (
                  <th key={ci} style={{ textAlign: aligns[ci] || 'left' }} className="px-3 py-2 font-extrabold text-teal">
                    {renderInline(c, `${key}-h${ci}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, ri) => (
                <tr key={ri} className={ri % 2 ? 'bg-cream/50' : ''}>
                  {head.map((_, ci) => (
                    <td key={ci} style={{ textAlign: aligns[ci] || 'left' }} className="border-t border-sand px-3 py-2 align-top">
                      {renderInline(row[ci] || '', `${key}-r${ri}c${ci}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    if (/^>\s?/.test(line)) {
      const buf: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) { buf.push(lines[i].replace(/^>\s?/, '')); i++; }
      blocks.push(
        <blockquote key={key} className="border-l-4 border-amber bg-cream/60 px-4 py-2.5">
          {buf.map((l, li) => <p key={li}>{renderInline(l, `${key}-${li}`)}</p>)}
        </blockquote>,
      );
      continue;
    }

    const bullet = line.match(/^(\s*)[-*+]\s+(.*)$/);
    if (bullet) {
      const items: { indent: number; text: string }[] = [];
      while (i < lines.length) {
        const m = lines[i].match(/^(\s*)[-*+]\s+(.*)$/);
        if (!m) break;
        items.push({ indent: Math.min(m[1].length, 6), text: m[2] });
        i++;
      }
      blocks.push(
        <ul key={key} className="list-disc space-y-1.5 pl-5 marker:text-amber">
          {items.map((item, li) => {
            const task = item.text.match(/^\[( |x|X)\]\s+(.*)$/);
            return (
              <li key={li} style={item.indent ? { marginLeft: item.indent * 6 } : undefined}>
                {task ? <>{task[1].toLowerCase() === 'x' ? '☑ ' : '☐ '}{renderInline(task[2], `${key}-${li}`)}</>
                      : renderInline(item.text, `${key}-${li}`)}
              </li>
            );
          })}
        </ul>,
      );
      continue;
    }

    const numbered = line.match(/^\s*(\d+)[.)]\s+(.*)$/);
    if (numbered) {
      const start = parseInt(numbered[1], 10);
      const items: string[] = [];
      while (i < lines.length) {
        const m = lines[i].match(/^\s*\d+[.)]\s+(.*)$/);
        if (!m) break;
        items.push(m[1]);
        i++;
      }
      blocks.push(
        <ol key={key} start={start} className="list-decimal space-y-1.5 pl-5 marker:font-extrabold marker:text-amber">
          {items.map((item, li) => <li key={li}>{renderInline(item, `${key}-${li}`)}</li>)}
        </ol>,
      );
      continue;
    }

    const buf: string[] = [line];
    i++;
    while (i < lines.length && lines[i].trim() && !isBlockStart(lines, i)) { buf.push(lines[i]); i++; }
    blocks.push(
      <p key={key}>
        {buf.map((l, li) => (
          <Fragment key={li}>{li > 0 && <br />}{renderInline(l, `${key}-${li}`)}</Fragment>
        ))}
      </p>,
    );
  }
  return <div className="space-y-3 break-words">{blocks}</div>;
}


export function ChatView({ mode, title, subtitle, suggestions, seed }: {
  mode: string; title: string; subtitle: string; suggestions: string[]; seed?: string;
}) {
  const [messages, setMessages] = useState<Msg[]>(() => load(mode));
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [privacy, setPrivacy] = useState(() => localStorage.getItem('orbit-privacy-shield') !== 'off');
  const [lastRedactions, setLastRedactions] = useState(0);
  const bottomRef = useRef<HTMLDivElement>(null);
  const seeded = useRef<string | undefined>(undefined);

  useEffect(() => { setMessages(load(mode)); seeded.current = undefined; }, [mode]);
  useEffect(() => {
    try { localStorage.setItem(KEY(mode), JSON.stringify(messages.slice(-100))); } catch { /* quota */ }
  }, [messages, mode]);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, busy]);
  useEffect(() => {
    if (seed && seeded.current !== seed) { seeded.current = seed; send(seed); }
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
      let redactions = 0;
      const outgoing = privacy
        ? history.map((m) => {
            if (m.role !== 'user') return m;
            const r = redactForAi(m.content);
            redactions += r.redactions;
            return { ...m, content: r.text };
          })
        : history;
      setLastRedactions(redactions);
      if (privacy && redactions > 0) logAudit('Privacy Shield', `${redactions} identifier(s) redacted before AI`);
      await streamChat(outgoing, mode, (token) => {
        setMessages((prev) => {
          const next = [...prev];
          next[next.length - 1] = { role: 'assistant', content: next[next.length - 1].content + token };
          return next;
        });
      });
    } catch {
      setMessages((prev) => {
        const next = [...prev];
        next[next.length - 1] = { role: 'assistant', content: '⚠️ Could not reach the AI service — it may not be configured on this deployment. All calculators, control tower and tools keep working regardless.' };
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
      <div className="flex items-start justify-between gap-4 border-b border-sand bg-white/60 px-4 py-5 sm:px-8">
        <div>
          <h2 className="font-display text-xl font-bold text-teal sm:text-2xl">{title}</h2>
          <p className="text-sm text-ink/60">{subtitle}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            onClick={() => { const next = !privacy; setPrivacy(next); localStorage.setItem('orbit-privacy-shield', next ? 'on' : 'off'); logAudit('Privacy Shield', next ? 'enabled' : 'disabled'); }}
            title="Privacy Shield redacts emails, phones, amounts, codes and named parties before anything is sent to an AI provider"
            className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${privacy ? 'bg-emerald-100 text-emerald-700' : 'border border-sand bg-white text-ink/50'}`}>
            {privacy ? <ShieldCheck size={13} /> : <ShieldOff size={13} />}
            Privacy Shield {privacy ? 'ON' : 'OFF'}{privacy && lastRedactions > 0 ? ` · ${lastRedactions} redacted` : ''}
          </button>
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

      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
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
              <div className={`min-w-0 max-w-[92%] rounded-3xl px-5 py-4 text-[15px] leading-relaxed shadow-cozy sm:max-w-[80%] ${
                m.role === 'user' ? 'whitespace-pre-wrap break-words rounded-br-md bg-teal text-cream' : 'rounded-bl-md border border-sand bg-white text-ink'}`}>
                {m.content ? (m.role === 'assistant' ? <Markdown text={m.content} /> : m.content) : (
                  <span className="flex gap-1 py-1">
                    <span className="typing-dot h-2 w-2 rounded-full bg-amber" />
                    <span className="typing-dot h-2 w-2 rounded-full bg-amber" />
                    <span className="typing-dot h-2 w-2 rounded-full bg-amber" />
                  </span>
                )}
              </div>
            </div>
          ))}
          {!busy && messages.length > 0 && messages[messages.length - 1].role === 'assistant' && messages[messages.length - 1].content && (
            <div className="rise flex flex-wrap gap-2 pt-1">
              <span className="w-full text-[11px] font-extrabold uppercase tracking-[0.18em] text-ink/40">Action cards</span>
              {[
                { icon: ClipboardList, label: 'Turn into action checklist', prompt: 'Turn your last answer into a dated action checklist with owners and next steps.' },
                { icon: Presentation, label: 'Boardroom summary', prompt: 'Rewrite your last answer as a 5-line boardroom summary: decision, money impact, risk, ask.' },
                { icon: AlertTriangle, label: 'Risks & mitigations', prompt: 'What could go wrong with that plan? Give risks, early signals and mitigations.' },
              ].map((a) => (
                <button key={a.label} onClick={() => send(a.prompt)}
                  className="flex items-center gap-2 rounded-full border border-sand bg-white px-4 py-2.5 text-sm font-extrabold text-teal shadow-cozy transition hover:-translate-y-0.5 hover:border-aurora-violet">
                  <a.icon size={15} className="text-aurora-violet" /> {a.label}
                </button>
              ))}
              <button onClick={() => { window.location.hash = '#/warroom'; }}
                className="flex items-center gap-2 rounded-full bg-aurora px-4 py-2.5 text-sm font-extrabold text-white shadow-glow transition hover:opacity-90">
                <Swords size={15} /> Stress-test in War Room
              </button>
            </div>
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      <div className="border-t border-sand bg-white/70 px-4 py-4 sm:px-8">
        {privacy && input.trim() && redactForAi(input).redactions > 0 && (
          <p className="mx-auto mb-2 max-w-3xl truncate text-xs font-semibold text-emerald-700">
            🛡 Shield preview — AI will see: {redactForAi(input).text}
          </p>
        )}
        <form className="mx-auto flex max-w-3xl items-center gap-3" onSubmit={(e) => { e.preventDefault(); send(input); }}>
          <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask ORBIT SCM anything…"
            className="min-w-0 flex-1 rounded-full border border-sand bg-white px-5 py-3.5 text-[15px] outline-none transition focus:border-amber focus:ring-4 focus:ring-amber/20" />
          <button type="submit" disabled={busy || !input.trim()} aria-label="Send"
            className="flex h-12 w-12 items-center justify-center rounded-full bg-amber text-teal-deep shadow-cozy transition hover:bg-amber-soft disabled:opacity-40">
            <Send size={20} />
          </button>
        </form>
      </div>
    </div>
  );
}
