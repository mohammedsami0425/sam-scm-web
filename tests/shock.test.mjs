// War Room shock-upgrade logic tests.
// Run: node --experimental-strip-types --test tests/shock.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CHAOS_EVENTS, abcXyz, bullwhip, chaosImpact, compareScenarios,
  dataQualityScan, decodeScenario, encodeScenario, fva,
  quantityDiscountEoq, redactForAi, roiTicker, tariffImpact,
} from '../src/shock.ts';

test('privacy shield redacts emails, phones, amounts, codes and named parties', () => {
  const { text, redactions } = redactForAi(
    'Email priya@acme.com or call +91 98765 43210 about SKU-88412 worth $48,500 from supplier: Acme Industries Ltd, ref 123456789',
  );
  assert.ok(!text.includes('priya@acme.com'));
  assert.ok(!text.includes('98765'));
  assert.ok(!text.includes('48,500'));
  assert.ok(!text.includes('SKU-88412'));
  assert.ok(!text.includes('Acme Industries'));
  assert.ok(redactions >= 5, `redactions=${redactions}`);
  // Ordinary SCM numbers survive.
  const clean = redactForAi('Safety stock at 95% service with 14 day lead time');
  assert.equal(clean.redactions, 0);
  assert.match(clean.text, /95%/);
});

test('chaos monkey: every event raises required safety stock and cash', () => {
  const base = { dailyDemand: 100, demandStd: 25, leadTime: 14, leadTimeStd: 3, serviceLevel: 0.95, unitCost: 42 };
  for (const event of CHAOS_EVENTS) {
    const r = chaosImpact({ ...base, event });
    assert.ok(r.shockedSafetyStock >= r.baseSafetyStock, event.id);
    assert.ok(r.extraCash >= 0 && Number.isFinite(r.extraCash), event.id);
    assert.ok(r.serviceAfter < 95, event.id);
    assert.ok(event.playbook.length >= 3, event.id);
  }
});

test('scenario comparator picks the lowest annual cost and prices the gap', () => {
  const mk = (name, extra) => ({
    name, demand: 12000, orderCost: 180, holdingCost: 4.2, dailyDemand: 34,
    demandStd: 9, leadTime: 14, leadTimeStd: 3, serviceLevel: 0.95,
    unitCost: 42, freightPerUnit: 2.1, dutyPct: 6.5, ...extra,
  });
  const rows = compareScenarios([
    mk('Current', {}),
    mk('Nearshore', { leadTime: 6, leadTimeStd: 1.5, dutyPct: 0, unitCost: 46, freightPerUnit: 3.4 }),
    mk('Offshore', { leadTime: 38, leadTimeStd: 10, dutyPct: 12, unitCost: 36, freightPerUnit: 1.2 }),
  ]);
  assert.equal(rows.filter((r) => r.isBest).length, 1);
  for (const r of rows) {
    assert.ok(Number.isFinite(r.annualCost) && r.annualCost > 0);
    assert.ok(r.vsBest >= 0);
    if (r.isBest) assert.equal(r.vsBest, 0);
  }
});

test('abc-xyz matrix classifies value and variability with policies', () => {
  const { rows, cells, policy } = abcXyz([
    { sku: 'A1', value: 800, cv: 0.2 },
    { sku: 'B1', value: 150, cv: 0.7 },
    { sku: 'C1', value: 50, cv: 1.4 },
  ]);
  assert.deepEqual(rows.map((r) => r.cell), ['AX', 'BY', 'CZ']);
  assert.deepEqual(cells.AX, ['A1']);
  assert.ok(policy.AX && policy.CZ);
});

test('quantity-discount EOQ evaluates feasible tiers and finds a best', () => {
  const { evaluated, best } = quantityDiscountEoq({
    demand: 12000, orderCost: 180, holdingPct: 22,
    tiers: [
      { minQty: 1, unitPrice: 42 },
      { minQty: 1000, unitPrice: 39.5 },
      { minQty: 2500, unitPrice: 36.8 },
    ],
  });
  assert.ok(evaluated.length >= 2);
  for (const t of evaluated) assert.ok(t.qty >= t.minQty && Number.isFinite(t.totalCost));
  assert.ok(best.totalCost <= Math.min(...evaluated.map((t) => t.totalCost)) + 1e-9);
});

test('tariff shock raises landed cost, cuts margin, prices the recovery', () => {
  const r = tariffImpact({
    unitPrice: 42, qty: 50000, freightPerUnit: 2.1,
    dutyBeforePct: 6.5, dutyAfterPct: 25, marginPct: 32,
  });
  assert.ok(r.afterPerUnit > r.beforePerUnit);
  assert.ok(r.annualDelta > 0);
  assert.ok(r.marginAfter < 32);
  assert.ok(r.priceToHoldMargin > r.afterPerUnit);
});

test('fva judges statistical and override value honestly', () => {
  const rows = [
    { actual: 100, naive: 90, statistical: 98, override: 112 },
    { actual: 120, naive: 100, statistical: 118, override: 135 },
    { actual: 110, naive: 120, statistical: 112, override: 104 },
  ];
  const r = fva(rows);
  assert.ok(r.statistical < r.naive, 'statistical beats naive');
  assert.ok(r.statFva > 0);
  assert.match(r.verdict, /override/i);
});

test('bullwhip amplifies upstream and calms with slower forecast chasing', () => {
  const hot = bullwhip({ shockPct: 20, smoothing: 0.8, coverWeeks: 4 });
  const calm = bullwhip({ shockPct: 20, smoothing: 0.1, coverWeeks: 2 });
  const supplierAmp = (r) => r.echelons[r.echelons.length - 1].amplification;
  assert.ok(supplierAmp(hot) > 1, 'supplier variance exceeds consumer');
  assert.ok(supplierAmp(calm) < supplierAmp(hot), 'calmer policy, calmer whip');
  assert.equal(hot.echelons.length, 4);
});

test('data quality scanner finds missing, duplicates and negatives', () => {
  const r = dataQualityScan([
    { sku: 'SKU-1', lead: 14, cost: 42 },
    { sku: 'SKU-2', lead: '', cost: 18 },
    { sku: 'SKU-2', lead: 21, cost: -3 },
    { sku: 'SKU-3', lead: -5, cost: '' },
  ]);
  assert.equal(r.rowCount, 4);
  assert.equal(r.duplicates, 1);
  assert.ok(r.score < 100 && r.score >= 0);
  const lead = r.fields.find((f) => f.field === 'lead');
  assert.equal(lead.missing, 1);
  assert.equal(lead.negatives, 1);
});

test('roi ticker arithmetic and shareable scenario round-trip', () => {
  const r = roiTicker({
    annualSpend: 10_000_000, savingsPct: 4,
    expediteAvoidedPerMonth: 10000, stockoutCostAvoidedPerMonth: 15000,
    platformCostPerYear: 100000,
  });
  assert.equal(r.annualBenefit, 700000);
  assert.equal(r.net, 600000);
  assert.ok(r.paybackMonths < 2);
  const state = { demand: 12000, dutyPct: 6.5, name: 'A' };
  assert.deepEqual(decodeScenario(encodeScenario(state)), state);
  assert.equal(decodeScenario('!!!not-base64!!!'), null);
});
