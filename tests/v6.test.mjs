import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PILOT_MODES, VERTICAL_DATA, perfectOrderRate, lineageFor, whatChanged,
  makeDecision, scoreDecision, forkScenario, compareScenarios, scenarioOutcome,
  dataQualityCockpit, auditToCsv, auditToJson, walkthroughSteps, walkthroughTotalSeconds,
} from '../src/v6.ts';

test('pilot modes are honest: connected never claims live', () => {
  assert.equal(PILOT_MODES.length, 3);
  const connected = PILOT_MODES.find((m) => m.id === 'connected');
  assert.match(connected.blurb, /Not live|onboarding required/);
});

test('perfect order is credible multiplicative SCOR, not 33%', () => {
  for (const v of Object.values(VERTICAL_DATA)) {
    const rate = perfectOrderRate(v.perfectOrder);
    assert.ok(rate > 88 && rate < 97, `rate ${rate}`);
  }
  assert.equal(perfectOrderRate({ onTime: 100, complete: 100, damageFree: 100, correctDocs: 100 }), 100);
  assert.equal(perfectOrderRate({ onTime: 150, complete: 100, damageFree: 100, correctDocs: 100 }), 100);
});

test('vertical presets are coherent across kpis/exceptions/shipments', () => {
  for (const [id, v] of Object.entries(VERTICAL_DATA)) {
    assert.equal(v.kpis.length, 6, id);
    assert.ok(v.exceptions.length >= 4 && v.shipments.length >= 3, id);
    assert.equal(v.forecast.length, 10, id);
    assert.ok(v.walkthrough.impactUsd > 0, id);
  }
  assert.match(VERTICAL_DATA.pharma.exceptions[0].title, /Temperature/);
  assert.match(VERTICAL_DATA.automotive.exceptions[0].title, /JIS/);
});

test('lineage exists for headline KPIs with formula and source', () => {
  for (const label of ['OTIF', 'Perfect order', 'Forecast MAPE', 'Cold-chain integrity']) {
    const l = lineageFor(label);
    assert.ok(l.formula.length > 10 && l.source.length > 10 && l.refresh.length > 3, label);
  }
});

test('what changed labels first session and elapsed time', () => {
  assert.match(whatChanged('pharma', null).sinceLabel, /First session/);
  const now = 1_700_000_000_000;
  assert.match(whatChanged('automotive', now - 5 * 3_600_000, now).sinceLabel, /5h ago/);
  assert.equal(whatChanged('general', null).items.length, 4);
});

test('decision journal make + score', () => {
  const d = makeDecision({ title: 'Split ship', decision: 'Air A-class', expectedImpactUsd: -5 });
  assert.equal(d.expectedImpactUsd, 0);
  assert.equal(d.status, 'open');
  const scored = scoreDecision(d, 'Protected OTIF');
  assert.equal(scored.status, 'scored');
  assert.equal(scored.outcome, 'Protected OTIF');
});

test('scenario branching: fork keeps parent, compare deltas sign-correct', () => {
  const base = { id: 'SCN-BASE', name: 'Baseline', parentId: null, createdAt: 1, vertical: 'general', inputs: { demandShockPct: 0, supplyShiftPct: 0, leadWeeks: 4, tariffPct: 0 } };
  const child = forkScenario(base, 'Shock branch');
  assert.equal(child.parentId, 'SCN-BASE');
  assert.notEqual(child.id, base.id);
  child.inputs.demandShockPct = 25; child.inputs.leadWeeks = 10;
  const cmp = compareScenarios(base, child);
  assert.ok(cmp.delta.servicePts < 0, 'shock hurts service');
  assert.ok(cmp.delta.risk > 0, 'shock raises risk');
  const calm = scenarioOutcome(base);
  assert.ok(calm.servicePct > 90 && calm.cashUsd > 0);
});

test('data quality cockpit finds planted defects and grades', () => {
  const rows = [
    { sku: 'A', demand: 100, lead_days: 5 },
    { sku: 'A', demand: 100, lead_days: 5 },
    { sku: 'B', demand: -2, lead_days: 0 },
    { sku: 'C', demand: '', lead_days: 9 },
  ];
  const dq = dataQualityCockpit(rows);
  assert.equal(dq.duplicates, 1);
  assert.ok(dq.score < 90);
  assert.ok(dq.issues.some((i) => i.issue === 'Duplicate keys'));
  assert.ok(dq.issues.some((i) => i.issue === 'Negative values'));
  const clean = dataQualityCockpit([{ sku: 'A', demand: 10 }, { sku: 'B', demand: 12 }]);
  assert.equal(clean.score, 100);
});

test('audit export csv/json include decisions and escape quotes', () => {
  const entries = [{ at: 1_700_000_000_000, action: 'Pilot mode', detail: 'Say "hi"' }];
  const decisions = [makeDecision({ title: 'T', decision: 'D', owner: 'Sam', expectedImpactUsd: 1000 })];
  const csv = auditToCsv(entries, decisions);
  assert.match(csv, /timestamp_iso,type/);
  assert.match(csv, /""hi""/);
  assert.match(csv, /decision/);
  const json = JSON.parse(auditToJson(entries, decisions));
  assert.equal(json.audit.length, 1);
  assert.equal(json.decisions.length, 1);
});

test('director walkthrough is exactly 90 seconds and ends quantified', () => {
  for (const v of ['general', 'pharma', 'automotive']) {
    const steps = walkthroughSteps(v);
    assert.equal(walkthroughTotalSeconds(steps), 90, v);
    assert.match(steps.at(-1).body, /\$[\d,]+/);
    assert.equal(steps.at(-1).view, 'journal');
  }
});
