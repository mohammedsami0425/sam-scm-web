import { useEffect, useMemo, useRef, useState } from 'react';
import { FlaskConical, Search, Sparkles } from 'lucide-react';
import { Page, Card, Metric, Bar, SampleNote } from './ui';
import { fmt, money } from './calc';

export type LabGroup = 'Intelligence' | 'Operations' | 'Procurement' | 'Finance' | 'Experience' | 'Future';
export const LAB_GROUPS: LabGroup[] = ['Intelligence', 'Operations', 'Procurement', 'Finance', 'Experience', 'Future'];

interface LabTool {
  id: string; name: string; group: LabGroup; desc: string;
  inputs: [string, number, number, number, string][]; // label,min,max,default,unit
  outs: [string, string, string];
  calc: (a: number, b: number, c: number) => [number, number, number];
  fmtOut: [(n: number) => string, (n: number) => string, (n: number) => string];
  verdict: (o: [number, number, number]) => string;
}

/* Concept Lab — interactive concept mock-ups, pilot builds on your data.
   Every output is clamped in tool() below: percentages/scores to 0–100,
   signed changes (SP, where a negative is meaningful: forecast move,
   stockout change, cost impact) to −100…+100, everything else
   (days, hours, money, counts) to ≥ 0. Formatters clamp again as a belt
   to that braces, so no slider combination can render a negative day,
   a >100% risk, or a NaN. */
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number.isFinite(n) ? n : 0));
const P = (n: number) => `${fmt(clamp(n, 0, 100), 1)}%`;
const SP = (n: number) => `${clamp(n, -100, 100) > 0 ? '+' : ''}${fmt(clamp(n, -100, 100), 1)}%`;
const N = (n: number) => fmt(Math.round(clamp(n, 0, 1e12)));
const D = (n: number) => `${fmt(clamp(n, 0, 1e9), 1)} days`;
const H = (n: number) => `${fmt(clamp(n, 0, 1e9), 1)} h`;
const M = (n: number) => money(clamp(n, 0, 1e12));
const K = (n: number) => `${fmt(clamp(n, 0, 1e9), 1)}k`;
const T = (n: number) => `${fmt(clamp(n, 0, 1e9), 1)} t`;
const S = (n: number) => `${fmt(clamp(n, 0, 100), 0)}/100`;

function tool(id: string, name: string, group: LabGroup, desc: string,
  inputs: LabTool['inputs'], outs: LabTool['outs'], calc: LabTool['calc'],
  fmtOut: LabTool['fmtOut'], verdict: LabTool['verdict']): LabTool {
  const clamped: LabTool['calc'] = (a, b, c) =>
    calc(a, b, c).map((v, i) =>
      fmtOut[i] === P || fmtOut[i] === S ? clamp(v, 0, 100)
        : fmtOut[i] === SP ? clamp(v, -100, 100)
          : clamp(v, 0, 1e12)) as [number, number, number];
  return { id, name, group, desc, inputs, outs, calc: clamped, fmtOut, verdict };
}

