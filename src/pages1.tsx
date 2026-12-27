import { useEffect, useMemo, useState } from 'react';
import {
  MessageSquare, Calculator, Ship, Radar, Handshake, Warehouse, CalendarRange,
  BarChart3, Briefcase, BookOpen, ChevronRight, AlertTriangle, CheckCircle2,
  TrendingUp, TrendingDown, Globe2, Zap, ShieldCheck,
} from 'lucide-react';
import { LineChart, Line, AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from 'recharts';
import { Page, Card, NumField, Metric, Tabs, Bar, SampleNote } from './ui';
import { eoq, eoqCurve, safetyStock, abcAnalysis, inventoryHealth, landedCost, fmt, money, applyResolvedExceptions, controlKpis, type DutyBase } from './calc';
import { TICKER, SHIPMENTS, EXCEPTIONS, FORECAST } from './demo';
import { consumeBridge, sendBridge } from './bridge';

export type View = 'home' | 'copilot' | 'inventory' | 'control' | 'procurement' | 'logistics' | 'warehouse' | 'sop' | 'analytics' | 'career' | 'knowledge';

export const MODULES: { id: View; label: string; icon: any; desc: string; section: string }[] = [
  { id: 'copilot', label: 'AI Copilot', icon: MessageSquare, desc: 'Expert chat + Notes Forge, history saved', section: 'Intelligence' },
  { id: 'control', label: 'Control Tower', icon: Radar, desc: 'Shipment risk board, exceptions, OTIF', section: 'Intelligence' },
  { id: 'analytics', label: 'Analytics', icon: BarChart3, desc: 'KPI dictionary + global benchmarks', section: 'Intelligence' },
  { id: 'inventory', label: 'Inventory Suite', icon: Calculator, desc: 'EOQ, safety stock, ABC, DIO, landed cost', section: 'Operations' },
  { id: 'procurement', label: 'Procurement', icon: Handshake, desc: 'Supplier scorecard, should-cost, RFQ builder', section: 'Operations' },
  { id: 'logistics', label: 'Logistics & Trade', icon: Ship, desc: 'Incoterms, CBM/container, freight comparator', section: 'Operations' },
  { id: 'warehouse', label: 'Warehouse', icon: Warehouse, desc: 'Slotting, capacity, pick productivity', section: 'Operations' },
  { id: 'sop', label: 'S&OP Studio', icon: CalendarRange, desc: 'Forecast + scenario simulator', section: 'Planning & Growth' },
  { id: 'career', label: 'Career Studio', icon: Briefcase, desc: 'Interview prep, email & resume polish', section: 'Planning & Growth' },
  { id: 'knowledge', label: 'Knowledge Base', icon: BookOpen, desc: 'Searchable SCM glossary, 40 terms', section: 'Planning & Growth' },
];

const KPIS = [
  { label: 'OTIF', value: '94.2%', delta: '+1.3 pts', up: true, spark: [91, 92, 90.5, 92.8, 93.4, 94.2] },
  { label: 'Fill rate', value: '97.1%', delta: '+0.4 pts', up: true, spark: [96.2, 96.5, 96.1, 96.8, 97, 97.1] },
  { label: 'DIO', value: '48 days', delta: '−4 days', up: true, spark: [56, 54, 53, 51, 50, 48] },
  { label: 'Forecast MAPE', value: '18.6%', delta: '−2.1 pts', up: true, spark: [24, 22.5, 21.8, 20.4, 19.5, 18.6] },
  { label: 'Freight / unit', value: '$3.84', delta: '+2.0%', up: false, spark: [3.62, 3.66, 3.71, 3.75, 3.8, 3.84] },
  { label: 'CO₂ / shipment', value: '412 kg', delta: '−6.2%', up: true, spark: [462, 455, 448, 436, 424, 412] },
];

export function HomeView({ go }: { go: (v: View, seed?: string) => void }) {
  return (
    <div className="h-full overflow-y-auto">
      {/* Trade pulse ticker */}
      <div className="overflow-hidden border-b border-teal-deep bg-teal-deep py-2 text-cream">
        <div className="ticker-track flex w-max gap-10 whitespace-nowrap px-4 text-xs font-bold">
          {[...TICKER, ...TICKER].map((t, i) => (
            <span key={i} className="flex items-center gap-2"><Globe2 size={13} className="text-amber" />{t}</span>
          ))}
        </div>
      </div>

      <div className="px-8 py-8">
        <div className="mx-auto max-w-6xl">
          <div className="rise relative overflow-hidden rounded-[2rem] bg-teal px-10 py-11 shadow-lift">
            <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-amber/25 blur-2xl" />
            <div className="absolute -bottom-24 right-40 h-56 w-56 rounded-full bg-clay/25 blur-2xl" />
            <div className="relative">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.25em] text-amber-soft">
                <span className="pulse-dot h-2 w-2 rounded-full bg-emerald-400" /> The Supply Chain Operating System
              </div>
              <h1 className="mt-3 font-display text-6xl font-bold text-cream">ORBIT SCM</h1>
              <p className="mt-3 max-w-2xl text-lg leading-relaxed text-cream/80">
                Every supply chain job — plan, source, make, move, store, deliver — under one roof.
                AI copilot, control tower, calculators and studios that work the second you open them.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <button onClick={() => go('copilot')} className="flex items-center gap-2 rounded-full bg-amber px-6 py-3 font-extrabold text-teal-deep transition hover:bg-amber-soft">
                  <MessageSquare size={18} /> Ask the Copilot
                </button>
                <button onClick={() => go('control')} className="flex items-center gap-2 rounded-full border border-cream/40 px-6 py-3 font-extrabold text-cream transition hover:bg-cream/10">
                  <Radar size={18} /> Open Control Tower
                </button>
              </div>
              <div className="mt-7 flex flex-wrap gap-2.5 text-xs font-extrabold">
                <span className="flex items-center gap-1.5 rounded-full bg-cream/10 px-3.5 py-1.5 text-cream"><Zap size={13} className="text-amber" /> Multi-engine AI, auto-failover</span>
                <span className="flex items-center gap-1.5 rounded-full bg-cream/10 px-3.5 py-1.5 text-cream"><ShieldCheck size={13} className="text-amber" /> Tools run client-side, always on</span>
                <span className="flex items-center gap-1.5 rounded-full bg-cream/10 px-3.5 py-1.5 text-cream"><Globe2 size={13} className="text-amber" /> Built for global trade</span>
              </div>
            </div>
          </div>

          {/* KPI strip */}
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            {KPIS.map((k) => (
              <div key={k.label} className="rise rounded-3xl border border-sand bg-white p-4 shadow-cozy">
                <div className="text-[11px] font-extrabold uppercase tracking-wide text-ink/45">{k.label}</div>
                <div className="mt-0.5 font-display text-2xl font-bold text-teal">{k.value}</div>
                <div className={`flex items-center gap-1 text-xs font-extrabold ${k.up ? 'text-emerald-600' : 'text-clay'}`}>
                  {k.up ? <TrendingUp size={13} /> : <TrendingDown size={13} />}{k.delta}
                </div>
                <div className="mt-1 h-9">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={k.spark.map((v, i) => ({ i, v }))}>
                      <Line type="monotone" dataKey="v" stroke="#F2A93B" strokeWidth={2.5} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            ))}
          </div>
          <SampleNote text="Command Center KPIs and trade pulse shown with sample data — connect your ERP/TMS for live values." />

          {/* Forecast + exceptions */}
          <div className="mt-6 grid gap-6 lg:grid-cols-5">
            <Card className="lg:col-span-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-teal">Demand outlook</h3>
                <button onClick={() => go('sop')} className="flex items-center gap-1 text-sm font-extrabold text-clay">S&OP Studio <ChevronRight size={15} /></button>
              </div>
              <ResponsiveContainer width="100%" height={230}>
                <AreaChart data={FORECAST}>
                  <CartesianGrid stroke="#F1E2C4" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Area type="monotone" dataKey="actual" stroke="#0E3B39" fill="#0E3B39" fillOpacity={0.12} strokeWidth={2.5} name="Actual (k units)" connectNulls />
                  <Area type="monotone" dataKey="forecast" stroke="#F2A93B" fill="#F2A93B" fillOpacity={0.15} strokeWidth={2.5} name="Forecast" />
                </AreaChart>
              </ResponsiveContainer>
            </Card>
            <Card className="lg:col-span-2">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-teal">Exception queue</h3>
                <button onClick={() => go('control')} className="flex items-center gap-1 text-sm font-extrabold text-clay">Control Tower <ChevronRight size={15} /></button>
              </div>
              <div className="mt-4 space-y-3">
                {EXCEPTIONS.slice(0, 4).map((e) => (
                  <div key={e.id} className="flex gap-3 rounded-2xl bg-cream px-4 py-3">
                    <AlertTriangle size={18} className={e.severity === 'High' ? 'shrink-0 text-clay' : 'shrink-0 text-amber'} />
                    <div>
                      <div className="text-sm font-bold text-teal">{e.title}</div>
                      <div className="text-xs leading-relaxed text-ink/55">{e.detail}</div>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          {/* Module grid */}
          {['Intelligence', 'Operations', 'Planning & Growth'].map((section) => (
            <div key={section} className="mt-10">
              <h2 className="text-xs font-extrabold uppercase tracking-[0.2em] text-clay">{section}</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {MODULES.filter((m) => m.section === section).map((m) => (
                  <button key={m.id} onClick={() => go(m.id)} className="rise group rounded-3xl border border-sand bg-white p-6 text-left shadow-cozy transition hover:-translate-y-1 hover:border-amber hover:shadow-lift">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber/20 text-teal transition group-hover:bg-amber"><m.icon size={24} /></div>
                    <h3 className="mt-4 font-display text-xl font-bold text-teal">{m.label}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-ink/60">{m.desc}</p>
                    <span className="mt-4 flex items-center gap-1 text-sm font-extrabold text-clay">Open <ChevronRight size={16} className="transition group-hover:translate-x-1" /></span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function InventoryView() {
  const [tab, setTab] = useState<'eoq' | 'safety' | 'abc' | 'health' | 'fill' | 'landed'>('eoq');
  const [demand, setDemand] = useState(12000);
  const [orderCost, setOrderCost] = useState(180);
  const [holding, setHolding] = useState(4.2);
  const [daily, setDaily] = useState(100);
  const [dStd, setDStd] = useState(25);
  const [lead, setLead] = useState(7);
  const [leadStd, setLeadStd] = useState(2);
  const [service, setService] = useState(95);
  const [abcText, setAbcText] = useState('SKU-A1042, 480000\nSKU-B2210, 320000\nSKU-C0871, 150000\nSKU-D3390, 90000\nSKU-E1120, 60000\nSKU-F5561, 40000\nSKU-G7782, 25000\nSKU-H9903, 15000\nSKU-J3318, 12000\nSKU-K6640, 8000');
  const [cogs, setCogs] = useState(8_400_000);
  const [avgInv, setAvgInv] = useState(1_150_000);
  const [demanded, setDemanded] = useState(52000);
  const [filled, setFilled] = useState(50440);
  const [orders, setOrders] = useState(3400);
  const [otifOrders, setOtifOrders] = useState(3202);
  const [lc, setLc] = useState<{ unitPrice: number; qty: number; freight: number; insurancePct: number; dutyPct: number; clearance: number; handling: number; dutyBase: DutyBase }>(
    { unitPrice: 42, qty: 5000, freight: 6850, insurancePct: 0.35, dutyPct: 6.5, clearance: 850, handling: 1200, dutyBase: 'CIF' });

  const e = useMemo(() => eoq(Math.max(demand, 1), Math.max(orderCost, 1), Math.max(holding, 0.01)), [demand, orderCost, holding]);
  const curve = useMemo(() => eoqCurve(Math.max(demand, 1), Math.max(orderCost, 1), Math.max(holding, 0.01)), [demand, orderCost, holding]);
  const ss = useMemo(() => safetyStock({ dailyDemand: daily, demandStd: dStd, leadTime: lead, leadTimeStd: leadStd, serviceLevel: service / 100 }), [daily, dStd, lead, leadStd, service]);
  const abc = useMemo(() => abcAnalysis(abcText.split('\n').map((line) => {
    const [sku, val] = line.split(',');
    return { sku: (sku || '').trim(), value: parseFloat(val) || 0 };
  }).filter((i) => i.sku)), [abcText]);
  const health = inventoryHealth(cogs, avgInv);
  const landed = landedCost(lc);
  const [bridgeNote, setBridgeNote] = useState('');
  useEffect(() => {
    const b = consumeBridge('freight-to-landed');
    if (b?.freight) {
      setLc((prev) => ({ ...prev, freight: Math.round(b.freight) }));
      setTab('landed');
      setBridgeNote(`Freight bridge received: ${money(b.freight)} from Logistics & Trade applied below.`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const fillRate = demanded > 0 ? (filled / demanded) * 100 : 0;
  const otif = orders > 0 ? (otifOrders / orders) * 100 : 0;

  return (
    <Page title="Inventory Suite" sub="Six professional calculators — EOQ, safety stock, ABC, DIO/turns, fill rate & OTIF, landed cost. Real formulas, computed in your browser, always on." badge="Zero quota · Always on">
      {bridgeNote && <p className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-700">⇄ {bridgeNote}</p>}
      <Tabs tab={tab} setTab={setTab} tabs={[
        { id: 'eoq', label: 'EOQ' }, { id: 'safety', label: 'Safety Stock + ROP' }, { id: 'abc', label: 'ABC Analysis' },
        { id: 'health', label: 'DIO & Turns' }, { id: 'fill', label: 'Fill Rate & OTIF' }, { id: 'landed', label: 'Landed Cost' },
      ]} />

      {tab === 'eoq' && (
        <div className="rise mt-6 space-y-6">
          <Card><div className="grid gap-4 sm:grid-cols-3">
            <NumField label="Annual demand" value={demand} set={setDemand} suffix="units/yr" />
            <NumField label="Order cost" value={orderCost} set={setOrderCost} suffix="$/order" />
            <NumField label="Holding cost" value={holding} set={setHolding} step={0.1} suffix="$/unit/yr" />
          </div>{(demand <= 0 || orderCost <= 0 || holding <= 0) && <p className="mt-3 text-xs font-bold text-clay">Enter demand, order cost and holding cost above zero to calculate EOQ.</p>}</Card>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Metric label="EOQ" value={`${fmt(e.q)} units`} accent />
            <Metric label="Orders / year" value={fmt(e.ordersPerYear, 1)} />
            <Metric label="Order every" value={`${fmt(e.cycleDays)} days`} />
            <Metric label="Total annual cost" value={money(e.totalCost)} accent />
            <Metric label="Ordering cost" value={money(e.orderingCost)} />
            <Metric label="Holding cost" value={money(e.holdingCostTotal)} />
            <Metric label="Average inventory" value={`${fmt(e.avgInventory)} units`} />
            <Metric label="At optimum" value="Ordering = Holding" note="The EOQ balance point" />
          </div>
          <button onClick={() => sendBridge('eoq-to-warehouse', { avgInventory: Math.round(e.avgInventory), eoqQty: Math.round(e.q) }, '#/warehouse', `EOQ avg inventory ${Math.round(e.avgInventory)} units → Warehouse capacity`)}
            className="rounded-full bg-aurora px-5 py-3 text-sm font-extrabold text-white shadow-glow transition hover:opacity-90">
            ⇄ Size the warehouse for this EOQ →
          </button>
          <Card>
            <h3 className="mb-4 font-display text-lg font-bold text-teal">Cost curve — total cost is lowest at EOQ</h3>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={curve}>
                <CartesianGrid stroke="#F1E2C4" />
                <XAxis dataKey="qty" tick={{ fontSize: 12 }} label={{ value: 'Order quantity', position: 'insideBottom', offset: -4, fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} tickFormatter={(v: number) => `$${fmt(v / 1000)}k`} />
                <Tooltip formatter={(v: any) => money(Number(v))} />
                <Legend />
                <Line type="monotone" dataKey="total" stroke="#0E3B39" strokeWidth={3} dot={false} name="Total" />
                <Line type="monotone" dataKey="ordering" stroke="#C96F4A" strokeWidth={2} dot={false} name="Ordering" />
                <Line type="monotone" dataKey="holding" stroke="#F2A93B" strokeWidth={2} dot={false} name="Holding" />
              </LineChart>
            </ResponsiveContainer>
          </Card>
        </div>
      )}

      {tab === 'safety' && (
        <div className="rise mt-6 space-y-6">
          <Card><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <NumField label="Daily demand" value={daily} set={setDaily} suffix="units/day" />
            <NumField label="Demand std dev" value={dStd} set={setDStd} suffix="units" />
            <NumField label="Lead time" value={lead} set={setLead} suffix="days" />
            <NumField label="Lead time std dev" value={leadStd} set={setLeadStd} step={0.5} suffix="days" />
            <label className="block sm:col-span-2">
              <span className="mb-1.5 block text-xs font-extrabold uppercase tracking-wide text-ink/50">Cycle service level — {service}%</span>
              <input type="range" min={80} max={99.5} step={0.5} value={service} onChange={(ev) => setService(parseFloat(ev.target.value))} className="w-full accent-amber" />
              <span className="text-xs font-semibold text-ink/40">95% is the common sweet spot; 99%+ buffer grows fast.</span>
            </label>
          </div></Card>
          <div className="grid gap-4 sm:grid-cols-3">
            <Metric label="Safety stock" value={`${fmt(ss.safetyStock)} units`} accent />
            <Metric label="Reorder point" value={`${fmt(ss.reorderPoint)} units`} accent />
            <Metric label="Z score" value={fmt(ss.z, 2)} />
          </div>
          <button onClick={() => sendBridge('safety-to-mrp', { safetyStock: Math.round(ss.safetyStock), reorderPoint: Math.round(ss.reorderPoint) }, '#/mrp', `Safety stock ${Math.round(ss.safetyStock)} units → MRP netting`)}
            className="rounded-full bg-aurora px-5 py-3 text-sm font-extrabold text-white shadow-glow transition hover:opacity-90">
            ⇄ Feed this safety stock into MRP →
          </button>
          <Card className="text-sm leading-relaxed">
            <strong className="text-teal">How to read it:</strong> when stock hits <strong>{fmt(ss.reorderPoint)} units</strong>, place the order.
            The <strong>{fmt(ss.safetyStock)} units</strong> of safety stock absorb demand + lead-time variability at {service}% service.
          </Card>
        </div>
      )}

      {tab === 'abc' && (
        <div className="rise mt-6 grid gap-6 lg:grid-cols-5">
          <Card className="lg:col-span-2">
            <h3 className="mb-2 font-display text-lg font-bold text-teal">Paste SKUs</h3>
            <p className="mb-3 text-xs text-ink/50">One per line: SKU, annual consumption value ($)</p>
            <textarea value={abcText} onChange={(ev) => setAbcText(ev.target.value)} rows={12}
              className="w-full rounded-2xl border border-sand bg-cream p-4 font-mono text-sm outline-none focus:border-amber" />
          </Card>
          <div className="overflow-hidden rounded-3xl border border-sand bg-white shadow-cozy lg:col-span-3">
            <table className="w-full text-sm">
              <thead><tr className="bg-teal text-left text-cream">
                <th className="px-5 py-3.5">SKU</th><th className="px-5 py-3.5">Value</th><th className="px-5 py-3.5">Share</th>
                <th className="px-5 py-3.5">Cumulative</th><th className="px-5 py-3.5">Class</th>
              </tr></thead>
              <tbody>
                {abc.map((r) => (
                  <tr key={r.sku} className="border-t border-sand/70">
                    <td className="px-5 py-3 font-bold text-teal">{r.sku}</td>
                    <td className="px-5 py-3">{money(r.value)}</td>
                    <td className="px-5 py-3">{fmt(r.share * 100, 1)}%</td>
                    <td className="px-5 py-3">{fmt(r.cumulative * 100, 1)}%</td>
                    <td className="px-5 py-3"><span className={`rounded-full px-3 py-1 text-xs font-extrabold ${r.cls === 'A' ? 'bg-amber text-teal-deep' : r.cls === 'B' ? 'bg-sand text-teal' : 'bg-cream text-ink/50'}`}>{r.cls}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="border-t border-sand bg-cream px-5 py-3.5 text-xs text-ink/55">Cutoffs used here: <strong>A = first 70%</strong> of cumulative value (tight control, frequent review) · <strong>B = next 20%</strong> (70–90%) · <strong>C = last 10%</strong> (90–100%, simple min/max rules).</p>
          </div>
        </div>
      )}

      {tab === 'abc' && (
        <Card className="mt-6">
          <h3 className="font-display text-lg font-bold text-teal">⇄ ABC → service-level policy</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            {([['A', 98, 'Never stock out — premium buffer'], ['B', 95, 'Balanced buffer'], ['C', 90, 'Lean — accept occasional gaps']] as const).map(([cls, level, note]) => (
              <button key={cls} onClick={() => { setService(level); setTab('safety'); }}
                className="rounded-2xl border border-sand bg-cream px-4 py-3 text-left transition hover:border-amber">
                <span className="font-display text-xl font-bold text-teal">Class {cls} → {level}%</span>
                <span className="block text-xs font-semibold text-ink/55">{note}. Click to size safety stock.</span>
              </button>
            ))}
          </div>
        </Card>
      )}
      {tab === 'health' && (
        <div className="rise mt-6 space-y-6">
          <Card><div className="grid gap-4 sm:grid-cols-2">
            <NumField label="Annual COGS" value={cogs} set={setCogs} step={10000} suffix="$/yr" />
            <NumField label="Average inventory value" value={avgInv} set={setAvgInv} step={10000} suffix="$" />
          </div></Card>
          <div className="grid gap-4 sm:grid-cols-3">
            <Metric label="Inventory turns" value={`${fmt(health.turns, 1)}×`} accent note="per year" />
            <Metric label="DIO" value={`${fmt(health.dio)} days`} accent note="days of stock held" />
            <Metric label="Weeks of cover" value={`${fmt(health.weeksOfCover, 1)} wks`} />
          </div>
          <Card>
            <h3 className="font-display text-lg font-bold text-teal">Where you stand</h3>
            <div className="mt-4 space-y-3 text-sm">
              {[['World-class (lean retail/FMCG)', 25], ['Strong (manufacturing)', 50], ['Median (cross-industry)', 55], ['Heavy (spares/projects)', 110]].map(([label, dio]) => (
                <div key={label as string} className="flex items-center gap-4">
                  <span className="w-64 shrink-0 font-semibold text-ink/65">{label}</span>
                  <Bar pct={((dio as number) / 120) * 100} color={health.dio <= (dio as number) ? 'bg-emerald-500' : 'bg-sand'} />
                  <span className="w-16 shrink-0 text-right font-bold text-teal">{dio} d</span>
                </div>
              ))}
              <p className="pt-1 text-xs font-semibold text-ink/45">Your DIO {fmt(health.dio)} days — every 10 days of DIO at this COGS ties up ≈ {money((cogs / 365) * 10)} of cash.</p>
            </div>
          </Card>
        </div>
      )}

      {tab === 'fill' && (
        <div className="rise mt-6 space-y-6">
          <Card><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <NumField label="Units demanded" value={demanded} set={setDemanded} suffix="units" />
            <NumField label="Units filled from stock" value={filled} set={setFilled} suffix="units" />
            <NumField label="Total orders" value={orders} set={setOrders} suffix="orders" />
            <NumField label="Orders OTIF" value={otifOrders} set={setOtifOrders} suffix="orders" />
          </div></Card>
          <div className="grid gap-4 sm:grid-cols-2">
            <Metric label="Fill rate" value={`${fmt(fillRate, 1)}%`} accent note={fillRate >= 97 ? 'World-class band (≥97%)' : fillRate >= 94 ? 'Solid — push toward 97%' : 'Below benchmark — review safety stock'} />
            <Metric label="OTIF" value={`${fmt(otif, 1)}%`} accent note={otif >= 95 ? 'World-class band (≥95%)' : otif >= 90 ? 'Near benchmark median' : 'Below benchmark — check exceptions'} />
          </div>
          <Card className="text-sm leading-relaxed">
            <strong className="text-teal">Fill rate ≠ OTIF.</strong> Fill rate measures units from stock; OTIF measures complete orders on the promised date.
            A 97% fill rate can still mean poor OTIF if the missing 3% touches many orders.
          </Card>
        </div>
      )}

      {tab === 'landed' && (
        <div className="rise mt-6 space-y-6">
          <Card><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <NumField label="Unit price (EXW/FOB)" value={lc.unitPrice} set={(n) => setLc({ ...lc, unitPrice: n })} step={0.5} suffix="$" />
            <NumField label="Quantity" value={lc.qty} set={(n) => setLc({ ...lc, qty: n })} suffix="units" />
            <NumField label="International freight" value={lc.freight} set={(n) => setLc({ ...lc, freight: n })} suffix="$" />
            <NumField label="Insurance" value={lc.insurancePct} set={(n) => setLc({ ...lc, insurancePct: n })} step={0.05} suffix="% of goods" />
            <NumField label="Import duty" value={lc.dutyPct} set={(n) => setLc({ ...lc, dutyPct: n })} step={0.5} suffix={`% of ${lc.dutyBase}`} />
            <label className="block">
              <span className="mb-1.5 block text-xs font-extrabold uppercase tracking-wide text-ink/50">Duty base (customs value)</span>
              <div className="flex gap-1.5 rounded-2xl border border-sand bg-cream p-1.5">
                {(['CIF', 'FOB'] as DutyBase[]).map((b) => (
                  <button key={b} type="button" onClick={() => setLc({ ...lc, dutyBase: b })}
                    className={`flex-1 rounded-xl px-3 py-2 text-sm font-extrabold transition ${lc.dutyBase === b ? 'bg-teal text-cream' : 'text-teal hover:bg-sand'}`}>
                    {b}
                  </button>
                ))}
              </div>
              <span className="mt-1 block text-xs font-semibold text-ink/40">
                {lc.dutyBase === 'CIF' ? 'Duty on goods + freight + insurance' : 'Duty on goods value only — freight/insurance excluded'}
              </span>
            </label>
            <NumField label="Clearance & brokerage" value={lc.clearance} set={(n) => setLc({ ...lc, clearance: n })} suffix="$" />
            <NumField label="Handling & delivery" value={lc.handling} set={(n) => setLc({ ...lc, handling: n })} suffix="$" />
          </div></Card>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Metric label="Landed cost / unit" value={money(landed.perUnit, 2)} accent />
            <Metric label="Total landed" value={money(landed.total)} accent />
            <Metric label={`${landed.dutyBase} duty base`} value={money(landed.dutyBaseValue)}
              note={landed.dutyBase === 'CIF' ? `CIF incl. freight + insurance` : `FOB goods only · CIF is ${money(landed.cif)}`} />
            <Metric label="Uplift over goods" value={`+${fmt(landed.upliftPct, 1)}%`} note="freight+duty+fees" />
          </div>
          <Card className="text-sm leading-relaxed">
            Goods {money(landed.goods)} + freight {money(lc.freight)} + insurance {money(landed.insurance)} = CIF {money(landed.cif)};
            duty {fmt(lc.dutyPct, 1)}% of {landed.dutyBase} ({money(landed.dutyBaseValue)}) = {money(landed.duty)};
            clearance + handling {money(lc.clearance + lc.handling)}.
            <strong className="text-teal"> Negotiate on landed cost, never on unit price alone.</strong>
          </Card>
        </div>
      )}
    </Page>
  );
}

// Each exception is linked to the shipment it puts at risk (EX-219 names
// SHP-88412 in its detail). Resolving one cuts that shipment's risk score
// and re-derives its board status + the KPI counts — see calc.ts.
const EXCEPTION_SHIPMENT: Record<string, string> = {
  'EX-221': 'SHP-88388', // safety-stock breach -> blank-sailing inbound
  'EX-220': 'SHP-88374', // supplier OTIF drop -> transshipment lane
  'EX-219': 'SHP-88412', // customs mismatch, named in the exception
  'EX-218': 'SHP-88391', // warehouse capacity -> delayed inbound wave
  'EX-217': 'SHP-88391', // forecast bias -> same delayed inbound
};
const LINKED_EXCEPTIONS = EXCEPTIONS.map((e) => ({ ...e, shipmentId: EXCEPTION_SHIPMENT[e.id] }));

export function ControlView() {
  const [resolved, setResolved] = useState<string[]>([]);
  const [filter, setFilter] = useState<'All' | 'At risk' | 'Delayed' | 'On track'>('All');
  const board = applyResolvedExceptions(SHIPMENTS, LINKED_EXCEPTIONS, resolved);
  const kpis = controlKpis(board, LINKED_EXCEPTIONS, resolved);
  const rows = board.filter((s) => filter === 'All' || s.status === filter);
  const filterCount = (f: typeof filter) => f === 'All' ? kpis.total
    : f === 'Delayed' ? kpis.delayed : f === 'At risk' ? kpis.atRisk : kpis.onTrack;
  const otif = 94.2;
  const R = 52; const C = 2 * Math.PI * R;

  return (
    <Page title="Control Tower" sub="One board for every shipment, exception and service risk across your network. Spot the problem before the customer does." badge="Sample network data">
      <div className="mt-6 grid gap-6 lg:grid-cols-4">
        <Card className="flex flex-col items-center justify-center">
          <div className="relative h-36 w-36">
            <svg viewBox="0 0 128 128" className="h-full w-full -rotate-90">
              <circle cx="64" cy="64" r={R} fill="none" stroke="#F7EAD2" strokeWidth="12" />
              <circle cx="64" cy="64" r={R} fill="none" stroke="#0E3B39" strokeWidth="12" strokeLinecap="round"
                strokeDasharray={C} strokeDashoffset={C * (1 - otif / 100)} />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-display text-3xl font-bold text-teal">{otif}%</span>
              <span className="text-[11px] font-extrabold uppercase tracking-wide text-ink/45">OTIF</span>
            </div>
          </div>
          <p className="mt-2 text-center text-xs font-semibold text-ink/50">Target 95% · 3,402 orders MTD</p>
        </Card>
        <div className="grid gap-4 sm:grid-cols-3 lg:col-span-3">
          <Metric label="Shipments in transit" value="128" note="across 14 lanes" />
          <Metric label="At risk / delayed (board)" value={`${kpis.atRiskOrDelayed} of ${kpis.total}`}
            note={`${fmt(kpis.atRiskOrDelayedPct)}% of board · ${kpis.delayed} delayed, ${kpis.atRisk} at risk, ${kpis.onTrack} on track`} accent />
          <Metric label="Value in transit" value="$6.8M" note="working capital on water" />
          <Metric label="Avg lead time" value="21.4 d" note="−1.8d vs last quarter" />
          <Metric label="Exceptions open" value={String(kpis.exceptionsOpen)}
            note={kpis.exceptionsResolved ? `${kpis.exceptionsResolved} resolved — board updated` : 'resolve from queue →'} accent />
          <Metric label="Perfect order rate" value="91.6%" note="target ≥90%" />
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        {(['All', 'At risk', 'Delayed', 'On track'] as const).map((f) => (
          <button key={f} onClick={() => setFilter(f)}
            className={`rounded-full px-4 py-2 text-sm font-bold transition ${filter === f ? 'bg-teal text-cream' : 'border border-sand bg-white text-teal hover:border-amber'}`}>{f} ({filterCount(f)})</button>
        ))}
      </div>

      <div className="mt-4 grid gap-6 lg:grid-cols-5">
        <div className="overflow-hidden rounded-3xl border border-sand bg-white shadow-cozy lg:col-span-3">
          <div className="border-b border-sand bg-cream px-6 py-4 font-display text-lg font-bold text-teal">Shipment risk board</div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-sm">
              <thead><tr className="text-left text-ink/45">
                <th className="px-6 py-3">Shipment</th><th className="px-6 py-3">Lane</th><th className="px-6 py-3">ETA</th>
                <th className="px-6 py-3">Value</th><th className="px-6 py-3">Risk</th><th className="px-6 py-3">Status</th>
              </tr></thead>
              <tbody>
                {rows.length === 0 && (
                  <tr className="border-t border-sand/70">
                    <td colSpan={6} className="px-6 py-6 text-center font-bold text-emerald-700">
                      No shipments {filter.toLowerCase()} — resolving exceptions moved them on.
                    </td>
                  </tr>
                )}
                {rows.map((s) => (
                  <tr key={s.id} className="border-t border-sand/70 align-top">
                    <td className="px-6 py-3.5"><span className="font-bold text-teal">{s.id}</span><span className="block text-xs text-ink/45">{s.mode}</span></td>
                    <td className="px-6 py-3.5 font-semibold">{s.lane}{s.issue !== '—' && <span className="block text-xs font-semibold text-clay">{s.issue}</span>}</td>
                    <td className="px-6 py-3.5">{s.eta}</td>
                    <td className="px-6 py-3.5">{s.value}</td>
                    <td className="px-6 py-3.5"><div className="w-24"><Bar pct={s.risk} color={s.risk > 70 ? 'bg-clay' : s.risk > 40 ? 'bg-amber' : 'bg-emerald-500'} /></div>
                      <span className="text-xs font-bold text-ink/50">{s.risk}/100</span></td>
                    <td className="px-6 py-3.5"><span className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-extrabold ${
                      s.status === 'Delayed' ? 'bg-clay/15 text-clay' : s.status === 'At risk' ? 'bg-amber/25 text-teal' : 'bg-emerald-100 text-emerald-700'}`}>{s.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <Card className="lg:col-span-2">
          <h3 className="font-display text-lg font-bold text-teal">Exception queue</h3>
          <p className="text-xs font-semibold text-ink/45">
            Work the queue — resolving cuts the linked shipment's risk (High −40, Medium −35, Low −20),
            re-derives its status (≥80 Delayed, ≥40 At risk, else On track) and moves the KPI counts.
          </p>
          <div className="mt-4 space-y-3">
            {LINKED_EXCEPTIONS.map((e) => {
              const done = resolved.includes(e.id);
              return (
                <div key={e.id} className={`rounded-2xl px-4 py-3.5 ${done ? 'bg-emerald-50 opacity-70' : 'bg-cream'}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex gap-2.5">
                      {done ? <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-600" />
                        : <AlertTriangle size={18} className={`mt-0.5 shrink-0 ${e.severity === 'High' ? 'text-clay' : 'text-amber'}`} />}
                      <div>
                        <div className={`text-sm font-bold text-teal ${done ? 'line-through' : ''}`}>{e.title}</div>
                        <div className="text-xs leading-relaxed text-ink/55">{e.detail}</div>
                        {e.shipmentId && (
                          <div className="mt-1 text-xs font-extrabold text-ink/45">
                            Linked: {e.shipmentId} · {board.find((s) => s.id === e.shipmentId)?.status}
                            {' '}(risk {board.find((s) => s.id === e.shipmentId)?.risk}/100)
                          </div>
                        )}
                      </div>
                    </div>
                    {!done && (
                      <button onClick={() => setResolved([...resolved, e.id])}
                        className="shrink-0 rounded-full bg-teal px-3.5 py-1.5 text-xs font-extrabold text-cream transition hover:bg-teal-soft">Resolve</button>
                    )}
                  </div>
                </div>
              );
            })}
            {resolved.length === EXCEPTIONS.length && (
              <p className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-700">Queue clear. Network healthy. 🎉</p>
            )}
          </div>
        </Card>
      </div>
      <SampleNote />
    </Page>
  );
}
