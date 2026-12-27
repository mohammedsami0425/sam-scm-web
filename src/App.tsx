import { useEffect, useMemo, useRef, useState } from 'react';
import {
  MessageSquare, Calculator, Ship, Languages, NotebookPen, Target, Mail,
  Home, Send, Sparkles, Boxes, TrendingUp, ShieldCheck, Zap, ChevronRight,
  RotateCcw, CheckCircle2, XCircle, GraduationCap,
} from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from 'recharts';
import { INCOTERMS, POLISH_TERMS } from './data';
import { eoq, eoqCurve, safetyStock, abcAnalysis, fmt } from './calc';

type View = 'home' | 'chat' | 'calc' | 'incoterms' | 'polish' | 'notes' | 'interview' | 'email';

const NAV: { section: string; items: { id: View; label: string; icon: any; desc: string }[] }[] = [
  {
    section: 'Ask & Learn',
    items: [
      { id: 'chat', label: 'SCM Chat', icon: MessageSquare, desc: 'Supply chain expert — inventory to S&OP to SAP' },
      { id: 'notes', label: 'Notes Forge', icon: NotebookPen, desc: 'SCM notes, flashcards, cheat sheets' },
      { id: 'polish', label: 'Polish SCM Trainer', icon: Languages, desc: 'Vocabulary + quiz for the Poland move' },
    ],
  },
  {
    section: 'Calculate',
    items: [
      { id: 'calc', label: 'Inventory Calculators', icon: Calculator, desc: 'EOQ, safety stock, ROP, ABC — zero quota' },
      { id: 'incoterms', label: 'Incoterms Explorer', icon: Ship, desc: '2020 rules compared — who pays, who risks' },
    ],
  },
  {
    section: 'Work & Career',
    items: [
      { id: 'interview', label: 'SCM Interview Prep', icon: Target, desc: 'Mock Q&A, cases, JD decode' },
      { id: 'email', label: 'Email & Resume', icon: Mail, desc: 'SCM-polished emails and resume bullets' },
    ],
  },
];

const SUGGESTIONS = [
  'Explain safety stock with a numeric example',
  'FCA vs FOB for containers — which and why?',
  'How do I cut inventory without hurting fill rate?',
  'SAP MM goods receipt process, step by step',
];

interface Msg { role: 'user' | 'assistant'; content: string }

async function streamChat(messages: Msg[], mode: string, onToken: (t: string) => void) {
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, mode }),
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
      } catch { /* partial line */ }
    }
  }
}

