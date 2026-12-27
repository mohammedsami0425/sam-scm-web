import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Leaf, ShieldAlert, ThermometerSnowflake } from 'lucide-react';
import { Page, Card, NumField, Metric, Bar, SampleNote } from './ui';
import { fmt, money, forecastAccuracy, mrpNet } from './calc';
import { consumeBridge } from './bridge';

const pct = (n: number, d = 1) => `${fmt(n, d)}%`;

/* ---------------- Demand Planning ---------------- */
export function DemandView() {
  const [rows, setRows] = useState('Jan, 10200, 9800\nFeb, 10800, 11200\nMar, 11500, 10900\nApr, 12100, 12600\nMay, 11800, 11100\nJun, 12400, 12900');
  // Zero-actual periods stay in: their forecast is pure error in the WMAPE
  // numerator, denominator is Σactual. Dropping them flattered accuracy.
  const data = useMemo(() => rows.split('\n').map((l) => {
    const [m, a, f] = l.split(',').map((x) => x.trim());
    return { m, actual: parseFloat(a) || 0, forecast: parseFloat(f) || 0 };
  }).filter((r) => r.m), [rows]);
  const fc = forecastAccuracy(data);
  const { wmape, bias } = fc;
  const zeroNote = fc.zeroActualCount > 0
    ? ` · incl. ${fc.zeroActualCount} zero-actual period${fc.zeroActualCount > 1 ? 's' : ''} (forecast counted as error)`
    : '';
  return (
    <Page title="Demand Planning" sub="Forecast quality is a supply chain superpower. Measure accuracy and bias before they become excess stock or stockouts." badge="Forecast intelligence">
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Metric label="WMAPE" value={wmape === null ? 'n/a' : pct(wmape)}
          note={(wmape === null ? 'Undefined — Σactual is 0, no denominator' : wmape <= 15 ? 'World-class for SKU-family level' : wmape <= 25 ? 'Healthy — tighten the tail' : 'High — segment & cleanse history') + zeroNote} accent />
        <Metric label="Forecast bias" value={bias === null ? 'n/a' : `${bias >= 0 ? '+' : ''}${pct(bias)}`}
          note={bias === null ? 'Undefined — Σactual is 0' : Math.abs(bias) <= 3 ? 'Balanced — no systematic over/under' : bias > 0 ? 'Over-forecasting → excess inventory risk' : 'Under-forecasting → service risk'} />
        <Metric label="Accuracy (1 − WMAPE)" value={fc.accuracy === null ? 'n/a' : pct(fc.accuracy)}
          note={`${fc.periodCount} periods scored${zeroNote}. Track FVA: does human override beat the baseline?`} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <h3 className="font-display text-lg font-bold text-teal">Actual vs forecast</h3>
          <p className="mb-3 text-xs text-ink/50">One line per period: label, actual, forecast</p>
          <textarea rows={7} value={rows} onChange={(e) => setRows(e.target.value)}
            className="w-full rounded-2xl border border-sand bg-cream p-4 font-mono text-sm outline-none focus:border-aurora-violet" />
        </Card>
        <Card className="lg:col-span-3">
          <h3 className="mb-4 font-display text-lg font-bold text-teal">Period detail</h3>
          <div className="space-y-3">
            {data.map((r, i) => {
              // % error is undefined on a zero actual — show it, don't divide by it.
              const err = r.actual !== 0 ? ((r.forecast - r.actual) / r.actual) * 100 : null;
              return (
                <div key={`${r.m}-${i}`} className="flex items-center gap-4">
                  <span className="w-10 font-extrabold text-teal">{r.m}</span>
                  <div className="flex-1"><Bar pct={err === null ? (r.forecast !== 0 ? 100 : 0) : Math.abs(err) * 4} color={err === null || Math.abs(err) > 8 ? 'bg-clay' : 'bg-aurora'} /></div>
                  <span className="w-44 text-right text-sm font-bold text-ink/60">A {fmt(r.actual)} · F {fmt(r.forecast)}</span>
                  <span className={`w-28 text-right text-sm font-extrabold ${err === null || Math.abs(err) > 8 ? 'text-clay' : 'text-emerald-600'}`}>
                    {err === null ? 'zero actual' : `${err >= 0 ? '+' : ''}${pct(err)}`}
                  </span>
                </div>
              );
            })}
          </div>
          <p className="mt-5 text-sm leading-relaxed text-ink/65"><strong className="text-teal">Rule of thumb:</strong> fix bias first (it compounds into inventory), then chase accuracy. A forecast that is consistently +5% high quietly buys you a warehouse of regret.
            WMAPE = Σ|actual − forecast| ÷ Σactual — zero-actual periods count in the numerator (their forecast is error) but add nothing to the denominator.</p>
        </Card>
      </div>
      <SampleNote text="Sample series pre-loaded — paste your own actual/forecast to score it instantly." />
    </Page>
  );
}

