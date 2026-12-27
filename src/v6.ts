// ORBIT V6 — pilot modes, vertical presets, KPI lineage, decision journal,
// scenario branching and data-quality cockpit logic.
// Pure module (no React) so every function is unit-testable in Node.
// Honesty rule: sample data is labelled sample; "Connected" is a pilot
// state that requires a real connector — it never fabricates live data.

export type PilotMode = 'sample' | 'yourdata' | 'connected';
export const PILOT_MODES: { id: PilotMode; label: string; blurb: string }[] = [
  { id: 'sample', label: 'Sample Data', blurb: 'Coherent demo network. Every figure is illustrative.' },
  { id: 'yourdata', label: 'Your Data', blurb: 'Your CSV, analysed in this browser only. Nothing uploads.' },
  { id: 'connected', label: 'Connected Live', blurb: 'ERP/TMS/WMS connectors — pilot onboarding required. Not live in this demo.' },
];

export type Vertical = 'general' | 'pharma' | 'automotive' | 'retail' | 'fnb' | 'logistics';
export const VERTICALS: { id: Vertical; label: string; blurb: string }[] = [
  { id: 'general', label: 'General Manufacturing', blurb: 'Multi-plant consumer & industrial network' },
  { id: 'pharma', label: 'Pharma Cold Chain', blurb: 'GDP lanes, 2–8°C integrity, batch & expiry discipline' },
  { id: 'automotive', label: 'Automotive Tier-1', blurb: 'JIT/JIS sequencing, line-stop risk, supplier parks' },
  { id: 'retail', label: 'Retail & E-commerce', blurb: 'Store replenishment, promo peaks, returns flow' },
  { id: 'fnb', label: 'Food & Beverage', blurb: 'Shelf life, FEFO, cold chain and waste discipline' },
  { id: 'logistics', label: 'Logistics / 3PL', blurb: 'Lane yield, dock-to-stock, client SLA control' },
];

export interface VerticalKpi { label: string; value: string; delta: string; up: boolean; spark: number[] }
export interface VerticalData {
  network: string;
  kpis: VerticalKpi[];
  forecast: { month: string; actual: number | null; forecast: number }[];
  exceptions: { id: string; title: string; detail: string; severity: string }[];
  shipments: { id: string; lane: string; mode: string; eta: string; status: string; risk: number; value: string; issue: string }[];
  perfectOrder: { onTime: number; complete: number; damageFree: number; correctDocs: number };
  board: { cashToCash: string; spendAtRiskUsd: number; co2: string };
  walkthrough: { shock: string; decision: string; impactUsd: number; servicePts: number };
}

const fc = (base: number, growth: number) => {
  const months = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar', 'Apr'];
  return months.map((month, i) => ({
    month,
    actual: i < 6 ? Math.round(base * (1 + growth * i) * (1 + 0.02 * Math.sin(i))) : null,
    forecast: Math.round(base * (1 + growth * i) * 0.985),
  }));
};

