// Pure client-side SCM maths — zero API quota, always on.

export function eoq(demand: number, orderCost: number, holdingCost: number) {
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
  const points = [];
  for (let f = 0.25; f <= 2.51; f += 0.15) {
    const qty = Math.round(q * f);
    const ordering = (demand / qty) * orderCost;
    const holding = (qty / 2) * holdingCost;
    points.push({ qty, ordering: Math.round(ordering), holding: Math.round(holding), total: Math.round(ordering + holding) });
  }
  return points;
}

// Standard normal quantile approximation (Acklam) for service level -> Z
export function zScore(serviceLevel: number): number {
  const p = serviceLevel;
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
  const z = zScore(opts.serviceLevel);
  const variance = opts.leadTime * opts.demandStd ** 2 + opts.dailyDemand ** 2 * opts.leadTimeStd ** 2;
  const ss = z * Math.sqrt(variance);
  return { z, safetyStock: ss, reorderPoint: opts.dailyDemand * opts.leadTime + ss };
}

export interface AbcRow {
  sku: string;
  value: number;
  share: number;
  cumulative: number;
  cls: 'A' | 'B' | 'C';
}

export function abcAnalysis(items: { sku: string; value: number }[]): AbcRow[] {
  const sorted = [...items].filter((i) => i.value > 0).sort((x, y) => y.value - x.value);
  const total = sorted.reduce((s, i) => s + i.value, 0) || 1;
  let cum = 0;
  return sorted.map((i) => {
    const share = i.value / total;
    cum += share;
    const cls = cum - share < 0.7 ? 'A' : cum - share < 0.9 ? 'B' : 'C';
    return { sku: i.sku, value: i.value, share, cumulative: cum, cls };
  });
}

export const fmt = (n: number, digits = 0) =>
  n.toLocaleString('en-IN', { maximumFractionDigits: digits, minimumFractionDigits: digits });

export const money = (n: number, digits = 0) =>
  '$' + n.toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: digits });

export function inventoryHealth(cogs: number, avgInv: number) {
  const turns = avgInv > 0 ? cogs / avgInv : 0;
  return { turns, dio: turns > 0 ? 365 / turns : 0, weeksOfCover: turns > 0 ? 52 / turns : 0 };
}

export function landedCost(o: { unitPrice: number; qty: number; freight: number; insurancePct: number; dutyPct: number; clearance: number; handling: number }) {
  const goods = o.unitPrice * o.qty;
  const insurance = goods * (o.insurancePct / 100);
  const cif = goods + o.freight + insurance;
  const duty = cif * (o.dutyPct / 100);
  const total = cif + duty + o.clearance + o.handling;
  return { goods, insurance, cif, duty, total, perUnit: o.qty > 0 ? total / o.qty : 0, upliftPct: goods > 0 ? (total / goods - 1) * 100 : 0 };
}

export function cbmCalc(l: number, w: number, h: number, qty: number, weightKg: number) {
  const cbmEach = (l * w * h) / 1_000_000;
  const cbm = cbmEach * qty;
  const volWeightAir = cbm * 167; // kg, IATA 6000 cm3/kg approx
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
