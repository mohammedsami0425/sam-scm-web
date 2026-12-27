import { useMemo, useState } from 'react';
import { Search, Target, Mail, NotebookPen, MessageSquare } from 'lucide-react';
import { AreaChart, Area, BarChart, Bar as RBar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from 'recharts';
import { Page, Card, Metric, Tabs, Bar, SampleNote } from './ui';
import { ChatView } from './chat';
import { FORECAST, KPI_DICT, BENCHMARKS, GLOSSARY } from './demo';
import { fmt, sopScenario } from './calc';

export function SopView() {
  const [demandShift, setDemandShift] = useState(10);
  const [supplyShift, setSupplyShift] = useState(0);
  const [leadWeeks, setLeadWeeks] = useState(6);

  const base = FORECAST.slice(6); // Jan-Apr forecast
  // Lead time feeds the gap via pipeline inventory (Little's law): a demand
  // uplift must also fund the extra in-transit stock, so longer lead time
  // widens the effective shortfall and the stockout risk. See calc.ts.
  const sop = sopScenario({
    months: base.map((m) => ({ month: m.month, forecast: m.forecast || 0 })),
    demandShiftPct: demandShift, supplyShiftPct: supplyShift, leadWeeks,
  });
  const scenario = sop.rows;
  const totalGap = sop.effectiveGap;
  const serviceRisk = sop.serviceRisk;
  const bufferWeeks = sop.bufferWeeks;

  return (
    <Page title="S&OP Studio" sub="Balance demand, supply and cash before the month balances you. Move the levers, watch the gap." badge="Scenario simulator">
      <Card className="mt-6">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-bold text-teal">Demand outlook — actual vs forecast (k units)</h3>
          <span className="rounded-full bg-cream px-3 py-1 text-xs font-extrabold text-ink/50">MAPE 18.6%</span>
        </div>
        <ResponsiveContainer width="100%" height={260}>
          <AreaChart data={FORECAST}>
            <CartesianGrid stroke="#F1E2C4" />
            <XAxis dataKey="month" tick={{ fontSize: 12 }} />
            <YAxis tick={{ fontSize: 12 }} />
            <Tooltip />
            <Legend />
            <Area type="monotone" dataKey="actual" stroke="#0E3B39" fill="#0E3B39" fillOpacity={0.12} strokeWidth={2.5} name="Actual" connectNulls />
            <Area type="monotone" dataKey="forecast" stroke="#F2A93B" fill="#F2A93B" fillOpacity={0.15} strokeWidth={2.5} name="Forecast" />
          </AreaChart>
        </ResponsiveContainer>
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <h3 className="font-display text-lg font-bold text-teal">Scenario levers</h3>
          <div className="mt-5 space-y-6">
            {([
              ['Demand shift', demandShift, setDemandShift, -30, 40, '%'],
              ['Supply / capacity shift', supplyShift, setSupplyShift, -20, 40, '%'],
              ['Replenishment lead time', leadWeeks, setLeadWeeks, 2, 16, ' weeks'],
            ] as const).map(([label, val, set, min, max, unit]) => (
              <label key={label} className="block">
                <span className="mb-1.5 flex justify-between text-xs font-extrabold uppercase tracking-wide text-ink/50">
                  {label} <span className="text-teal">{val > 0 && unit === '%' ? '+' : ''}{val}{unit}</span>
                </span>
                <input type="range" min={min} max={max} value={val} onChange={(e) => set(parseFloat(e.target.value))} className="w-full accent-amber" />
              </label>
            ))}
          </div>
          <div className="mt-6 grid grid-cols-2 gap-3">
            <Metric label="4-month effective gap" value={`${totalGap >= 0 ? '+' : ''}${fmt(totalGap)}k`} accent
              note={`raw gap ${sop.totalGap >= 0 ? '+' : ''}${fmt(sop.totalGap)}k, after pipeline build`} />
            <Metric label="Stockout risk" value={`${fmt(serviceRisk)}%`} note={leadWeeks > 8 ? 'long lead time amplifies risk' : 'within planning tolerance'} />
            <Metric label="Pipeline inventory" value={`${fmt(sop.pipelineInventory)}k`}
              note={`weekly demand ${fmt(sop.weeklyDemand)}k × ${leadWeeks} wks lead time`} />
            <Metric label={sop.shortfall > 0 ? 'Shortfall to cover' : 'Buffer cover'}
              value={sop.shortfall > 0 ? `${fmt(sop.shortfall)}k` : `${fmt(bufferWeeks, 1)} wks`}
              note={sop.shortfall > 0 ? 'expedite / dual-source / shape demand' : 'weeks of demand in surplus'} />
          </div>
          <p className="mt-4 text-sm leading-relaxed text-ink/65">
            {totalGap < 0
              ? <>Demand outruns supply by <strong className="text-clay">{fmt(Math.abs(totalGap))}k units</strong> once the
                {sop.incrementalPipeline > 0 ? <> extra <strong>{fmt(sop.incrementalPipeline)}k</strong> of pipeline stock a {leadWeeks}-week lead time forces you to fund</> : ' pipeline position'} is counted.
                Options: expedite, dual-source, demand shaping, or accept allocation. Decide in S&OP — not in the warehouse.</>
              : <>Supply covers demand with <strong className="text-teal">{fmt(bufferWeeks, 1)} weeks</strong> of buffer after funding
                <strong> {fmt(sop.pipelineInventory)}k</strong> of pipeline stock. Watch DIO — surplus is cash asleep.</>}
          </p>
        </Card>

        <Card className="lg:col-span-3">
          <h3 className="font-display text-lg font-bold text-teal">Demand vs supply by month (k units)</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={scenario}>
              <CartesianGrid stroke="#F1E2C4" />
              <XAxis dataKey="month" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip />
              <Legend />
              <RBar dataKey="demand" fill="#C96F4A" radius={[8, 8, 0, 0]} name="Demand" />
              <RBar dataKey="supply" fill="#0E3B39" radius={[8, 8, 0, 0]} name="Supply" />
            </BarChart>
          </ResponsiveContainer>
          <div className="mt-2 grid grid-cols-4 gap-3 text-center">
            {scenario.map((r) => (
              <div key={r.month} className={`rounded-2xl px-3 py-2.5 ${r.gap < 0 ? 'bg-clay/10' : 'bg-emerald-50'}`}>
                <div className="text-xs font-extrabold uppercase text-ink/45">{r.month} gap</div>
                <div className={`font-display text-lg font-bold ${r.gap < 0 ? 'text-clay' : 'text-emerald-700'}`}>{r.gap >= 0 ? '+' : ''}{r.gap}k</div>
              </div>
            ))}
          </div>
        </Card>
      </div>
      <SampleNote text="Sample demand series — connect your planning system for live S&OP cycles." />
    </Page>
  );
}

export function AnalyticsView() {
  const [q, setQ] = useState('');
  const [area, setArea] = useState('All');
  const areas = ['All', ...Array.from(new Set(KPI_DICT.map((k) => k.area)))];
  const rows = KPI_DICT.filter((k) =>
    (area === 'All' || k.area === area) &&
    (k.kpi + k.def + k.formula).toLowerCase().includes(q.toLowerCase()));

  return (
    <Page title="Analytics & Benchmarks" sub="The KPI dictionary every supply chain team should share — definitions, formulas, targets — plus global benchmark bands." badge="One version of the truth">
      <Card className="mt-6">
        <h3 className="font-display text-lg font-bold text-teal">Global benchmark bands</h3>
        <p className="text-xs font-semibold text-ink/45">25th percentile · median · 75th percentile across industries (illustrative).</p>
        <div className="mt-5 space-y-4">
          {BENCHMARKS.map((b) => {
            const max = Math.max(b.p25, b.median, b.p75) * 1.15;
            return (
              <div key={b.metric} className="grid items-center gap-3 sm:grid-cols-[170px_1fr_170px]">
                <span className="text-sm font-bold text-teal">{b.metric}</span>
                <div className="relative h-5 rounded-full bg-sand">
                  <div className="absolute top-0 h-5 rounded-full bg-amber/50" style={{ left: `${(Math.min(b.p25, b.p75) / max) * 100}%`, width: `${(Math.abs(b.p75 - b.p25) / max) * 100}%` }} />
                  <div className="absolute top-[-3px] h-[26px] w-1.5 rounded bg-teal" style={{ left: `${(b.median / max) * 100}%` }} />
                </div>
                <span className="text-sm font-semibold text-ink/60">{b.p25}{b.unit} · <strong className="text-teal">{b.median}{b.unit}</strong> · {b.p75}{b.unit}</span>
              </div>
            );
          })}
        </div>
      </Card>

      <div className="mt-8 flex flex-wrap items-center gap-3">
        <div className="flex min-w-64 flex-1 items-center gap-2 rounded-full border border-sand bg-white px-5 py-3 shadow-cozy focus-within:border-amber">
          <Search size={18} className="shrink-0 text-ink/40" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search KPIs — try OTIF, DIO, MAPE…"
            className="w-full bg-transparent font-semibold text-teal outline-none" />
        </div>
        <div className="flex flex-wrap gap-2">
          {areas.map((a) => (
            <button key={a} onClick={() => setArea(a)}
              className={`rounded-full px-4 py-2 text-sm font-bold transition ${area === a ? 'bg-teal text-cream' : 'border border-sand bg-white text-teal hover:border-amber'}`}>{a}</button>
          ))}
        </div>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((k) => (
          <Card key={k.kpi} className="rise">
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-display text-lg font-bold text-teal">{k.kpi}</h3>
              <span className="rounded-full bg-cream px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-ink/45">{k.area}</span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-ink/70">{k.def}</p>
            <div className="mt-3 rounded-2xl bg-cream px-4 py-2.5 font-mono text-xs font-semibold text-teal">{k.formula}</div>
            <p className="mt-2.5 text-xs font-extrabold text-clay">Target: {k.target}</p>
          </Card>
        ))}
        {rows.length === 0 && <p className="text-sm font-semibold text-ink/50">No KPI matches — try another term.</p>}
      </div>
    </Page>
  );
}

