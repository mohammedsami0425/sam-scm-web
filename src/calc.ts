// Pure client-side SCM maths — zero API quota, always on.

// Guard: non-finite / negative user input can never produce NaN/Infinity
// in a chart. Invalid EOQ inputs return safe zeros (UI shows 0, not a crash).
const finiteNonNegative = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);

export function eoq(demand: number, orderCost: number, holdingCost: number) {
  demand = finiteNonNegative(demand);
  orderCost = finiteNonNegative(orderCost);
  holdingCost = finiteNonNegative(holdingCost);
  if (demand <= 0 || orderCost <= 0 || holdingCost <= 0) {
    return { q: 0, ordersPerYear: 0, cycleDays: 0, orderingCost: 0, holdingCostTotal: 0, totalCost: 0, avgInventory: 0 };
  }
  const q = Math.sqrt((2 * demand * orderCost) / holdingCost);
  const orders = demand / q;
  const ordering = orders * orderCost;
  const holding = (q / 2) * holdingCost;
  return {
    q,
    ordersPerYear: orders,
    cycleDays: 365 / orders,
    orderingCost: ordering,
    holdingCostTotal: holding,
    totalCost: ordering + holding,
    avgInventory: q / 2,
  };
}

export function eoqCurve(demand: number, orderCost: number, holdingCost: number) {
  const { q } = eoq(demand, orderCost, holdingCost);
  if (!(q > 0) || !Number.isFinite(q)) return [];
  const points = [];
  for (let f = 0.25; f <= 2.51; f += 0.15) {
    const qty = Math.max(1, Math.round(q * f));
    const ordering = (demand / qty) * orderCost;
    const holding = (qty / 2) * holdingCost;
    points.push({ qty, ordering: Math.round(ordering), holding: Math.round(holding), total: Math.round(ordering + holding) });
  }
  return points;
}

// Standard normal quantile approximation (Acklam) for service level -> Z
export function zScore(serviceLevel: number): number {
  // Clamp away from 0/1: log(0) would yield Infinity/NaN at 0% or 100%.
  const p = Math.min(0.9999, Math.max(0.0001, Number.isFinite(serviceLevel) ? serviceLevel : 0.5));
  const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.383577518672690e2, -3.066479806614716e1, 2.506628277459239];
  const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
  const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];
  const plow = 0.02425;
  const phigh = 1 - plow;
  let q: number, r: number;
  if (p < plow) {
    q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  if (p <= phigh) {
    q = p - 0.5;
    r = q * q;
    return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  }
  q = Math.sqrt(-2 * Math.log(1 - p));
  return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
}

export function safetyStock(opts: {
  dailyDemand: number;
  demandStd: number;
  leadTime: number;
  leadTimeStd: number;
  serviceLevel: number;
}) {
  const dailyDemand = finiteNonNegative(opts.dailyDemand);
  const demandStd = finiteNonNegative(opts.demandStd);
  const leadTime = finiteNonNegative(opts.leadTime);
  const leadTimeStd = finiteNonNegative(opts.leadTimeStd);
  const z = zScore(opts.serviceLevel);
  const variance = leadTime * demandStd ** 2 + dailyDemand ** 2 * leadTimeStd ** 2;
  const ss = Math.max(0, z * Math.sqrt(variance));
  return { z, safetyStock: ss, reorderPoint: dailyDemand * leadTime + ss };
}

export interface AbcRow {
  sku: string;
  value: number;
  share: number;
  cumulative: number;
  cls: 'A' | 'B' | 'C';
}

/** ABC cutoffs used everywhere (UI labels must match): A = first 70% of
 *  cumulative value, B = next 20% (to 90%), C = last 10% (to 100%). */
export const ABC_CUTOFFS = { a: 0.7, b: 0.9 } as const;

export function abcAnalysis(items: { sku: string; value: number }[]): AbcRow[] {
  const sorted = [...items].filter((i) => Number.isFinite(i.value) && i.value > 0).sort((x, y) => y.value - x.value);
  const total = sorted.reduce((s, i) => s + i.value, 0) || 1;
  let cum = 0;
  return sorted.map((i) => {
    const share = i.value / total;
    cum += share;
    const cls = cum - share < ABC_CUTOFFS.a ? 'A' : cum - share < ABC_CUTOFFS.b ? 'B' : 'C';
    return { sku: i.sku, value: i.value, share, cumulative: cum, cls };
  });
}