export const VERTICAL_DATA: Record<Vertical, VerticalData> = {
  general: {
    network: '4 plants · 6 DCs · 3 regions (sample)',
    kpis: [
      { label: 'OTIF', value: '94.2%', delta: '+1.3 pts', up: true, spark: [91, 92, 90.5, 92.8, 93.4, 94.2] },
      { label: 'Fill rate', value: '97.1%', delta: '+0.4 pts', up: true, spark: [96.2, 96.5, 96.1, 96.8, 97, 97.1] },
      { label: 'DIO', value: '48 days', delta: '−4 days', up: true, spark: [56, 54, 53, 51, 50, 48] },
      { label: 'Forecast MAPE', value: '18.6%', delta: '−2.1 pts', up: true, spark: [24, 22.5, 21.8, 20.4, 19.5, 18.6] },
      { label: 'Perfect order', value: '91.8%', delta: '+0.9 pts', up: true, spark: [89.4, 90.1, 89.8, 90.9, 91.2, 91.8] },
      { label: 'CO₂ / shipment', value: '412 kg', delta: '−6.2%', up: true, spark: [462, 455, 448, 436, 424, 412] },
    ],
    forecast: fc(412, 0.045),
    exceptions: [
      { id: 'EX-221', title: 'Safety stock breach — SKU A-1042', detail: 'Cover 6 days vs 14-day lead time. Expedite or split order.', severity: 'High' },
      { id: 'EX-220', title: 'Supplier OTIF drop — NordWerk GmbH', detail: 'OTIF 81% this month vs 94% target. Review open POs.', severity: 'High' },
      { id: 'EX-219', title: 'Customs document mismatch', detail: 'HS code on invoice ≠ packing list for SHP-88412.', severity: 'Medium' },
      { id: 'EX-218', title: 'Warehouse capacity 91%', detail: 'Zone C near full ahead of January inbound wave.', severity: 'Medium' },
    ],
    shipments: [
      { id: 'SHP-88412', lane: 'Shenzhen → Hamburg', mode: 'Ocean FCL', eta: 'Jan 06', status: 'At risk', risk: 72, value: '$412k', issue: 'Port congestion +4d' },
      { id: 'SHP-88391', lane: 'Guadalajara → Dallas', mode: 'Road FTL', eta: 'Dec 30', status: 'Delayed', risk: 88, value: '$240k', issue: 'Border inspection hold' },
      { id: 'SHP-88388', lane: 'Busan → Long Beach', mode: 'Ocean FCL', eta: 'Jan 09', status: 'At risk', risk: 64, value: '$530k', issue: 'Blank sailing risk' },
    ],
    perfectOrder: { onTime: 96.4, complete: 98.1, damageFree: 99.2, correctDocs: 98.0 },
    board: { cashToCash: '33 days', spendAtRiskUsd: 29_000_000, co2: '2,554 t CO₂e' },
    walkthrough: { shock: 'Hamburg congestion adds 4 days to a $412k ocean lane', decision: 'Split-ship A-class SKUs by air, keep B/C on ocean', impactUsd: 186_000, servicePts: 2.4 },
  },
  pharma: {
    network: '2 GMP plants · 3 GDP hubs · 41 validated lanes (sample)',
    kpis: [
      { label: 'OTIF', value: '96.8%', delta: '+0.6 pts', up: true, spark: [95.1, 95.8, 95.4, 96.2, 96.5, 96.8] },
      { label: 'Cold-chain integrity', value: '99.4%', delta: '+0.2 pts', up: true, spark: [98.7, 99.0, 98.9, 99.2, 99.3, 99.4] },
      { label: 'DIO', value: '72 days', delta: '−3 days', up: true, spark: [79, 77, 76, 74, 73, 72] },
      { label: 'Forecast MAPE', value: '12.4%', delta: '−1.4 pts', up: true, spark: [16.2, 15.1, 14.3, 13.6, 13.0, 12.4] },
      { label: 'Perfect order', value: '94.6%', delta: '+0.5 pts', up: true, spark: [93.2, 93.8, 93.5, 94.1, 94.4, 94.6] },
      { label: 'Expiry write-off', value: '0.8%', delta: '−0.3 pts', up: true, spark: [1.5, 1.3, 1.2, 1.0, 0.9, 0.8] },
    ],
    forecast: fc(286, 0.03),
    exceptions: [
      { id: 'EX-P31', title: 'Temperature excursion risk — lane FRA→ORD', detail: 'Logger trend +1.8°C over 6h; stability budget 41% consumed. Quarantine on arrival.', severity: 'High' },
      { id: 'EX-P30', title: 'Batch expiry < 6 months — SKU PH-2210', detail: '14,200 units at Lyon GDP hub; FEFO transfer to high-demand market advised.', severity: 'High' },
      { id: 'EX-P29', title: 'Qualified shipper stock low — 2–8°C', detail: '9 days of validated packaging left at current ship rate.', severity: 'Medium' },
      { id: 'EX-P28', title: 'Serialization mismatch — 2 cases', detail: 'EPCIS event gap at hub scan; QA disposition required before release.', severity: 'Medium' },
    ],
    shipments: [
      { id: 'SHP-P884', lane: 'Frankfurt → Chicago (2–8°C)', mode: 'Air GDP', eta: 'Dec 29', status: 'At risk', risk: 61, value: '$1.2M', issue: 'Temp trend rising' },
      { id: 'SHP-P871', lane: 'Basel → Lyon (2–8°C)', mode: 'Road reefer', eta: 'Dec 30', status: 'On track', risk: 16, value: '$640k', issue: '—' },
      { id: 'SHP-P866', lane: 'Hyderabad → Frankfurt (CRT)', mode: 'Air', eta: 'Jan 02', status: 'At risk', risk: 54, value: '$890k', issue: 'Customs GDP audit queue' },
    ],
    perfectOrder: { onTime: 97.9, complete: 99.0, damageFree: 99.6, correctDocs: 98.2 },
    board: { cashToCash: '58 days', spendAtRiskUsd: 18_400_000, co2: '1,890 t CO₂e' },
    walkthrough: { shock: 'FRA→ORD lane consumes 41% of stability budget mid-flight', decision: 'Pre-book QA quarantine + replacement air shipment for A-class batch', impactUsd: 412_000, servicePts: 1.8 },
  },
  automotive: {
    network: '3 assembly plants · 11 supplier parks · JIS sequencing (sample)',
    kpis: [
      { label: 'OTIF', value: '92.7%', delta: '+0.8 pts', up: true, spark: [90.4, 91.2, 90.8, 91.9, 92.3, 92.7] },
      { label: 'Line-stop minutes', value: '37 min', delta: '−22 min', up: true, spark: [84, 72, 66, 55, 44, 37] },
      { label: 'DIO', value: '21 days', delta: '−2 days', up: true, spark: [26, 25, 24, 23, 22, 21] },
      { label: 'Forecast MAPE', value: '9.8%', delta: '−0.7 pts', up: true, spark: [12.4, 11.6, 11.0, 10.5, 10.1, 9.8] },
      { label: 'Perfect order', value: '90.3%', delta: '+1.1 pts', up: true, spark: [87.6, 88.4, 88.1, 89.3, 89.8, 90.3] },
      { label: 'Premium freight', value: '$48k/wk', delta: '+9.0%', up: false, spark: [38, 40, 41, 44, 46, 48] },
    ],
    forecast: fc(640, 0.025),
    exceptions: [
      { id: 'EX-A52', title: 'JIS sequence break risk — Plant 2, Line 4', detail: 'Seat-set truck 95 min late; buffer covers 70 min. Resequence or expedite.', severity: 'High' },
      { id: 'EX-A51', title: 'Single-source chip cover 9 days', detail: 'MCU supplier allocation cut 20%; dual-source qualification at week 6 of 10.', severity: 'High' },
      { id: 'EX-A50', title: 'Returnable packaging shortage', detail: 'Steel stillages at 62% of loop requirement; rental pool decision due.', severity: 'Medium' },
      { id: 'EX-A49', title: 'Supplier PPM spike — castings', detail: '412 PPM vs 150 target; containment sort in place.', severity: 'Medium' },
    ],
    shipments: [
      { id: 'SHP-A312', lane: 'Supplier park → Plant 2 (JIS)', mode: 'Road shuttle', eta: 'Today 14:20', status: 'Delayed', risk: 82, value: '$96k', issue: 'Traffic + dock queue' },
      { id: 'SHP-A309', lane: 'Pune → Stuttgart (ECUs)', mode: 'Air', eta: 'Jan 03', status: 'At risk', risk: 58, value: '$1.4M', issue: 'Allocation short-ship 12%' },
      { id: 'SHP-A301', lane: 'Gdansk → Wolfsburg', mode: 'Rail', eta: 'Dec 31', status: 'On track', risk: 19, value: '$310k', issue: '—' },
    ],
    perfectOrder: { onTime: 94.8, complete: 97.6, damageFree: 98.9, correctDocs: 98.6 },
    board: { cashToCash: '−6 days', spendAtRiskUsd: 41_000_000, co2: '3,120 t CO₂e' },
    walkthrough: { shock: 'JIS seat-set truck runs 95 min late against a 70-min buffer', decision: 'Resequence Line 4 + premium shuttle for 2 sequence racks', impactUsd: 268_000, servicePts: 3.1 },
  },

  retail: {
    network: '3 fulfilment centres · 214 stores · dark-store pilot (sample)',
    kpis: [
      { label: 'OTIF', value: '93.6%', delta: '+0.9 pts', up: true, spark: [90.8, 91.5, 92.1, 92.6, 93.1, 93.6] },
      { label: 'On-shelf availability', value: '96.2%', delta: '+0.7 pts', up: true, spark: [94.1, 94.8, 95.2, 95.6, 95.9, 96.2] },
      { label: 'DIO', value: '39 days', delta: '−5 days', up: true, spark: [48, 46, 44, 42, 40, 39] },
      { label: 'Forecast MAPE', value: '21.4%', delta: '−1.8 pts', up: true, spark: [26, 24.8, 23.9, 22.7, 22.0, 21.4] },
      { label: 'Perfect order', value: '90.9%', delta: '+1.0 pts', up: true, spark: [87.9, 88.6, 89.2, 89.8, 90.4, 90.9] },
      { label: 'Returns rate', value: '11.8%', delta: '−0.6 pts', up: true, spark: [13.6, 13.1, 12.8, 12.4, 12.1, 11.8] },
    ],
    forecast: fc(520, 0.055),
    exceptions: [
      { id: 'EX-R71', title: 'Promo SKU cover 2.1 days — top 30 stores', detail: 'Sell-through 38% above promo forecast; split next DC wave or cap online promise.', severity: 'High' },
      { id: 'EX-R70', title: 'Returns backlog 14,200 units', detail: 'Grading queue at FC-2; resaleable stock missing the weekend peak.', severity: 'High' },
      { id: 'EX-R69', title: 'Supplier fill rate 87% — seasonal range', detail: 'Short shipments on 9 of 40 lines; substitute range decision due.', severity: 'Medium' },
      { id: 'EX-R68', title: 'Store inventory accuracy 94.1%', detail: 'Cycle-count variance concentrated in high-shrink categories.', severity: 'Medium' },
    ],
    shipments: [
      { id: 'SHP-R512', lane: 'FC-1 → Metro store cluster (38 stores)', mode: 'Road multi-drop', eta: 'Tomorrow 06:00', status: 'At risk', risk: 66, value: '$188k', issue: 'Promo wave volume +22%' },
      { id: 'SHP-R498', lane: 'Port → FC-2 (seasonal import)', mode: 'Ocean FCL', eta: 'Jan 08', status: 'Delayed', risk: 79, value: '$720k', issue: 'Berth delay +5d' },
      { id: 'SHP-R491', lane: 'Vendor → FC-3 (replenishment)', mode: 'Road FTL', eta: 'Dec 30', status: 'On track', risk: 18, value: '$96k', issue: '—' },
    ],
    perfectOrder: { onTime: 95.8, complete: 97.4, damageFree: 98.7, correctDocs: 98.9 },
    board: { cashToCash: '18 days', spendAtRiskUsd: 22_600_000, co2: '2,104 t CO₂e' },
    walkthrough: { shock: 'Promo sell-through runs 38% hot; top stores hold 2.1 days of cover', decision: 'Split the DC wave to top-30 stores, cap online promise at 48h', impactUsd: 244_000, servicePts: 2.9 },
  },
  fnb: {
    network: '2 production sites · 4 chilled DCs · 1,850 delivery points (sample)',
    kpis: [
      { label: 'OTIF', value: '95.9%', delta: '+0.5 pts', up: true, spark: [94.2, 94.8, 95.1, 95.4, 95.7, 95.9] },
      { label: 'Cold-chain integrity', value: '98.9%', delta: '+0.3 pts', up: true, spark: [97.8, 98.1, 98.4, 98.6, 98.8, 98.9] },
      { label: 'Waste / shrink', value: '2.4%', delta: '−0.5 pts', up: true, spark: [3.6, 3.3, 3.0, 2.8, 2.6, 2.4] },
      { label: 'Forecast MAPE', value: '14.7%', delta: '−1.1 pts', up: true, spark: [18.2, 17.1, 16.3, 15.6, 15.1, 14.7] },
      { label: 'Perfect order', value: '93.1%', delta: '+0.6 pts', up: true, spark: [91.2, 91.9, 92.3, 92.7, 92.9, 93.1] },
      { label: 'Shelf-life on delivery', value: '78%', delta: '+2.0 pts', up: true, spark: [71, 73, 74, 76, 77, 78] },
    ],
    forecast: fc(340, 0.028),
    exceptions: [
      { id: 'EX-F41', title: 'Short-dated stock — chilled ready meals', detail: '6,800 cases at <40% shelf life; FEFO push to high-throughput customers advised.', severity: 'High' },
      { id: 'EX-F40', title: 'Reefer temperature drift — lane DC-2→North', detail: '+1.6°C over 4h against 0–4°C spec; QA disposition on arrival.', severity: 'High' },
      { id: 'EX-F39', title: 'Ingredient cover 5 days — dairy', detail: 'Supplier allocation cut; alternate approved source at +6% cost.', severity: 'Medium' },
      { id: 'EX-F38', title: 'Case-fill below 97% — beverages', detail: 'Line 3 changeover losses; sequence review due.', severity: 'Medium' },
    ],
    shipments: [
      { id: 'SHP-F204', lane: 'DC-2 → North region (0–4°C)', mode: 'Road reefer', eta: 'Today 18:40', status: 'At risk', risk: 63, value: '$142k', issue: 'Temp drift +1.6°C' },
      { id: 'SHP-F197', lane: 'Plant 1 → DC-4 (frozen)', mode: 'Road reefer', eta: 'Dec 30', status: 'On track', risk: 14, value: '$210k', issue: '—' },
      { id: 'SHP-F190', lane: 'Import → Plant 2 (ingredients)', mode: 'Ocean reefer', eta: 'Jan 05', status: 'At risk', risk: 57, value: '$386k', issue: 'Port health inspection queue' },
    ],
    perfectOrder: { onTime: 96.9, complete: 98.4, damageFree: 98.8, correctDocs: 98.7 },
    board: { cashToCash: '24 days', spendAtRiskUsd: 12_900_000, co2: '1,476 t CO₂e' },
    walkthrough: { shock: '6,800 short-dated cases risk write-off inside 72 hours', decision: 'FEFO push + promo bundle to high-throughput customers', impactUsd: 158_000, servicePts: 1.6 },
  },
  logistics: {
    network: '6 hubs · 340 lanes · 28 client contracts (sample)',
    kpis: [
      { label: 'OTIF', value: '94.8%', delta: '+0.7 pts', up: true, spark: [92.6, 93.2, 93.7, 94.1, 94.5, 94.8] },
      { label: 'Dock-to-stock', value: '6.4 h', delta: '−1.2 h', up: true, spark: [9.1, 8.4, 7.8, 7.2, 6.8, 6.4] },
      { label: 'Cost / shipment', value: '$38.20', delta: '−3.1%', up: true, spark: [42.1, 41.3, 40.4, 39.6, 38.9, 38.2] },
      { label: 'Forecast MAPE', value: '16.9%', delta: '−0.9 pts', up: true, spark: [20.4, 19.3, 18.5, 17.8, 17.3, 16.9] },
      { label: 'Perfect order', value: '92.4%', delta: '+0.8 pts', up: true, spark: [90.1, 90.8, 91.3, 91.8, 92.1, 92.4] },
      { label: 'CO₂ / shipment', value: '96 kg', delta: '−4.8%', up: true, spark: [108, 104, 102, 100, 98, 96] },
    ],
    forecast: fc(760, 0.04),
    exceptions: [
      { id: 'EX-L88', title: 'Client SLA at risk — Hub 3 backlog', detail: 'Dock-to-stock 11h vs 8h SLA; 2,300 pallets queued after carrier bunching.', severity: 'High' },
      { id: 'EX-L87', title: 'Lane yield negative — 4 contract lanes', detail: 'Fuel + toll rises outran indexation; renegotiation pack due.', severity: 'High' },
      { id: 'EX-L86', title: 'Driver hours shortage — weekend roster', detail: 'Coverage 82% for Saturday waves; agency decision by Thursday.', severity: 'Medium' },
      { id: 'EX-L85', title: 'Damage claims up 18% — fragile category', detail: 'Packaging spec review with top client.', severity: 'Medium' },
    ],
    shipments: [
      { id: 'SHP-L902', lane: 'Hub 3 → Client DC (retail)', mode: 'Road FTL', eta: 'Today 21:00', status: 'Delayed', risk: 74, value: '$260k', issue: 'Hub backlog' },
      { id: 'SHP-L887', lane: 'Port → Hub 1 (import deconsolidation)', mode: 'Drayage', eta: 'Dec 31', status: 'At risk', risk: 59, value: '$410k', issue: 'Chassis shortage' },
      { id: 'SHP-L879', lane: 'Hub 5 → Hub 6 (linehaul)', mode: 'Road linehaul', eta: 'Dec 30', status: 'On track', risk: 15, value: '$88k', issue: '—' },
    ],
    perfectOrder: { onTime: 96.1, complete: 98.0, damageFree: 99.0, correctDocs: 99.1 },
    board: { cashToCash: '41 days', spendAtRiskUsd: 16_700_000, co2: '4,208 t CO₂e' },
    walkthrough: { shock: 'Carrier bunching pushes Hub 3 dock-to-stock to 11h against an 8h SLA', decision: 'Overflow crew + priority client waves; defer non-SLA freight 24h', impactUsd: 196_000, servicePts: 2.2 },
  },
};

