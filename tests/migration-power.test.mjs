import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SAMPLE_FILES, applyMapping, autoMap, checklistProgress, detectSource,
  mappingIssues, parseErpNumber, MIGRATION_CHECKLIST,
} from '../src/migration.ts';
import { WORKSPACE_TEMPLATES, makeSavedView, parseSavedViews } from '../src/workspace.ts';
import { VERTICAL_DATA } from '../src/v6.ts';
import { buildDossier, decodeShare, encodeShare, quickMath, SHORTCUTS, GO_KEYS } from '../src/power.ts';

const rowsOf = (csv) => {
  const [head, ...lines] = csv.split('\n');
  const headers = head.split(',');
  return { headers, rows: lines.map((l) => Object.fromEntries(l.split(',').map((v, i) => [headers[i], v]))) };
};

test('source detection fingerprints SAP / Oracle / NetSuite / Excel samples', () => {
  assert.equal(detectSource(rowsOf(SAMPLE_FILES.sap.csv).headers).source, 'sap');
  assert.equal(detectSource(rowsOf(SAMPLE_FILES.oracle.csv).headers).source, 'oracle');
  assert.equal(detectSource(rowsOf(SAMPLE_FILES.netsuite.csv).headers).source, 'netsuite');
  assert.equal(detectSource(rowsOf(SAMPLE_FILES.excel.csv).headers).source, 'excel');
  assert.equal(detectSource(['foo', 'bar']).source, 'unknown');
  assert.ok(detectSource(rowsOf(SAMPLE_FILES.sap.csv).headers).matched.includes('matnr'));
});

test('auto-mapping resolves SAP aliases MATNR/MENGE/STPRS/PLIFZ', () => {
  const { headers } = rowsOf(SAMPLE_FILES.sap.csv);
  const { mapping } = autoMap(headers);
  assert.equal(mapping.sku, 'MATNR');
  assert.equal(mapping.annualDemand, 'MENGE');
  assert.equal(mapping.unitCost, 'STPRS'); // standard price preferred over VERPR
  assert.equal(mapping.leadTimeDays, 'PLIFZ');
  assert.deepEqual(mappingIssues(mapping), []);
});

test('auto-mapping resolves Oracle and NetSuite aliases', () => {
  const o = autoMap(rowsOf(SAMPLE_FILES.oracle.csv).headers).mapping;
  assert.equal(o.sku, 'SEGMENT1');
  assert.equal(o.annualDemand, 'ANNUAL_USAGE');
  assert.equal(o.unitCost, 'ITEM_COST');
  assert.equal(o.leadTimeDays, 'FIXED_LEAD_TIME');
  const n = autoMap(rowsOf(SAMPLE_FILES.netsuite.csv).headers).mapping;
  assert.equal(n.sku, 'Item'); // not Internal ID
  assert.equal(n.annualDemand, 'Quantity Sold');
  assert.equal(n.leadTimeDays, 'Lead Time in Days');
});

test('applyMapping strips SAP leading zeros, fills defaults, emits canonical CSV', () => {
  const { headers, rows } = rowsOf(SAMPLE_FILES.sap.csv);
  const res = applyMapping(rows, autoMap(headers).mapping);
  assert.equal(res.valid, 6);
  assert.equal(res.skipped, 0);
  assert.equal(res.rows[0].sku, '10001042');
  assert.equal(res.rows[0].service_level_pct, 95);
  assert.ok(Math.abs(res.rows[0].daily_demand_units - 48200 / 365) < 0.01);
  assert.match(res.csv.split('\n')[0], /^sku,annual_demand_units,unit_cost_usd,/);
});

test('applyMapping skips bad rows with reasons and converts 0.95 service level', () => {
  const rows = [
    { SKU: 'A-1', Qty: '1000', Cost: '10', SL: '0.98' },
    { SKU: '', Qty: '1000', Cost: '10', SL: '95' },
    { SKU: 'A-2', Qty: '0', Cost: '10', SL: '95' },
    { SKU: 'A-1', Qty: '500', Cost: '10', SL: '95' },
  ];
  const mapping = { sku: 'SKU', annualDemand: 'Qty', unitCost: 'Cost', dailyDemand: '', demandStd: '', leadTimeDays: '', leadTimeStdDays: '', serviceLevelPct: 'SL', freightPerUnit: '', dutyPct: '', insurancePct: '' };
  const res = applyMapping(rows, mapping);
  assert.equal(res.valid, 2);
  assert.equal(res.skipped, 2);
  assert.equal(res.rows[0].service_level_pct, 98);
  assert.ok(res.warnings.some((w) => /duplicate/i.test(w)));
  assert.ok(res.skipReasons.length >= 2);
});

test('mappingIssues flags unmapped required and double-used columns', () => {
  const empty = { sku: '', annualDemand: '', unitCost: '', dailyDemand: '', demandStd: '', leadTimeDays: '', leadTimeStdDays: '', serviceLevelPct: '', freightPerUnit: '', dutyPct: '', insurancePct: '' };
  assert.equal(mappingIssues(empty).length, 3);
  const dup = { ...empty, sku: 'X', annualDemand: 'X', unitCost: 'Y' };
  assert.ok(mappingIssues(dup).some((i) => /both/.test(i)));
});