export const fmt = (n: number, digits = 0) =>
  (Number.isFinite(n) ? n : 0).toLocaleString('en-IN', { maximumFractionDigits: digits, minimumFractionDigits: digits });

export const money = (n: number, digits = 0) =>
  '$' + (Number.isFinite(n) ? n : 0).toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: digits });

export function inventoryHealth(cogs: number, avgInv: number) {
  const turns = avgInv > 0 ? cogs / avgInv : 0;
  return { turns, dio: turns > 0 ? 365 / turns : 0, weeksOfCover: turns > 0 ? 52 / turns : 0 };
}

export type DutyBase = 'CIF' | 'FOB';

export function landedCost(o: {
  unitPrice: number; qty: number; freight: number; insurancePct: number; dutyPct: number;
  clearance: number; handling: number;
  /** Customs value duty is charged on. CIF = goods + freight + insurance;
   *  FOB = goods value only (freight/insurance excluded). Defaults to CIF. */
  dutyBase?: DutyBase;
}) {
  o = {
    ...o,
    unitPrice: finiteNonNegative(o.unitPrice), qty: finiteNonNegative(o.qty),
    freight: finiteNonNegative(o.freight), insurancePct: finiteNonNegative(o.insurancePct),
    dutyPct: finiteNonNegative(o.dutyPct), clearance: finiteNonNegative(o.clearance),
    handling: finiteNonNegative(o.handling),
  };
  const goods = o.unitPrice * o.qty;
  const insurance = goods * (o.insurancePct / 100);
  const cif = goods + o.freight + insurance;
  const fob = goods;
  const dutyBase = o.dutyBase ?? 'CIF';
  const dutyBaseValue = dutyBase === 'FOB' ? fob : cif;
  const duty = dutyBaseValue * (o.dutyPct / 100);
  const total = cif + duty + o.clearance + o.handling;
  return {
    goods, insurance, cif, fob, dutyBase, dutyBaseValue, duty, total,
    perUnit: o.qty > 0 ? total / o.qty : 0,
    upliftPct: goods > 0 ? (total / goods - 1) * 100 : 0,
  };
}

/** Dimensions are centimetres; weightKg is TOTAL shipment gross weight
 *  (all cartons), not per-carton. IATA volumetric factor: 6,000 cm3/kg,
 *  i.e. 1,000,000 / 6,000 = 166.67 kg per CBM. */
export const IATA_KG_PER_CBM = 1_000_000 / 6_000;

export function cbmCalc(l: number, w: number, h: number, qty: number, weightKg: number) {
  l = finiteNonNegative(l); w = finiteNonNegative(w); h = finiteNonNegative(h);
  qty = finiteNonNegative(qty); weightKg = finiteNonNegative(weightKg);
  const cbmEach = (l * w * h) / 1_000_000;
  const cbm = cbmEach * qty;
  const volWeightAir = cbm * IATA_KG_PER_CBM;
  const chargeable = Math.max(weightKg, volWeightAir);
  const containers = [
    { type: "20' GP", capCbm: 33.2, capKg: 28200 },
    { type: "40' GP", capCbm: 67.7, capKg: 26700 },
    { type: "40' HQ", capCbm: 76.4, capKg: 26500 },
  ].map((c) => ({ ...c, fillPct: (cbm / c.capCbm) * 100, fits: cbm <= c.capCbm && weightKg <= c.capKg }));
  return { cbmEach, cbm, volWeightAir, chargeable, containers };
}

export function freightModes(distanceKm: number, weightKg: number) {
  // Illustrative global benchmark rates — labelled sample in UI.
  const t = weightKg / 1000;
  return [
    { mode: 'Air', days: Math.max(1, Math.round(distanceKm / 4500)), cost: weightKg * (distanceKm > 6000 ? 4.6 : 2.8), co2: t * distanceKm * 0.602 },
    { mode: 'Ocean FCL/LCL', days: Math.max(7, Math.round(distanceKm / 620)), cost: 900 + cbmRate(distanceKm) * Math.max(1, weightKg / 500), co2: t * distanceKm * 0.016 },
    { mode: 'Rail intermodal', days: Math.max(4, Math.round(distanceKm / 1100)), cost: 450 + t * distanceKm * 0.045, co2: t * distanceKm * 0.028 },
    { mode: 'Road FTL', days: Math.max(1, Math.round(distanceKm / 650)), cost: 250 + t * distanceKm * 0.11, co2: t * distanceKm * 0.062 },
  ];
}
function cbmRate(d: number) { return d > 8000 ? 95 : d > 4000 ? 65 : 40; }

