// Pure logic for the War Room shock upgrades — deterministic, testable,
// zero API quota. Sample-data tools are labelled as such in the UI.
import { abcAnalysis, eoq, landedCost, safetyStock } from './calc.ts';

const nn = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number.isFinite(n) ? n : lo));

/* ---------------- Privacy Shield ----------------
 * Redacts identifiers before text leaves the browser for an AI provider:
 * emails, phone numbers, currency amounts, long numbers, SKU-like codes,
 * and names introduced as supplier/customer/company/contact. It is a
 * seatbelt, not a guarantee — the UI says so. */
export function redactForAi(text: string): { text: string; redactions: number } {
  let count = 0;
  const sub = (re: RegExp, replacement: string) => {
    text = text.replace(re, () => { count += 1; return replacement; });
  };
  sub(/[\w.+-]+@[\w-]+\.[\w.]{2,}/g, '[EMAIL]');
  sub(/https?:\/\/\S+/g, '[URL]');
  // Only redact phone-like digit runs (8+ digits), keep short numbers.
  text = text.replace(/\+?\d[\d\s().-]{7,}\d/g, (m) => {
    if (m.replace(/\D/g, '').length >= 8) { count += 1; return '[PHONE]'; }
    return m;
  });
  sub(/[$€£₹]\s?[\d,]+(?:\.\d+)?\s?(?:k|m|bn|crore|lakh)?/gi, '[AMOUNT]');
  sub(/\b(?:supplier|customer|company|vendor|contact|client)\s*[:\-]?\s+[A-Z][\w&.'-]*(?:\s+[A-Z][\w&.'-]*){0,3}/gi, '[NAME]');
  sub(/\b(?:Mr|Mrs|Ms|Dr)\.?\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?/g, '[NAME]');
  sub(/\b[A-Z]{2,}[-_]?\d{3,}\b/g, '[CODE]');
  sub(/\b\d{6,}\b/g, '[NUMBER]');
  return { text, redactions: count };
}

/* ---------------- Chaos Monkey ---------------- */
export interface ChaosEvent {
  id: string; title: string; detail: string;
  leadTimeMultiplier: number; demandMultiplier: number; costMultiplier: number;
  serviceHitPts: number; playbook: string[];
}
export const CHAOS_EVENTS: ChaosEvent[] = [
  { id: 'port', title: 'Port congestion +12 days', detail: 'Your main gateway queues vessels; inbound lead time nearly doubles.', leadTimeMultiplier: 1.9, demandMultiplier: 1, costMultiplier: 1.08, serviceHitPts: 6, playbook: ['Pull forward A-SKU orders today', 'Split next shipment: 20% air for A items', 'Re-promise customers before they ask'] },
  { id: 'supplier-fire', title: 'Key supplier plant fire', detail: 'Single-source component stops for 6 weeks.', leadTimeMultiplier: 2.6, demandMultiplier: 1, costMultiplier: 1.22, serviceHitPts: 11, playbook: ['Activate qualified backup source', 'Allocate stock by margin + penalty', 'Freeze promotions on affected SKUs'] },
  { id: 'demand-spike', title: 'Viral demand spike +80%', detail: 'A social post triples orders for two hero SKUs.', leadTimeMultiplier: 1.15, demandMultiplier: 1.8, costMultiplier: 1.05, serviceHitPts: 9, playbook: ['Cap promise dates, protect A customers', 'Expedite only where margin covers air freight', 'Daily S&OP huddle until spike decays'] },
  { id: 'tariff', title: 'Tariff shock +25 pts', detail: 'New duty lands on your main import lane overnight.', leadTimeMultiplier: 1, demandMultiplier: 0.94, costMultiplier: 1.25, serviceHitPts: 2, playbook: ['Re-run landed cost by SKU, reprice tail', 'Shift volume to alternate origin', 'Check bonded/FTZ deferral'] },
  { id: 'carrier', title: 'Carrier capacity crunch', detail: 'Spot rates triple; contract allocation cut 40%.', leadTimeMultiplier: 1.4, demandMultiplier: 1, costMultiplier: 1.35, serviceHitPts: 7, playbook: ['Consolidate LCL into FCL', 'Mode-shift non-urgent freight to rail/ocean', 'Book 4 weeks of allocation now'] },
  { id: 'quality', title: 'Quality escape — recall', detail: 'A defect reaches customers; quarantine hits 3 lots.', leadTimeMultiplier: 1.3, demandMultiplier: 0.9, costMultiplier: 1.18, serviceHitPts: 13, playbook: ['Quarantine lots, stop-ship in WMS', 'CAPA with supplier within 48h', 'Proactive customer notice + replacement plan'] },
];

