// Formula tests for the pure SCM maths in src/calc.ts.
// Run: node --experimental-strip-types --test tests/formulas.test.mjs
// (Node >= 22.6 strips the TS types; no tsx/ts-node dependency needed.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  eoq, eoqCurve, zScore, safetyStock, abcAnalysis, ABC_CUTOFFS, cbmCalc, IATA_KG_PER_CBM, landedCost,
  sopScenario, mrpNet, forecastAccuracy, warehouseCapacity,
  applyResolvedExceptions, controlKpis, statusFromRisk,
} from '../src/calc.ts';

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} !~= ${b}`);

/* ---------- S&OP: lead-time slider moves gap + risk ---------- */
const sopMonths = [498, 512, 545, 571].map((forecast, i) => ({ month: `M${i}`, forecast }));
const sop = (leadWeeks, demandShiftPct = 10, supplyShiftPct = 0) =>
  sopScenario({ months: sopMonths, demandShiftPct, supplyShiftPct, leadWeeks });

test('S&OP: longer lead time widens effective shortfall and risk', () => {
  const short = sop(2), mid = sop(6), long = sop(16);
  assert.equal(short.totalGap, mid.totalGap); // raw supply-demand gap unchanged
  assert.ok(mid.effectiveGap < short.effectiveGap);
  assert.ok(long.effectiveGap < mid.effectiveGap);
  assert.ok(long.shortfall > mid.shortfall && mid.shortfall > short.shortfall);
  assert.ok(long.serviceRisk > mid.serviceRisk && mid.serviceRisk > short.serviceRisk);
});

test('S&OP: pipeline inventory follows Little law (weekly demand x lead weeks)', () => {
  const r = sop(6);
  close(r.pipelineInventory, r.weeklyDemand * 6);
  close(r.effectiveGap, r.totalGap - r.incrementalPipeline);
  close(sop(12).pipelineInventory, 2 * r.pipelineInventory);
});

test('S&OP: falling demand releases pipeline stock back into the gap', () => {
  assert.ok(sop(16, -20).effectiveGap > sop(2, -20).effectiveGap);
  assert.ok(sop(16, -20).incrementalPipeline < 0);
});

test('S&OP: surplus still gets riskier as lead time grows', () => {
  const a = sop(2, 10, 40), b = sop(16, 10, 40);
  assert.ok(a.effectiveGap > 0 && b.effectiveGap > 0);
  assert.ok(b.effectiveGap < a.effectiveGap && b.serviceRisk > a.serviceRisk);
});

/* ---------- MRP: open PO + scheduled receipts net off ---------- */
test('MRP: open PO and scheduled receipts reduce net requirement unit-for-unit', () => {
  const base = { demand: 1000, safetyStock: 120, onHand: 240, lotSize: 250 };
  assert.equal(mrpNet(base).netRequirement, 880);
  assert.equal(mrpNet({ ...base, openPo: 150 }).netRequirement, 730);
  assert.equal(mrpNet({ ...base, scheduledReceipts: 100 }).netRequirement, 780);
  const both = mrpNet({ ...base, openPo: 150, scheduledReceipts: 100 });
  assert.equal(both.netRequirement, 630);
  assert.equal(both.plannedOrder, 750); // lot-sized up
  assert.equal(both.projectedStock, 240); // 240+150+100+750-1000
});

test('MRP: inbound covering the requirement means no planned order', () => {
  const r = mrpNet({ demand: 1000, safetyStock: 120, onHand: 240, openPo: 900, scheduledReceipts: 500, lotSize: 250 });
  assert.equal(r.netRequirement, 0);
  assert.equal(r.plannedOrder, 0);
  assert.ok(r.projectedStock >= 120);
});

/* ---------- Forecast accuracy: zero-actual months counted ---------- */
test('forecast: zero-actual month counts its forecast as error', () => {
  const withZero = forecastAccuracy([
    { actual: 100, forecast: 110 }, { actual: 0, forecast: 50 },
  ]);
  assert.equal(withZero.zeroActualCount, 1);
  assert.equal(withZero.periodCount, 2);
  assert.equal(withZero.absError, 60); // 10 + full 50 forecast
  assert.equal(withZero.wmape, 60); // denominator is sum(actual)=100 only
  // Dropping the zero month (old behaviour) would have claimed 10%.
  assert.equal(forecastAccuracy([{ actual: 100, forecast: 110 }]).wmape, 10);
});

test('forecast: all-zero actuals -> WMAPE/bias undefined, not 0%', () => {
  const r = forecastAccuracy([{ actual: 0, forecast: 50 }, { actual: 0, forecast: 0 }]);
  assert.equal(r.zeroActualCount, 2);
  assert.equal(r.wmape, null);
  assert.equal(r.bias, null);
  assert.equal(r.accuracy, null);
});

test('forecast: zero actual with zero forecast adds no error; bias includes zero months', () => {
  const r = forecastAccuracy([{ actual: 200, forecast: 200 }, { actual: 0, forecast: 0 }]);
  assert.equal(r.wmape, 0);
  assert.equal(forecastAccuracy([{ actual: 100, forecast: 90 }, { actual: 0, forecast: 30 }]).bias, 20);
});

/* ---------- Landed cost: duty base CIF vs FOB ---------- */
const lc = { unitPrice: 42, qty: 5000, freight: 6850, insurancePct: 0.35, dutyPct: 6.5, clearance: 850, handling: 1200 };

test('landed: CIF is the default duty base (back-compatible)', () => {
  const r = landedCost(lc);
  assert.equal(r.dutyBase, 'CIF');
  close(r.duty, r.cif * 0.065);
  close(r.dutyBaseValue, r.cif);
});

test('landed: FOB base excludes freight+insurance from duty', () => {
  const cif = landedCost({ ...lc, dutyBase: 'CIF' });
  const fob = landedCost({ ...lc, dutyBase: 'FOB' });
  close(fob.dutyBaseValue, fob.goods);
  close(fob.duty, fob.goods * 0.065);
  // Duty saving is exactly duty% of (freight + insurance); total moves by same.
  close(cif.duty - fob.duty, 0.065 * (lc.freight + cif.insurance));
  close(cif.total - fob.total, cif.duty - fob.duty);
  assert.ok(fob.perUnit < cif.perUnit);
  close(fob.cif, cif.cif); // CIF value itself is unchanged
});

/* ---------- Warehouse: clear height drives levels/positions ---------- */
const wh = (clearHeight, extra = {}) => warehouseCapacity({
  area: 12000, clearHeight, utilisationPct: 78, palletFootprint: 1.44, ...extra,
});

test('warehouse: levels derive from clear height and scale positions', () => {
  assert.equal(wh(10).levels, 5); // floor(10 / 1.8), matches old default
  assert.equal(wh(12).levels, 6);
  assert.equal(wh(7).levels, 3);
  assert.ok(wh(12).positions > wh(10).positions);
  assert.ok(wh(7).positions < wh(10).positions);
  assert.equal(wh(12).positions - wh(10).positions, wh(10).positionsPerLevel);
});

test('warehouse: height between pitch multiples adds nothing; below one pitch, zero', () => {
  assert.equal(wh(10.7).levels, 5);
  assert.equal(wh(10.8).levels, 6);
  assert.equal(wh(1.5).levels, 0);
  assert.equal(wh(1.5).positions, 0);
  assert.equal(wh(10, { levelPitch: 2.5 }).levels, 4); // taller loads, fewer levels
});

/* ---------- Control tower: resolving updates board + KPIs ---------- */
const shipments = [
  { id: 'SHP-88412', status: 'At risk', risk: 72, issue: 'Port congestion +4d' },
  { id: 'SHP-88391', status: 'Delayed', risk: 88, issue: 'Border inspection hold' },
  { id: 'SHP-88388', status: 'At risk', risk: 64, issue: 'Blank sailing risk' },
  { id: 'SHP-88409', status: 'On track', risk: 18, issue: '—' },
];
const exceptions = [
  { id: 'EX-219', severity: 'Medium', shipmentId: 'SHP-88412' },
  { id: 'EX-218', severity: 'Medium', shipmentId: 'SHP-88391' },
  { id: 'EX-217', severity: 'Low', shipmentId: 'SHP-88391' },
  { id: 'EX-221', severity: 'High', shipmentId: 'SHP-88388' },
];
const board = (resolved) => applyResolvedExceptions(shipments, exceptions, resolved);
const byId = (rows, id) => rows.find((s) => s.id === id);

test('control: status thresholds reproduce the sample board', () => {
  assert.equal(statusFromRisk(88), 'Delayed');
  assert.equal(statusFromRisk(72), 'At risk');
  assert.equal(statusFromRisk(18), 'On track');
  assert.deepEqual(board([]).map((s) => s.status), shipments.map((s) => s.status));
});

test('control: resolving a linked exception updates that shipment status', () => {
  const rows = board(['EX-219']);
  assert.equal(byId(rows, 'SHP-88412').risk, 37); // 72 - 35 (Medium)
  assert.equal(byId(rows, 'SHP-88412').status, 'On track');
  assert.equal(byId(rows, 'SHP-88412').issue, '—');
  assert.equal(byId(rows, 'SHP-88391').status, 'Delayed'); // untouched
});

test('control: two exceptions on one shipment clear it progressively', () => {
  assert.equal(byId(board(['EX-218']), 'SHP-88391').status, 'At risk'); // 88-35=53
  const both = board(['EX-218', 'EX-217']);
  assert.equal(byId(both, 'SHP-88391').risk, 33); // 88-35-20
  assert.equal(byId(both, 'SHP-88391').status, 'On track');
});

test('control: KPI counts move as exceptions resolve', () => {
  const before = controlKpis(board([]), exceptions, []);
  assert.deepEqual(
    [before.atRiskOrDelayed, before.delayed, before.atRisk, before.onTrack, before.exceptionsOpen],
    [3, 1, 2, 1, 4]);
  const all = exceptions.map((e) => e.id);
  const after = controlKpis(board(all), exceptions, all);
  assert.deepEqual(
    [after.atRiskOrDelayed, after.delayed, after.atRisk, after.onTrack, after.exceptionsOpen],
    [0, 0, 0, 4, 0]);
});

/* ---------- Regressions on pre-existing formulas ---------- */
test('regression: EOQ balances ordering and holding cost', () => {
  const r = eoq(12000, 180, 4.2);
  close(r.orderingCost, r.holdingCostTotal, 1e-6);
});

test('regression: safety stock / ROP and ABC classes unchanged', () => {
  const ss = safetyStock({ dailyDemand: 100, demandStd: 25, leadTime: 7, leadTimeStd: 2, serviceLevel: 0.95 });
  close(ss.z, 1.6449, 1e-3);
  close(ss.reorderPoint, 700 + ss.safetyStock);
  const abc = abcAnalysis([{ sku: 'A', value: 80 }, { sku: 'B', value: 15 }, { sku: 'C', value: 5 }]);
  assert.deepEqual(abc.map((r) => r.cls), ['A', 'B', 'C']);
});


/* ---------- Guards: zero / negative / NaN inputs never explode ---------- */
test('guard: eoq with zero/negative/NaN inputs returns safe zeros', () => {
  for (const args of [[0, 180, 4.2], [12000, 0, 4.2], [12000, 180, 0], [-5, 180, 4.2], [NaN, 180, 4.2], [12000, Infinity, 4.2]]) {
    const r = eoq(...args);
    for (const v of Object.values(r)) assert.ok(Number.isFinite(v), JSON.stringify(args));
    assert.equal(r.q, 0);
  }
  assert.deepEqual(eoqCurve(12000, 180, 0), []);
  const curve = eoqCurve(10, 1, 100); // tiny EOQ: qty must never round to 0
  assert.ok(curve.every((pt) => pt.qty >= 1 && Number.isFinite(pt.total)));
});

test('guard: zScore clamps 0% and 100% service levels to finite values', () => {
  for (const p of [0, 1, -1, 2, NaN]) assert.ok(Number.isFinite(zScore(p)), String(p));
  close(zScore(0.95), 1.6449, 1e-3);
  const ss = safetyStock({ dailyDemand: 100, demandStd: 25, leadTime: 7, leadTimeStd: 2, serviceLevel: 1 });
  assert.ok(Number.isFinite(ss.safetyStock) && Number.isFinite(ss.reorderPoint));
  const neg = safetyStock({ dailyDemand: -100, demandStd: -25, leadTime: -7, leadTimeStd: -2, serviceLevel: 0.95 });
  assert.equal(neg.safetyStock, 0);
  assert.equal(neg.reorderPoint, 0);
});

test('guard: ABC cutoffs are 70/90 and CBM uses exact IATA factor', () => {
  assert.deepEqual(ABC_CUTOFFS, { a: 0.7, b: 0.9 });
  close(IATA_KG_PER_CBM, 166.6667, 1e-3);
  const cbm = cbmCalc(60, 40, 40, 420, 2600);
  close(cbm.cbm, 40.32, 1e-9);
  close(cbm.volWeightAir, 40.32 * (1_000_000 / 6_000), 1e-6);
  const zero = cbmCalc(0, -1, NaN, 0, -5);
  assert.equal(zero.cbm, 0);
  assert.equal(zero.chargeable, 0);
});

test('guard: MRP clamps negative demand/stock/lot inputs', () => {
  const r = mrpNet({ demand: -100, safetyStock: -50, onHand: -10, openPo: -5, scheduledReceipts: NaN, lotSize: -250 });
  assert.equal(r.grossRequirement, 0);
  assert.equal(r.netRequirement, 0);
  assert.equal(r.plannedOrder, 0);
  assert.ok(Number.isFinite(r.projectedStock));
});