export const LAB_TOOLS: LabTool[] = [
  /* ---------- Intelligence (9) ---------- */
  tool('forecast-explainer', 'AI Forecast Explainer', 'Intelligence', 'Why did the forecast move? Driver attribution in plain language.',
    [['Promo uplift', 0, 60, 18, '%'], ['Seasonality index', 50, 180, 124, ''], ['Price change', -20, 20, -5, '%']],
    ['Forecast change', 'Promo share of move', 'Confidence'], (a, b, c) => [a * 0.7 + (b - 100) * 0.45 - c * 1.6, Math.abs(a * 0.7) / (Math.abs(a * 0.7) + Math.abs((b - 100) * 0.45) + Math.abs(c * 1.6) + 0.001) * 100, 88 - Math.abs(c)],
    [SP, P, P], (o) => o[0] > 20 ? 'Demand surge is real, not noise — pre-build cover before the promo window.' : o[0] < -10 ? 'Demand is falling — trim cover before it becomes excess.' : 'Move is explainable and moderate — hold safety stock, watch weekly.'),
  tool('anomaly-radar', 'Anomaly Radar', 'Intelligence', 'Orders, lead times and prices scanned for statistical outliers.',
    [['Signals / day', 100, 20000, 4200, ''], ['Sensitivity', 1, 5, 3, 'σ'], ['False-alarm tolerance', 0, 10, 4, '%']],
    ['Anomalies flagged', 'True-positive rate', 'Analyst hours saved / wk'], (a, b, c) => [a * (0.012 - b * 0.0016), 62 + b * 6 - c, a * 0.004],
    [N, P, H], (o) => o[1] > 75 ? 'Signal quality is high — route flags straight to owners.' : 'Tune sensitivity before alert fatigue kills trust.'),
  tool('decision-replay', 'Decision Replay', 'Intelligence', 'Re-run last quarter’s decisions with hindsight to learn, not blame.',
    [['Decisions logged', 10, 500, 140, ''], ['Override rate', 0, 60, 22, '%'], ['Avg decision value', 1, 500, 85, '$k']],
    ['Overrides that helped', 'Value of learning', 'Playbook updates'], (a, b, c) => [a * b / 100 * 0.58, a * c * 14, a * 0.09],
    [N, M, N], () => 'Codify the winning overrides into policy — instinct becomes system.'),
  tool('war-room', 'Scenario War Room', 'Intelligence', 'Port strike + demand spike + FX shock, played live with the team.',
    [['Disruption severity', 1, 10, 6, '/10'], ['Buffer weeks', 0, 12, 4, 'wk'], ['Alternate capacity', 0, 100, 35, '%']],
    ['Service retained', 'Revenue at risk', 'Recovery time'], (a, b, c) => [96 - a * 5.2 + b * 1.8 + c * 0.22, a * 420000 - c * 3800 - b * 9000, Math.max(0.5, a * 3.0 - b * 1.1 + c * 0.02)],
    [P, M, D], (o) => o[0] > 85 ? 'Resilient posture — this scenario is survivable.' : 'Fragile — buy buffer or qualify alternates now.'),
  tool('digital-twin', 'Digital Twin What-If', 'Intelligence', 'A living mirror of your network for safe experimentation.',
    [['Nodes modelled', 5, 300, 86, ''], ['Data freshness', 0, 100, 78, '%'], ['Scenarios / month', 1, 60, 18, '']],
    ['Twin fidelity', 'Decisions de-risked', 'Avoided cost / yr'], (a, b, c) => [b * 0.82 + Math.min(15, a / 12), c * 2.4, c * 46000],
    [P, N, M], () => 'Every scenario run in the twin is a mistake not made in reality.'),
  tool('news-signal', 'Supplier News Signal', 'Intelligence', 'Global news, weather and port signals mapped to your suppliers.',
    [['Suppliers watched', 10, 2000, 340, ''], ['Signal sources', 1, 40, 14, ''], ['Alert threshold', 1, 10, 6, '/10']],
    ['Alerts / week', 'Lead time gained', 'Disruptions pre-empted / yr'], (a, b, c) => [a * b * 0.004 / c * 6, 2 + b * 0.35, a * 0.03],
    [N, D, N], () => 'Days of warning are worth more than any expedite budget.'),
  tool('demand-sensing', 'Demand Sensing', 'Intelligence', 'POS, weather and social signals blended into a 14-day demand view.',
    [['Signal streams', 1, 20, 7, ''], ['POS coverage', 0, 100, 64, '%'], ['Horizon', 3, 30, 14, 'days']],
    ['Short-term accuracy gain', 'Stockout reduction', 'Waste reduction'], (a, b, c) => [(a * 1.1 + b * 0.14) * Math.max(0.45, 1 - (c - 3) * 0.018), b * 0.22 + a + Math.min(6, c * 0.18), b * 0.16 * Math.max(0.5, 1 - (c - 3) * 0.012)],
    [P, P, P], () => 'Sensing wins the last two weeks; planning wins the next two quarters.'),
  tool('root-cause', 'Root-Cause Tree', 'Intelligence', 'From symptom to systemic cause in five guided whys.',
    [['Incidents / month', 5, 400, 86, ''], ['Repeat rate', 0, 80, 34, '%'], ['Avg incident cost', 100, 50000, 4200, '$']],
    ['Systemic causes found', 'Repeat incidents avoided', 'Annual saving'], (a, b, c) => [a * 0.14, a * b / 100 * 0.55, a * b / 100 * c * 6.6],
    [N, N, M], () => 'Fix the system, not the shift — repeats are policy failures.'),
  tool('kpi-autopilot', 'KPI Autopilot', 'Intelligence', 'KPIs that explain themselves and assign their own actions.',
    [['KPIs tracked', 5, 120, 38, ''], ['Auto-actions enabled', 0, 100, 45, '%'], ['Review cadence', 1, 30, 7, 'days']],
    ['Insights / week', 'Actions auto-created', 'Meeting hours saved / mo'], (a, b, c) => [a * 0.7, a * b / 100 * 0.8, a * 0.35 + 30 / c],
    [N, N, H], () => 'Dashboards report; autopilot resolves. That is the upgrade.'),

  /* ---------- Operations (9) ---------- */
  tool('dock-scheduler', 'Dock Door Scheduler', 'Operations', 'Inbound appointments sequenced to kill yard queues.',
    [['Trucks / day', 10, 300, 92, ''], ['Dock doors', 2, 60, 14, ''], ['Avg unload', 15, 180, 55, 'min']],
    ['Door utilisation', 'Avg truck wait', 'Detention cost saved / mo'], (a, b, c) => [a * c / (b * 720) * 100, Math.min(240, Math.max(4, a * c / b / 38)), a * (18 + Math.min(140, a * c / b / 6))],
    [P, (n) => `${fmt(clamp(n, 0, 1e9), 0)} min`, M], (o) => o[0] > 85 ? 'Doors are the constraint — stagger appointments or add a shift.' : 'Healthy flow — protect the appointment discipline.'),
  tool('yard-flow', 'Yard Flow Optimizer', 'Operations', 'Trailer moves choreographed like air-traffic control.',
    [['Trailers in yard', 20, 600, 210, ''], ['Shunters', 1, 12, 3, ''], ['Moves / day', 20, 500, 164, '']],
    ['Moves per shunter-hour', 'Dwell time', 'Idle trailer-days freed'], (a, b, c) => [Math.min(18, c / (b * 8)), Math.min(72, a / c * 24), a * 0.12 + c * 0.04],
    [(n) => fmt(clamp(n, 0, 1e9), 1), H, N], () => 'The yard is a warehouse without a roof — manage it like one.'),
  tool('pick-path', 'Pick Path Optimizer', 'Operations', 'Golden-zone routing that cuts picker travel to the bone.',
    [['Lines / day', 500, 60000, 12400, ''], ['Pickers', 2, 200, 38, ''], ['Avg travel / line', 5, 120, 42, 'm']],
    ['Travel saved / day', 'Lines per picker-hour', 'Labour saving / yr'], (a, b, c) => [a * c * 0.31 / 1000, Math.min(220, a / (b * 7.5) * 1.18), a * c * 2.1],
    [(n) => `${fmt(clamp(n, 0, 1e9), 1)} km`, (n) => fmt(clamp(n, 0, 1e9), 1), M], () => 'Travel is 50% of pick cost — every metre removed is margin.'),
  tool('slotting-heat', 'Slotting Heat Map', 'Operations', 'Velocity heat mapped onto your racking, re-slotted weekly.',
    [['SKUs', 500, 80000, 18400, ''], ['A-SKU share of picks', 30, 90, 68, '%'], ['Re-slot cadence', 1, 30, 7, 'days']],
    ['Pick-face hit rate', 'Replenishments avoided', 'Throughput gain'], (a, b, c) => [(b * 0.9 + 18) * Math.max(0.55, 1 - (c - 1) * 0.015), a * 0.012 * Math.max(0.7, 1.15 - (c - 1) * 0.01), b * 0.24 * Math.max(0.55, 1 - (c - 1) * 0.015)],
    [P, N, P], () => 'Slotting decays daily; weekly re-slotting keeps the golden zone golden.'),
  tool('labor-planner', 'Labor Wave Planner', 'Operations', 'Staffing matched to the order wave, not the roster habit.',
    [['Peak orders / day', 500, 80000, 21000, ''], ['Peak-to-average', 1, 4, 2.1, '×'], ['Cross-trained share', 0, 100, 46, '%']],
    ['FTE required (peak)', 'Overtime avoided', 'Cost per order'], (a, b, c) => [a / 340 * (1 - c * 0.0015), Math.min(85, (b - 1) * 18 + c * 0.25), 4.2 + b * 0.35 - c * 0.016],
    [N, P, (n) => money(clamp(n, 0, 1e9), 2)], () => 'Flex labour + cross-training beats permanent peak staffing.'),
  tool('bottleneck', 'Bottleneck Hunter', 'Operations', 'Theory-of-constraints scan across every workstation.',
    [['Stations', 3, 80, 24, ''], ['Bottleneck utilisation', 50, 100, 94, '%'], ['Buffer before constraint', 0, 8, 2, 'h']],
    ['Throughput headroom', 'WIP reduction potential', 'Revenue unlocked / yr'], (a, b, c) => [100 - b + c * 2 - Math.min(10, a * 0.08), b * 0.4 * (0.7 + a / 100), (100 - b) * 38000 * (0.6 + a / 60) + c * 12000],
    [P, P, M], (o) => o[0] < 6 ? 'Constraint is starving the plant — elevate it first.' : 'Constraint has air — exploit before you invest.'),
  tool('crossdock', 'Cross-Dock Matcher', 'Operations', 'Inbound matched to outbound before it ever touches a rack.',
    [['Inbound pallets / day', 50, 3000, 640, ''], ['Match window', 1, 24, 6, 'h'], ['Outbound demand cover', 0, 100, 72, '%']],
    ['Flow-through rate', 'Touches avoided', 'Handling saving / mo'], (a, b, c) => [c * 0.78 + Math.min(14, b * 0.9), a * c / 100 * 2, a * c * 0.9],
    [P, N, M], () => 'The cheapest pallet position is the one you never use.'),
  tool('load-builder', '3D Load Builder', 'Operations', 'Cartons tetrised into trailers, containers and ULDs.',
    [['Cartons / load', 50, 3000, 880, ''], ['SKU size variance', 1, 10, 6, '/10'], ['Weight limit use', 40, 100, 82, '%']],
    ['Cube utilisation', 'Loads saved / mo', 'Damage risk index'], (a, b, c) => [88 - b * 1.6 + c * 0.09, a * 0.014 * (0.7 + c / 200), b * 4.2 + Math.max(0, c - 85) * 1.1],
    [P, N, S], (o) => o[0] > 88 ? 'Excellent cube — air is the most expensive freight.' : 'Re-sequence heavy-first and re-pack the tail.'),
  tool('maint-window', 'Maintenance Window Planner', 'Operations', 'PM scheduled into demand valleys, not production peaks.',
    [['Assets', 10, 500, 120, ''], ['PM hours / month', 20, 2000, 420, 'h'], ['Demand variability', 1, 10, 6, '/10']],
    ['PM in valleys', 'Unplanned downtime cut', 'OEE gain'], (a, b, c) => [42 + c * 3.2 + 14 * (1 - Math.exp(-b / (a * 3))), 14 + c * 1.6 + 8 * (1 - Math.exp(-b / (a * 4))), 0.8 + c * 0.2 + 0.9 * (1 - Math.exp(-b / (a * 4)))],
    [P, P, P], () => 'Maintenance in the valley is free capacity. In the peak, it is sabotage.'),

  /* ---------- Procurement (8) ---------- */
  tool('negotiation-coach', 'Negotiation Coach', 'Procurement', 'BATNA, anchors and concession curves before you sit down.',
    [['Deal value', 10, 5000, 640, '$k'], ['Supplier alternatives', 0, 10, 3, ''], ['Your walk-away gap', 0, 40, 12, '%']],
    ['Expected concession', 'BATNA strength', 'Value protected'], (a, b, c) => [3 + b * 1.6 + c * 0.2, 24 + b * 6.5 + c * 0.35, a * (3 + b * 1.6 + c * 0.2) * 10],
    [P, S, M], (o) => o[1] > 55 ? 'Strong hand — anchor high, concede slowly.' : 'Weak BATNA — qualify an alternate before negotiating.'),
  tool('clause-scanner', 'Contract Clause Scanner', 'Procurement', 'Auto-renewals, liability caps and price-escalation traps, flagged.',
    [['Contracts', 10, 2000, 380, ''], ['Avg pages', 2, 80, 24, ''], ['Renewals <90 days', 0, 100, 17, '']],
    ['Risky clauses found', 'Auto-renewal exposure', 'Review hours saved'], (a, b, c) => [a * (0.28 + b * 0.006), c * 38000, a * b * 0.012],
    [N, M, H], () => 'The clause you did not read is the price you will pay.'),
  tool('tail-spend', 'Tail Spend Hunter', 'Procurement', 'The 80% of suppliers eating 20% of spend — consolidated.',
    [['Suppliers', 100, 20000, 3400, ''], ['Tail spend share', 2, 40, 16, '%'], ['Total spend', 1, 500, 86, '$M']],
    ['Suppliers to consolidate', 'Savings potential', 'POs eliminated / yr'], (a, b, c) => [a * 0.62, c * 1e6 * b / 100 * 0.11, a * 3.4],
    [N, M, N], () => 'Tail spend is where maverick buying hides. Catalogue it.'),
  tool('diversity', 'Supplier Diversity Lens', 'Procurement', 'Inclusive sourcing measured without tokenism.',
    [['Diverse spend share', 0, 60, 14, '%'], ['Categories open', 1, 40, 12, ''], ['Mentorship capacity', 0, 20, 5, 'suppliers']],
    ['2030 trajectory', 'New diverse suppliers', 'Innovation index gain'], (a, b, c) => [a + b * 0.55 + c * 0.6, b * 1.6 + c, b * 1.1 + c * 0.5],
    [P, N, P], () => 'Diversity with capability-building compounds; quotas alone do not.'),
  tool('payterms', 'Payment Terms Optimizer', 'Procurement', 'DPO stretched without strangling supplier cash flow.',
    [['Annual spend', 1, 500, 86, '$M'], ['Current DPO', 15, 120, 48, 'days'], ['Supply-chain finance uptake', 0, 100, 40, '%']],
    ['Cash released (+15d)', 'Supplier cost impact', 'Win-win score'], (a, b, c) => [a * 1e6 / 365 * 15 * Math.max(0.25, 1.15 - b / 160), 1.2 + b * 0.018 - c * 0.016, 30 + c * 0.5 + Math.max(0, 60 - b) * 0.15],
    [M, P, S], () => 'Extend terms with SCF attached — your cash, their certainty.'),
  tool('auction-sim', 'Reverse Auction Simulator', 'Procurement', 'Test auction dynamics before inviting real bidders.',
    [['Bidders', 2, 20, 6, ''], ['Spec clarity', 0, 100, 78, '%'], ['Incumbent advantage', 0, 30, 8, '%']],
    ['Expected price drop', 'Bidder engagement', 'Risk of failed auction'], (a, b, c) => [a * 1.7 + b * 0.06 - c * 0.3, b * 0.72 + a * 1.4, 42 - b * 0.32 - a * 0.9],
    [P, P, P], (o) => o[2] > 25 ? 'Spec too fuzzy for an auction — clarify or use RFP.' : 'Auction-ready: clear spec, real competition.'),
  tool('category-canvas', 'Category Strategy Canvas', 'Procurement', 'Kraljic positioning with moves per quadrant.',
    [['Categories', 4, 80, 26, ''], ['Strategic share', 0, 60, 19, '%'], ['Market volatility', 1, 10, 6, '/10']],
    ['Leverage categories', 'Bottleneck alerts', 'Strategy coverage'], (a, b, c) => [a * (0.22 + b * 0.004), a * c * 0.02 + a * b * 0.0015, 88 - a * 0.25 + b * 0.18],
    [N, N, P], () => 'One playbook per quadrant — leverage, strategic, bottleneck, routine.'),
  tool('esg-score', 'Supplier ESG Scorecard', 'Procurement', 'Carbon, labour and governance scored into sourcing decisions.',
    [['Suppliers scored', 10, 2000, 420, ''], ['Audit coverage', 0, 100, 38, '%'], ['Weight in award', 0, 50, 15, '%']],
    ['Avg ESG score', 'High-risk suppliers', 'Scope 3 data quality'], (a, b, c) => [48 + b * 0.32, a * (1 - b / 100) * 0.16 * (1 - c / 250), b * 0.72 + c * 0.55],
    [S, N, P], () => 'What gets weighted in awards gets fixed in factories.'),

  /* ---------- Finance (8) ---------- */
  tool('margin-leak', 'Margin Leakage Detector', 'Finance', 'Rebates, surcharges and invoice errors bleeding margin quietly.',
    [['Invoices / month', 100, 50000, 8200, ''], ['Price variance rate', 0, 15, 3.4, '%'], ['Avg invoice', 50, 20000, 2400, '$']],
    ['Leakage / month', 'Recoverable share', 'Payback'], (a, b, c) => [a * c * b / 100 * 0.42, 48 + b * 2.2 + Math.min(20, c / 1000), Math.max(0.5, 4.5 - b * 0.22 - Math.min(1.2, c / 8000))],
    [M, P, (n) => `${fmt(clamp(n, 0, 1e9), 1)} mo`], () => 'Three-way match discipline pays for itself in weeks.'),
  tool('freight-audit', 'Freight Audit Engine', 'Finance', 'Every carrier invoice re-rated against contract, automatically.',
    [['Freight spend / mo', 10, 5000, 640, '$k'], ['Invoice error rate', 0, 25, 7, '%'], ['Accessorial share', 0, 40, 14, '%']],
    ['Overcharges found', 'Recovery rate', 'Net saving / yr'], (a, b, c) => [a * 1000 * (b + c * 0.18) / 100 * 0.55, 68 + b * 0.7 + c * 0.25, a * 1000 * (b + c * 0.18) / 100 * 0.55 * 12 * (68 + b * 0.7 + c * 0.25) / 100],
    [M, P, M], () => 'Carriers audit themselves in their favour. Return the compliment.'),
  tool('cash-release', 'Inventory Cash Release', 'Finance', 'Excess & obsolete stock converted back into cash.',
    [['Inventory value', 1, 200, 24, '$M'], ['Excess share', 0, 60, 21, '%'], ['Recovery on excess', 0, 100, 46, '%']],
    ['Excess identified', 'Cash releasable', 'Carrying cost saved / yr'], (a, b, c) => [a * 1e6 * b / 100, a * 1e6 * b / 100 * c / 100, a * 1e6 * b / 100 * 0.24],
    [M, M, M], () => 'Dead stock is cash in a costume. Undress it.'),
  tool('cost-to-serve', 'Cost-to-Serve Profiler', 'Finance', 'True profitability by customer, channel and order profile.',
    [['Customers', 10, 5000, 640, ''], ['Small-order share', 0, 80, 34, '%'], ['Returns rate', 0, 40, 9, '%']],
    ['Unprofitable customers', 'Margin at risk', 'Pricing actions queued'], (a, b, c) => [a * (0.08 + b * 0.0022 + c * 0.0018), a * (b * 140 + c * 260), a * (0.1 + b * 0.001 + c * 0.0015)],
    [N, M, N], () => 'Revenue is vanity; cost-to-serve is sanity.'),
  tool('fx-shield', 'FX Exposure Shield', 'Finance', 'Currency exposure mapped across purchase orders and sales.',
    [['Foreign spend share', 0, 100, 46, '%'], ['Hedge coverage', 0, 100, 55, '%'], ['FX volatility', 1, 20, 8, '%']],
    ['Unhedged exposure', 'P&L swing (±1σ)', 'Hedge recommendation'], (a, b, c) => [a * (1 - b / 100), a * c * 0.045, Math.max(b, Math.min(92, 58 + c * 2.2))],
    [P, P, P], (o) => o[0] > 30 ? 'Exposed — layer hedges before the next PO cycle.' : 'Covered — keep the rolling hedge discipline.'),
  tool('wc-twin', 'Working Capital Twin', 'Finance', 'DIO/DSO/DPO levers simulated against covenants and cash.',
    [['Revenue', 10, 2000, 240, '$M'], ['C2C improvement', 0, 40, 12, 'days'], ['Cost of capital', 2, 20, 9, '%']],
    ['Cash released', 'Interest saved / yr', 'Covenant headroom gain'], (a, b, c) => [a * 1e6 / 365 * b * 0.68, a * 1e6 / 365 * b * 0.68 * c / 100, b * 0.8],
    [M, M, P], () => 'The cheapest financing is the cash already in your chain.'),
  tool('savings-tracker', 'Savings Realisation Tracker', 'Finance', 'Negotiated savings tracked until they hit the P&L — or exposed.',
    [['Projects', 5, 300, 64, ''], ['Claimed savings', 0.1, 50, 6.4, '$M'], ['Leakage rate', 0, 70, 28, '%']],
    ['Realised savings', 'At-risk savings', 'Finance sign-off rate'], (a, b, c) => [b * 1e6 * (1 - c / 100) * (0.88 + 0.12 * (1 - Math.exp(-a / 120))), b * 1e6 * c / 100 * (1 + Math.min(0.25, a / 800)), 94 - c * 0.45 - Math.min(14, a * 0.035)],
    [M, M, P], () => 'Savings not in the P&L are stories. Track to the ledger.'),
  tool('escalation-shield', 'Price Escalation Shield', 'Finance', 'Index-linked clauses modelled before suppliers invoke them.',
    [['Indexed spend', 1, 300, 58, '$M'], ['Index movement', -10, 25, 7, '%'], ['Cap negotiated', 0, 15, 4, '%']],
    ['Exposure uncapped', 'Exposure with cap', 'Shield value'], (a, b, c) => [a * 1e6 * Math.max(0, b) / 100, a * 1e6 * Math.min(Math.max(0, b), c) / 100, a * 1e6 * Math.max(0, b - c) / 100],
    [M, M, M], () => 'Caps and collars turn inflation surprises into budget lines.'),

  /* ---------- Experience (8) ---------- */
  tool('promise-engine', 'Customer Promise Engine', 'Experience', 'Available-to-promise that sales can say out loud with confidence.',
    [['SKUs promised', 100, 50000, 9200, ''], ['Inventory accuracy', 60, 100, 94, '%'], ['Lead-time variability', 1, 10, 4, '/10']],
    ['Promise accuracy', 'Broken promises / mo', 'Revenue protected'], (a, b, c) => [b - c * 0.7, a * (100 - b + c) / 100 * 0.3, a * 42 * (b / 100) * (1 - c * 0.03)],
    [P, N, M], (o) => o[0] > 92 ? 'Promise boldly — the system can keep its word.' : 'Fix inventory accuracy before promising faster.'),
  tool('eta-confidence', 'ETA Confidence Score', 'Experience', 'Not just an ETA — an ETA with a probability attached.',
    [['Shipments / day', 50, 20000, 3400, ''], ['Carrier data quality', 0, 100, 76, '%'], ['Lanes tracked', 5, 500, 120, '']],
    ['ETA ±4h accuracy', 'WISMO calls avoided', 'CSAT lift'], (a, b, c) => [50 + b * 0.42 - Math.min(8, c * 0.012), a * 0.18 * (0.7 + b / 200), b * 0.04 + Math.min(2, c / 150)],
    [P, N, P], () => 'Customers forgive delays they can see coming.'),
  tool('returns-concierge', 'Returns Concierge', 'Experience', 'Frictionless returns that rescue the next purchase.',
    [['Returns / month', 100, 50000, 6800, ''], ['Instant-refund share', 0, 100, 42, '%'], ['Exchange offer rate', 0, 100, 35, '%']],
    ['Repeat purchase lift', 'Refund cycle time', 'Revenue retained'], (a, b, c) => [b * 0.14 + c * 0.1, 9 - b * 0.07, a * c * 0.62],
    [P, D, M], () => 'A great return is a second first impression.'),
  tool('supplier-portal', 'Supplier Portal Health', 'Experience', 'Onboarding, ASN and invoice friction scored per supplier.',
    [['Suppliers on portal', 10, 5000, 860, ''], ['ASN compliance', 0, 100, 71, '%'], ['Invoice first-pass yield', 0, 100, 83, '%']],
    ['Portal health score', 'Manual touches / mo', 'Onboarding cycle'], (a, b, c) => [(b + c) / 2, a * (100 - c) * 0.06, 21 - b * 0.12],
    [S, N, D], () => 'Supplier experience is supply assurance in disguise.'),
  tool('voice-brief', 'Voice Ops Brief', 'Experience', 'Your 6 AM operations briefing, spoken in 90 seconds.',
    [['KPI sources', 1, 30, 9, ''], ['Exceptions overnight', 0, 100, 14, ''], ['Brief length', 30, 300, 90, 'sec']],
    ['Coverage of what matters', 'Time saved / manager', 'Actions captured'], (a, b, c) => [58 + a * 1.25 + b * 0.08, Math.max(5, 30 - c / 20), b * 0.8],
    [P, (n) => `${fmt(clamp(n, 0, 1e9), 0)} min`, N], () => 'Eyes on the floor, ears on the numbers.'),
  tool('onboarding-quest', 'Onboarding Quest', 'Experience', 'New planners level up through gamified real scenarios.',
    [['New joiners / yr', 1, 200, 24, ''], ['Scenario library', 5, 200, 64, ''], ['Mentor hours', 0, 40, 8, 'h/mo']],
    ['Time to productivity', 'Scenario pass rate', 'Retention lift'], (a, b, c) => [13.5 - Math.min(5, b / 22) - c * 0.14 + Math.min(4, a * 0.018), 62 + b * 0.16 + c * 0.25 - Math.min(10, a * 0.04), 5 + c * 0.6 + Math.min(6, b * 0.02) - Math.min(5, a * 0.02)],
    [(n) => `${fmt(clamp(n, 0, 1e9), 1)} wk`, P, P], () => 'Competence is the best retention programme ever invented.'),
  tool('story-mode', 'Executive Story Mode', 'Experience', 'One-click board narrative: what, so what, now what.',
    [['Data feeds connected', 1, 40, 16, ''], ['Board metrics', 3, 30, 9, ''], ['Prep hours today', 1, 60, 18, 'h']],
    ['Narrative confidence', 'Prep time saved', 'Decisions per meeting'], (a, b, c) => [48 + a * 1.15 + b * 0.35, c * 0.82, 2 + b * 0.3],
    [P, H, N], () => 'Boards fund stories with numbers attached — in that order.'),
  tool('workspace-themes', 'Adaptive Workspace', 'Experience', 'Density, contrast and layout that adapt to role and rhythm.',
    [['Hours in app / day', 1, 12, 5.5, 'h'], ['Modules used daily', 1, 23, 7, ''], ['Accessibility needs', 0, 10, 3, '/10']],
    ['Clicks saved / day', 'Fatigue reduction', 'Adoption score'], (a, b, c) => [b * 14 + a * 6, 18 + c * 3.2, 58 + b * 2.2 + c * 1.1],
    [N, P, S], () => 'Software people enjoy is software people actually use.'),

  /* ---------- Future (8) ---------- */
  tool('auto-replenish', 'Autonomous Replenishment', 'Future', 'Self-driving reorder points that learn demand and lead time.',
    [['SKUs automated', 100, 100000, 24000, ''], ['Demand volatility', 1, 10, 5, '/10'], ['Supplier reliability', 50, 100, 91, '%']],
    ['Touchless PO rate', 'Stockout change', 'Planner hours freed / wk'], (a, b, c) => [c - b * 2.4, -(c - 70) * 0.35 + b * 0.5, Math.min(160, a * 0.0016)],
    [P, SP, H], () => 'Humans manage exceptions; algorithms manage the routine.'),
  tool('carbon-routing', 'Carbon-Aware Routing', 'Future', 'Routes optimised for cost, time and CO₂ — in that tension.',
    [['Lanes', 10, 2000, 340, ''], ['Carbon price', 0, 200, 65, '$/t'], ['Mode-shift potential', 0, 80, 28, '%']],
    ['CO₂ reduction', 'Cost impact', 'Lanes re-optimised'], (a, b, c) => [c * 0.72, c * 0.11 - b * 0.02, a * c / 100],
    [P, SP, N], () => 'The greenest route is usually the smartest route.'),
  tool('circularity', 'Circularity Passport', 'Future', 'Every product carries its material passport and next life.',
    [['Products tracked', 1000, 500000, 84000, ''], ['Recycled content', 0, 100, 34, '%'], ['Take-back rate', 0, 80, 18, '%']],
    ['Circularity score', 'Material value retained', 'Landfill avoided'], (a, b, c) => [b * 0.45 + c * 0.65, a * (b + c) * 0.11, a * (c / 100) * 0.005],
    [S, M, T], () => 'Waste is a design flaw with a logistics address.'),
  tool('provenance', 'Provenance Ledger', 'Future', 'Chain-of-custody from origin to shelf, verifiable by anyone.',
    [['SKUs traced', 10, 20000, 2400, ''], ['Chain steps captured', 1, 12, 7, ''], ['Audit requests / yr', 1, 100, 18, '']],
    ['Trace completeness', 'Audit prep time saved', 'Trust premium potential'], (a, b, c) => [b * 7.2 + Math.min(18, Math.log10(Math.max(10, a)) * 4), c * 6.5 * (0.6 + Math.min(1.4, a / 3000)), b * 0.36 + Math.min(1.5, a / 8000)],
    [P, H, P], () => 'Trust is the scarcest commodity in global trade. Mint it.'),
  tool('amr-planner', 'AMR & Drone Planner', 'Future', 'Robots and drones sized to your building and your sky.',
    [['Warehouse area', 5, 500, 84, 'k m²'], ['Throughput target', 100, 20000, 4200, 'lines/h'], ['Labour cost', 8, 60, 24, '$/h']],
    ['AMRs required', 'Payback period', 'Throughput gain'], (a, b, c) => [b / 145 + a * 0.08, 32 - c * 0.42 + Math.min(6, a * 0.015), 30 + b / 450 + Math.min(10, a * 0.03)],
    [N, (n) => `${fmt(clamp(n, 0, 1e9), 0)} mo`, P], () => 'Automate the travel, elevate the human.'),
  tool('predictive-quality', 'Predictive Quality', 'Future', 'Defects predicted from process signals before they exist.',
    [['Sensors per line', 2, 200, 46, ''], ['Defect rate today', 0, 10, 1.8, '%'], ['Data history', 1, 36, 14, 'mo']],
    ['Defects prevented', 'Scrap saving / yr', 'Model confidence'], (a, b, c) => [Math.min(92, (18 + a * 0.22 + c * 0.7) * (b / (b + 0.8))), b * 84000 * (0.6 + a / 250), 50 + c * 1.15 + Math.min(10, a * 0.04)],
    [P, M, P], () => 'Inspection finds defects; prediction prevents them.'),
  tool('self-healing', 'Self-Healing Supply Chain', 'Future', 'Disruption detected, rerouted and re-promised — automatically.',
    [['Disruptions / yr', 1, 100, 18, ''], ['Playbooks encoded', 0, 50, 12, ''], ['Automation level', 0, 100, 44, '%']],
    ['Auto-recovery rate', 'Recovery time cut', 'Revenue protected / yr'], (a, b, c) => [c * 0.72 + b * 0.9, 34 + c * 0.4, a * 96000 * c / 100],
    [P, P, M], () => 'Resilience is a reflex, not a report.'),
  tool('extreme-logistics', 'Extreme Logistics Lab', 'Future', 'Arctic routes, disaster relief, space-grade planning — stress-test here.',
    [['Scenario harshness', 1, 10, 7, '/10'], ['Lead-time multiplier', 1, 8, 3.2, '×'], ['Redundancy budget', 0, 100, 38, '%']],
    ['Mission success odds', 'Buffer required', 'Cost premium'], (a, b, c) => [92 - a * 4.2 + c * 0.42, b * 9, Math.min(95, a * b * 1.35)],
    [P, D, P], () => 'If it works at the edge of the map, it works everywhere.'),
];