export function KnowledgeView() {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('All');
  const cats = ['All', ...Array.from(new Set(GLOSSARY.map((g) => g.cat)))];
  const rows = GLOSSARY.filter((g) =>
    (cat === 'All' || g.cat === cat) && (g.term + g.def).toLowerCase().includes(q.toLowerCase()));

  return (
    <Page title="Knowledge Base" sub={`${GLOSSARY.length} essential supply chain terms — precise definitions, zero fluff. Search or browse by discipline.`} badge="Always on · Offline">
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <div className="flex min-w-64 flex-1 items-center gap-2 rounded-full border border-sand bg-white px-5 py-3 shadow-cozy focus-within:border-amber">
          <Search size={18} className="shrink-0 text-ink/40" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search terms — safety stock, OTIF, landed cost…"
            className="w-full bg-transparent font-semibold text-teal outline-none" />
        </div>
        <div className="flex flex-wrap gap-2">
          {cats.map((c) => (
            <button key={c} onClick={() => setCat(c)}
              className={`rounded-full px-3.5 py-2 text-xs font-bold transition ${cat === c ? 'bg-teal text-cream' : 'border border-sand bg-white text-teal hover:border-amber'}`}>{c}</button>
          ))}
        </div>
      </div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((g) => (
          <Card key={g.term} className="rise">
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-display text-lg font-bold text-teal">{g.term}</h3>
              <span className="rounded-full bg-amber/20 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-teal">{g.cat}</span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-ink/70">{g.def}</p>
          </Card>
        ))}
        {rows.length === 0 && <p className="text-sm font-semibold text-ink/50">No term matches — ask the AI Copilot instead.</p>}
      </div>
    </Page>
  );
}

