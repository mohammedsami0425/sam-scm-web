import { useEffect, useMemo, useState } from 'react';
import Papa from 'papaparse';
import {
  Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import {
  Bomb, ClipboardCopy, Dices, Presentation, ShieldCheck, Sparkles, Trash2,
} from 'lucide-react';
import { fmt, money } from './calc';
import {
  CHAOS_EVENTS, INDUSTRY_PRESETS, abcXyz, bullwhip, chaosImpact, clearAudit,
  compareScenarios, dataQualityScan, decodeScenario, encodeScenario, fva,
  logAudit, quantityDiscountEoq, readAudit, roiTicker, tariffImpact,
  type AuditEntry, type ScenarioInput,
} from './shock';
import { Card, Metric, NumField, Page, SampleNote, Tabs } from './ui';

/* War Room — the shock upgrades in one place. Every tool is functional
 * client-side maths on inputs you control; sample data is labelled. */

type Tab = 'chaos' | 'compare' | 'matrix' | 'trade' | 'bullwhip' | 'trust';

const baseScenario = (name: string): ScenarioInput => ({
  name, demand: 12000, orderCost: 180, holdingCost: 4.2, dailyDemand: 34,
  demandStd: 9, leadTime: 14, leadTimeStd: 3, serviceLevel: 0.95,
  unitCost: 42, freightPerUnit: 2.1, dutyPct: 6.5,
});

function Slider({ label, value, set, min, max, step = 1, suffix = '' }: {
  label: string; value: number; set: (n: number) => void;
  min: number; max: number; step?: number; suffix?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-extrabold uppercase tracking-wide text-ink/50">
        {label} — {fmt(value, step < 1 ? 2 : 0)}{suffix}
      </span>
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => set(parseFloat(e.target.value))} className="w-full accent-amber" />
    </label>
  );
}