test('parseErpNumber handles US, European, currency and accounting formats', () => {
  assert.equal(parseErpNumber('1,234.56'), 1234.56);
  assert.equal(parseErpNumber('1.234,56'), 1234.56);
  assert.equal(parseErpNumber('42,50'), 42.5);
  assert.equal(parseErpNumber('$38.40'), 38.4);
  assert.equal(parseErpNumber('(12)'), -12);
  assert.equal(parseErpNumber('95%'), 95);
  assert.ok(Number.isNaN(parseErpNumber('')));
  assert.ok(Number.isNaN(parseErpNumber('n/a')));
});

test('migration checklist progress', () => {
  assert.equal(checklistProgress([]), 0);
  assert.equal(checklistProgress(MIGRATION_CHECKLIST.map((c) => c.id)), 100);
});

test('workspace templates: 5 verticals, valid pins/KPIs against datasets', () => {
  assert.deepEqual(WORKSPACE_TEMPLATES.map((t) => t.id),
    ['pharma', 'automotive', 'retail', 'fnb', 'logistics']);
  for (const t of WORKSPACE_TEMPLATES) {
    assert.ok(t.pins.length >= 5 && t.pins.length <= 8, t.id);
    assert.ok(t.pins.includes('migration'), `${t.id} pins migration`);
    const kpiLabels = VERTICAL_DATA[t.vertical].kpis.map((k) => k.label);
    for (const k of t.kpiOrder) assert.ok(kpiLabels.includes(k), `${t.id} KPI ${k} exists`);
    assert.equal(VERTICAL_DATA[t.vertical].kpis.length, 6, t.id);
    assert.ok(VERTICAL_DATA[t.vertical].exceptions.length >= 4, t.id);
  }
});

test('saved views round-trip and tolerate junk', () => {
  const v = makeSavedView({ name: 'Pharma Monday', view: 'coldchain', pins: ['a', 'b'] });
  const parsed = parseSavedViews(JSON.stringify([v, { junk: true }, null]));
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].name, 'Pharma Monday');
  assert.deepEqual(parseSavedViews('not json'), []);
  assert.deepEqual(parseSavedViews(null), []);
});

test('quick math: arithmetic, suffixes, percent, SCM helpers, rejects searches', () => {
  assert.equal(quickMath('48200*38.4').value, 48200 * 38.4);
  assert.equal(quickMath('12.5k*3').value, 37500);
  assert.equal(quickMath('(10+5)/3').value, 5);
  assert.equal(quickMath('2^10').value, 1024);
  assert.ok(Math.abs(quickMath('eoq(12000,50,4)').value - Math.sqrt(300000)) < 0.01);
  assert.equal(quickMath('rop(132,14,240)').value, 132 * 14 + 240);
  assert.equal(quickMath('cover(640,18)').value, 640 / 18);
  assert.equal(quickMath('margin(100,62)').value, 38);
  assert.equal(quickMath('inventory'), null);
  assert.equal(quickMath('risk heatmap'), null);
  assert.equal(quickMath('1/0'), null);
  assert.equal(quickMath('12,000*2').value, 24000);
});

test('share codec round-trips unicode payloads and rejects junk', () => {
  const payload = { templateId: 'fnb', name: 'Zürich € scenario', inputs: { demandShockPct: 12 } };
  assert.deepEqual(decodeShare(encodeShare(payload)), payload);
  assert.equal(decodeShare('!!!not-base64!!!'), null);
  assert.ok(!/[+/=]/.test(encodeShare(payload)), 'url-safe alphabet');
});

test('dossier builder includes KPIs, pins and migration note', () => {
  const text = buildDossier({
    generatedAt: '27 Dec 2026', user: 'Sam', moduleLabel: 'Migration Wizard',
    verticalLabel: 'Pharma Cold Chain', templateLabel: 'Pharma Cold Chain', currency: 'EUR',
    kpis: [{ label: 'OTIF', value: '96.8%', delta: '+0.6 pts' }],
    pins: ['Cold Chain'], recents: ['Your Data'],
    migrationNote: '6 SKU rows imported from SAP.',
  });
  assert.match(text, /# ORBIT SCM — Workspace Dossier/);
  assert.match(text, /OTIF.*96\.8%/);
  assert.match(text, /6 SKU rows imported from SAP/);
});

test('shortcuts registry covers palette, help, go-keys and print', () => {
  assert.ok(SHORTCUTS.some((s) => /Ctrl/.test(s.keys) && /K/.test(s.keys)));
  assert.ok(SHORTCUTS.some((s) => s.keys === '?'));
  assert.equal(GO_KEYS.m, 'migration');
  assert.equal(GO_KEYS.y, 'yourdata');
});