/** Perfect Order Rate from its four components (multiplicative, SCOR-style).
 *  Credible sample: 96.4 × 98.1 × 99.2 × 98.0 ≈ 91.9% — never the old 33%. */
export function perfectOrderRate(c: { onTime: number; complete: number; damageFree: number; correctDocs: number }): number {
  const p = (x: number) => Math.min(100, Math.max(0, x)) / 100;
  return Math.round(p(c.onTime) * p(c.complete) * p(c.damageFree) * p(c.correctDocs) * 1000) / 10;
}

/* ---------------- KPI lineage ("Explain this number") ---------------- */
export interface Lineage { formula: string; inputs: string; source: string; refresh: string }
export const KPI_LINEAGE: Record<string, Lineage> = {
  'OTIF': { formula: 'Orders delivered on promised date AND complete ÷ total orders', inputs: 'Order promise dates, ASN + POD timestamps, shipped vs ordered qty', source: 'Sample order book (demo) → ERP order + TMS POD in pilot', refresh: 'Daily in pilot; static sample here' },
  'Fill rate': { formula: 'Units filled from stock without backorder ÷ units demanded', inputs: 'Demand lines, allocation results, backorder flags', source: 'Sample allocation run → ERP ATP in pilot', refresh: 'Daily in pilot' },
  'DIO': { formula: 'Average inventory value ÷ COGS × 365', inputs: 'Inventory valuation snapshots, COGS ledger', source: 'Sample balance → ERP inventory + finance in pilot', refresh: 'Weekly in pilot' },
  'Forecast MAPE': { formula: 'Σ|actual − forecast| ÷ Σactual (WMAPE, zero-actual periods counted)', inputs: 'Frozen forecast snapshots vs shipped actuals', source: 'Sample forecast table → planning system in pilot', refresh: 'Monthly S&OP cycle' },
  'Perfect order': { formula: 'On-time % × Complete % × Damage-free % × Correct-docs % (SCOR)', inputs: 'POD time, fill, damage claims, invoice accuracy', source: 'Sample components shown on card → TMS + QMS + billing in pilot', refresh: 'Weekly in pilot' },
  'Cold-chain integrity': { formula: 'Shipments with zero time-out-of-range ÷ monitored shipments', inputs: 'Logger time-series vs 2–8°C (or CRT) limits, stability budget', source: 'Sample logger summary → IoT loggers in pilot', refresh: 'Per shipment in pilot' },
  'Line-stop minutes': { formula: 'Σ minutes assembly line halted for material shortage', inputs: 'MES downtime codes filtered to material starvation', source: 'Sample MES extract → MES in pilot', refresh: 'Per shift in pilot' },
  'Expiry write-off': { formula: 'Expired/obsolete value written off ÷ inventory value', inputs: 'Batch expiry dates, write-off postings', source: 'Sample batch ledger → ERP batch mgmt in pilot', refresh: 'Monthly in pilot' },
  'Premium freight': { formula: 'Expedite freight spend above contracted mode, per week', inputs: 'Freight invoices flagged expedite vs planned mode', source: 'Sample freight ledger → TMS invoicing in pilot', refresh: 'Weekly in pilot' },
  'CO₂ / shipment': { formula: 'Σ (tonne-km × mode emission factor) ÷ shipments', inputs: 'Lane distance, weight, mode; GLEC/DEFRA factors', source: 'Sample lanes → TMS + factor library in pilot', refresh: 'Monthly in pilot' },
  'On-shelf availability': { formula: 'Store-SKU checks found available ÷ checks performed', inputs: 'Store inventory snapshots, sales-based availability inference', source: 'Sample store feed → POS + store inventory in pilot', refresh: 'Daily in pilot' },
  'Returns rate': { formula: 'Units returned ÷ units sold (rolling 28 days)', inputs: 'Returns receipts, sales units by category', source: 'Sample returns ledger → WMS/RMA in pilot', refresh: 'Weekly in pilot' },
  'Waste / shrink': { formula: 'Written-off + shrink value ÷ sales value', inputs: 'Write-off postings, stock counts, sales', source: 'Sample waste ledger → ERP inventory in pilot', refresh: 'Weekly in pilot' },
  'Shelf-life on delivery': { formula: 'Remaining shelf life at delivery ÷ total shelf life', inputs: 'Batch expiry, delivery timestamp, product shelf life', source: 'Sample batch data → WMS batch mgmt in pilot', refresh: 'Per delivery in pilot' },
  'Dock-to-stock': { formula: 'Median hours from dock arrival scan to putaway-complete scan', inputs: 'WMS receipt + putaway timestamps', source: 'Sample WMS events → WMS in pilot', refresh: 'Per shift in pilot' },
  'Cost / shipment': { formula: 'Total transport + handling cost ÷ shipments', inputs: 'Carrier invoices, labour cost, shipment count', source: 'Sample cost ledger → TMS + WMS in pilot', refresh: 'Weekly in pilot' },
  'Freight / unit': { formula: 'Total freight spend ÷ units shipped', inputs: 'Freight invoices, shipped units', source: 'Sample ledger → TMS in pilot', refresh: 'Weekly in pilot' },
};
export const lineageFor = (label: string): Lineage => KPI_LINEAGE[label] ?? {
  formula: 'Deterministic calculation in src/calc.ts (unit-tested)',
  inputs: 'Module inputs shown on screen',
  source: 'Sample data in demo → your systems in pilot',
  refresh: 'On input change',
};

