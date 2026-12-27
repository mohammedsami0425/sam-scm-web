// Personalization engine tests: profile parsing, presets, currency,
// computed insights and next-best-actions (all from sample data).
// Run: node --experimental-strip-types --test tests/personalization.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PRESETS, ROLES, computeInsights, formatMoney, greetingFor,
  nextBestActions, parseProfile, savingsTicker,
} from '../src/personalization.ts';

test('profile parsing falls back field-by-field on malformed storage', () => {
  assert.deepEqual(parseProfile(null, 'Sam', 'Analyst'),
    { displayName: 'Sam', role: 'Analyst', industry: 'General', currency: 'USD' });
  assert.equal(parseProfile('not json', 'Sam').displayName, 'Sam');
  const p = parseProfile(JSON.stringify({ displayName: '  Ada  ', role: 'Logistics', industry: 'Automotive', currency: 'INR' }));
  assert.deepEqual(p, { displayName: 'Ada', role: 'Logistics', industry: 'Automotive', currency: 'INR' });
  const bad = parseProfile(JSON.stringify({ role: 'CEO', industry: 'Space', currency: 'BTC' }), 'Sam', 'Director');
  assert.equal(bad.role, 'Director');
  assert.equal(bad.industry, 'General');
  assert.equal(bad.currency, 'USD');
});

test('every preset orders all home sections and groups exactly once', () => {
  for (const role of ROLES) {
    const preset = PRESETS[role];
    assert.deepEqual([...preset.sectionOrder].sort(), ['actions', 'board', 'charts', 'insights', 'kpi']);
    assert.equal(new Set(preset.groupOrder).size, preset.groupOrder.length);
    assert.ok(preset.suggestedPins.length >= 3);
    assert.equal(preset.kpiOrder.length, 6);
  }
  // Presets genuinely differ (home order is role-driven, not cosmetic).
  assert.notDeepEqual(PRESETS.Analyst.sectionOrder, PRESETS.Director.sectionOrder);
  assert.equal(PRESETS.Director.sectionOrder[0], 'board');
  assert.equal(PRESETS.Manager.sectionOrder[1], 'actions');
  assert.equal(PRESETS.Logistics.kpiOrder[0], 'Freight / unit');
});

test('currency formatting converts and localises', () => {
  assert.match(formatMoney(3.84, 'USD'), /\$3\.84/);
  assert.match(formatMoney(3.84, 'INR'), /₹/);
  assert.ok(formatMoney(100, 'INR').includes('8,350'));
  assert.match(formatMoney(29_000_000, 'USD', { compact: true }), /\$29M/);
  assert.match(formatMoney(29_000_000, 'EUR', { compact: true }), /€/);
});

test('insights: exactly three, computed from sample data, with targets', () => {
  const insights = computeInsights('USD');
  assert.equal(insights.length, 3);
  for (const i of insights) {
    assert.ok(i.title.length > 5 && i.metric.length > 3 && i.detail.length > 20);
    assert.ok(['demand', 'control', 'procurement'].includes(i.target));
  }
  // Value-at-risk insight reflects the shipment board (4 of 8 not on track).
  assert.match(insights[1].metric, /4 of 8/);
  // Currency flows through.
  assert.match(computeInsights('INR')[1].title, /₹/);
});

test('next best actions are role-ranked and currency-aware', () => {
  const logistics = nextBestActions('Logistics', 'USD');
  const director = nextBestActions('Director', 'USD');
  assert.equal(logistics.length, 5);
  assert.equal(logistics[0].id, 'customs');
  assert.equal(director[0].id, 'supplier-otif');
  assert.notDeepEqual(logistics.map((a) => a.id), director.map((a) => a.id));
  assert.match(nextBestActions('Manager', 'INR')[0].impact, /₹/);
});

test('savings ticker and greeting', () => {
  const items = savingsTicker('USD');
  assert.ok(items.length >= 5);
  assert.ok(items.every((s) => s.includes('(sample)')));
  assert.equal(greetingFor(new Date(2026, 0, 1, 9)), 'Good morning');
  assert.equal(greetingFor(new Date(2026, 0, 1, 15)), 'Good afternoon');
  assert.equal(greetingFor(new Date(2026, 0, 1, 20)), 'Good evening');
});
