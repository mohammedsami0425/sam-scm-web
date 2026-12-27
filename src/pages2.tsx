import { useEffect, useMemo, useState } from 'react';
import { Copy, Check, Ship, Plane, TrainFront, Truck } from 'lucide-react';
import { BarChart, Bar as RBar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from 'recharts';
import { Page, Card, NumField, Metric, Tabs, Bar, SampleNote } from './ui';
import { cbmCalc, freightModes, fmt, money, warehouseCapacity } from './calc';
import { SUPPLIERS } from './demo';
import { INCOTERMS } from './data';
import { consumeBridge, sendBridge } from './bridge';

export function ProcurementView() {
  const [tab, setTab] = useState<'scorecard' | 'should' | 'rfq'>('scorecard');
  const [weights, setWeights] = useState({ quality: 30, delivery: 30, cost: 25, service: 15 });
  const [sc, setSc] = useState({ material: 18.4, labourHrs: 0.65, labourRate: 22, overheadPct: 28, scrapPct: 3, marginPct: 12, quoted: 46.9 });
  const [rfq, setRfq] = useState({ item: 'CNC-machined aluminium housing, anodised', qty: 25000, uom: 'units/year', incoterm: 'FCA', place: 'Supplier dock', target: '2027-03-01', payment: 'Net 60', quality: 'ISO 9001, PPAP Level 3, Cpk ≥ 1.67' });
  const [copied, setCopied] = useState(false);

  const wSum = weights.quality + weights.delivery + weights.cost + weights.service || 1;
  const scored = SUPPLIERS.map((s) => ({
    ...s,
    total: (s.quality * weights.quality + s.delivery * weights.delivery + s.cost * weights.cost + s.service * weights.service) / wSum,
  })).sort((a, b) => b.total - a.total);

  const labour = sc.labourHrs * sc.labourRate;
  const conversion = labour * (1 + sc.overheadPct / 100);
  const subtotal = (sc.material + conversion) * (1 + sc.scrapPct / 100);
  const shouldCost = subtotal * (1 + sc.marginPct / 100);
  const gap = ((sc.quoted - shouldCost) / shouldCost) * 100;

  const rfqText = `REQUEST FOR QUOTATION (RFQ)

Item: ${rfq.item}
Estimated volume: ${fmt(rfq.qty)} ${rfq.uom}
Delivery terms: ${rfq.incoterm} ${rfq.place}
Target start of supply: ${rfq.target}
Payment terms: ${rfq.payment}
Quality requirements: ${rfq.quality}

Please quote:
1. Unit price at volumes 50% / 100% / 150% of estimate, with price-break table
2. Tooling / NRE (one-time) and amortisation options
3. Lead time (production + transit) and MOQ
4. Capacity reservation and surge flexibility (±%)
5. Cost breakdown: material, conversion, overhead, margin
6. Price validity period and indexation mechanism (if any)

Evaluation: total cost of ownership (price, quality, delivery, risk), not unit price alone.
Please respond within 10 business days. Questions via the sourcing contact only.`;

  return (
    <Page title="Procurement Studio" sub="Score suppliers on what matters, know the fair price before you negotiate, and issue RFQs that get comparable answers." badge="TCO, not just price">
      <Tabs tab={tab} setTab={setTab} tabs={[
        { id: 'scorecard', label: 'Supplier Scorecard' }, { id: 'should', label: 'Should-Cost Builder' }, { id: 'rfq', label: 'RFQ Builder' },
      ]} />

      {tab === 'scorecard' && (
        <div className="rise mt-6 space-y-6">
          <Card>
            <h3 className="font-display text-lg font-bold text-teal">Weight what matters to you</h3>
            <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {(Object.keys(weights) as (keyof typeof weights)[]).map((k) => (
                <label key={k} className="block">
                  <span className="mb-1.5 flex justify-between text-xs font-extrabold uppercase tracking-wide text-ink/50">
                    {k} <span className="text-teal">{Math.round((weights[k] / wSum) * 100)}%</span>
                  </span>
                  <input type="range" min={0} max={60} value={weights[k]} onChange={(e) => setWeights({ ...weights, [k]: parseFloat(e.target.value) })} className="w-full accent-amber" />
                </label>
              ))}
            </div>
          </Card>
          <div className="overflow-hidden rounded-3xl border border-sand bg-white shadow-cozy">
            <table className="w-full text-sm">
              <thead><tr className="bg-teal text-left text-cream">
                <th className="px-5 py-3.5"># Supplier</th><th className="px-5 py-3.5">Quality</th><th className="px-5 py-3.5">Delivery</th>
                <th className="px-5 py-3.5">Cost</th><th className="px-5 py-3.5">Service</th><th className="px-5 py-3.5">Risk</th><th className="px-5 py-3.5">Weighted score</th>
              </tr></thead>
              <tbody>
                {scored.map((s, i) => (
                  <tr key={s.name} className="border-t border-sand/70">
                    <td className="px-5 py-3.5"><span className="font-bold text-teal">{i + 1}. {s.name}</span>
                      <span className="block text-xs text-ink/45">{s.category} · {s.country}</span></td>
                    {[s.quality, s.delivery, s.cost, s.service].map((v, j) => (
                      <td key={j} className="px-5 py-3.5"><span className={`font-bold ${v >= 90 ? 'text-emerald-600' : v >= 80 ? 'text-teal' : 'text-clay'}`}>{v}</span></td>
                    ))}
                    <td className="px-5 py-3.5"><span className={`rounded-full px-2.5 py-1 text-xs font-extrabold ${s.risk > 45 ? 'bg-clay/15 text-clay' : s.risk > 28 ? 'bg-amber/25 text-teal' : 'bg-emerald-100 text-emerald-700'}`}>{s.risk}</span></td>
                    <td className="px-5 py-3.5"><div className="flex items-center gap-3"><div className="w-28"><Bar pct={s.total} /></div>
                      <span className="font-display text-lg font-bold text-teal">{fmt(s.total, 1)}</span></div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <SampleNote text="Sample supplier panel — scores illustrative. Drag the weights: ranking re-sorts live." />
        </div>
      )}

      {tab === 'should' && (
        <div className="rise mt-6 space-y-6">
          <Card><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <NumField label="Material cost" value={sc.material} set={(n) => setSc({ ...sc, material: n })} step={0.1} suffix="$/unit" />
            <NumField label="Labour time" value={sc.labourHrs} set={(n) => setSc({ ...sc, labourHrs: n })} step={0.05} suffix="hrs" />
            <NumField label="Labour rate" value={sc.labourRate} set={(n) => setSc({ ...sc, labourRate: n })} suffix="$/hr" />
            <NumField label="Overhead" value={sc.overheadPct} set={(n) => setSc({ ...sc, overheadPct: n })} suffix="% of labour" />
            <NumField label="Scrap / yield loss" value={sc.scrapPct} set={(n) => setSc({ ...sc, scrapPct: n })} step={0.5} suffix="%" />
            <NumField label="Fair margin" value={sc.marginPct} set={(n) => setSc({ ...sc, marginPct: n })} suffix="%" />
            <NumField label="Supplier quoted price" value={sc.quoted} set={(n) => setSc({ ...sc, quoted: n })} step={0.1} suffix="$/unit" />
          </div></Card>
          <div className="grid gap-4 sm:grid-cols-3">
            <Metric label="Should-cost" value={money(shouldCost, 2)} accent note="fair price, bottom-up" />
            <Metric label="Quoted" value={money(sc.quoted, 2)} />
            <Metric label="Gap" value={`${gap >= 0 ? '+' : ''}${fmt(gap, 1)}%`} accent note={Math.abs(gap) <= 5 ? 'Within fair band' : gap > 5 ? 'Negotiation headroom exists' : 'Below should-cost — check quality/scope'} />
          </div>
          <Card className="text-sm leading-relaxed">
            Material {money(sc.material, 2)} + labour {money(labour, 2)} + overhead {money(conversion - labour, 2)} = conversion-inclusive {money(sc.material + conversion, 2)};
            + scrap → {money(subtotal, 2)}; + {sc.marginPct}% margin → <strong className="text-teal">{money(shouldCost, 2)}</strong>.
            Walk into negotiation knowing your number.
          </Card>
        </div>
      )}

      {tab === 'rfq' && (
        <div className="rise mt-6 grid gap-6 lg:grid-cols-2">
          <Card>
            <h3 className="font-display text-lg font-bold text-teal">RFQ inputs</h3>
            <div className="mt-4 space-y-4">
              {([['Item / specification', 'item'], ['Volume unit', 'uom'], ['Incoterm', 'incoterm'], ['Named place', 'place'], ['Payment terms', 'payment'], ['Quality requirements', 'quality']] as const).map(([label, key]) => (
                <label key={key} className="block">
                  <span className="mb-1.5 block text-xs font-extrabold uppercase tracking-wide text-ink/50">{label}</span>
                  <input value={rfq[key]} onChange={(e) => setRfq({ ...rfq, [key]: e.target.value })}
                    className="w-full rounded-2xl border border-sand bg-cream px-4 py-3 font-semibold text-teal outline-none focus:border-amber" />
                </label>
              ))}
              <div className="grid grid-cols-2 gap-4">
                <NumField label="Estimated volume" value={rfq.qty} set={(n) => setRfq({ ...rfq, qty: n })} step={1000} />
                <label className="block">
                  <span className="mb-1.5 block text-xs font-extrabold uppercase tracking-wide text-ink/50">Target start</span>
                  <input type="date" value={rfq.target} onChange={(e) => setRfq({ ...rfq, target: e.target.value })}
                    className="w-full rounded-2xl border border-sand bg-cream px-4 py-3 font-semibold text-teal outline-none focus:border-amber" />
                </label>
              </div>
            </div>
          </Card>
          <Card className="flex flex-col">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-teal">Generated RFQ</h3>
              <button onClick={() => { navigator.clipboard?.writeText(rfqText); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
                className="flex items-center gap-1.5 rounded-full bg-amber px-4 py-2 text-xs font-extrabold text-teal-deep transition hover:bg-amber-soft">
                {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <pre className="mt-4 flex-1 whitespace-pre-wrap rounded-2xl bg-cream p-5 font-body text-sm leading-relaxed text-ink/80">{rfqText}</pre>
          </Card>
        </div>
      )}
    </Page>
  );
}

export function LogisticsView() {
  const [tab, setTab] = useState<'incoterms' | 'cbm' | 'freight'>('incoterms');
  const [group, setGroup] = useState<'All' | 'Any mode' | 'Sea & inland waterway'>('All');
  const [compare, setCompare] = useState<string[]>(['FCA', 'FOB', 'DDP']);
  const [box, setBox] = useState({ l: 60, w: 40, h: 40, qty: 420, weight: 2600 });
  const [fr, setFr] = useState({ distance: 9200, weight: 2600 });

  const rows = INCOTERMS.filter((i) => group === 'All' || i.group === group);
  const chosen = INCOTERMS.filter((i) => compare.includes(i.code));
  const cbm = useMemo(() => cbmCalc(box.l, box.w, box.h, box.qty, box.weight), [box]);
  const modes = useMemo(() => freightModes(fr.distance, fr.weight), [fr]);
  const modeIcons: Record<string, any> = { Air: Plane, 'Ocean FCL/LCL': Ship, 'Rail intermodal': TrainFront, 'Road FTL': Truck };

  function toggle(code: string) {
    setCompare((prev) => prev.includes(code) ? prev.filter((c) => c !== code) : [...prev.slice(-2), code]);
  }

  return (
    <Page title="Logistics & Trade" sub="Incoterms® 2020 decoded, container mathematics, and a freight-mode comparator balancing cost, time and carbon." badge="Global trade toolkit">
      <Tabs tab={tab} setTab={setTab} tabs={[
        { id: 'incoterms', label: 'Incoterms Explorer' }, { id: 'cbm', label: 'CBM & Container' }, { id: 'freight', label: 'Freight Comparator' },
      ]} />

      {tab === 'incoterms' && (
        <div className="rise mt-6">
          <div className="inline-flex rounded-full border border-sand bg-white p-1.5 shadow-cozy">
            {(['All', 'Any mode', 'Sea & inland waterway'] as const).map((g) => (
              <button key={g} onClick={() => setGroup(g)} className={`rounded-full px-5 py-2.5 text-sm font-bold transition ${group === g ? 'bg-teal text-cream' : 'text-teal hover:bg-cream'}`}>{g}</button>
            ))}
          </div>
          <p className="mt-3 text-xs font-semibold text-ink/45">Tap up to 3 rules to compare side-by-side.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {rows.map((i) => (
              <button key={i.code} onClick={() => toggle(i.code)}
                className={`rounded-3xl border p-5 text-left shadow-cozy transition hover:-translate-y-0.5 hover:shadow-lift ${compare.includes(i.code) ? 'border-amber bg-amber/10' : 'border-sand bg-white'}`}>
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
                  <thead><tr className="text-left"><th className="px-6 py-3.5"></th>
                    {chosen.map((c) => <th key={c.code} className="px-6 py-3.5 font-display text-xl text-teal">{c.code}<span className="block font-body text-xs font-bold text-clay">{c.name}</span></th>)}
                  </tr></thead>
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
      )}

      {tab === 'cbm' && (
        <div className="rise mt-6 space-y-6">
          <Card><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <NumField label="Carton length (cm)" value={box.l} set={(n) => setBox({ ...box, l: n })} suffix="cm" />
            <NumField label="Carton width (cm)" value={box.w} set={(n) => setBox({ ...box, w: n })} suffix="cm" />
            <NumField label="Carton height (cm)" value={box.h} set={(n) => setBox({ ...box, h: n })} suffix="cm" />
            <NumField label="Cartons" value={box.qty} set={(n) => setBox({ ...box, qty: n })} />
            <NumField label="Total gross weight — all cartons (kg)" value={box.weight} set={(n) => setBox({ ...box, weight: n })} suffix="kg total" />
          </div><p className="mt-3 text-xs font-semibold text-ink/45">Dimensions in centimetres per carton; weight is the total for the whole shipment, not per carton. Air volumetric weight uses the IATA factor 6,000 cm³/kg = 166.67 kg/CBM.</p></Card>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Metric label="Total volume" value={`${fmt(cbm.cbm, 2)} CBM`} accent />
            <Metric label="Per carton" value={`${fmt(cbm.cbmEach, 3)} CBM`} />
            <Metric label="Air volumetric wt" value={`${fmt(cbm.volWeightAir)} kg`} note="166.67 kg/CBM · IATA 6,000 cm³/kg" />
            <Metric label="Air chargeable wt" value={`${fmt(cbm.chargeable)} kg`} accent note="max(actual, volumetric)" />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {cbm.containers.map((c) => (
              <Card key={c.type} className={c.fits ? 'border-emerald-300' : 'opacity-75'}>
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-xl font-bold text-teal">{c.type}</h3>
                  <span className={`rounded-full px-3 py-1 text-xs font-extrabold ${c.fits ? 'bg-emerald-100 text-emerald-700' : 'bg-clay/15 text-clay'}`}>{c.fits ? 'FITS' : 'NO FIT'}</span>
                </div>
                <p className="mt-1 text-xs font-semibold text-ink/50">Usable {c.capCbm} CBM · max {fmt(c.capKg)} kg</p>
                <div className="mt-3"><Bar pct={c.fillPct} color={c.fillPct > 100 ? 'bg-clay' : c.fillPct > 80 ? 'bg-emerald-500' : 'bg-amber'} /></div>
                <p className="mt-1.5 text-sm font-bold text-teal">{fmt(c.fillPct, 1)}% full</p>
              </Card>
            ))}
          </div>
        </div>
      )}

      {tab === 'freight' && (
        <div className="rise mt-6 space-y-6">
          <Card><div className="grid gap-4 sm:grid-cols-2">
            <NumField label="Lane distance" value={fr.distance} set={(n) => setFr({ ...fr, distance: n })} step={100} suffix="km" />
            <NumField label="Shipment weight" value={fr.weight} set={(n) => setFr({ ...fr, weight: n })} step={100} suffix="kg" />
          </div></Card>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {modes.map((m) => {
              const Icon = modeIcons[m.mode];
              const cheapest = m.cost === Math.min(...modes.map((x) => x.cost));
              const fastest = m.days === Math.min(...modes.map((x) => x.days));
              return (
                <Card key={m.mode} className={cheapest || fastest ? 'border-amber' : ''}>
                  <Icon className="text-clay" size={26} />
                  <h3 className="mt-2 font-display text-lg font-bold text-teal">{m.mode}</h3>
                  <div className="mt-3 space-y-1.5 text-sm">
                    <div className="flex justify-between"><span className="text-ink/55">Transit</span><strong className="text-teal">~{m.days} days</strong></div>
                    <div className="flex justify-between"><span className="text-ink/55">Est. cost</span><strong className="text-teal">{money(m.cost)}</strong></div>
                    <div className="flex justify-between"><span className="text-ink/55">CO₂</span><strong className="text-teal">{fmt(m.co2)} kg</strong></div>
                  </div>
                  <button onClick={() => sendBridge('freight-to-landed', { freight: Math.round(m.cost) }, '#/inventory', `${m.mode} freight ${money(m.cost)} → Landed cost`)}
                    className="mt-3 w-full rounded-full bg-aurora px-3 py-2 text-xs font-extrabold text-white shadow-glow transition hover:opacity-90">
                    ⇄ Use in landed cost →
                  </button>
                  <div className="mt-3 flex gap-2">
                    {fastest && <span className="rounded-full bg-amber px-2.5 py-1 text-[11px] font-extrabold text-teal-deep">FASTEST</span>}
                    {cheapest && <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-extrabold text-emerald-700">CHEAPEST</span>}
                  </div>
                </Card>
              );
            })}
          </div>
          <Card>
            <h3 className="mb-4 font-display text-lg font-bold text-teal">Cost vs carbon by mode</h3>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={modes.map((m) => ({ mode: m.mode, cost: Math.round(m.cost), co2: Math.round(m.co2) }))}>
                <CartesianGrid stroke="#F1E2C4" />
                <XAxis dataKey="mode" tick={{ fontSize: 12 }} />
                <YAxis yAxisId="left" tick={{ fontSize: 12 }} tickFormatter={(v: number) => `$${fmt(v / 1000)}k`} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <RBar yAxisId="left" dataKey="cost" fill="#0E3B39" radius={[8, 8, 0, 0]} name="Est. cost $" />
                <RBar yAxisId="right" dataKey="co2" fill="#F2A93B" radius={[8, 8, 0, 0]} name="CO₂ kg" />
              </BarChart>
            </ResponsiveContainer>
          </Card>
          <SampleNote text="Illustrative global benchmark rates for comparison — always confirm with live carrier quotes." />
        </div>
      )}
    </Page>
  );
}

export function WarehouseView() {
  const [tab, setTab] = useState<'slotting' | 'capacity' | 'pick'>('slotting');
  const [bridge, setBridge] = useState<Record<string, number> | null>(null);
  useEffect(() => {
    const b = consumeBridge('eoq-to-warehouse');
    if (b) { setBridge(b); setTab('capacity'); }
  }, []);
  const [cap, setCap] = useState({ area: 12000, height: 10, utilisation: 78, palletFootprint: 1.44, levelPitch: 1.8 });
  const [pick, setPick] = useState({ lines: 8400, pickers: 14, hours: 7.5, accuracy: 99.7, costPerHour: 19 });

  const zones = [
    { zone: 'Golden zone (waist height, near dispatch)', cls: 'A', skus: '8% of SKUs', picks: '62% of picks', rule: 'Forward pick faces, daily replenishment, FEFO lanes' },
    { zone: 'Mid zone', cls: 'B', skus: '22% of SKUs', picks: '27% of picks', rule: 'Standard racking, weekly cycle count' },
    { zone: 'Reserve / bulk zone', cls: 'C', skus: '70% of SKUs', picks: '11% of picks', rule: 'High-bay reserve, min/max, monthly count' },
  ];
  // Beam levels derive from clear height (floor(height / level pitch)), so
  // height genuinely drives pallet positions. See calc.ts.
  const capacity = warehouseCapacity({
    area: cap.area, clearHeight: cap.height, utilisationPct: cap.utilisation,
    palletFootprint: cap.palletFootprint, levelPitch: cap.levelPitch,
  });
  const positions = capacity.positions;
  const linesPerHour = pick.pickers > 0 && pick.hours > 0 ? pick.lines / (pick.pickers * pick.hours) : 0;
  const costPerLine = pick.lines > 0 ? (pick.pickers * pick.hours * pick.costPerHour) / pick.lines : 0;
  const errors = pick.lines * (1 - pick.accuracy / 100);

  return (
    <Page title="Warehouse Studio" sub="Slot by velocity, size capacity honestly, and know your true cost per pick line." badge="Operations excellence">
      {bridge && (
        <p className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-700">
          ⇄ EOQ bridge received: average inventory {fmt(bridge.avgInventory)} units (EOQ {fmt(bridge.eoqQty)}).
          At 500 units/pallet that is ≈ {fmt(Math.ceil(bridge.avgInventory / 500))} pallet positions of cycle stock —
          check it against capacity below (plan at 85% occupancy).
        </p>
      )}
      <Tabs tab={tab} setTab={setTab} tabs={[
        { id: 'slotting', label: 'ABC Slotting' }, { id: 'capacity', label: 'Capacity Planner' }, { id: 'pick', label: 'Pick Productivity' },
      ]} />

      {tab === 'slotting' && (
        <div className="rise mt-6 space-y-4">
          {zones.map((z) => (
            <Card key={z.zone} className="flex flex-wrap items-center gap-5">
              <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl font-display text-2xl font-bold ${z.cls === 'A' ? 'bg-amber text-teal-deep' : z.cls === 'B' ? 'bg-sand text-teal' : 'bg-cream text-ink/50'}`}>{z.cls}</span>
              <div className="min-w-56 flex-1">
                <h3 className="font-display text-lg font-bold text-teal">{z.zone}</h3>
                <p className="text-sm text-ink/60">{z.rule}</p>
              </div>
              <div className="text-right">
                <div className="font-display text-xl font-bold text-teal">{z.picks}</div>
                <div className="text-xs font-semibold text-ink/45">{z.skus}</div>
              </div>
              <div className="w-full"><Bar pct={parseInt(z.picks)} color={z.cls === 'A' ? 'bg-amber' : z.cls === 'B' ? 'bg-teal' : 'bg-sand'} /></div>
            </Card>
          ))}
          <Card className="text-sm leading-relaxed">
            <strong className="text-teal">The 80/20 of the warehouse:</strong> a small slice of SKUs drives most picks.
            Put A-movers in the golden zone and travel time — typically 50–60% of pick labour — collapses.
            Re-slot quarterly as demand patterns shift; pair with ABC Analysis in the Inventory Suite.
          </Card>
        </div>
      )}

      {tab === 'capacity' && (
        <div className="rise mt-6 space-y-6">
          <Card><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <NumField label="Usable floor area" value={cap.area} set={(n) => setCap({ ...cap, area: n })} step={500} suffix="m²" />
            <NumField label="Clear height" value={cap.height} set={(n) => setCap({ ...cap, height: n })} suffix="m" />
            <NumField label="Racking utilisation of floor" value={cap.utilisation} set={(n) => setCap({ ...cap, utilisation: n })} suffix="%" />
            <NumField label="Pallet footprint" value={cap.palletFootprint} set={(n) => setCap({ ...cap, palletFootprint: n })} step={0.12} suffix="m²" />
            <NumField label="Level pitch (pallet + beam + clearance)" value={cap.levelPitch} set={(n) => setCap({ ...cap, levelPitch: n })} step={0.1} suffix="m / level" />
          </div></Card>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Metric label="Pallet positions" value={fmt(positions)} accent
              note={`${fmt(capacity.positionsPerLevel)} / level × ${capacity.levels} levels`} />
            <Metric label="Beam levels from height" value={String(capacity.levels)} accent
              note={`floor(${fmt(cap.height, 1)} m ÷ ${fmt(capacity.levelPitch, 1)} m pitch)${capacity.levels === 0 ? ' — height fits no level' : ''}`} />
            <Metric label="Cubic volume" value={`${fmt(capacity.cubicVolume)} m³`} />
            <Metric label="Positions / 1,000 m²" value={fmt(capacity.positionsPer1000)} note="benchmark 900–1,400 selective racking" />
          </div>
          <Card className="text-sm leading-relaxed">
            Clear height is capacity: every extra <strong className="text-teal">{fmt(capacity.levelPitch, 1)} m</strong> of height adds a full beam level
            (<strong className="text-teal">{fmt(capacity.positionsPerLevel)} positions</strong> here) — height below the next pitch multiple adds nothing.
            Plan at <strong className="text-teal">85% occupancy</strong> — above that, putaway travel and congestion destroy productivity.
            Effective working capacity here ≈ <strong className="text-teal">{fmt(capacity.effectivePositions)} positions</strong>.
          </Card>
        </div>
      )}

      {tab === 'pick' && (
        <div className="rise mt-6 space-y-6">
          <Card><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <NumField label="Order lines / day" value={pick.lines} set={(n) => setPick({ ...pick, lines: n })} step={100} />
            <NumField label="Pickers on shift" value={pick.pickers} set={(n) => setPick({ ...pick, pickers: n })} />
            <NumField label="Productive hours" value={pick.hours} set={(n) => setPick({ ...pick, hours: n })} step={0.5} suffix="hrs" />
            <NumField label="Pick accuracy" value={pick.accuracy} set={(n) => setPick({ ...pick, accuracy: n })} step={0.1} suffix="%" />
            <NumField label="Loaded labour cost" value={pick.costPerHour} set={(n) => setPick({ ...pick, costPerHour: n })} suffix="$/hr" />
          </div></Card>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Metric label="Lines / picker-hour" value={fmt(linesPerHour)} accent note="benchmark 60–120 manual" />
            <Metric label="Cost / line" value={money(costPerLine, 2)} accent />
            <Metric label="Daily pick labour" value={money(pick.pickers * pick.hours * pick.costPerHour)} />
            <Metric label="Errors / day" value={fmt(errors)} note="at current accuracy" />
          </div>
          <Card className="text-sm leading-relaxed">
            Every 0.1% of accuracy at this volume ≈ <strong className="text-teal">{fmt(pick.lines * 0.001)} fewer errors/day</strong> —
            each error typically costs 5–10× the original pick in returns, credits and churn.
          </Card>
        </div>
      )}
    </Page>
  );
}