/* ---------------- S&OP scenario ----------------
 * Lead time bites through pipeline inventory (Little's law):
 *   pipeline = avg weekly demand x lead-time weeks.
 * If demand is shifted up, the pipeline must grow by
 *   incrementalPipeline = (weekly demand - weekly base forecast) x lead weeks,
 * and that build is funded out of the raw supply-demand gap, giving the
 * effective gap. Longer lead time therefore widens a shortfall (and raises
 * stockout risk) whenever demand runs above the base forecast; falling
 * demand releases pipeline stock back into the gap. Units follow the input
 * series (the UI feeds k units). */
export function sopScenario(o: {
  months: { month: string; forecast: number }[];
  demandShiftPct: number;
  supplyShiftPct: number;
  leadWeeks: number;
}) {
  const rows = o.months.map((m) => {
    const demand = Math.round(m.forecast * (1 + o.demandShiftPct / 100));
    const supply = Math.round(m.forecast * (1 + o.supplyShiftPct / 100));
    return { month: m.month, demand, supply, gap: supply - demand };
  });
  const totalDemand = rows.reduce((s, r) => s + r.demand, 0);
  const totalSupply = rows.reduce((s, r) => s + r.supply, 0);
  const totalGap = totalSupply - totalDemand;
  const horizonWeeks = Math.max(1, (o.months.length * 52) / 12);
  const weeklyDemand = totalDemand / horizonWeeks;
  const weeklyBase = o.months.reduce((s, m) => s + m.forecast, 0) / horizonWeeks;
  const leadWeeks = Math.max(0, o.leadWeeks);
  const pipelineInventory = weeklyDemand * leadWeeks;
  const incrementalPipeline = (weeklyDemand - weeklyBase) * leadWeeks;
  const effectiveGap = totalGap - incrementalPipeline;
  const shortfall = Math.max(0, -effectiveGap);
  const bufferWeeks = weeklyDemand > 0 ? Math.max(0, effectiveGap) / weeklyDemand : 0;
  const shortfallRatio = totalDemand > 0 ? shortfall / totalDemand : 0;
  const serviceRisk = Math.min(95, Math.max(2,
    5 + leadWeeks * 1.2 + shortfallRatio * 220 - bufferWeeks * 3));
  return {
    rows, totalDemand, totalSupply, totalGap, horizonWeeks, weeklyDemand,
    pipelineInventory, incrementalPipeline, effectiveGap, shortfall,
    bufferWeeks, serviceRisk,
  };
}

/* ---------------- MRP netting ----------------
 * Net requirement = gross requirement (demand + safety stock) minus every
 * source already committed: on hand + open purchase orders + scheduled
 * receipts. Count each committed unit once — if a scheduled receipt IS an
 * open PO line, enter it in only one of the two fields. */
export function mrpNet(o: {
  demand: number; safetyStock: number; onHand: number;
  openPo?: number; scheduledReceipts?: number; lotSize?: number;
}) {
  const demand = finiteNonNegative(o.demand);
  const safety = finiteNonNegative(o.safetyStock);
  const onHand = finiteNonNegative(o.onHand);
  const openPo = finiteNonNegative(o.openPo ?? 0);
  const scheduledReceipts = finiteNonNegative(o.scheduledReceipts ?? 0);
  const grossRequirement = demand + safety;
  const available = onHand + openPo + scheduledReceipts;
  const netRequirement = Math.max(0, grossRequirement - available);
  const lot = finiteNonNegative(o.lotSize ?? 0);
  const plannedOrder = lot > 0 ? Math.ceil(netRequirement / lot) * lot : netRequirement;
  const projectedStock = available + plannedOrder - demand;
  return {
    grossRequirement, openPo, scheduledReceipts, available,
    netRequirement, plannedOrder, projectedStock,
  };
}

/* ---------------- Forecast accuracy ----------------
 * Zero-actual periods are COUNTED, not dropped: their whole forecast is
 * absolute error in the WMAPE numerator, while the denominator stays
 * sum(actual) — so a zero-actual month with a forecast always worsens
 * WMAPE. If every actual is zero the denominator is 0 and WMAPE/bias are
 * undefined (null), never silently 0%. */