function ChatView({ mode, title, subtitle, seed }: { mode: string; title: string; subtitle: string; seed?: string }) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, busy]);
  useEffect(() => { if (seed) send(seed); /* eslint-disable-next-line */ }, [seed]);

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
        next[next.length - 1] = { role: 'assistant', content: '⚠️ Could not reach the AI engine. If this is a fresh deploy, add GROQ_API_KEY in Vercel environment variables and redeploy. Calculators and Incoterms work regardless.' };
        return next;
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-sand bg-white/60 px-8 py-5">
        <h2 className="font-display text-2xl font-bold text-teal">{title}</h2>
        <p className="text-sm text-ink/60">{subtitle}</p>
      </div>

      <div className="flex-1 overflow-y-auto px-8 py-6">
        <div className="mx-auto max-w-3xl space-y-5">
          {messages.length === 0 && (
            <div className="rise rounded-3xl border border-sand bg-white p-8 shadow-cozy">
              <div className="mb-3 flex items-center gap-2 text-amber">
                <Sparkles size={20} /><span className="text-xs font-extrabold uppercase tracking-widest">Try asking</span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {SUGGESTIONS.map((s) => (
                  <button key={s} onClick={() => send(s)} className="rounded-2xl border border-sand bg-cream px-4 py-3 text-left text-sm font-semibold text-teal transition hover:border-amber hover:shadow-cozy">
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}
          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[80%] whitespace-pre-wrap rounded-3xl px-5 py-4 text-[15px] leading-relaxed shadow-cozy ${
                m.role === 'user'
                  ? 'rounded-br-md bg-teal text-cream'
                  : 'rounded-bl-md border border-sand bg-white text-ink'
              }`}>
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
        <form
          className="mx-auto flex max-w-3xl items-center gap-3"
          onSubmit={(e) => { e.preventDefault(); send(input); }}
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask SAM SCM anything…"
            className="flex-1 rounded-full border border-sand bg-white px-5 py-3.5 text-[15px] outline-none transition focus:border-amber focus:ring-4 focus:ring-amber/20"
          />
          <button
            type="submit"
            disabled={busy || !input.trim()}
            className="flex h-12 w-12 items-center justify-center rounded-full bg-amber text-teal-deep shadow-cozy transition hover:bg-amber-soft disabled:opacity-40"
            aria-label="Send"
          >
            <Send size={20} />
          </button>
        </form>
      </div>
    </div>
  );
}

function NumField({ label, value, set, step = 1, suffix }: { label: string; value: number; set: (n: number) => void; step?: number; suffix?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-extrabold uppercase tracking-wide text-ink/50">{label}</span>
      <div className="flex items-center gap-2 rounded-2xl border border-sand bg-cream px-4 py-3 focus-within:border-amber">
        <input
          type="number"
          value={value}
          step={step}
          onChange={(e) => set(parseFloat(e.target.value) || 0)}
          className="w-full bg-transparent font-bold text-teal outline-none"
        />
        {suffix && <span className="whitespace-nowrap text-xs font-semibold text-ink/40">{suffix}</span>}
      </div>
    </label>
  );
}

function Metric({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className={`rounded-3xl border p-5 shadow-cozy ${accent ? 'border-amber bg-amber/15' : 'border-sand bg-white'}`}>
      <div className="text-xs font-extrabold uppercase tracking-wide text-ink/45">{label}</div>
      <div className="mt-1 font-display text-3xl font-bold text-teal">{value}</div>
    </div>
  );
}

function CalcView() {
  const [tab, setTab] = useState<'eoq' | 'safety' | 'abc'>('eoq');
  const [demand, setDemand] = useState(12000);
  const [orderCost, setOrderCost] = useState(1500);
  const [holding, setHolding] = useState(40);
  const [daily, setDaily] = useState(100);
  const [dStd, setDStd] = useState(25);
  const [lead, setLead] = useState(7);
  const [leadStd, setLeadStd] = useState(2);
  const [service, setService] = useState(95);
  const [abcText, setAbcText] = useState('SKU-1, 480000\nSKU-2, 320000\nSKU-3, 150000\nSKU-4, 90000\nSKU-5, 60000\nSKU-6, 40000\nSKU-7, 25000\nSKU-8, 15000\nSKU-9, 12000\nSKU-10, 8000');

  const e = useMemo(() => eoq(Math.max(demand, 1), Math.max(orderCost, 1), Math.max(holding, 0.01)), [demand, orderCost, holding]);
  const curve = useMemo(() => eoqCurve(Math.max(demand, 1), Math.max(orderCost, 1), Math.max(holding, 0.01)), [demand, orderCost, holding]);
  const ss = useMemo(() => safetyStock({ dailyDemand: daily, demandStd: dStd, leadTime: lead, leadTimeStd: leadStd, serviceLevel: service / 100 }), [daily, dStd, lead, leadStd, service]);
  const abc = useMemo(() => abcAnalysis(abcText.split('\n').map((line) => {
    const [sku, val] = line.split(',');
    return { sku: (sku || '').trim(), value: parseFloat(val) || 0 };
  }).filter((i) => i.sku)), [abcText]);

  const tabs = [
    { id: 'eoq' as const, label: 'EOQ' },
    { id: 'safety' as const, label: 'Safety Stock + ROP' },
    { id: 'abc' as const, label: 'ABC Analysis' },
  ];

  return (
    <div className="h-full overflow-y-auto px-8 py-8">
      <div className="mx-auto max-w-5xl">
        <h2 className="font-display text-3xl font-bold text-teal">Inventory Calculators</h2>
        <p className="mt-1 text-sm text-ink/60">Real formulas, computed in your browser — zero API quota, always on.</p>

        <div className="mt-6 inline-flex rounded-full border border-sand bg-white p-1.5 shadow-cozy">
          {tabs.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)} className={`rounded-full px-5 py-2.5 text-sm font-bold transition ${tab === t.id ? 'bg-teal text-cream' : 'text-teal hover:bg-cream'}`}>
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'eoq' && (
          <div className="rise mt-6 space-y-6">
            <div className="grid gap-4 rounded-3xl border border-sand bg-white p-6 shadow-cozy sm:grid-cols-3">
              <NumField label="Annual demand" value={demand} set={setDemand} suffix="units/yr" />
              <NumField label="Order cost" value={orderCost} set={setOrderCost} suffix="₹/order" />
              <NumField label="Holding cost" value={holding} set={setHolding} suffix="₹/unit/yr" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Metric label="EOQ" value={`${fmt(e.q)} units`} accent />
              <Metric label="Orders / year" value={fmt(e.ordersPerYear, 1)} />
              <Metric label="Order every" value={`${fmt(e.cycleDays)} days`} />
              <Metric label="Total annual cost" value={`₹${fmt(e.totalCost)}`} accent />
              <Metric label="Ordering cost" value={`₹${fmt(e.orderingCost)}`} />
              <Metric label="Holding cost" value={`₹${fmt(e.holdingCostTotal)}`} />
              <Metric label="Average inventory" value={`${fmt(e.avgInventory)} units`} />
              <Metric label="Cycle stock value note" value="Q/2 avg" />
            </div>
            <div className="rounded-3xl border border-sand bg-white p-6 shadow-cozy">
              <h3 className="mb-4 font-display text-lg font-bold text-teal">Cost curve — total cost is lowest at EOQ</h3>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={curve}>
                  <CartesianGrid stroke="#F1E2C4" />
                  <XAxis dataKey="qty" tick={{ fontSize: 12 }} label={{ value: 'Order quantity', position: 'insideBottom', offset: -4, fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} tickFormatter={(v: number) => `₹${fmt(v / 1000)}k`} />
                  <Tooltip formatter={(v: any) => `₹${fmt(Number(v))}`} />
                  <Legend />
                  <Line type="monotone" dataKey="total" stroke="#0E3B39" strokeWidth={3} dot={false} name="Total" />
                  <Line type="monotone" dataKey="ordering" stroke="#C96F4A" strokeWidth={2} dot={false} name="Ordering" />
                  <Line type="monotone" dataKey="holding" stroke="#F2A93B" strokeWidth={2} dot={false} name="Holding" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {tab === 'safety' && (
          <div className="rise mt-6 space-y-6">
            <div className="grid gap-4 rounded-3xl border border-sand bg-white p-6 shadow-cozy sm:grid-cols-2 lg:grid-cols-3">
              <NumField label="Daily demand" value={daily} set={setDaily} suffix="units/day" />
              <NumField label="Demand std dev" value={dStd} set={setDStd} suffix="units" />
              <NumField label="Lead time" value={lead} set={setLead} suffix="days" />
              <NumField label="Lead time std dev" value={leadStd} set={setLeadStd} step={0.5} suffix="days" />
              <label className="block sm:col-span-2">
                <span className="mb-1.5 block text-xs font-extrabold uppercase tracking-wide text-ink/50">Service level — {service}%</span>
                <input type="range" min={80} max={99.5} step={0.5} value={service} onChange={(e2) => setService(parseFloat(e2.target.value))} className="w-full accent-amber" />
                <span className="text-xs font-semibold text-ink/40">Higher service = more buffer. 95% is the common sweet spot.</span>
              </label>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <Metric label="Safety stock" value={`${fmt(ss.safetyStock)} units`} accent />
              <Metric label="Reorder point" value={`${fmt(ss.reorderPoint)} units`} accent />
              <Metric label="Z score" value={fmt(ss.z, 2)} />
            </div>
            <div className="rounded-3xl border border-sand bg-white p-6 text-sm leading-relaxed shadow-cozy">
              <strong className="text-teal">How to read it:</strong> when stock hits <strong>{fmt(ss.reorderPoint)} units</strong>, place the order.
              The <strong>{fmt(ss.safetyStock)} units</strong> of safety stock cover demand and lead-time variability at a {service}% service level.
            </div>
          </div>
        )}

        {tab === 'abc' && (
          <div className="rise mt-6 grid gap-6 lg:grid-cols-5">
            <div className="rounded-3xl border border-sand bg-white p-6 shadow-cozy lg:col-span-2">
              <h3 className="mb-2 font-display text-lg font-bold text-teal">Paste SKUs</h3>
              <p className="mb-3 text-xs text-ink/50">One per line: SKU, annual consumption value (₹)</p>
              <textarea value={abcText} onChange={(e2) => setAbcText(e2.target.value)} rows={12} className="w-full rounded-2xl border border-sand bg-cream p-4 font-mono text-sm outline-none focus:border-amber" />
            </div>
            <div className="overflow-hidden rounded-3xl border border-sand bg-white shadow-cozy lg:col-span-3">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-teal text-left text-cream">
                    <th className="px-5 py-3.5">SKU</th><th className="px-5 py-3.5">Value ₹</th>
                    <th className="px-5 py-3.5">Share</th><th className="px-5 py-3.5">Cumulative</th><th className="px-5 py-3.5">Class</th>
                  </tr>
                </thead>
                <tbody>
                  {abc.map((r) => (
                    <tr key={r.sku} className="border-t border-sand/70">
                      <td className="px-5 py-3 font-bold text-teal">{r.sku}</td>
                      <td className="px-5 py-3">{fmt(r.value)}</td>
                      <td className="px-5 py-3">{fmt(r.share * 100, 1)}%</td>
                      <td className="px-5 py-3">{fmt(r.cumulative * 100, 1)}%</td>
                      <td className="px-5 py-3">
                        <span className={`rounded-full px-3 py-1 text-xs font-extrabold ${r.cls === 'A' ? 'bg-amber text-teal-deep' : r.cls === 'B' ? 'bg-sand text-teal' : 'bg-cream text-ink/50'}`}>{r.cls}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="border-t border-sand bg-cream px-5 py-3.5 text-xs text-ink/55">A ≈ top 70% of value — tight control. B ≈ next 20%. C ≈ last 10% — simple rules.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function IncotermsView() {
  const [group, setGroup] = useState<'All' | 'Any mode' | 'Sea & inland waterway'>('All');
  const [compare, setCompare] = useState<string[]>(['FCA', 'FOB']);
  const rows = INCOTERMS.filter((i) => group === 'All' || i.group === group);
  const chosen = INCOTERMS.filter((i) => compare.includes(i.code));

  function toggle(code: string) {
    setCompare((prev) => prev.includes(code) ? prev.filter((c) => c !== code) : [...prev.slice(-2), code]);
  }

  return (
    <div className="h-full overflow-y-auto px-8 py-8">
      <div className="mx-auto max-w-6xl">
        <h2 className="font-display text-3xl font-bold text-teal">Incoterms® 2020 Explorer</h2>
        <p className="mt-1 text-sm text-ink/60">All 11 rules. Tap up to 3 to compare who pays and who carries the risk.</p>

        <div className="mt-6 inline-flex rounded-full border border-sand bg-white p-1.5 shadow-cozy">
          {(['All', 'Any mode', 'Sea & inland waterway'] as const).map((g) => (
            <button key={g} onClick={() => setGroup(g)} className={`rounded-full px-5 py-2.5 text-sm font-bold transition ${group === g ? 'bg-teal text-cream' : 'text-teal hover:bg-cream'}`}>{g}</button>
          ))}
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((i) => (
            <button key={i.code} onClick={() => toggle(i.code)} className={`rise rounded-3xl border p-5 text-left shadow-cozy transition hover:-translate-y-0.5 hover:shadow-lift ${compare.includes(i.code) ? 'border-amber bg-amber/10' : 'border-sand bg-white'}`}>
              <div className="flex items-center justify-between">
                <span className="font-display text-2xl font-bold text-teal">{i.code}</span>
                <span className="rounded-full bg-cream px-3 py-1 text-[11px] font-extrabold uppercase tracking-wide text-ink/50">{i.group}</span>
              </div>
              <div className="mt-0.5 font-bold text-clay">{i.name}</div>
              <p className="mt-2 text-sm leading-relaxed text-ink/70"><strong className="text-teal">Risk passes:</strong> {i.risk}</p>
            </button>
          ))}
        </div>

        {chosen.length > 0 && (
          <div className="mt-8 overflow-hidden rounded-3xl border border-sand bg-white shadow-cozy">
            <div className="border-b border-sand bg-cream px-6 py-4 font-display text-lg font-bold text-teal">Side-by-side comparison</div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="text-left">
                    <th className="px-6 py-3.5 text-ink/45"></th>
                    {chosen.map((c) => <th key={c.code} className="px-6 py-3.5 font-display text-xl text-teal">{c.code}<span className="block font-body text-xs font-bold text-clay">{c.name}</span></th>)}
                  </tr>
                </thead>
                <tbody>
                  {([['Risk passes', 'risk'], ['Seller pays', 'sellerPays'], ['Buyer pays', 'buyerPays'], ['Watch out', 'watch']] as const).map(([label, key]) => (
                    <tr key={key} className="border-t border-sand/70 align-top">
                      <td className="whitespace-nowrap px-6 py-3.5 font-extrabold text-teal">{label}</td>
                      {chosen.map((c) => <td key={c.code} className="px-6 py-3.5 leading-relaxed text-ink/75">{c[key]}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function PolishView() {
  const [tab, setTab] = useState<'learn' | 'quiz'>('learn');
  const [qIndex, setQIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [answered, setAnswered] = useState(0);

  const quiz = useMemo(() => {
    const shuffled = [...POLISH_TERMS].sort(() => 0.5 - Math.random()).slice(0, 10);
    return shuffled.map((term) => {
      const wrong = POLISH_TERMS.filter((t) => t.en !== term.en).sort(() => 0.5 - Math.random()).slice(0, 3);
      const options = [...wrong.map((w) => w.en), term.en].sort(() => 0.5 - Math.random());
      return { term, options };
    });
  }, []);
  const current = quiz[qIndex];

  function pick(opt: string) {
    if (picked) return;
    setPicked(opt);
    setAnswered((a) => a + 1);
    if (opt === current.term.en) setScore((s) => s + 1);
  }
  function next() { setPicked(null); setQIndex((i) => (i + 1) % quiz.length); }

  return (
    <div className="h-full overflow-y-auto px-8 py-8">
      <div className="mx-auto max-w-5xl">
        <h2 className="font-display text-3xl font-bold text-teal">Polish SCM Trainer</h2>
        <p className="mt-1 text-sm text-ink/60">30 warehouse-and-logistics terms for the Poland move — learn, then quiz yourself. Zero quota.</p>

        <div className="mt-6 inline-flex rounded-full border border-sand bg-white p-1.5 shadow-cozy">
          {(['learn', 'quiz'] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`rounded-full px-6 py-2.5 text-sm font-bold capitalize transition ${tab === t ? 'bg-teal text-cream' : 'text-teal hover:bg-cream'}`}>{t}</button>
          ))}
        </div>

        {tab === 'learn' ? (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {POLISH_TERMS.map((t) => (
              <div key={t.pl} className="rise rounded-3xl border border-sand bg-white p-5 shadow-cozy">
                <div className="flex items-start justify-between gap-2">
                  <span className="font-display text-xl font-bold text-teal">{t.pl}</span>
                  <span className="rounded-full bg-cream px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-ink/45">{t.cat}</span>
                </div>
                <div className="mt-1 font-bold text-clay">{t.en}</div>
                <div className="mt-1 text-sm text-ink/50">say: {t.say}</div>
              </div>
            ))}
          </div>
        ) : (
          <div className="rise mx-auto mt-6 max-w-2xl rounded-3xl border border-sand bg-white p-8 shadow-cozy">
            <div className="flex items-center justify-between text-sm font-bold text-ink/50">
              <span>Question {(qIndex % quiz.length) + 1} of {quiz.length}</span>
              <span className="rounded-full bg-amber/20 px-3 py-1 text-teal">Score {score}/{answered}</span>
            </div>
            <div className="mt-6 text-center">
              <div className="text-xs font-extrabold uppercase tracking-widest text-ink/40">What does this mean?</div>
              <div className="mt-2 font-display text-4xl font-bold text-teal">{current.term.pl}</div>
              <div className="mt-1 text-sm text-ink/45">say: {current.term.say}</div>
            </div>
            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              {current.options.map((opt) => {
                const isRight = opt === current.term.en;
                const isPicked = opt === picked;
                return (
                  <button key={opt} onClick={() => pick(opt)} className={`flex items-center justify-between rounded-2xl border px-5 py-4 text-left font-bold transition ${
                    picked && isRight ? 'border-teal bg-teal text-cream'
                    : picked && isPicked ? 'border-clay bg-clay/10 text-clay'
                    : 'border-sand bg-cream text-teal hover:border-amber'
                  }`}>
                    {opt}
                    {picked && isRight && <CheckCircle2 size={18} />}
                    {picked && isPicked && !isRight && <XCircle size={18} />}
                  </button>
                );
              })}
            </div>
            {picked && (
              <button onClick={next} className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-amber py-3.5 font-extrabold text-teal-deep transition hover:bg-amber-soft">
                Next question <ChevronRight size={18} />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function HomeView({ go }: { go: (v: View, seed?: string) => void }) {
  return (
    <div className="h-full overflow-y-auto px-8 py-8">
      <div className="mx-auto max-w-6xl">
        <div className="rise relative overflow-hidden rounded-[2rem] bg-teal px-10 py-12 shadow-lift">
          <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-amber/25 blur-2xl" />
          <div className="absolute -bottom-24 right-40 h-56 w-56 rounded-full bg-clay/25 blur-2xl" />
          <div className="relative">
            <div className="text-xs font-extrabold uppercase tracking-[0.25em] text-amber-soft">Dedicated supply chain AI</div>
            <h1 className="mt-3 font-display text-6xl font-bold text-cream">SAM SCM</h1>
            <p className="mt-3 max-w-xl text-lg leading-relaxed text-cream/80">
              Not another generic chatbot — one cozy home for inventory, procurement, logistics, warehousing and S&amp;OP.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <button onClick={() => go('chat')} className="flex items-center gap-2 rounded-full bg-amber px-6 py-3 font-extrabold text-teal-deep transition hover:bg-amber-soft">
                <MessageSquare size={18} /> Ask the expert
              </button>
              <button onClick={() => go('calc')} className="flex items-center gap-2 rounded-full border border-cream/40 px-6 py-3 font-extrabold text-cream transition hover:bg-cream/10">
                <Calculator size={18} /> Open calculators
              </button>
            </div>
            <div className="mt-8 flex flex-wrap gap-2.5 text-xs font-extrabold">
              <span className="flex items-center gap-1.5 rounded-full bg-cream/10 px-3.5 py-1.5 text-cream"><Zap size={13} className="text-amber" /> Groq streaming</span>
              <span className="flex items-center gap-1.5 rounded-full bg-cream/10 px-3.5 py-1.5 text-cream"><ShieldCheck size={13} className="text-amber" /> Gemini fallback</span>
              <span className="flex items-center gap-1.5 rounded-full bg-cream/10 px-3.5 py-1.5 text-cream"><Calculator size={13} className="text-amber" /> Calculators always on</span>
            </div>
          </div>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {[
            { icon: Boxes, title: 'Zero-quota tools', text: 'Calculators, Incoterms and Polish trainer run in your browser — they never stop.' },
            { icon: TrendingUp, title: 'Built for the switch', text: 'Interview prep, JD decode and resume polish tuned to SCM roles.' },
            { icon: GraduationCap, title: 'Poland-ready', text: 'Polish SCM vocabulary and EU logistics context baked in.' },
          ].map((f) => (
            <div key={f.title} className="rise rounded-3xl border border-sand bg-white p-6 shadow-cozy">
              <f.icon className="text-clay" size={26} />
              <h3 className="mt-3 font-display text-lg font-bold text-teal">{f.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-ink/65">{f.text}</p>
            </div>
          ))}
        </div>

        {NAV.map((group) => (
          <div key={group.section} className="mt-10">
            <h2 className="text-xs font-extrabold uppercase tracking-[0.2em] text-clay">{group.section}</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {group.items.map((item) => (
                <button key={item.id} onClick={() => go(item.id)} className="rise group rounded-3xl border border-sand bg-white p-6 text-left shadow-cozy transition hover:-translate-y-1 hover:border-amber hover:shadow-lift">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber/20 text-teal transition group-hover:bg-amber">
                    <item.icon size={24} />
                  </div>
                  <h3 className="mt-4 font-display text-xl font-bold text-teal">{item.label}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-ink/60">{item.desc}</p>
                  <span className="mt-4 flex items-center gap-1 text-sm font-extrabold text-clay">Open <ChevronRight size={16} className="transition group-hover:translate-x-1" /></span>
                </button>
              ))}
            </div>
          </div>
        ))}

        <div className="mt-10 rounded-3xl border border-sand bg-white p-6 shadow-cozy">
          <h3 className="font-display text-lg font-bold text-teal">Jump straight in</h3>
          <div className="mt-4 flex flex-wrap gap-2.5">
            {SUGGESTIONS.map((s) => (
              <button key={s} onClick={() => go('chat', s)} className="rounded-full border border-sand bg-cream px-4 py-2.5 text-sm font-bold text-teal transition hover:border-amber hover:shadow-cozy">
                {s}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [view, setView] = useState<View>('home');
  const [seed, setSeed] = useState<string | undefined>(undefined);

  function go(v: View, s?: string) {
    setSeed(s);
    setView(v);
  }

  const titles: Record<View, string> = {
    home: 'Home', chat: 'SCM Chat', calc: 'Inventory Calculators', incoterms: 'Incoterms Explorer',
    polish: 'Polish SCM Trainer', notes: 'Notes Forge', interview: 'SCM Interview Prep', email: 'Email & Resume',
  };

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar */}
      <aside className="flex w-72 shrink-0 flex-col bg-teal text-cream">
        <button onClick={() => go('home')} className="flex items-center gap-3 px-6 pb-2 pt-7 text-left">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber font-display text-xl font-bold text-teal-deep">S</span>
          <span>
            <span className="block font-display text-2xl font-bold leading-none">SAM SCM</span>
            <span className="mt-1 block text-[11px] font-bold uppercase tracking-widest text-cream/55">Supply chain, dedicated</span>
          </span>
        </button>

        <nav className="mt-4 flex-1 overflow-y-auto px-4 pb-4">
          <button
            onClick={() => go('home')}
            className={`mb-1 flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-sm font-bold transition ${view === 'home' ? 'bg-amber text-teal-deep' : 'text-cream/85 hover:bg-teal-soft'}`}
          >
            <Home size={18} /> Home
          </button>
          {NAV.map((group) => (
            <div key={group.section} className="mt-5">
              <div className="px-4 pb-2 text-[11px] font-extrabold uppercase tracking-[0.18em] text-cream/45">{group.section}</div>
              {group.items.map((item) => (
                <button
                  key={item.id}
                  onClick={() => go(item.id)}
                  className={`mb-1 flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-sm font-bold transition ${view === item.id ? 'bg-amber text-teal-deep' : 'text-cream/85 hover:bg-teal-soft'}`}
                >
                  <item.icon size={18} /> {item.label}
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="border-t border-cream/10 px-6 py-5 text-xs leading-relaxed text-cream/55">
          <div className="flex items-center gap-2 font-bold text-cream/80"><Zap size={14} className="text-amber" /> Groq primary · Gemini fallback</div>
          <div className="mt-1">Calculators, Incoterms &amp; Polish run offline in your browser.</div>
        </div>
      </aside>

      {/* Main */}
      <main className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-sand bg-cream/80 px-8 py-4 backdrop-blur">
          <div className="flex items-center gap-2 text-sm font-bold text-ink/50">
            <span>SAM SCM</span> <ChevronRight size={15} /> <span className="text-teal">{titles[view]}</span>
          </div>
          <div className="flex items-center gap-2.5 text-xs font-extrabold">
            <span className="flex items-center gap-1.5 rounded-full border border-sand bg-white px-3.5 py-1.5 text-teal"><span className="h-2 w-2 rounded-full bg-emerald-500" /> Groq</span>
            <span className="flex items-center gap-1.5 rounded-full border border-sand bg-white px-3.5 py-1.5 text-teal"><span className="h-2 w-2 rounded-full bg-emerald-500" /> Gemini</span>
            <span className="flex items-center gap-1.5 rounded-full bg-amber px-3.5 py-1.5 text-teal-deep"><Calculator size={13} /> Always on</span>
          </div>
        </header>

        <div className="min-h-0 flex-1">
          {view === 'home' && <HomeView go={go} />}
          {view === 'chat' && <ChatView mode="chat" title="SCM Chat" subtitle="Inventory, procurement, logistics, warehousing, S&OP, SAP — ask like you would a senior planner." seed={seed} />}
          {view === 'notes' && <ChatView mode="notes" title="Notes Forge" subtitle="Ask for structured notes, flashcards or a cheat sheet on any SCM topic." />}
          {view === 'interview' && <ChatView mode="interview" title="SCM Interview Prep" subtitle="Mock Q&A, STAR polish, case rounds, JD decode — direct feedback, no sugarcoating." />}
          {view === 'email' && <ChatView mode="email" title="Email & Resume" subtitle="Paste an email or resume bullet; get an SCM-polished version with facts preserved." />}
          {view === 'calc' && <CalcView />}
          {view === 'incoterms' && <IncotermsView />}
          {view === 'polish' && <PolishView />}
        </div>
      </main>
    </div>
  );
}