export function InnovationLabView({ seed }: { seed?: string }) {
  const [group, setGroup] = useState<LabGroup | 'All'>('All');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(seed && LAB_TOOLS.some((t) => t.id === seed) ? seed : LAB_TOOLS[0].id);
  const detailRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (seed && LAB_TOOLS.some((t) => t.id === seed)) {
      setSelectedId(seed);
      setGroup('All');
      setTimeout(() => detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
    }
  }, [seed]);

  const selected = LAB_TOOLS.find((t) => t.id === selectedId) || LAB_TOOLS[0];
  const [vals, setVals] = useState<Record<string, [number, number, number]>>({});
  const current: [number, number, number] = vals[selected.id] || [selected.inputs[0][3], selected.inputs[1][3], selected.inputs[2][3]];
  const outs = selected.calc(current[0], current[1], current[2]);

  const visible = useMemo(() => LAB_TOOLS.filter((t) =>
    (group === 'All' || t.group === group) &&
    (!query || `${t.name} ${t.desc} ${t.group}`.toLowerCase().includes(query.toLowerCase()))), [group, query]);

  function open(t: LabTool) {
    setSelectedId(t.id);
    setTimeout(() => detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 40);
  }

  return (
    <Page title="Concept Lab" sub="Concept Lab — interactive concept mock-ups, pilot builds on your data. Fifty concept tools no ERP ships with, shown as working mock-ups on sample parameters — not live ERP features. Pick a concept, move the sliders, then pilot-build the winner on your data." badge="50 concept mock-ups">
      <div ref={detailRef} className="scroll-mt-4">
        <Card className="mt-6 bg-aurora-soft">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.2em] text-aurora-violet">
                <FlaskConical size={14} /> {selected.group} · Concept Lab — interactive concept mock-ups, pilot builds on your data
              </div>
              <h3 className="mt-1 font-display text-3xl font-bold text-teal">{selected.name}</h3>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink/65">{selected.desc}</p>
            </div>
            <span className="rounded-full bg-aurora px-3.5 py-1.5 text-xs font-extrabold text-white shadow-glow">CONCEPT MOCK-UP</span>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-5">
            <div className="glass rounded-3xl p-5 lg:col-span-2">
              <h4 className="mb-4 font-display text-base font-bold text-teal">Tune the inputs</h4>
              <div className="grid gap-5">
                {selected.inputs.map(([label, min, max, , unit], i) => (
                  <div key={label}>
                    <span className="mb-1.5 flex justify-between text-xs font-extrabold uppercase tracking-wide text-ink/50">
                      {label}<span className="text-teal">{fmt(current[i], current[i] % 1 ? 1 : 0)}{unit}</span>
                    </span>
                    <input type="range" min={min} max={max} step={(max - min) / 100} value={current[i]}
                      onChange={(e) => {
                        const next: [number, number, number] = [...current];
                        next[i] = parseFloat(e.target.value);
                        setVals({ ...vals, [selected.id]: next });
                      }}
                      className="w-full accent-[#7C5CFF]" />
                  </div>
                ))}
              </div>
            </div>
            <div className="lg:col-span-3">
              <div className="grid gap-4 sm:grid-cols-3">
                {selected.outs.map((label, i) => (
                  <Metric key={label} label={label} value={selected.fmtOut[i](outs[i])} accent={i === 0} />
                ))}
              </div>
              <div className="glass mt-4 flex items-start gap-3 rounded-3xl p-5">
                <Sparkles size={19} className="mt-0.5 shrink-0 text-aurora-violet" />
                <p className="text-sm leading-relaxed text-ink/75"><strong className="text-teal">Concept verdict:</strong> {selected.verdict(outs)}</p>
              </div>
              <div className="mt-4"><Bar pct={Math.max(6, Math.min(100, Math.abs(outs[0]) % 100))} color="bg-aurora" /></div>
            </div>
          </div>
        </Card>
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-3">
        <div className="glass flex min-w-72 flex-1 items-center gap-2.5 rounded-full px-5 py-3">
          <Search size={16} className="shrink-0 text-ink/40" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search 50 concept mock-ups…"
            className="w-full bg-transparent text-sm font-semibold outline-none placeholder:text-ink/35" />
        </div>
        <span className="text-sm font-extrabold text-ink/50">{visible.length} tools</span>
      </div>
      <div className="mt-4 flex flex-wrap gap-1.5">
        {(['All', ...LAB_GROUPS] as const).map((g) => (
          <button key={g} onClick={() => setGroup(g)}
            className={`rounded-full px-4 py-2.5 text-sm font-bold transition ${group === g ? 'bg-aurora text-white shadow-glow' : 'glass text-teal hover:border-aurora-violet'}`}>
            {g}{g !== 'All' && <span className="ml-1.5 opacity-70">{LAB_TOOLS.filter((t) => t.group === g).length}</span>}
          </button>
        ))}
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((t) => (
          <button key={t.id} onClick={() => open(t)}
            className={`glass hover-lift rise rounded-3xl p-5 text-left shadow-cozy ${t.id === selected.id ? 'ring-2 ring-aurora-violet/60' : ''}`}>
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-aurora-soft px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-teal">{t.group}</span>
              <FlaskConical size={15} className="text-aurora-violet" />
            </div>
            <h3 className="mt-3 font-display text-lg font-bold leading-snug text-teal">{t.name}</h3>
            <p className="mt-1 text-sm leading-relaxed text-ink/60">{t.desc}</p>
            <span className="mt-3 block text-sm font-extrabold text-aurora-violet">{t.id === selected.id ? '● Open above' : 'Open this concept →'}</span>
          </button>
        ))}
      </div>
      {visible.length === 0 && <p className="mt-8 text-center text-sm font-semibold text-ink/45">No concept mock-up matches “{query}”.</p>}
      <SampleNote text="Concept Lab — interactive concept mock-ups, pilot builds on your data. These mock-ups run on sample parameters and are not live ERP features; a pilot build wires the chosen concept to your data." />
    </Page>
  );
}

/* Concept Lab is the current name; InnovationLabView stays as the export
   App.tsx imports. Prefer this alias in new code. */
export const ConceptLabView = InnovationLabView;