export function chaosImpact(o: {
  dailyDemand: number; demandStd: number; leadTime: number; leadTimeStd: number;
  serviceLevel: number; unitCost: number; event: ChaosEvent;
}) {
  const base = safetyStock(o);
  // Crisis buffer never shrinks below baseline: a demand dip (tariff,
  // recall) does not reduce variability, so floor demand terms at base.
  const shocked = safetyStock({
    dailyDemand: o.dailyDemand * Math.max(1, o.event.demandMultiplier),
    demandStd: o.demandStd * Math.max(1, o.event.demandMultiplier),
    leadTime: o.leadTime * o.event.leadTimeMultiplier,
    leadTimeStd: o.leadTimeStd * o.event.leadTimeMultiplier,
    serviceLevel: o.serviceLevel,
  });
  const extraUnits = Math.max(0, shocked.safetyStock - base.safetyStock);
  return {
    baseSafetyStock: base.safetyStock,
    shockedSafetyStock: shocked.safetyStock,
    extraUnits,
    extraCash: extraUnits * nn(o.unitCost) * o.event.costMultiplier,
    serviceAfter: Math.max(50, o.serviceLevel * 100 - o.event.serviceHitPts),
  };
}

/* ---------------- Scenario comparator ---------------- */
export interface ScenarioInput {
  name: string; demand: number; orderCost: number; holdingCost: number;
  dailyDemand: number; demandStd: number; leadTime: number; leadTimeStd: number;
  serviceLevel: number; unitCost: number; freightPerUnit: number; dutyPct: number;
}
export function compareScenarios(scenarios: ScenarioInput[]) {
  const rows = scenarios.map((s) => {
    const e = eoq(s.demand, s.orderCost, s.holdingCost);
    const ss = safetyStock(s);
    const landed = landedCost({
      unitPrice: s.unitCost, qty: Math.max(1, s.demand),
      freight: s.freightPerUnit * Math.max(1, s.demand),
      insurancePct: 0.35, dutyPct: s.dutyPct, clearance: 0, handling: 0,
    });
    const annualCost = e.totalCost + ss.safetyStock * s.holdingCost
      + Math.max(0, landed.perUnit - s.unitCost) * s.demand;
    return {
      name: s.name, eoqQty: e.q, ordersPerYear: e.ordersPerYear,
      safetyStock: ss.safetyStock, reorderPoint: ss.reorderPoint,
      landedPerUnit: landed.perUnit, annualCost,
    };
  });
  const best = rows.reduce((b, r) => (r.annualCost < b.annualCost ? r : b), rows[0]);
  return rows.map((r) => ({ ...r, vsBest: r.annualCost - best.annualCost, isBest: r.name === best.name }));
}

