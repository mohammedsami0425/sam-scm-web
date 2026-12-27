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