/* ---------------- What changed since last login ---------------- */
export interface ChangeItem { label: string; detail: string; tone: 'risk' | 'watch' | 'good'; target: string }
export function whatChanged(vertical: Vertical, lastSeenAt: number | null, now = Date.now()): { sinceLabel: string; items: ChangeItem[] } {
  const d = VERTICAL_DATA[vertical];
  const hours = lastSeenAt ? Math.max(0, (now - lastSeenAt) / 3_600_000) : null;
  const sinceLabel = hours === null ? 'First session in this workspace'
    : hours < 1 ? 'Since you were last here (<1h ago)'
    : hours < 48 ? `Since you were last here (${Math.round(hours)}h ago)`
    : `Since you were last here (${Math.round(hours / 24)}d ago)`;
  const worst = [...d.shipments].sort((a, b) => b.risk - a.risk)[0];
  const high = d.exceptions.filter((e) => e.severity === 'High');
  return {
    sinceLabel,
    items: [
      { label: `${high.length} high-severity exceptions open`, detail: high[0]?.title ?? 'No high exceptions', tone: high.length ? 'risk' : 'good', target: 'control' },
      { label: `Highest-risk lane: ${worst.lane}`, detail: `${worst.issue} · risk ${worst.risk}/100 · ${worst.value} exposed`, tone: worst.risk >= 70 ? 'risk' : 'watch', target: 'control' },
      { label: `OTIF ${d.kpis[0].value} (${d.kpis[0].delta})`, detail: 'vs last cycle on the sample network', tone: d.kpis[0].up ? 'good' : 'watch', target: 'analytics' },
      { label: `Perfect order ${perfectOrderRate(d.perfectOrder)}%`, detail: `On-time ${d.perfectOrder.onTime}% × complete ${d.perfectOrder.complete}% × damage-free ${d.perfectOrder.damageFree}% × docs ${d.perfectOrder.correctDocs}%`, tone: 'good', target: 'analytics' },
    ],
  };
}

