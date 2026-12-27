import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';

/**
 * ORBIT cloud layer — Supabase Auth + Postgres.
 *
 * Active only when BOTH env vars are set at build time:
 *   VITE_SUPABASE_URL       https://<project-ref>.supabase.co
 *   VITE_SUPABASE_ANON_KEY  the public anon/publishable key (RLS-protected)
 * The service_role key must NEVER be used here — it bypasses RLS.
 * When env is absent the app runs the labelled local demo auth.
 */

const env = ((import.meta as unknown as { env?: Record<string, string> }).env ?? {});
const url = env.VITE_SUPABASE_URL?.trim();
const anonKey = env.VITE_SUPABASE_ANON_KEY?.trim();

export const cloudConfigured = Boolean(url && anonKey && /^https:\/\//.test(url));

let client: SupabaseClient | null = null;
export function supabase(): SupabaseClient | null {
  if (!cloudConfigured) return null;
  if (!client) client = createClient(url!, anonKey!);
  return client;
}

/** localStorage keys that become per-user cloud rows in orbit_user_data. */
export const CLOUD_KEYS = {
  decisions: 'orbit-scm-decisions',
  scenarios: 'orbit-scm-scenarios',
  personalization: 'orbit-scm-profile-v1',
  audit: 'orbit-scm-audit-log',
  favourites: 'orbit-scm-favourites',
  recents: 'orbit-scm-recents',
  role: 'orbit-scm-role',
  pilotMode: 'orbit-scm-pilot-mode',
  vertical: 'orbit-scm-vertical',
  actionsDone: 'orbit-scm-actions-done',
} as const;
export type CloudKey = keyof typeof CLOUD_KEYS;
const KEY_BY_STORAGE: Record<string, CloudKey> = Object.fromEntries(
  Object.entries(CLOUD_KEYS).map(([k, v]) => [v, k as CloudKey]),
);

export interface CloudRow { data_key: string; data: unknown; updated_at?: string }

/** Pure merge decision, unit-tested: cloud wins when present; local uploads
 *  (migration) only for keys the cloud does not have yet. */
export function planSync(
  cloudRows: CloudRow[],
  local: Partial<Record<CloudKey, unknown>>,
): { applyToLocal: Partial<Record<CloudKey, unknown>>; upload: CloudRow[] } {
  const cloudKeys = new Set(cloudRows.map((r) => r.data_key));
  const applyToLocal: Partial<Record<CloudKey, unknown>> = {};
  for (const row of cloudRows) {
    if (row.data_key in CLOUD_KEYS) applyToLocal[row.data_key as CloudKey] = row.data;
  }
  const upload: CloudRow[] = [];
  for (const [key, value] of Object.entries(local)) {
    if (value !== undefined && value !== null && !cloudKeys.has(key)) {
      upload.push({ data_key: key, data: value });
    }
  }
  return { applyToLocal, upload };
}

function readLocal(): Partial<Record<CloudKey, unknown>> {
  const out: Partial<Record<CloudKey, unknown>> = {};
  for (const [key, storageKey] of Object.entries(CLOUD_KEYS)) {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw === null) continue;
      try { out[key as CloudKey] = JSON.parse(raw); } catch { out[key as CloudKey] = raw; }
    } catch { /* private mode */ }
  }
  return out;
}

function writeLocal(values: Partial<Record<CloudKey, unknown>>) {
  for (const [key, value] of Object.entries(values)) {
    try {
      localStorage.setItem(CLOUD_KEYS[key as CloudKey],
        typeof value === 'string' ? value : JSON.stringify(value));
    } catch { /* quota */ }
  }
}

/**
 * First cloud login: download the user's rows; keys missing in cloud but
 * present locally are uploaded (one-time migration of demo data). Cloud
 * values overwrite local so a second device sees the same workspace.
 * Returns a human summary; never throws.
 */
export async function syncOnLogin(userId: string): Promise<string> {
  const sb = supabase();
  if (!sb) return 'demo mode';
  try {
    const { data, error } = await sb.from('orbit_user_data')
      .select('data_key,data,updated_at').eq('user_id', userId);
    if (error) return `cloud sync skipped (${error.message})`;
    const { applyToLocal, upload } = planSync((data || []) as CloudRow[], readLocal());
    writeLocal(applyToLocal);
    if (upload.length) {
      const rows = upload.map((r) => ({ user_id: userId, ...r }));
      const { error: upErr } = await sb.from('orbit_user_data').upsert(rows);
      if (upErr) return `downloaded ${Object.keys(applyToLocal).length}, upload failed (${upErr.message})`;
      return `migrated ${upload.length} local item(s) to cloud, downloaded ${Object.keys(applyToLocal).length}`;
    }
    return `cloud workspace loaded (${Object.keys(applyToLocal).length} item(s))`;
  } catch (e) {
    return `cloud sync skipped (${e instanceof Error ? e.message : 'network'})`;
  }
}

let pushInstalledFor: string | null = null;
const pending = new Map<CloudKey, ReturnType<typeof setTimeout>>();

/** After login, mirror writes to known keys up to Postgres (debounced).
 *  Wraps localStorage.setItem once; demo/guest mode never installs it. */
export function installCloudPush(userId: string) {
  const sb = supabase();
  if (!sb || pushInstalledFor === userId) return;
  pushInstalledFor = userId;
  const original = localStorage.setItem.bind(localStorage);
  localStorage.setItem = (storageKey: string, value: string) => {
    original(storageKey, value);
    const key = KEY_BY_STORAGE[storageKey];
    if (!key || pushInstalledFor !== userId) return;
    clearTimeout(pending.get(key));
    pending.set(key, setTimeout(() => {
      let data: unknown = value;
      try { data = JSON.parse(value); } catch { /* keep string */ }
      void sb.from('orbit_user_data')
        .upsert({ user_id: userId, data_key: key, data })
        .then(({ error }) => { if (error) console.warn('[orbit cloud]', key, error.message); });
    }, 800));
  };
}

export function stopCloudPush() { pushInstalledFor = null; }

export function userToSession(u: User): { name: string; email: string; id: string; cloud: true } {
  const name = (u.user_metadata?.full_name as string) || (u.user_metadata?.name as string)
    || (u.email ? u.email.split('@')[0] : 'Operator');
  return { name, email: u.email || '', id: u.id, cloud: true };
}