export function forecastAccuracy(rows: { actual: number; forecast: number }[]) {
  const totalActual = rows.reduce((s, r) => s + r.actual, 0);
  const totalForecast = rows.reduce((s, r) => s + r.forecast, 0);
  const absError = rows.reduce((s, r) => s + Math.abs(r.actual - r.forecast), 0);
  const zeroActualCount = rows.filter((r) => r.actual === 0).length;
  const wmape = totalActual > 0 ? (absError / totalActual) * 100 : null;
  const bias = totalActual > 0 ? ((totalForecast - totalActual) / totalActual) * 100 : null;
  return {
    periodCount: rows.length, zeroActualCount, totalActual, totalForecast,
    absError, wmape, bias, accuracy: wmape === null ? null : 100 - wmape,
  };
}

/* ---------------- Warehouse capacity ----------------
 * Beam levels are DERIVED from clear height: each level needs one level
 * pitch (pallet + load height + beam + clearance, default 1.8 m), so
 *   levels = floor(clearHeight / levelPitch)
 * and pallet positions scale with it. Raising clear height past the next
 * pitch multiple adds a full level of positions; below one pitch, zero. */
export function warehouseCapacity(o: {
  area: number; clearHeight: number; utilisationPct: number;
  palletFootprint: number; levelPitch?: number;
}) {
  const levelPitch = o.levelPitch && o.levelPitch > 0 ? o.levelPitch : 1.8;
  const levels = Math.max(0, Math.floor(Math.max(0, o.clearHeight) / levelPitch));
  const utilisation = Math.min(100, Math.max(0, o.utilisationPct)) / 100;
  const positionsPerLevel = o.palletFootprint > 0
    ? Math.floor((Math.max(0, o.area) * utilisation) / o.palletFootprint)
    : 0;
  const positions = positionsPerLevel * levels;
  return {
    levelPitch, levels, positionsPerLevel, positions,
    cubicVolume: Math.max(0, o.area) * Math.max(0, o.clearHeight),
    positionsPer1000: o.area > 0 ? positions / (o.area / 1000) : 0,
    effectivePositions: positions * 0.85,
  };
}

/* ---------------- Control tower ----------------
 * Each exception is linked to a shipment. Resolving it cuts that
 * shipment's risk score (High -40, Medium -35, Low -20, floored at 0) and
 * the board status is re-derived from risk: >=80 Delayed, >=40 At risk,
 * else On track. When every exception linked to a shipment is resolved,
 * its issue clears. KPI counts are derived from the updated board, so
 * they move the moment an exception is resolved. */
export type ShipmentStatus = 'Delayed' | 'At risk' | 'On track';
export const EXCEPTION_RISK_CUT: Record<string, number> = { High: 40, Medium: 35, Low: 20 };

export function statusFromRisk(risk: number): ShipmentStatus {
  return risk >= 80 ? 'Delayed' : risk >= 40 ? 'At risk' : 'On track';
}

export function applyResolvedExceptions<
  S extends { id: string; status: string; risk: number; issue: string },
  E extends { id: string; severity: string; shipmentId?: string },
>(shipments: S[], exceptions: E[], resolvedIds: string[]): (S & { status: ShipmentStatus })[] {
  const resolved = new Set(resolvedIds);
  return shipments.map((s) => {
    const linked = exceptions.filter((e) => e.shipmentId === s.id);
    const cut = linked
      .filter((e) => resolved.has(e.id))
      .reduce((sum, e) => sum + (EXCEPTION_RISK_CUT[e.severity] ?? 0), 0);
    const risk = Math.max(0, s.risk - cut);
    const allLinkedResolved = linked.length > 0 && linked.every((e) => resolved.has(e.id));
    return {
      ...s, risk, status: statusFromRisk(risk),
      issue: allLinkedResolved ? '—' : s.issue,
    };
  });
}

export function controlKpis(
  shipments: { status: string }[],
  exceptions: { id: string }[],
  resolvedIds: string[],
) {
  const resolved = new Set(resolvedIds);
  const delayed = shipments.filter((s) => s.status === 'Delayed').length;
  const atRisk = shipments.filter((s) => s.status === 'At risk').length;
  const onTrack = shipments.filter((s) => s.status === 'On track').length;
  return {
    total: shipments.length, delayed, atRisk, onTrack,
    atRiskOrDelayed: delayed + atRisk,
    atRiskOrDelayedPct: shipments.length ? ((delayed + atRisk) / shipments.length) * 100 : 0,
    exceptionsOpen: exceptions.filter((e) => !resolved.has(e.id)).length,
    exceptionsResolved: exceptions.filter((e) => resolved.has(e.id)).length,
  };
}