/* ---------------- Decision journal ---------------- */
export interface Decision {
  id: string; at: number; title: string; context: string; decision: string;
  owner: string; expectedImpactUsd: number; status: 'open' | 'done' | 'scored';
  outcome?: string;
}
export function makeDecision(partial: Partial<Decision>): Decision {
  return {
    id: `DEC-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
    at: Date.now(),
    title: (partial.title ?? '').trim() || 'Untitled decision',
    context: (partial.context ?? '').trim(),
    decision: (partial.decision ?? '').trim(),
    owner: (partial.owner ?? '').trim() || 'Unassigned',
    expectedImpactUsd: Number.isFinite(partial.expectedImpactUsd) ? Math.max(0, partial.expectedImpactUsd as number) : 0,
    status: partial.status ?? 'open',
    outcome: partial.outcome,
  };
}
export function scoreDecision(d: Decision, outcome: string): Decision {
  return { ...d, status: 'scored', outcome: outcome.trim() };
}

/* ---------------- Scenario branching (local save / fork / compare) ---------------- */
export interface ScenarioBranch {
  id: string; name: string; parentId: string | null; createdAt: number;
  vertical: Vertical;
  inputs: { demandShockPct: number; supplyShiftPct: number; leadWeeks: number; tariffPct: number };
}
export function scenarioOutcome(s: ScenarioBranch): { servicePct: number; cashUsd: number; co2t: number; risk: number } {
  const base = { servicePct: 94.2, cashUsd: 8_400_000, co2t: 2554, risk: 42 };
  const { demandShockPct: dmd, supplyShiftPct: sup, leadWeeks: lead, tariffPct: tar } = s.inputs;
  const service = clamp(base.servicePct - Math.max(0, dmd - sup) * 0.35 - Math.max(0, lead - 4) * 1.6 + Math.max(0, sup - dmd) * 0.08, 55, 99.5);
  const cash = Math.max(0, base.cashUsd * (1 + (dmd * 0.6 + sup * 0.9 + tar * 1.4) / 100) + Math.max(0, lead - 4) * 420_000);
  const co2 = Math.max(0, base.co2t * (1 + (sup * 0.5 + Math.max(0, dmd) * 0.3) / 100));
  const risk = clamp(base.risk + Math.max(0, dmd) * 0.8 + Math.max(0, lead - 4) * 6 + tar * 0.5 - sup * 0.7, 0, 100);
  return { servicePct: round1(service), cashUsd: Math.round(cash), co2t: Math.round(co2), risk: Math.round(risk) };
}
export function forkScenario(parent: ScenarioBranch, name: string): ScenarioBranch {
  return {
    ...parent,
    id: `SCN-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
    name: name.trim() || `${parent.name} (fork)`,
    parentId: parent.id,
    createdAt: Date.now(),
    inputs: { ...parent.inputs },
  };
}
export function compareScenarios(a: ScenarioBranch, b: ScenarioBranch) {
  const oa = scenarioOutcome(a); const ob = scenarioOutcome(b);
  return {
    a: oa, b: ob,
    delta: {
      servicePts: round1(ob.servicePct - oa.servicePct),
      cashUsd: ob.cashUsd - oa.cashUsd,
      co2t: ob.co2t - oa.co2t,
      risk: ob.risk - oa.risk,
    },
  };
}

