import test from 'node:test';
import assert from 'node:assert/strict';
import { planSync, cloudConfigured, supabase, CLOUD_KEYS } from '../src/cloud.ts';

test('no env in test => demo fallback, no client', () => {
  assert.equal(cloudConfigured, false);
  assert.equal(supabase(), null);
});
test('migration: local-only keys upload on first login', () => {
  const { applyToLocal, upload } = planSync([], { decisions: [{ id: 1 }], audit: [] });
  assert.deepEqual(applyToLocal, {});
  assert.equal(upload.length, 2);
});
test('cloud wins over local, missing keys still migrate', () => {
  const { applyToLocal, upload } = planSync(
    [{ data_key: 'decisions', data: [{ id: 9 }] }],
    { decisions: [{ id: 1 }], scenarios: [{ id: 2 }] });
  assert.deepEqual(applyToLocal.decisions, [{ id: 9 }]);
  assert.deepEqual(upload.map(u => u.data_key), ['scenarios']);
});
test('unknown cloud keys ignored, null local not uploaded', () => {
  const { applyToLocal, upload } = planSync(
    [{ data_key: 'evil', data: 1 }], { audit: null, role: 'Manager' });
  assert.deepEqual(applyToLocal, {});
  assert.deepEqual(upload.map(u => u.data_key), ['role']);
});
test('sync covers decisions/scenarios/personalization/audit', () => {
  for (const k of ['decisions','scenarios','personalization','audit']) assert.ok(k in CLOUD_KEYS);
});
