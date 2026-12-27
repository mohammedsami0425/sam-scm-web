import { logAudit } from './shock';

/* Cross-module bridges: one module hands its result to the next through
 * localStorage + hash navigation, so EOQ can size the warehouse, safety
 * stock can feed MRP, freight can feed landed cost, etc. Payloads are
 * consumed once by the receiving module. */
export type BridgeKey = 'eoq-to-warehouse' | 'safety-to-mrp' | 'freight-to-landed' | 'abc-to-service';

const KEY = (k: BridgeKey) => `orbit-bridge-${k}`;

export function sendBridge(key: BridgeKey, payload: Record<string, number>, targetHash: string, label: string) {
  try { localStorage.setItem(KEY(key), JSON.stringify(payload)); } catch { /* quota */ }
  logAudit('Cross-module bridge', label);
  window.location.hash = targetHash;
}

export function consumeBridge(key: BridgeKey): Record<string, number> | null {
  try {
    const raw = localStorage.getItem(KEY(key));
    if (!raw) return null;
    localStorage.removeItem(KEY(key));
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch { return null; }
}