/* ---------------- Data-quality cockpit ---------------- */
export interface DqIssue { field: string; issue: string; count: number; severity: 'high' | 'medium' | 'low'; fix: string }
export function dataQualityCockpit(rows: Record<string, unknown>[], keyField = 'sku') {
  const fields = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  const issues: DqIssue[] = [];
  const fieldScores = fields.map((field) => {
    const values = rows.map((r) => r[field]);
    const missing = values.filter((v) => v === undefined || v === null || String(v).trim() === '').length;
    const numeric = values.map((v) => (typeof v === 'number' ? v : parseFloat(String(v)))).filter(Number.isFinite);
    const negatives = numeric.filter((v) => v < 0).length;
    const zeros = numeric.filter((v) => v === 0).length;
    const sorted = [...numeric].sort((a, b) => a - b);
    const median = sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;
    const outliers = median > 0 ? numeric.filter((v) => v > median * 20).length : 0;
    if (missing) issues.push({ field, issue: 'Missing values', count: missing, severity: missing / Math.max(1, rows.length) > 0.1 ? 'high' : 'medium', fix: `Backfill ${field} from source system or set a governed default` });
    if (negatives) issues.push({ field, issue: 'Negative values', count: negatives, severity: 'high', fix: `Reject negative ${field} at entry; check returns/credit sign convention` });
    if (zeros && /lead|price|cost|demand/i.test(field)) issues.push({ field, issue: 'Zero where a positive value is expected', count: zeros, severity: 'medium', fix: `Confirm true zero vs not-yet-maintained ${field}` });
    if (outliers) issues.push({ field, issue: 'Extreme outliers (>20× median)', count: outliers, severity: 'medium', fix: `Verify units (each vs case/pallet) for ${field}` });
    const penalty = (missing / Math.max(1, rows.length)) * 80 + negatives * 12 + outliers * 6;
    return { field, missing, negatives, zeros, outliers, score: Math.max(0, Math.round(100 - penalty)) };
  });
  const keys = rows.map((r) => String(r[keyField] ?? '').trim()).filter(Boolean);
  const duplicates = keys.length - new Set(keys).size;
  if (duplicates) issues.push({ field: keyField, issue: 'Duplicate keys', count: duplicates, severity: 'high', fix: `Merge duplicate ${keyField} golden records before planning` });
  const score = fieldScores.length
    ? Math.max(0, Math.round(fieldScores.reduce((s, f) => s + f.score, 0) / fieldScores.length - duplicates * 6))
    : 100;
  const grade = score >= 90 ? 'A — pilot-ready' : score >= 75 ? 'B — usable with fixes' : score >= 55 ? 'C — clean before pilot' : 'D — do not plan on this yet';
  return { rowCount: rows.length, score, grade, duplicates, fieldScores, issues: issues.sort((a, b) => sevRank(a.severity) - sevRank(b.severity)) };
}
const sevRank = (s: DqIssue['severity']) => (s === 'high' ? 0 : s === 'medium' ? 1 : 2);