/* ---------------- Industry presets ---------------- */
export const INDUSTRY_PRESETS: Record<string, Partial<ScenarioInput> & { label: string; note: string }> = {
  fmcg: { label: 'FMCG / Retail', note: 'High velocity, thin margin, service is king.', demand: 240000, orderCost: 120, holdingCost: 1.8, dailyDemand: 660, demandStd: 140, leadTime: 7, leadTimeStd: 1.5, serviceLevel: 0.98, unitCost: 6.4, freightPerUnit: 0.55, dutyPct: 2.5 },
  pharma: { label: 'Pharma / Cold chain', note: 'Regulated, expiry risk, very high service.', demand: 36000, orderCost: 450, holdingCost: 18, dailyDemand: 100, demandStd: 18, leadTime: 30, leadTimeStd: 6, serviceLevel: 0.995, unitCost: 96, freightPerUnit: 4.75, dutyPct: 8 },
  auto: { label: 'Auto components', note: 'Line-stop penalties dwarf holding cost.', demand: 85000, orderCost: 260, holdingCost: 7.5, dailyDemand: 235, demandStd: 42, leadTime: 21, leadTimeStd: 5, serviceLevel: 0.99, unitCost: 38, freightPerUnit: 1.9, dutyPct: 6.5 },
  electronics: { label: 'Consumer electronics', note: 'Obsolescence risk, air-freight heavy.', demand: 120000, orderCost: 320, holdingCost: 22, dailyDemand: 330, demandStd: 95, leadTime: 35, leadTimeStd: 9, serviceLevel: 0.96, unitCost: 145, freightPerUnit: 6.2, dutyPct: 10 },
  industrial: { label: 'Industrial / MRO spares', note: 'Lumpy demand, long tails, availability > turns.', demand: 9000, orderCost: 180, holdingCost: 9, dailyDemand: 25, demandStd: 16, leadTime: 45, leadTimeStd: 14, serviceLevel: 0.97, unitCost: 64, freightPerUnit: 3.1, dutyPct: 5 },
};

/* ---------------- ABC-XYZ matrix ---------------- */
export function abcXyz(items: { sku: string; value: number; cv: number }[]) {
  const abc = new Map(abcAnalysis(items).map((r) => [r.sku, r.cls]));
  const cells: Record<string, string[]> = {};
  const rows = items.map((i) => {
    const x = i.cv < 0.5 ? 'X' : i.cv < 1 ? 'Y' : 'Z';
    const cell = `${abc.get(i.sku) ?? 'C'}${x}`;
    (cells[cell] ??= []).push(i.sku);
    return { ...i, abc: abc.get(i.sku) ?? 'C', xyz: x, cell };
  });
  const policy: Record<string, string> = {
    AX: 'Automate replenishment, tight EOQ', AY: 'Forecast + safety stock review weekly',
    AZ: 'Buffer or make-to-order, executive watch', BX: 'Min/max rules', BY: 'Periodic review',
    BZ: 'Pool risk, consider postponement', CX: 'Two-bin / kanban', CY: 'Simple reorder point',
    CZ: 'Stock only if cheap; else order on demand',
  };
  return { rows, cells, policy };
}

/* ---------------- Quantity-discount EOQ ---------------- */
export function quantityDiscountEoq(o: {
  demand: number; orderCost: number; holdingPct: number;
  tiers: { minQty: number; unitPrice: number }[];
}) {
  const tiers = [...o.tiers].filter((t) => t.minQty >= 0 && t.unitPrice > 0)
    .sort((a, b) => a.minQty - b.minQty);
  const evaluated = tiers.map((tier, i) => {
    const holding = tier.unitPrice * (nn(o.holdingPct) / 100);
    const raw = holding > 0 && o.demand > 0 && o.orderCost > 0
      ? Math.sqrt((2 * o.demand * o.orderCost) / holding) : 0;
    const nextMin = tiers[i + 1]?.minQty ?? Infinity;
    // Feasible quantity: EOQ if inside the tier, else the tier breakpoint.
    const qty = raw >= tier.minQty && raw < nextMin ? raw : Math.max(tier.minQty, 1);
    const feasible = qty >= tier.minQty && qty < nextMin;
    const totalCost = o.demand * tier.unitPrice
      + (qty > 0 ? (o.demand / qty) * o.orderCost : 0)
      + (qty / 2) * holding;
    return { ...tier, eoqRaw: raw, qty, feasible, totalCost };
  }).filter((t) => t.feasible);
  const best = evaluated.reduce((b, t) => (t.totalCost < b.totalCost ? t : b), evaluated[0]);
  return { evaluated, best };
}