/* ---------------- Supply & MRP ---------------- */
export function MrpView() {
  const [demand, setDemand] = useState(1000);
  const [onHand, setOnHand] = useState(240);
  const [openPo, setOpenPo] = useState(150);
  const [scheduled, setScheduled] = useState(100);
  const [safety, setSafety] = useState(120);
  const [lot, setLot] = useState(250);
  const [lead, setLead] = useState(14);
  const [bridgeNote, setBridgeNote] = useState('');
  useEffect(() => {
    const b = consumeBridge('safety-to-mrp');
    if (b?.safetyStock) {
      setSafety(Math.round(b.safetyStock));
      setBridgeNote(`Safety-stock bridge received: ${fmt(b.safetyStock)} units from Inventory Suite applied to MRP netting below.`);
    }
  }, []);
  const bom = [
    { part: 'Motor assembly', per: 1, stock: 180 },
    { part: 'Control board', per: 1, stock: 640 },
    { part: 'Housing shell', per: 2, stock: 900 },
    { part: 'Fastener kit', per: 4, stock: 5200 },
    { part: 'Sensor module', per: 2, stock: 1100 },
  ];
  const mrp = mrpNet({
    demand, safetyStock: safety, onHand,
    openPo, scheduledReceipts: scheduled, lotSize: lot,
  });
  const net = mrp.netRequirement;
  const planned = mrp.plannedOrder;
  return (
    <Page title="Supply & MRP" sub="Explode the bill of materials, net against stock, open POs and scheduled receipts, and see exactly what to order — and what will stop the line." badge="BOM explosion">
      {bridgeNote && <p className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-700">⇄ {bridgeNote}</p>}
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Metric label="Net requirement" value={`${fmt(net)} units`}
          note={`Demand + safety (${fmt(mrp.grossRequirement)}) − on hand, open PO & scheduled receipts (${fmt(mrp.available)})`} accent />
        <Metric label="Planned order (lot-sized)" value={`${fmt(planned)} units`} note={`Lots of ${fmt(lot)} · release ${lead} days before need`} />
        <Metric label="Projected stock after" value={`${fmt(mrp.projectedStock)} units`} note="On hand + inbound + planned − demand; target at/above safety" />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <h3 className="mb-4 font-display text-lg font-bold text-teal">Parent item inputs</h3>
          <div className="grid gap-4">
            <NumField label="Gross demand" value={demand} set={setDemand} suffix="units" />
            <NumField label="On hand" value={onHand} set={setOnHand} suffix="units" />
            <NumField label="Open purchase orders" value={openPo} set={setOpenPo} suffix="units inbound" />
            <NumField label="Scheduled receipts" value={scheduled} set={setScheduled} suffix="units due" />
            <NumField label="Safety stock" value={safety} set={setSafety} suffix="units" />
            <NumField label="Lot size" value={lot} set={setLot} suffix="units" />
            <NumField label="Lead time" value={lead} set={setLead} suffix="days" />
          </div>
          <p className="mt-4 text-xs leading-relaxed text-ink/55">
            Open POs and scheduled receipts already committed reduce the net requirement unit-for-unit —
            ordering them again is how excess stock is born. Count each inbound unit once: if a scheduled
            receipt is an open PO line, enter it in only one field.
          </p>
        </Card>
        <div className="glass overflow-hidden rounded-3xl shadow-cozy lg:col-span-3">
          <div className="bg-aurora-soft px-6 py-4 font-display text-lg font-bold text-teal">Component requirements for {fmt(planned)} parents</div>
          <table className="w-full text-sm">
            <thead><tr className="text-left text-ink/45"><th className="px-6 py-3">Component</th><th className="px-6 py-3">Per parent</th><th className="px-6 py-3">Gross need</th><th className="px-6 py-3">Stock</th><th className="px-6 py-3">To order</th></tr></thead>
            <tbody>
              {bom.map((b) => {
                const need = b.per * planned; const order = Math.max(0, need - b.stock);
                return (
                  <tr key={b.part} className="border-t border-sand/70">
                    <td className="px-6 py-3.5 font-bold text-teal">{b.part}</td>
                    <td className="px-6 py-3.5">{b.per}</td><td className="px-6 py-3.5">{fmt(need)}</td><td className="px-6 py-3.5">{fmt(b.stock)}</td>
                    <td className="px-6 py-3.5">{order > 0
                      ? <span className="rounded-full bg-clay/15 px-3 py-1 text-xs font-extrabold text-clay">Order {fmt(order)}</span>
                      : <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-extrabold text-emerald-700">Covered</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      <SampleNote text="Sample BOM — the explosion logic is live; swap in your structure in production." />
    </Page>
  );
}

/* ---------------- Production / OEE ---------------- */
export function ProductionView() {
  const [planned, setPlanned] = useState(450);
  const [stops, setStops] = useState(52);
  const [ideal, setIdeal] = useState(2.4);
  const [total, setTotal] = useState(842);
  const [good, setGood] = useState(801);
  const run = Math.max(0, planned - stops);
  const avail = planned ? (run / planned) * 100 : 0;
  const perf = run && ideal ? Math.min(100, (total / (run * ideal)) * 100) : 0;
  const qual = total ? (good / total) * 100 : 0;
  const oee = (avail * perf * qual) / 10000;
  const losses = [
    { label: 'Availability loss (stops & changeovers)', v: 100 - avail },
    { label: 'Performance loss (slow cycles, micro-stops)', v: (avail / 100) * (100 - perf) },
    { label: 'Quality loss (scrap & rework)', v: (avail * perf / 10000) * (100 - qual) },
  ].sort((a, b) => b.v - a.v);
  return (
    <Page title="Production / OEE" sub="Overall Equipment Effectiveness, decomposed. The biggest loss is your next kaizen — everything else is noise." badge="Shop-floor truth">
      <div className="mt-6 grid gap-4 sm:grid-cols-4">
        <Metric label="OEE" value={pct(oee)} note={oee >= 85 ? 'World-class territory' : oee >= 60 ? 'Typical — big headroom' : 'Losses are running the plant'} accent />
        <Metric label="Availability" value={pct(avail)} note={`${fmt(run)} of ${fmt(planned)} planned minutes`} />
        <Metric label="Performance" value={pct(perf)} note={`Ideal rate ${ideal} units/min`} />
        <Metric label="Quality" value={pct(qual)} note={`${fmt(good)} good of ${fmt(total)}`} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <h3 className="mb-4 font-display text-lg font-bold text-teal">Shift inputs</h3>
          <div className="grid gap-4">
            <NumField label="Planned production time" value={planned} set={setPlanned} suffix="min" />
            <NumField label="Unplanned stops" value={stops} set={setStops} suffix="min" />
            <NumField label="Ideal cycle rate" value={ideal} set={setIdeal} step={0.1} suffix="units/min" />
            <NumField label="Total units" value={total} set={setTotal} />
            <NumField label="Good units" value={good} set={setGood} />
          </div>
        </Card>
        <Card className="lg:col-span-3">
          <h3 className="mb-4 font-display text-lg font-bold text-teal">Loss waterfall — attack in this order</h3>
          <div className="space-y-4">
            {losses.map((l, i) => (
              <div key={l.label}>
                <div className="mb-1.5 flex justify-between text-sm"><span className="font-bold text-teal">{i + 1}. {l.label}</span><span className="font-extrabold text-clay">−{pct(l.v)} pts</span></div>
                <Bar pct={l.v * 2.4} color={i === 0 ? 'bg-clay' : 'bg-aurora'} />
              </div>
            ))}
          </div>
          <p className="mt-5 text-sm leading-relaxed text-ink/65">Recovering just half of the top loss lifts OEE to about <strong className="text-teal">{pct(oee + losses[0].v / 2)}</strong> — capacity you already own, without buying a machine.</p>
        </Card>
      </div>
    </Page>
  );
}

/* ---------------- Quality & CAPA ---------------- */
const CAPAS = [
  { id: 'CAPA-104', issue: 'Label misprint on export cartons', owner: 'Quality — Line 2', due: '2 days', sev: 'High' },
  { id: 'CAPA-101', issue: 'Torque drift on assembly cell 4', owner: 'Maintenance', due: '5 days', sev: 'Medium' },
  { id: 'CAPA-098', issue: 'Supplier CoA missing batch field', owner: 'SQE', due: 'Overdue', sev: 'High' },
  { id: 'CAPA-095', issue: 'Carton crush strength below spec', owner: 'Packaging Eng.', due: '9 days', sev: 'Low' },
];
export function QualityView() {
  const [defects, setDefects] = useState(37);
  const [units, setUnits] = useState(125000);
  const [opps, setOpps] = useState(6);
  const [done, setDone] = useState<string[]>([]);
  const ppm = units ? (defects / units) * 1e6 : 0;
  const dpmo = units && opps ? (defects / (units * opps)) * 1e6 : 0;
  const sigma = dpmo > 0 ? Math.max(0, Math.min(6, 0.8406 + Math.sqrt(29.37 - 2.221 * Math.log(dpmo)))) : 6;
  return (
    <Page title="Quality & CAPA" sub="Defect economics and corrective actions in one place — because a defect found by the customer costs 100× one found on the line." badge="Zero-defect drive">
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Metric label="Defect PPM" value={fmt(ppm)} note={ppm < 100 ? 'Excellent — customer-grade' : ppm < 1000 ? 'Watch the trend' : 'Containment required'} accent />
        <Metric label="DPMO" value={fmt(dpmo)} note={`${opps} defect opportunities per unit`} />
        <Metric label="Sigma level ≈" value={fmt(sigma, 2)} note="6σ ≈ 3.4 DPMO" />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <h3 className="mb-4 font-display text-lg font-bold text-teal">Inspection inputs</h3>
          <div className="grid gap-4">
            <NumField label="Defects found" value={defects} set={setDefects} />
            <NumField label="Units inspected" value={units} set={setUnits} />
            <NumField label="Opportunities / unit" value={opps} set={setOpps} />
          </div>
        </Card>
        <Card className="lg:col-span-3">
          <h3 className="font-display text-lg font-bold text-teal">CAPA board</h3>
          <p className="mb-4 text-xs font-semibold text-ink/45">{CAPAS.length - done.length} open · close actions, not just findings.</p>
          <div className="space-y-3">
            {CAPAS.map((c) => {
              const closed = done.includes(c.id);
              return (
                <div key={c.id} className={`flex items-center gap-3 rounded-2xl px-4 py-3.5 ${closed ? 'bg-emerald-50 opacity-70' : 'bg-cream'}`}>
                  {closed ? <CheckCircle2 size={18} className="shrink-0 text-emerald-600" /> : <AlertTriangle size={18} className={`shrink-0 ${c.sev === 'High' ? 'text-clay' : 'text-amber'}`} />}
                  <div className="min-w-0 flex-1">
                    <div className={`text-sm font-bold text-teal ${closed ? 'line-through' : ''}`}>{c.id} — {c.issue}</div>
                    <div className="text-xs text-ink/55">{c.owner} · due {c.due} · {c.sev} severity</div>
                  </div>
                  {!closed && <button onClick={() => setDone([...done, c.id])} className="shrink-0 rounded-full bg-aurora px-3.5 py-1.5 text-xs font-extrabold text-white">Close</button>}
                </div>
              );
            })}
          </div>
        </Card>
      </div>
      <SampleNote text="Sample CAPA register — connect your QMS for live actions." />
    </Page>
  );
}

/* ---------------- Maintenance ---------------- */
export function MaintenanceView() {
  const [hours, setHours] = useState(720);
  const [failures, setFailures] = useState(6);
  const [repair, setRepair] = useState(9.5);
  const mtbf = failures ? hours / failures : 0;
  const mttr = failures ? repair / failures : 0;
  const avail = mtbf + mttr ? (mtbf / (mtbf + mttr)) * 100 : 0;
  const spares = [
    { part: 'Servo drive', crit: 'Critical', lead: '21 days', stock: 1 },
    { part: 'PLC I/O module', crit: 'Critical', lead: '14 days', stock: 2 },
    { part: 'Bearing set', crit: 'Essential', lead: '5 days', stock: 6 },
    { part: 'Proximity sensor', crit: 'Desirable', lead: '3 days', stock: 12 },
  ];
  return (
    <Page title="Maintenance & Reliability" sub="MTBF, MTTR and the spares that decide whether a breakdown is an hour or a week." badge="Reliability">
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Metric label="MTBF" value={`${fmt(mtbf)} h`} note="Mean time between failures" accent />
        <Metric label="MTTR" value={`${fmt(mttr, 1)} h`} note="Mean time to repair" />
        <Metric label="Inherent availability" value={pct(avail, 2)} note="MTBF ÷ (MTBF + MTTR)" />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <h3 className="mb-4 font-display text-lg font-bold text-teal">Period inputs</h3>
          <div className="grid gap-4">
            <NumField label="Operating hours" value={hours} set={setHours} suffix="h" />
            <NumField label="Failures" value={failures} set={setFailures} />
            <NumField label="Total repair time" value={repair} set={setRepair} step={0.5} suffix="h" />
          </div>
          <p className="mt-4 text-sm leading-relaxed text-ink/65">Cutting MTTR in half (spares + diagnostics ready) lifts availability to <strong className="text-teal">{pct((mtbf / (mtbf + mttr / 2)) * 100, 2)}</strong> — often cheaper than chasing MTBF.</p>
        </Card>
        <Card className="lg:col-span-3">
          <h3 className="mb-4 font-display text-lg font-bold text-teal">Spares criticality (VED)</h3>
          <div className="space-y-3">
            {spares.map((s) => (
              <div key={s.part} className="flex items-center gap-4 rounded-2xl bg-cream px-4 py-3.5">
                <span className={`rounded-full px-3 py-1 text-xs font-extrabold ${s.crit === 'Critical' ? 'bg-clay/15 text-clay' : s.crit === 'Essential' ? 'bg-amber/25 text-teal' : 'bg-emerald-100 text-emerald-700'}`}>{s.crit}</span>
                <span className="flex-1 font-bold text-teal">{s.part}</span>
                <span className="text-sm font-semibold text-ink/55">Lead {s.lead}</span>
                <span className="text-sm font-extrabold text-teal">Stock {s.stock}</span>
              </div>
            ))}
          </div>
          <p className="mt-4 text-sm text-ink/65">Critical + long-lead = insurance stock. The premium is tiny next to one stopped line.</p>
        </Card>
      </div>
      <SampleNote text="Sample asset register — connect your CMMS for live work orders." />
    </Page>
  );
}

/* ---------------- Returns & Reverse ---------------- */
export function ReturnsView() {
  const [orders, setOrders] = useState(48000);
  const [rate, setRate] = useState(8.5);
  const [aov, setAov] = useState(64);
  const [recovery, setRecovery] = useState(55);
  const [handle, setHandle] = useState(7.5);
  const returns = orders * rate / 100;
  const refund = returns * aov;
  const recovered = refund * recovery / 100;
  const netCost = refund - recovered + returns * handle;
  const triage = [
    { lane: 'Resell as new', share: 42, note: 'Unopened, full margin recovery' },
    { lane: 'Open-box / refurbish', share: 31, note: 'Test, clean, discount 20–35%' },
    { lane: 'Parts harvest', share: 14, note: 'Feed service & spares demand' },
    { lane: 'Recycle / dispose', share: 13, note: 'Last resort — cost + carbon' },
  ];
  return (
    <Page title="Returns & Reverse Logistics" sub="Returns are a profit pool in disguise. Triage fast, recover value, and feed root causes back to quality." badge="Reverse flow">
      <div className="mt-6 grid gap-4 sm:grid-cols-4">
        <Metric label="Returns / period" value={fmt(returns)} note={`${rate}% of ${fmt(orders)} orders`} accent />
        <Metric label="Refund exposure" value={money(refund)} note={`AOV ${money(aov)}`} />
        <Metric label="Value recovered" value={money(recovered)} note={`${recovery}% recovery rate`} />
        <Metric label="Net returns cost" value={money(netCost)} note={`Incl. ${money(handle)}/unit handling`} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <h3 className="mb-4 font-display text-lg font-bold text-teal">Volume inputs</h3>
          <div className="grid gap-4">
            <NumField label="Orders" value={orders} set={setOrders} />
            <NumField label="Return rate" value={rate} set={setRate} step={0.1} suffix="%" />
            <NumField label="Average order value" value={aov} set={setAov} suffix="$" />
            <NumField label="Recovery rate" value={recovery} set={setRecovery} suffix="%" />
            <NumField label="Handling cost / return" value={handle} set={setHandle} step={0.5} suffix="$" />
          </div>
        </Card>
        <Card className="lg:col-span-3">
          <h3 className="mb-4 font-display text-lg font-bold text-teal">RMA triage lanes</h3>
          <div className="space-y-4">
            {triage.map((t) => (
              <div key={t.lane}>
                <div className="mb-1.5 flex justify-between text-sm"><span className="font-bold text-teal">{t.lane}</span><span className="font-semibold text-ink/50">{t.note} · <strong className="text-teal">{t.share}%</strong></span></div>
                <Bar pct={t.share} color="bg-aurora" />
              </div>
            ))}
          </div>
          <p className="mt-5 text-sm leading-relaxed text-ink/65">Every 5 pts of recovery rate here is worth <strong className="text-teal">{money(refund * 0.05)}</strong> per period. Speed of triage is the lever — value decays daily in the returns cage.</p>
        </Card>
      </div>
      <SampleNote text="Sample triage mix — connect your RMA system for live lanes." />
    </Page>
  );
}

/* ---------------- Sustainability ---------------- */
export function SustainabilityView() {
  const [freight, setFreight] = useState(1250);
  const [energy, setEnergy] = useState(840);
  const [packaging, setPackaging] = useState(310);
  const [waste, setWaste] = useState(96);
  const [travel, setTravel] = useState(58);
  const cats = [
    { label: 'Cat 4/9 — Transportation & distribution', v: freight },
    { label: 'Cat 3 — Fuel & energy related', v: energy },
    { label: 'Cat 1 — Purchased goods (packaging)', v: packaging },
    { label: 'Cat 5 — Waste generated', v: waste },
    { label: 'Cat 6 — Business travel', v: travel },
  ].sort((a, b) => b.v - a.v);
  const total = cats.reduce((s, c) => s + c.v, 0);
  return (
    <Page title="Sustainability — Scope 3" sub="Carbon is the new cost line. See which Scope 3 categories dominate and where a tonne is cheapest to remove." badge="CO₂e intelligence">
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Metric label="Total footprint" value={`${fmt(total)} t CO₂e`} note="Selected Scope 3 categories / year" accent />
        <Metric label="Largest category" value={`${fmt((cats[0].v / total) * 100)}%`} note={cats[0].label} />
        <Metric label="Offset cost @ $30/t" value={money(total * 30)} note="Reduction beats offsetting — usually cheaper too" />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <h3 className="mb-4 font-display text-lg font-bold text-teal">Annual emissions by category</h3>
          <div className="grid gap-4">
            <NumField label="Transportation" value={freight} set={setFreight} suffix="t CO₂e" />
            <NumField label="Fuel & energy" value={energy} set={setEnergy} suffix="t CO₂e" />
            <NumField label="Packaging / purchased" value={packaging} set={setPackaging} suffix="t CO₂e" />
            <NumField label="Waste" value={waste} set={setWaste} suffix="t CO₂e" />
            <NumField label="Business travel" value={travel} set={setTravel} suffix="t CO₂e" />
          </div>
        </Card>
        <Card className="lg:col-span-3">
          <h3 className="mb-4 flex items-center gap-2 font-display text-lg font-bold text-teal"><Leaf size={19} className="text-emerald-500" /> Where the carbon lives</h3>
          <div className="space-y-4">
            {cats.map((c) => (
              <div key={c.label}>
                <div className="mb-1.5 flex justify-between text-sm"><span className="font-bold text-teal">{c.label}</span><span className="font-extrabold text-ink/60">{fmt(c.v)} t · {pct((c.v / total) * 100)}</span></div>
                <Bar pct={(c.v / total) * 100} color="bg-gradient-to-r from-emerald-400 to-aurora-teal" />
              </div>
            ))}
          </div>
          <p className="mt-5 text-sm leading-relaxed text-ink/65">Mode shift air→ocean on 10% of freight typically cuts transport emissions by roughly a third of that slice — model it in Logistics &amp; Trade, report it here.</p>
        </Card>
      </div>
      <SampleNote text="Illustrative emission totals — production connects carrier & energy feeds with GHG Protocol factors." />
    </Page>
  );
}

/* ---------------- Risk & Resilience ---------------- */
const SUPPLIERS = [
  { name: 'Apex Semiconductors', country: 'Taiwan', spend: 18, geo: 5, fin: 2, single: 5, lead: 4 },
  { name: 'NordPack Films', country: 'Germany', spend: 7, geo: 2, fin: 2, single: 2, lead: 2 },
  { name: 'Andes Lithium Co', country: 'Chile', spend: 11, geo: 4, fin: 3, single: 4, lead: 5 },
  { name: 'Delta Castings', country: 'India', spend: 5, geo: 3, fin: 4, single: 2, lead: 3 },
  { name: 'Baltic Timber', country: 'Latvia', spend: 3, geo: 4, fin: 3, single: 3, lead: 3 },
  { name: 'Pacific Resins', country: 'Singapore', spend: 9, geo: 3, fin: 1, single: 3, lead: 4 },
];
export function RiskView() {
  const [threshold, setThreshold] = useState(3.4);
  const scored = SUPPLIERS.map((s) => ({ ...s, score: (s.geo + s.fin + s.single + s.lead) / 4 })).sort((a, b) => b.score - a.score);
  const atRiskSpend = scored.filter((s) => s.score >= threshold).reduce((sum, s) => sum + s.spend, 0);
  const totalSpend = scored.reduce((sum, s) => sum + s.spend, 0);
  const cell = (v: number) => v >= 4 ? 'bg-clay text-white' : v === 3 ? 'bg-amber/70 text-teal-deep' : 'bg-emerald-100 text-emerald-700';
  return (
    <Page title="Risk & Resilience" sub="Disruptions are a when, not an if. Map supplier risk before the market does it for you." badge="Resilience radar">
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Metric label="Spend at elevated risk" value={`$${atRiskSpend}M`} note={`${pct((atRiskSpend / totalSpend) * 100, 0)} of mapped spend ≥ ${threshold} risk`} accent />
        <Metric label="Highest-risk supplier" value={scored[0].name.split(' ')[0]} note={`${scored[0].name} · ${scored[0].country} · score ${fmt(scored[0].score, 1)}/5`} />
        <Metric label="Single-source exposure" value={`${scored.filter((s) => s.single >= 4).length} suppliers`} note="Dual-source or buffer these first" />
      </div>
      <Card className="mt-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h3 className="flex items-center gap-2 font-display text-lg font-bold text-teal"><ShieldAlert size={19} className="text-clay" /> Supplier risk heatmap (1 low — 5 high)</h3>
          <label className="flex items-center gap-3 text-sm font-bold text-ink/60">Alert threshold {fmt(threshold, 1)}
            <input type="range" min={2} max={4.5} step={0.1} value={threshold} onChange={(e) => setThreshold(parseFloat(e.target.value))} className="w-36 accent-[#7C5CFF]" />
          </label>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead><tr className="text-left text-ink/45"><th className="py-2 pr-4">Supplier</th><th className="px-3 py-2">Spend</th><th className="px-3 py-2">Geopolitical</th><th className="px-3 py-2">Financial</th><th className="px-3 py-2">Single-source</th><th className="px-3 py-2">Lead time</th><th className="px-3 py-2">Score</th></tr></thead>
            <tbody>
              {scored.map((s) => (
                <tr key={s.name} className="border-t border-sand/70">
                  <td className="py-3 pr-4"><span className="font-bold text-teal">{s.name}</span><span className="block text-xs text-ink/45">{s.country}</span></td>
                  <td className="px-3 py-3 font-bold">${s.spend}M</td>
                  {[s.geo, s.fin, s.single, s.lead].map((v, i) => (
                    <td key={i} className="px-3 py-3"><span className={`inline-flex h-8 w-8 items-center justify-center rounded-xl text-sm font-extrabold ${cell(v)}`}>{v}</span></td>
                  ))}
                  <td className="px-3 py-3"><span className={`rounded-full px-3 py-1 text-xs font-extrabold ${s.score >= threshold ? 'bg-clay/15 text-clay' : 'bg-emerald-100 text-emerald-700'}`}>{fmt(s.score, 1)}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-4 text-sm leading-relaxed text-ink/65"><strong className="text-teal">Playbook:</strong> dual-source the reds, buffer the long-leads, and pre-qualify alternates while you still have leverage — not during the crisis.</p>
      </Card>
      <SampleNote text="Sample supplier panel — production scores from news, financial and logistics signals." />
    </Page>
  );
}

/* ---------------- Finance ---------------- */
export function FinanceView() {
  const [dio, setDio] = useState(48);
  const [dso, setDso] = useState(41);
  const [dpo, setDpo] = useState(56);
  const [revenue, setRevenue] = useState(120);
  const [cogsPct, setCogsPct] = useState(68);
  const c2c = dio + dso - dpo;
  const dailyCogs = (revenue * 1e6 * cogsPct / 100) / 365;
  const dailyRev = (revenue * 1e6) / 365;
  const wc = dio * dailyCogs + dso * dailyRev - dpo * dailyCogs;
  return (
    <Page title="Supply Chain Finance" sub="Cash-to-cash is where operations meets the balance sheet. Every day you shave is cash released — no sales required." badge="Working capital">
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Metric label="Cash-to-cash cycle" value={`${fmt(c2c)} days`} note={`DIO ${dio} + DSO ${dso} − DPO ${dpo}`} accent />
        <Metric label="Working capital locked" value={money(wc)} note={`On ${money(revenue * 1e6)} revenue`} />
        <Metric label="Value of 1 day" value={money(dailyCogs)} note="Per DIO/DPO day at current COGS" />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <h3 className="mb-4 font-display text-lg font-bold text-teal">Cycle inputs</h3>
          <div className="grid gap-4">
            <NumField label="DIO — inventory days" value={dio} set={setDio} suffix="days" />
            <NumField label="DSO — receivable days" value={dso} set={setDso} suffix="days" />
            <NumField label="DPO — payable days" value={dpo} set={setDpo} suffix="days" />
            <NumField label="Annual revenue" value={revenue} set={setRevenue} suffix="$M" />
            <NumField label="COGS % of revenue" value={cogsPct} set={setCogsPct} suffix="%" />
          </div>
        </Card>
        <Card className="lg:col-span-3">
          <h3 className="mb-4 font-display text-lg font-bold text-teal">Where the cash sleeps</h3>
          {[
            { label: `Inventory (${dio} days)`, v: dio * dailyCogs, color: 'bg-aurora' },
            { label: `Receivables (${dso} days)`, v: dso * dailyRev, color: 'bg-aurora-violet' },
            { label: `Payables offset (−${dpo} days)`, v: dpo * dailyCogs, color: 'bg-emerald-400' },
          ].map((r) => (
            <div key={r.label} className="mb-4">
              <div className="mb-1.5 flex justify-between text-sm"><span className="font-bold text-teal">{r.label}</span><span className="font-extrabold text-ink/60">{money(r.v)}</span></div>
              <Bar pct={(r.v / Math.max(dio * dailyCogs, dso * dailyRev, dpo * dailyCogs)) * 100} color={r.color} />
            </div>
          ))}
          <p className="mt-2 text-sm leading-relaxed text-ink/65">A 10-day DIO improvement frees about <strong className="text-teal">{money(dailyCogs * 10)}</strong>. That is the CFO's favourite kind of project: no capex, pure release.</p>
        </Card>
      </div>
    </Page>
  );
}

/* ---------------- Master Data ---------------- */
export function MasterDataView() {
  const [complete, setComplete] = useState(86);
  const [accurate, setAccurate] = useState(92);
  const [dupes, setDupes] = useState(4.5);
  const [stale, setStale] = useState(11);
  const score = Math.max(0, Math.min(100, complete * 0.35 + accurate * 0.4 + (100 - dupes * 4) * 0.15 + (100 - stale * 2) * 0.1));
  const fields = [
    { label: 'Lead times missing / defaulted', v: 18 }, { label: 'MOQ & pack size absent', v: 14 },
    { label: 'Weights & dimensions blank', v: 22 }, { label: 'Supplier bank details unverified', v: 6 },
    { label: 'HS codes unmapped', v: 9 },
  ];
  return (
    <Page title="Master Data Health" sub="Every algorithm is only as good as its master data. Garbage lead times in, expedited freight out." badge="Golden record">
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Metric label="Data quality score" value={`${fmt(score, 0)} / 100`} note={score >= 85 ? 'Planning-grade' : score >= 70 ? 'Usable — fix the worst fields' : 'Danger: MRP output is fiction'} accent />
        <Metric label="Duplicate records" value={pct(dupes)} note="Duplicates split demand and inflate stock" />
        <Metric label="Stale records (>12 mo)" value={pct(stale, 0)} note="Candidates for archive or revalidation" />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <h3 className="mb-4 font-display text-lg font-bold text-teal">Quality dimensions</h3>
          <div className="grid gap-4">
            <NumField label="Completeness" value={complete} set={setComplete} suffix="%" />
            <NumField label="Accuracy" value={accurate} set={setAccurate} suffix="%" />
            <NumField label="Duplicates" value={dupes} set={setDupes} step={0.5} suffix="%" />
            <NumField label="Stale records" value={stale} set={setStale} suffix="%" />
          </div>
        </Card>
        <Card className="lg:col-span-3">
          <h3 className="mb-4 font-display text-lg font-bold text-teal">Field-level gaps (% of SKUs)</h3>
          <div className="space-y-4">
            {fields.map((f) => (
              <div key={f.label}>
                <div className="mb-1.5 flex justify-between text-sm"><span className="font-bold text-teal">{f.label}</span><span className="font-extrabold text-clay">{f.v}%</span></div>
                <Bar pct={f.v * 3} color={f.v > 15 ? 'bg-clay' : 'bg-aurora'} />
              </div>
            ))}
          </div>
          <p className="mt-5 text-sm leading-relaxed text-ink/65">Fix weights/dimensions and lead times first — they silently corrupt freight cost, safety stock and every promise date you make.</p>
        </Card>
      </div>
      <SampleNote text="Sample audit profile — production profiles your ERP item/supplier masters directly." />
    </Page>
  );
}

/* ---------------- Network Design ---------------- */
export function NetworkView() {
  const [wCost, setWCost] = useState(35);
  const [wService, setWService] = useState(40);
  const [wRisk, setWRisk] = useState(25);
  const sites = [
    { name: 'Rotterdam, NL', cost: 62, service: 94, risk: 88, note: 'Port + EU core reach' },
    { name: 'Łódź, PL', cost: 84, service: 86, risk: 76, note: 'Central, lower operating cost' },
    { name: 'Valencia, ES', cost: 78, service: 74, risk: 82, note: 'Med gateway, south coverage' },
    { name: 'Memphis, US', cost: 70, service: 90, risk: 80, note: 'US parcel gravity center' },
    { name: 'Hyderabad, IN', cost: 92, service: 68, risk: 64, note: 'Cost leader, export hub' },
  ];
  const sum = wCost + wService + wRisk || 1;
  const ranked = sites.map((s) => ({ ...s, total: (s.cost * wCost + s.service * wService + s.risk * wRisk) / sum })).sort((a, b) => b.total - a.total);
  const slider = (label: string, v: number, set: (n: number) => void) => (
    <div>
      <span className="mb-1.5 flex justify-between text-xs font-extrabold uppercase tracking-wide text-ink/50">{label}<span className="text-teal">{Math.round((v / sum) * 100)}%</span></span>
      <input type="range" min={0} max={80} value={v} onChange={(e) => set(parseFloat(e.target.value))} className="w-full accent-[#7C5CFF]" />
    </div>
  );
  return (
    <Page title="Network Design" sub="Where you put the boxes decides cost and service for a decade. Score candidate DCs on what your strategy actually values." badge="Footprint strategy">
      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <h3 className="mb-4 font-display text-lg font-bold text-teal">Weight your strategy</h3>
          <div className="grid gap-5">
            {slider('Cost efficiency', wCost, setWCost)}
            {slider('Service / reach', wService, setWService)}
            {slider('Risk & resilience', wRisk, setWRisk)}
          </div>
          <p className="mt-5 text-sm leading-relaxed text-ink/65">Drag the weights — the ranking re-sorts live. The right answer depends on whether you are buying cost, speed or safety.</p>
        </Card>
        <Card className="lg:col-span-3">
          <h3 className="mb-4 font-display text-lg font-bold text-teal">Candidate ranking</h3>
          <div className="space-y-3">
            {ranked.map((s, i) => (
              <div key={s.name} className={`flex items-center gap-4 rounded-2xl px-4 py-3.5 ${i === 0 ? 'bg-aurora-soft ring-1 ring-aurora-violet/40' : 'bg-cream'}`}>
                <span className="font-display text-xl font-bold text-teal">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-teal">{s.name} {i === 0 && <span className="ml-1 rounded-full bg-aurora px-2.5 py-0.5 text-[11px] font-extrabold text-white">BEST FIT</span>}</div>
                  <div className="text-xs text-ink/55">{s.note} · Cost {s.cost} · Service {s.service} · Resilience {s.risk}</div>
                </div>
                <div className="w-28"><Bar pct={s.total} color="bg-aurora" /></div>
                <span className="font-display text-lg font-bold text-teal">{fmt(s.total, 1)}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
      <SampleNote text="Sample candidate scores — production models demand gravity, lanes and tariffs." />
    </Page>
  );
}

/* ---------------- Cold Chain ---------------- */
export function ColdChainView() {
  const [low, setLow] = useState(2);
  const [high, setHigh] = useState(8);
  const [peak, setPeak] = useState(11.4);
  const [hours, setHours] = useState(3.5);
  const [budget, setBudget] = useState(72);
  const excursion = Math.max(0, peak - high);
  const used = budget ? (hours / budget) * 100 : 0;
  const verdict = excursion === 0 ? { t: 'IN SPEC', c: 'text-emerald-600', d: 'No excursion. Release with confidence.' }
    : used <= 25 ? { t: 'MINOR EXCURSION', c: 'text-amber', d: 'Within stability budget. QA review, likely release.' }
    : used <= 60 ? { t: 'MAJOR EXCURSION', c: 'text-clay', d: 'Quarantine. Stability assessment required before release.' }
    : { t: 'BUDGET EXHAUSTED', c: 'text-clay', d: 'Do not release without QA disposition — reject or stability-test.' };
  return (
    <Page title="Cold Chain Guardian" sub="Temperature excursions, judged against the stability budget — not gut feel. For pharma, food and everything that melts." badge="2–8°C integrity">
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Metric label="Verdict" value={verdict.t} note={verdict.d} accent />
        <Metric label="Excursion magnitude" value={`+${fmt(excursion, 1)}°C`} note={`Peak ${peak}°C vs limit ${high}°C`} />
        <Metric label="Stability budget used" value={pct(used)} note={`${hours} h of ${budget} h allowed out-of-range`} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <h3 className="mb-4 flex items-center gap-2 font-display text-lg font-bold text-teal"><ThermometerSnowflake size={19} className="text-aurora-blue" /> Shipment profile</h3>
          <div className="grid gap-4">
            <NumField label="Range low" value={low} set={setLow} step={0.5} suffix="°C" />
            <NumField label="Range high" value={high} set={setHigh} step={0.5} suffix="°C" />
            <NumField label="Peak temperature" value={peak} set={setPeak} step={0.1} suffix="°C" />
            <NumField label="Hours out of range" value={hours} set={setHours} step={0.5} suffix="h" />
            <NumField label="Stability budget" value={budget} set={setBudget} suffix="h" />
          </div>
        </Card>
        <Card className="lg:col-span-3">
          <h3 className="mb-4 font-display text-lg font-bold text-teal">Disposition ladder</h3>
          {[
            ['≤25% budget', 'QA review → release', 'bg-emerald-400'],
            ['25–60% budget', 'Quarantine → stability assessment', 'bg-amber'],
            ['>60% budget', 'Reject / stability-test before any release', 'bg-clay'],
          ].map(([r, a, c]) => (
            <div key={r} className="mb-3 flex items-center gap-4 rounded-2xl bg-cream px-4 py-3.5">
              <span className={`h-3 w-3 shrink-0 rounded-full ${c}`} />
              <span className="w-32 font-extrabold text-teal">{r}</span>
              <span className="text-sm font-semibold text-ink/65">{a}</span>
            </div>
          ))}
          <div className="mt-5">
            <div className="mb-1.5 flex justify-between text-sm"><span className="font-bold text-teal">Budget consumption</span><span className={`font-extrabold ${verdict.c}`}>{pct(used)}</span></div>
            <Bar pct={used} color={used > 60 ? 'bg-clay' : used > 25 ? 'bg-amber' : 'bg-emerald-400'} />
          </div>
          <p className="mt-4 text-sm leading-relaxed text-ink/65">Mean kinetic temperature and product-specific stability data govern final disposition — this checker is the fast first triage.</p>
        </Card>
      </div>
      <SampleNote text="Sample logger profile — production ingests IoT logger streams per shipment." />
    </Page>
  );
}