export function WarRoomView() {
  const [tab, setTab] = useState<Tab>('chaos');

  /* Chaos Monkey */
  const [eventId, setEventId] = useState(CHAOS_EVENTS[0].id);
  const [chaosIn, setChaosIn] = useState({ dailyDemand: 100, demandStd: 25, leadTime: 14, leadTimeStd: 3, serviceLevel: 95, unitCost: 42 });
  const event = CHAOS_EVENTS.find((e) => e.id === eventId) ?? CHAOS_EVENTS[0];
  const impact = useMemo(() => chaosImpact({ ...chaosIn, serviceLevel: chaosIn.serviceLevel / 100, event }), [chaosIn, event]);
  function unleashChaos() {
    const next = CHAOS_EVENTS[Math.floor(Math.random() * CHAOS_EVENTS.length)];
    setEventId(next.id);
    logAudit('Chaos Monkey', next.title);
  }

  /* Comparator + presets + share + boardroom */
  const [scenarios, setScenarios] = useState<ScenarioInput[]>([
    baseScenario('A · Current'),
    { ...baseScenario('B · Nearshore'), leadTime: 6, leadTimeStd: 1.5, freightPerUnit: 3.4, dutyPct: 0, unitCost: 46 },
    { ...baseScenario('C · Offshore bulk'), leadTime: 38, leadTimeStd: 10, freightPerUnit: 1.2, dutyPct: 12, unitCost: 36, orderCost: 420 },
  ]);
  const compared = useMemo(() => compareScenarios(scenarios), [scenarios]);
  const [boardroom, setBoardroom] = useState(false);
  const [shareLink, setShareLink] = useState('');
  const [presetNote, setPresetNote] = useState('');

  useEffect(() => {
    const code = window.location.hash.split('?s=')[1];
    if (!code) return;
    const decoded = decodeScenario(decodeURIComponent(code));
    if (decoded && typeof decoded.demand === 'number') {
      setScenarios((prev) => prev.map((s, i) => (i === 0 ? { ...s, ...(decoded as Partial<ScenarioInput>), name: s.name } : s)));
      setTab('compare');
      logAudit('Shared scenario opened', 'Comparator scenario A restored from link');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function applyPreset(key: string) {
    const preset = INDUSTRY_PRESETS[key];
    if (!preset) return;
    const { label, note, ...values } = preset;
    setScenarios((prev) => prev.map((s, i) => (i === 0 ? { ...s, ...values, name: `A · ${label}` } : s)));
    setPresetNote(`${label}: ${note}`);
    logAudit('Industry preset applied', label);
  }

  function shareScenario() {
    const { name: _name, ...rest } = scenarios[0];
    const link = `${window.location.origin}${window.location.pathname}#/warroom?s=${encodeScenario(rest)}`;
    setShareLink(link);
    logAudit('Scenario link created', 'Comparator scenario A');
    navigator.clipboard?.writeText(link).catch(() => { /* link shown for manual copy */ });
  }

  /* ABC-XYZ + quantity discount */
  const [xyzText, setXyzText] = useState(
    'SKU-A1, 480000, 0.22\nSKU-A2, 320000, 0.68\nSKU-B1, 150000, 0.35\nSKU-B2, 90000, 1.25\nSKU-C1, 60000, 0.18\nSKU-C2, 40000, 0.85\nSKU-C3, 25000, 1.60\nSKU-C4, 12000, 0.42',
  );
  const matrix = useMemo(() => abcXyz(xyzText.split('\n').map((line) => {
    const [sku, value, cv] = line.split(',').map((x) => x.trim());
    return { sku: sku || '', value: parseFloat(value) || 0, cv: parseFloat(cv) || 0 };
  }).filter((r) => r.sku && r.value > 0)), [xyzText]);
  const [qd, setQd] = useState({ demand: 12000, orderCost: 180, holdingPct: 22, p1: 42, p2: 39.5, p3: 36.8 });
  const discount = useMemo(() => quantityDiscountEoq({
    demand: qd.demand, orderCost: qd.orderCost, holdingPct: qd.holdingPct,
    tiers: [
      { minQty: 1, unitPrice: qd.p1 },
      { minQty: 1000, unitPrice: qd.p2 },
      { minQty: 2500, unitPrice: qd.p3 },
    ],
  }), [qd]);

  /* Tariff + FVA */
  const [tariff, setTariff] = useState({ unitPrice: 42, qty: 50000, freightPerUnit: 2.1, dutyBeforePct: 6.5, dutyAfterPct: 25, marginPct: 32 });
  const tariffOut = useMemo(() => tariffImpact(tariff), [tariff]);
  const [fvaText, setFvaText] = useState(
    '10200, 9800, 10100, 10800\n10800, 10200, 10650, 11400\n11500, 10800, 11200, 10900\n12400, 11500, 12100, 13200\n11800, 12400, 12050, 11500\n12900, 11800, 12600, 13800',
  );
  const fvaOut = useMemo(() => fva(fvaText.split('\n').map((line) => {
    const [actual, naive, statistical, override] = line.split(',').map((x) => parseFloat(x) || 0);
    return { actual, naive, statistical, override };
  }).filter((r) => r.actual > 0)), [fvaText]);

  /* Bullwhip */
  const [bw, setBw] = useState({ shockPct: 20, smoothing: 0.35, coverWeeks: 3 });
  const whip = useMemo(() => bullwhip(bw), [bw]);
  const whipChart = whip.consumer.map((c, i) => ({
    week: i + 1, Consumer: c,
    Retailer: whip.echelons[0].orders[i],
    Manufacturer: whip.echelons[2].orders[i],
    Supplier: whip.echelons[3].orders[i],
  }));

  /* ROI ticker + DQ scanner + audit */
  const [roi, setRoi] = useState({ annualSpend: 18_000_000, savingsPct: 3.5, expediteAvoidedPerMonth: 14000, stockoutCostAvoidedPerMonth: 22000, platformCostPerYear: 120000 });
  const roiOut = useMemo(() => roiTicker(roi), [roi]);
  const [tickSeconds, setTickSeconds] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTickSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, []);
  const [dqText, setDqText] = useState(
    'sku,lead_time_days,unit_cost,supplier\nSKU-1,14,42,Acme\nSKU-2,,18,Beta\nSKU-2,21,18,Beta\nSKU-3,-5,96,\nSKU-4,10,,Delta\nSKU-5,30,210,Epsilon',
  );
  const [dq, setDq] = useState<ReturnType<typeof dataQualityScan> | null>(null);
  const [audit, setAudit] = useState<AuditEntry[]>(() => readAudit());
  function runDqScan() {
    const parsed = Papa.parse<Record<string, unknown>>(dqText, { header: true, skipEmptyLines: 'greedy' });
    const out = dataQualityScan(parsed.data, 'sku');
    setDq(out);
    logAudit('Data quality scan', `${out.rowCount} rows · score ${out.score}/100`);
    setAudit(readAudit());
  }

  const winner = compared.find((c) => c.isBest);

  return (
    <Page
      title="War Room"
      sub="Chaos Monkey, scenario comparator, ABC-XYZ, quantity-discount EOQ, tariff shock, FVA, bullwhip, ROI ticker and trust tools — working maths, sample data labelled."
      badge="Shock upgrades"
    >
      <Tabs tab={tab} setTab={setTab} tabs={[
        { id: 'chaos', label: '🐒 Chaos Monkey' },
        { id: 'compare', label: 'Scenario Comparator' },
        { id: 'matrix', label: 'ABC-XYZ + Discount EOQ' },
        { id: 'trade', label: 'Tariff + FVA' },
        { id: 'bullwhip', label: 'Bullwhip Simulator' },
        { id: 'trust', label: 'ROI · Data Quality · Audit' },
      ]} />

      {tab === 'chaos' && (
        <div className="rise mt-6 space-y-6">
          <Card className="bg-aurora-soft">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="flex items-center gap-2 font-display text-2xl font-bold text-teal"><Bomb size={24} className="text-clay" /> {event.title}</h3>
                <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink/65">{event.detail}</p>
              </div>
              <button onClick={unleashChaos}
                className="flex items-center gap-2 rounded-full bg-clay px-6 py-3.5 font-extrabold text-white shadow-lift transition hover:opacity-90">
                <Dices size={18} /> Unleash Chaos Monkey
              </button>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {CHAOS_EVENTS.map((e) => (
                <button key={e.id} onClick={() => { setEventId(e.id); logAudit('Chaos scenario selected', e.title); }}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${e.id === eventId ? 'bg-teal text-cream' : 'bg-white text-teal hover:border-amber border border-sand'}`}>
                  {e.title}
                </button>
              ))}
            </div>
          </Card>
          <Card><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <NumField label="Daily demand" value={chaosIn.dailyDemand} set={(n) => setChaosIn({ ...chaosIn, dailyDemand: n })} suffix="units/day" />
            <NumField label="Demand std dev" value={chaosIn.demandStd} set={(n) => setChaosIn({ ...chaosIn, demandStd: n })} suffix="units" />
            <NumField label="Lead time" value={chaosIn.leadTime} set={(n) => setChaosIn({ ...chaosIn, leadTime: n })} suffix="days" />
            <NumField label="Lead time std dev" value={chaosIn.leadTimeStd} set={(n) => setChaosIn({ ...chaosIn, leadTimeStd: n })} step={0.5} suffix="days" />
            <NumField label="Unit cost" value={chaosIn.unitCost} set={(n) => setChaosIn({ ...chaosIn, unitCost: n })} suffix="$" />
            <Slider label="Service level" value={chaosIn.serviceLevel} set={(n) => setChaosIn({ ...chaosIn, serviceLevel: n })} min={80} max={99.5} step={0.5} suffix="%" />
          </div></Card>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Metric label="Safety stock today" value={`${fmt(impact.baseSafetyStock)} units`} />
            <Metric label="Safety stock to survive" value={`${fmt(impact.shockedSafetyStock)} units`} accent />
            <Metric label="Extra cash to lock up" value={money(impact.extraCash)} accent note={`+${fmt(impact.extraUnits)} units at shocked cost`} />
            <Metric label="Service if you do nothing" value={`${fmt(impact.serviceAfter, 1)}%`} note={`from ${chaosIn.serviceLevel}% — sample impact model`} />
          </div>
          <Card>
            <h3 className="font-display text-lg font-bold text-teal">Playbook — first moves</h3>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-ink/70">
              {event.playbook.map((step) => <li key={step}>{step}</li>)}
            </ol>
            <SampleNote text="Disruption impacts are an illustrative model on your inputs — rehearse here, calibrate with your network data in a pilot." />
          </Card>
        </div>
      )}

      {tab === 'compare' && (
        <div className="rise mt-6 space-y-6">
          <Card>
            <h3 className="font-display text-lg font-bold text-teal">Industry presets — load into Scenario A</h3>
            <div className="mt-3 flex flex-wrap gap-2">
              {Object.entries(INDUSTRY_PRESETS).map(([key, p]) => (
                <button key={key} onClick={() => applyPreset(key)}
                  className="rounded-full border border-sand bg-cream px-4 py-2 text-sm font-extrabold text-teal transition hover:border-amber">
                  {p.label}
                </button>
              ))}
            </div>
            {presetNote && <p className="mt-3 text-sm font-semibold text-ink/60">{presetNote}</p>}
          </Card>

          <div className="grid gap-4 lg:grid-cols-3">
            {scenarios.map((s, i) => (
              <Card key={s.name} className={compared[i]?.isBest ? 'border-emerald-300' : ''}>
                <h3 className="font-display text-lg font-bold text-teal">{s.name} {compared[i]?.isBest && <span className="ml-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-extrabold text-emerald-700">LOWEST COST</span>}</h3>
                <div className="mt-4 grid gap-3">
                  <NumField label="Annual demand" value={s.demand} set={(n) => setScenarios(scenarios.map((x, j) => j === i ? { ...x, demand: n, dailyDemand: Math.round(n / 365) } : x))} suffix="units/yr" />
                  <NumField label="Unit cost" value={s.unitCost} set={(n) => setScenarios(scenarios.map((x, j) => j === i ? { ...x, unitCost: n } : x))} suffix="$" />
                  <NumField label="Lead time" value={s.leadTime} set={(n) => setScenarios(scenarios.map((x, j) => j === i ? { ...x, leadTime: n } : x))} suffix="days" />
                  <NumField label="Freight / unit" value={s.freightPerUnit} set={(n) => setScenarios(scenarios.map((x, j) => j === i ? { ...x, freightPerUnit: n } : x))} step={0.1} suffix="$" />
                  <Slider label="Duty" value={s.dutyPct} set={(n) => setScenarios(scenarios.map((x, j) => j === i ? { ...x, dutyPct: n } : x))} min={0} max={40} step={0.5} suffix="%" />
                  <Slider label="Service level" value={Math.round(s.serviceLevel * 1000) / 10} set={(n) => setScenarios(scenarios.map((x, j) => j === i ? { ...x, serviceLevel: n / 100 } : x))} min={80} max={99.5} step={0.5} suffix="%" />
                </div>
                <dl className="mt-4 space-y-1.5 border-t border-sand pt-4 text-sm">
                  <div className="flex justify-between"><dt className="text-ink/55">EOQ</dt><dd className="font-bold text-teal">{fmt(compared[i].eoqQty)} units</dd></div>
                  <div className="flex justify-between"><dt className="text-ink/55">Safety stock</dt><dd className="font-bold text-teal">{fmt(compared[i].safetyStock)} units</dd></div>
                  <div className="flex justify-between"><dt className="text-ink/55">Landed / unit</dt><dd className="font-bold text-teal">{money(compared[i].landedPerUnit, 2)}</dd></div>
                  <div className="flex justify-between text-base"><dt className="font-bold text-ink/65">Annual cost to serve</dt><dd className="font-display font-bold text-teal">{money(compared[i].annualCost)}</dd></div>
                  <div className="flex justify-between"><dt className="text-ink/55">vs best</dt><dd className={`font-bold ${compared[i].isBest ? 'text-emerald-600' : 'text-clay'}`}>{compared[i].isBest ? '—' : `+${money(compared[i].vsBest)}`}</dd></div>
                </dl>
              </Card>
            ))}
          </div>

          <Card>
            <div className="flex flex-wrap items-center gap-3">
              <button onClick={shareScenario}
                className="flex items-center gap-2 rounded-full bg-aurora px-5 py-3 text-sm font-extrabold text-white shadow-glow transition hover:opacity-90">
                <ClipboardCopy size={15} /> Copy shareable scenario link
              </button>
              <button onClick={() => { setBoardroom(!boardroom); logAudit('Boardroom mode', boardroom ? 'off' : 'on'); }}
                className="flex items-center gap-2 rounded-full border border-sand bg-white px-5 py-3 text-sm font-extrabold text-teal transition hover:border-amber">
                <Presentation size={15} /> {boardroom ? 'Exit boardroom mode' : 'Boardroom mode'}
              </button>
              <span className="text-xs font-semibold text-ink/45">Link encodes Scenario A in the URL — no server, nothing uploaded.</span>
            </div>
            {shareLink && <p className="mt-3 break-all rounded-2xl bg-cream px-4 py-3 font-mono text-xs text-teal">{shareLink}</p>}
          </Card>

          {boardroom && winner && (
            <div className="rise overflow-hidden rounded-[2rem] bg-teal-deep px-10 py-12 text-cream shadow-lift">
              <div className="text-xs font-extrabold uppercase tracking-[0.25em] text-aurora-teal">Boardroom · Supply chain decision</div>
              <h3 className="mt-4 font-display text-4xl font-bold leading-tight">
                {winner.name} wins by {money(Math.max(...compared.map((c) => c.vsBest)))} a year.
              </h3>
              <div className="mt-8 grid gap-4 sm:grid-cols-3">
                {compared.map((c) => (
                  <div key={c.name} className="rounded-3xl border border-white/15 bg-white/5 p-6">
                    <div className="text-xs font-extrabold uppercase tracking-wider text-cream/55">{c.name}</div>
                    <div className="mt-2 font-display text-3xl font-bold">{money(c.annualCost)}</div>
                    <div className="mt-1 text-sm text-cream/65">landed {money(c.landedPerUnit, 2)}/unit · safety stock {fmt(c.safetyStock)}</div>
                  </div>
                ))}
              </div>
              <p className="mt-8 max-w-3xl text-base leading-relaxed text-cream/75">
                Recommendation: fund the winning scenario, protect service with {fmt(winner.safetyStock)} units of
                safety stock, and re-run this comparator when duty or freight moves. Sample inputs — pilot on your data to decide for real.
              </p>
            </div>
          )}
          <SampleNote text="Comparator maths is live on your inputs (EOQ + safety-stock holding + landed uplift); starting scenarios are illustrative." />
        </div>
      )}

      {tab === 'matrix' && (
        <div className="rise mt-6 space-y-6">
          <div className="grid gap-6 lg:grid-cols-5">
            <Card className="lg:col-span-2">
              <h3 className="font-display text-lg font-bold text-teal">ABC-XYZ matrix</h3>
              <p className="mb-3 mt-1 text-xs text-ink/50">One SKU per line: SKU, annual value ($), demand CV (std ÷ mean). ABC cutoffs 70/90/100; X &lt; 0.5 CV, Y &lt; 1.0, Z ≥ 1.0.</p>
              <textarea value={xyzText} onChange={(e) => setXyzText(e.target.value)} rows={9}
                className="w-full rounded-2xl border border-sand bg-cream p-4 font-mono text-sm outline-none focus:border-amber" />
            </Card>
            <div className="grid grid-cols-3 gap-3 lg:col-span-3">
              {['AX', 'AY', 'AZ', 'BX', 'BY', 'BZ', 'CX', 'CY', 'CZ'].map((cell) => (
                <div key={cell} className={`rounded-3xl border p-4 shadow-cozy ${cell.startsWith('A') ? 'border-amber/60 bg-aurora-soft' : 'glass'}`}>
                  <div className="font-display text-xl font-bold text-teal">{cell}</div>
                  <div className="mt-1 min-h-10 text-xs font-bold text-ink/60">
                    {(matrix.cells[cell] || []).join(', ') || '—'}
                  </div>
                  <p className="mt-2 text-[11px] leading-relaxed text-ink/50">{matrix.policy[cell]}</p>
                </div>
              ))}
            </div>
          </div>

          <Card>
            <h3 className="font-display text-lg font-bold text-teal">Quantity-discount EOQ</h3>
            <p className="mt-1 text-sm text-ink/60">Price breaks at 1,000 and 2,500 units — the cheapest unit price is not always the cheapest total.</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <NumField label="Annual demand" value={qd.demand} set={(n) => setQd({ ...qd, demand: n })} suffix="units/yr" />
              <NumField label="Order cost" value={qd.orderCost} set={(n) => setQd({ ...qd, orderCost: n })} suffix="$/order" />
              <NumField label="Holding cost" value={qd.holdingPct} set={(n) => setQd({ ...qd, holdingPct: n })} suffix="% of price/yr" />
              <NumField label="Price < 1,000" value={qd.p1} set={(n) => setQd({ ...qd, p1: n })} step={0.1} suffix="$/unit" />
              <NumField label="Price ≥ 1,000" value={qd.p2} set={(n) => setQd({ ...qd, p2: n })} step={0.1} suffix="$/unit" />
              <NumField label="Price ≥ 2,500" value={qd.p3} set={(n) => setQd({ ...qd, p3: n })} step={0.1} suffix="$/unit" />
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              {discount.evaluated.map((t) => (
                <div key={t.minQty} className={`rounded-3xl border p-5 ${discount.best?.minQty === t.minQty ? 'border-emerald-300 bg-emerald-50/60' : 'border-sand bg-cream/60'}`}>
                  <div className="text-xs font-extrabold uppercase tracking-wide text-ink/45">Tier ≥ {fmt(t.minQty)} · {money(t.unitPrice, 2)}/unit</div>
                  <div className="mt-1 font-display text-2xl font-bold text-teal">Order {fmt(t.qty)}</div>
                  <div className="mt-1 text-sm font-semibold text-ink/60">Total {money(t.totalCost)}/yr {discount.best?.minQty === t.minQty && <span className="font-extrabold text-emerald-600">· BEST</span>}</div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {tab === 'trade' && (
        <div className="rise mt-6 space-y-6">
          <Card>
            <h3 className="font-display text-lg font-bold text-teal">Tariff slider — what a duty shock does to margin</h3>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <NumField label="Unit price" value={tariff.unitPrice} set={(n) => setTariff({ ...tariff, unitPrice: n })} suffix="$" />
              <NumField label="Annual quantity" value={tariff.qty} set={(n) => setTariff({ ...tariff, qty: n })} step={1000} suffix="units" />
              <NumField label="Freight / unit" value={tariff.freightPerUnit} set={(n) => setTariff({ ...tariff, freightPerUnit: n })} step={0.1} suffix="$" />
              <Slider label="Duty today" value={tariff.dutyBeforePct} set={(n) => setTariff({ ...tariff, dutyBeforePct: n })} min={0} max={40} step={0.5} suffix="%" />
              <Slider label="Duty after shock" value={tariff.dutyAfterPct} set={(n) => setTariff({ ...tariff, dutyAfterPct: n })} min={0} max={60} step={0.5} suffix="%" />
              <Slider label="Current gross margin" value={tariff.marginPct} set={(n) => setTariff({ ...tariff, marginPct: n })} min={5} max={80} step={1} suffix="%" />
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Metric label="Landed / unit today" value={money(tariffOut.beforePerUnit, 2)} />
              <Metric label="Landed / unit after" value={money(tariffOut.afterPerUnit, 2)} accent />
              <Metric label="Annual profit hit" value={money(tariffOut.annualDelta)} accent note="if price does not move" />
              <Metric label="Margin after shock" value={`${fmt(tariffOut.marginAfter, 1)}%`} note={`price ${money(tariffOut.priceToHoldMargin, 2)} holds ${tariff.marginPct}%`} />
            </div>
          </Card>

          <Card>
            <h3 className="font-display text-lg font-bold text-teal">FVA tracker — do human overrides beat the statistical forecast?</h3>
            <p className="mb-3 mt-1 text-xs text-ink/50">One period per line: actual, naive, statistical, planner override. WMAPE compared like-for-like.</p>
            <div className="grid gap-6 lg:grid-cols-5">
              <textarea value={fvaText} onChange={(e) => setFvaText(e.target.value)} rows={7}
                className="w-full rounded-2xl border border-sand bg-cream p-4 font-mono text-sm outline-none focus:border-amber lg:col-span-2" />
              <div className="lg:col-span-3">
                <div className="grid gap-4 sm:grid-cols-3">
                  <Metric label="Naive WMAPE" value={fvaOut.naive === null ? 'n/a' : `${fmt(fvaOut.naive, 1)}%`} />
                  <Metric label="Statistical WMAPE" value={fvaOut.statistical === null ? 'n/a' : `${fmt(fvaOut.statistical, 1)}%`} accent />
                  <Metric label="Override WMAPE" value={fvaOut.override === null ? 'n/a' : `${fmt(fvaOut.override, 1)}%`} accent />
                </div>
                <p className="mt-4 rounded-2xl bg-cream px-4 py-3 text-sm font-semibold leading-relaxed text-ink/70">
                  Statistical FVA vs naive: <strong className="text-teal">{fvaOut.statFva === null ? 'n/a' : `${fmt(fvaOut.statFva, 1)} pts`}</strong> ·
                  Override FVA vs statistical: <strong className={fvaOut.overrideFva !== null && fvaOut.overrideFva < 0 ? 'text-clay' : 'text-emerald-600'}>
                    {fvaOut.overrideFva === null ? 'n/a' : `${fmt(fvaOut.overrideFva, 1)} pts`}</strong><br />
                  {fvaOut.verdict}
                </p>
              </div>
            </div>
          </Card>
        </div>
      )}

      {tab === 'bullwhip' && (
        <div className="rise mt-6 space-y-6">
          <Card><div className="grid gap-4 sm:grid-cols-3">
            <Slider label="Consumer demand shock (weeks 9–12)" value={bw.shockPct} set={(n) => setBw({ ...bw, shockPct: n })} min={0} max={80} suffix="%" />
            <Slider label="Forecast smoothing (α)" value={bw.smoothing} set={(n) => setBw({ ...bw, smoothing: n })} min={0.05} max={0.95} step={0.05} />
            <Slider label="Target cover per echelon" value={bw.coverWeeks} set={(n) => setBw({ ...bw, coverWeeks: n })} min={1} max={8} suffix=" weeks" />
          </div></Card>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {whip.echelons.map((e) => (
              <Metric key={e.name} label={`${e.name} order variance`} value={`${fmt(e.amplification, 1)}×`}
                accent={e.name === 'Supplier'} note="vs consumer demand variance" />
            ))}
          </div>
          <Card>
            <h3 className="mb-4 font-display text-lg font-bold text-teal">A modest consumer wobble becomes a factory earthquake</h3>
            <ResponsiveContainer width="100%" height={320}>
              <LineChart data={whipChart}>
                <CartesianGrid stroke="#E3EAF5" />
                <XAxis dataKey="week" tick={{ fontSize: 12 }} label={{ value: 'Week', position: 'insideBottom', offset: -4, fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="Consumer" stroke="#101E42" strokeWidth={3} dot={false} />
                <Line type="monotone" dataKey="Retailer" stroke="#2DD4BF" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="Manufacturer" stroke="#F2A93B" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="Supplier" stroke="#C96F4A" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
            <p className="mt-3 text-sm leading-relaxed text-ink/65">
              Lower α (slower forecast chasing) and less cover per echelon to watch the whip calm down —
              that is the whole case for shared demand signals and smaller, frequent orders.
            </p>
            <SampleNote text="Deterministic simulation on your parameters — order-up-to policy, exponential-smoothing forecasts." />
          </Card>
        </div>
      )}

      {tab === 'trust' && (
        <div className="rise mt-6 space-y-6">
          <Card className="bg-aurora-soft">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="text-xs font-extrabold uppercase tracking-[0.2em] text-aurora-violet">ROI ticker — value created while this page is open</div>
                <div className="mt-2 font-display text-5xl font-bold text-teal">{money((roiOut.perHour / 3600) * tickSeconds, 2)}</div>
                <p className="mt-1 text-sm font-semibold text-ink/60">
                  {money(roiOut.perDay)}/day · {money(roiOut.annualBenefit)}/yr benefit ·
                  payback {roiOut.paybackMonths === null ? 'n/a' : `${fmt(roiOut.paybackMonths, 1)} months`} ·
                  {roiOut.roiMultiple === null ? '' : ` ${fmt(roiOut.roiMultiple, 1)}× return`}
                </p>
              </div>
              <Sparkles className="text-amber" size={34} />
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <NumField label="Annual spend under management" value={roi.annualSpend} set={(n) => setRoi({ ...roi, annualSpend: n })} step={500000} suffix="$/yr" />
              <Slider label="Negotiated / avoided savings" value={roi.savingsPct} set={(n) => setRoi({ ...roi, savingsPct: n })} min={0} max={15} step={0.5} suffix="%" />
              <NumField label="Expedite spend avoided" value={roi.expediteAvoidedPerMonth} set={(n) => setRoi({ ...roi, expediteAvoidedPerMonth: n })} step={1000} suffix="$/month" />
              <NumField label="Stockout cost avoided" value={roi.stockoutCostAvoidedPerMonth} set={(n) => setRoi({ ...roi, stockoutCostAvoidedPerMonth: n })} step={1000} suffix="$/month" />
              <NumField label="Platform cost" value={roi.platformCostPerYear} set={(n) => setRoi({ ...roi, platformCostPerYear: n })} step={10000} suffix="$/yr" />
            </div>
            <SampleNote text="Your assumptions, live arithmetic — agree the baseline in a pilot and this ticker becomes proof of value." />
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <h3 className="font-display text-lg font-bold text-teal">Data quality scanner</h3>
              <p className="mb-3 mt-1 text-xs text-ink/50">Paste CSV rows (header first). Scanned in-browser: completeness, duplicates, negatives.</p>
              <textarea value={dqText} onChange={(e) => setDqText(e.target.value)} rows={8}
                className="w-full rounded-2xl border border-sand bg-cream p-4 font-mono text-sm outline-none focus:border-amber" />
              <button onClick={runDqScan}
                className="mt-3 flex items-center gap-2 rounded-full bg-aurora px-5 py-3 text-sm font-extrabold text-white shadow-glow transition hover:opacity-90">
                <ShieldCheck size={15} /> Scan data quality
              </button>
              {dq && (
                <div className="mt-4 space-y-3">
                  <div className="flex items-center gap-4">
                    <span className={`font-display text-4xl font-bold ${dq.score >= 85 ? 'text-emerald-600' : dq.score >= 65 ? 'text-amber' : 'text-clay'}`}>{dq.score}/100</span>
                    <span className="text-sm font-semibold text-ink/60">
                      {fmt(dq.rowCount)} rows · completeness {fmt(dq.completeness, 1)}% · {dq.duplicates} duplicate SKU(s)
                    </span>
                  </div>
                  {dq.fields.map((f) => (
                    <div key={f.field} className="flex items-center justify-between rounded-2xl bg-cream px-4 py-2.5 text-sm">
                      <span className="font-mono font-bold text-teal">{f.field}</span>
                      <span className="font-semibold text-ink/60">
                        {f.missing} missing ({fmt(f.missingPct, 0)}%){f.negatives > 0 && <span className="font-extrabold text-clay"> · {f.negatives} negative</span>}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card>
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-teal">Audit log</h3>
                <div className="flex gap-2">
                  <button onClick={() => setAudit(readAudit())}
                    className="rounded-full border border-sand bg-white px-3.5 py-1.5 text-xs font-extrabold text-teal transition hover:border-amber">Refresh</button>
                  <button onClick={() => { clearAudit(); setAudit([]); }}
                    className="flex items-center gap-1 rounded-full border border-sand bg-white px-3.5 py-1.5 text-xs font-extrabold text-clay transition hover:border-clay">
                    <Trash2 size={12} /> Clear
                  </button>
                </div>
              </div>
              <p className="mt-1 text-xs text-ink/50">Browser-local record of War Room actions, bridges and shares. Production: server-side, per-user, tamper-evident.</p>
              <div className="mt-4 max-h-96 space-y-2 overflow-y-auto">
                {audit.length === 0 && <p className="text-sm text-ink/55">No actions logged yet — unleash the Chaos Monkey or apply a preset.</p>}
                {audit.map((a, i) => (
                  <div key={`${a.at}-${i}`} className="rounded-2xl bg-cream px-4 py-3 text-sm">
                    <div className="flex flex-wrap justify-between gap-2">
                      <span className="font-extrabold text-teal">{a.action}</span>
                      <span className="text-xs font-semibold text-ink/45">{new Date(a.at).toLocaleString()}</span>
                    </div>
                    {a.detail && <div className="mt-0.5 text-ink/60">{a.detail}</div>}
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}
    </Page>
  );
}