/* ---------------- Tariff slider ---------------- */
export function tariffImpact(o: {
  unitPrice: number; qty: number; freightPerUnit: number;
  dutyBeforePct: number; dutyAfterPct: number; marginPct: number;
}) {
  const mk = (dutyPct: number) => landedCost({
    unitPrice: o.unitPrice, qty: Math.max(1, o.qty),
    freight: o.freightPerUnit * Math.max(1, o.qty),
    insurancePct: 0.35, dutyPct, clearance: 0, handling: 0,
  });
  const before = mk(o.dutyBeforePct);
  const after = mk(o.dutyAfterPct);
  const price = o.marginPct < 100 ? before.perUnit / (1 - o.marginPct / 100) : before.perUnit;
  const marginAfter = price > 0 ? ((price - after.perUnit) / price) * 100 : 0;
  return {
    beforePerUnit: before.perUnit, afterPerUnit: after.perUnit,
    deltaPerUnit: after.perUnit - before.perUnit,
    annualDelta: (after.perUnit - before.perUnit) * nn(o.qty),
    marginBefore: o.marginPct, marginAfter,
    priceToHoldMargin: o.marginPct < 100 ? after.perUnit / (1 - o.marginPct / 100) : after.perUnit,
  };
}

/* ---------------- FVA tracker ---------------- */
export function fva(rows: { actual: number; naive: number; statistical: number; override: number }[]) {
  const wmape = (pick: (r: typeof rows[number]) => number) => {
    const denom = rows.reduce((s, r) => s + Math.abs(r.actual), 0);
    return denom > 0 ? (rows.reduce((s, r) => s + Math.abs(r.actual - pick(r)), 0) / denom) * 100 : null;
  };
  const naive = wmape((r) => r.naive);
  const statistical = wmape((r) => r.statistical);
  const override = wmape((r) => r.override);
  return {
    naive, statistical, override,
    statFva: naive !== null && statistical !== null ? naive - statistical : null,
    overrideFva: statistical !== null && override !== null ? statistical - override : null,
    verdict: override !== null && statistical !== null
      ? (override < statistical ? 'Overrides are adding value — keep, but audit the big ones.'
        : 'Overrides are destroying value — restrict who can override.')
      : 'Add actuals to judge forecast value.',
  };
}

/* ---------------- Bullwhip simulator ----------------
 * Four echelons order from the one below. Each echelon forecasts with
 * exponential smoothing and orders up to a target cover; forecast updates
 * + batching amplify a modest consumer wobble upstream. Deterministic. */
export function bullwhip(o: { weeks?: number; baseDemand?: number; shockPct?: number; smoothing?: number; coverWeeks?: number }) {
  const weeks = Math.round(clamp(o.weeks ?? 24, 8, 52));
  const base = nn(o.baseDemand ?? 1000) || 1000;
  const shock = clamp(o.shockPct ?? 20, 0, 100) / 100;
  const alpha = clamp(o.smoothing ?? 0.35, 0.05, 0.95);
  const cover = clamp(o.coverWeeks ?? 3, 1, 8);
  const consumer = Array.from({ length: weeks }, (_, w) =>
    Math.round(base * (1 + (w >= 8 && w < 12 ? shock : 0) + 0.04 * Math.sin(w / 2.5))));
  const echelons: { name: string; orders: number[]; variance: number; amplification: number }[] = [];
  let downstream = consumer;
  const variance = (xs: number[]) => {
    const mean = xs.reduce((s, x) => s + x, 0) / xs.length;
    return xs.reduce((s, x) => s + (x - mean) ** 2, 0) / xs.length;
  };
  const consumerVar = variance(consumer) || 1;
  for (const name of ['Retailer', 'Distributor', 'Manufacturer', 'Supplier']) {
    let forecast = base;
    let inventory = base * cover;
    const orders = downstream.map((demand) => {
      forecast = alpha * demand + (1 - alpha) * forecast;
      inventory -= demand;
      const target = forecast * cover;
      const order = Math.max(0, Math.round(target - inventory));
      inventory += order;
      return order;
    });
    echelons.push({ name, orders, variance: variance(orders), amplification: variance(orders) / consumerVar });
    downstream = orders;
  }
  return { consumer, consumerVariance: consumerVar, echelons };
}