/* ---------------- Audit export ---------------- */
export interface AuditLike { at: number; action: string; detail: string }
export function auditToCsv(entries: AuditLike[], decisions: Decision[] = []): string {
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const lines = ['timestamp_iso,type,action_or_title,detail_or_decision,owner,expected_impact_usd,status'];
  for (const e of entries) lines.push([new Date(e.at).toISOString(), 'audit', e.action, e.detail, '', '', ''].map(esc).join(','));
  for (const d of decisions) lines.push([new Date(d.at).toISOString(), 'decision', d.title, d.decision, d.owner, d.expectedImpactUsd, d.status].map(esc).join(','));
  return lines.join('\n');
}
export function auditToJson(entries: AuditLike[], decisions: Decision[] = []): string {
  return JSON.stringify({ exportedAt: new Date().toISOString(), note: 'ORBIT SCM browser-local audit + decision journal export', audit: entries, decisions }, null, 2);
}

/* ---------------- Director walkthrough (90 seconds, quantified ending) ---------------- */
export interface WalkStep { title: string; body: string; view: string; seconds: number }
export function walkthroughSteps(vertical: Vertical): WalkStep[] {
  const d = VERTICAL_DATA[vertical];
  const label = VERTICALS.find((v) => v.id === vertical)?.label;
  return [
    { title: `Your network, one screen — ${label}`, body: `${d.network}. OTIF ${d.kpis[0].value}, perfect order ${perfectOrderRate(d.perfectOrder)}%. Every number carries lineage: click “Explain” on any KPI.`, view: 'home', seconds: 15 },
    { title: 'The exception that matters', body: d.exceptions[0].title + ' — ' + d.exceptions[0].detail, view: 'control', seconds: 20 },
    { title: 'Shock it in the War Room', body: d.walkthrough.shock + '. Watch service, cash and CO₂ move together — not in three separate spreadsheets.', view: 'warroom', seconds: 25 },
    { title: 'Decide, with the trade-off priced', body: d.walkthrough.decision + '.', view: 'warroom', seconds: 20 },
    { title: 'Log it. Score it later.', body: `Expected impact $${d.walkthrough.impactUsd.toLocaleString()} protected and +${d.walkthrough.servicePts} service points. The decision journal records owner, rationale and outcome — audit-exportable.`, view: 'journal', seconds: 10 },
  ];
}
export const walkthroughTotalSeconds = (steps: WalkStep[]) => steps.reduce((s, x) => s + x.seconds, 0);

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number.isFinite(n) ? n : lo));
const round1 = (n: number) => Math.round(n * 10) / 10;