export function CopilotView({ seed }: { seed?: string }) {
  const [tab, setTab] = useState<'chat' | 'notes'>('chat');
  return (
    <div className="flex h-full flex-col">
      <div className="flex gap-2 border-b border-sand bg-cream px-8 pt-4">
        {([
          { id: 'chat' as const, label: 'Expert Chat', icon: MessageSquare },
          { id: 'notes' as const, label: 'Notes Forge', icon: NotebookPen },
        ]).map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`flex items-center gap-2 rounded-t-2xl px-5 py-2.5 text-sm font-extrabold transition ${tab === t.id ? 'bg-teal text-cream' : 'bg-white text-teal hover:bg-sand'}`}>
            <t.icon size={16} /> {t.label}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1">
        {tab === 'chat'
          ? <ChatView mode="chat" title="AI Copilot" subtitle="Inventory, procurement, logistics, warehousing, S&OP, SAP — ask like you would a senior planner. History is saved on this device."
              seed={seed}
              suggestions={['Explain safety stock with a numeric example', 'FCA vs FOB for containers — which and why?', 'How do I cut inventory without hurting fill rate?', 'Design a supplier scorecard for electronics']} />
          : <ChatView mode="notes" title="Notes Forge" subtitle="Structured notes, flashcards and cheat sheets on any SCM topic. History is saved on this device."
              suggestions={['Cheat sheet: Incoterms 2020 in one page', 'Flashcards: inventory formulas', 'ELI15: the bullwhip effect', 'Notes: S&OP monthly cycle step by step']} />}
      </div>
    </div>
  );
}

export function CareerView() {
  const [tab, setTab] = useState<'interview' | 'email'>('interview');
  return (
    <div className="flex h-full flex-col">
      <div className="flex gap-2 border-b border-sand bg-cream px-8 pt-4">
        {([
          { id: 'interview' as const, label: 'Interview Prep', icon: Target },
          { id: 'email' as const, label: 'Email & Resume', icon: Mail },
        ]).map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`flex items-center gap-2 rounded-t-2xl px-5 py-2.5 text-sm font-extrabold transition ${tab === t.id ? 'bg-teal text-cream' : 'bg-white text-teal hover:bg-sand'}`}>
            <t.icon size={16} /> {t.label}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1">
        {tab === 'interview'
          ? <ChatView mode="interview" title="SCM Interview Prep" subtitle="Mock Q&A, STAR polish, case rounds, JD decode — direct feedback, no sugarcoating."
              suggestions={['Mock interview: supply chain analyst, 5 questions', 'Case: OTIF dropped 6 points — diagnose it', 'Decode this JD and tell me the hidden tests', 'STAR-polish my vendor escalation story']} />
          : <ChatView mode="email" title="Email & Resume Studio" subtitle="Paste an email or resume bullet; get an SCM-polished version with every fact preserved."
              suggestions={['Polish this supplier follow-up email', 'Rewrite my inventory bullet with metrics', 'Draft a delay apology to a key customer', 'Turn these duties into achievement bullets']} />}
      </div>
    </div>
  );
}