/* ---------------- Data quality scanner ---------------- */
export function dataQualityScan(rows: Record<string, unknown>[], keyField = 'sku') {
  const fields = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  const fieldStats = fields.map((field) => {
    const values = rows.map((r) => r[field]);
    const missing = values.filter((v) => v === undefined || v === null || String(v).trim() === '').length;
    const numeric = values.map((v) => (typeof v === 'number' ? v : parseFloat(String(v)))).filter(Number.isFinite);
    const negatives = numeric.filter((v) => v < 0).length;
    return {
      field, missing, missingPct: rows.length ? (missing / rows.length) * 100 : 0,
      negatives, distinct: new Set(values.map(String)).size,
    };
  });
  const keys = rows.map((r) => String(r[keyField] ?? '').trim()).filter(Boolean);
  const duplicates = keys.length - new Set(keys).size;
  const completeness = fieldStats.length
    ? 100 - fieldStats.reduce((s, f) => s + f.missingPct, 0) / fieldStats.length : 100;
  const score = Math.max(0, Math.round(completeness - duplicates * 2
    - fieldStats.reduce((s, f) => s + f.negatives, 0)));
  return { rowCount: rows.length, fields: fieldStats, duplicates, completeness, score };
}

/* ---------------- ROI ticker ---------------- */
export function roiTicker(o: {
  annualSpend: number; savingsPct: number; expediteAvoidedPerMonth: number;
  stockoutCostAvoidedPerMonth: number; platformCostPerYear: number;
}) {
  const annualBenefit = nn(o.annualSpend) * (clamp(o.savingsPct, 0, 50) / 100)
    + (nn(o.expediteAvoidedPerMonth) + nn(o.stockoutCostAvoidedPerMonth)) * 12;
  const net = annualBenefit - nn(o.platformCostPerYear);
  return {
    annualBenefit, net,
    perDay: annualBenefit / 365,
    perHour: annualBenefit / (365 * 24),
    paybackMonths: annualBenefit > 0 ? (nn(o.platformCostPerYear) / annualBenefit) * 12 : null,
    roiMultiple: o.platformCostPerYear > 0 ? annualBenefit / o.platformCostPerYear : null,
  };
}

/* ---------------- Shareable scenario link ---------------- */
export function encodeScenario(state: Record<string, number | string>): string {
  const json = JSON.stringify(state);
  const b64 = btoa(unescape(encodeURIComponent(json)));
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function decodeScenario(code: string): Record<string, number | string> | null {
  try {
    const b64 = code.replace(/-/g, '+').replace(/_/g, '/');
    const parsed = JSON.parse(decodeURIComponent(escape(atob(b64))));
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch { return null; }
}

/* ---------------- Audit log (browser-local) ---------------- */
export interface AuditEntry { at: number; action: string; detail: string }
const AUDIT_KEY = 'orbit-scm-audit-log';
export function logAudit(action: string, detail = '') {
  try {
    const raw = JSON.parse(localStorage.getItem(AUDIT_KEY) || '[]') as AuditEntry[];
    raw.unshift({ at: Date.now(), action, detail });
    localStorage.setItem(AUDIT_KEY, JSON.stringify(raw.slice(0, 100)));
  } catch { /* storage unavailable */ }
}
export function readAudit(): AuditEntry[] {
  try {
    const raw = JSON.parse(localStorage.getItem(AUDIT_KEY) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch { return []; }
}
export function clearAudit() {
  try { localStorage.removeItem(AUDIT_KEY); } catch { /* noop */ }
}
