// Adaptable workspace templates — one click reconfigures the whole
// workspace: vertical dataset, pinned modules, KPI priority, industry,
// currency and role. Pure module, unit-tested; App applies the result.
import type { Vertical } from './v6.ts';
import type { CurrencyCode, Industry, Role } from './personalization.ts';

export interface WorkspaceTemplate {
  id: string;
  label: string;
  blurb: string;
  vertical: Vertical;
  industry: Industry;
  currency: CurrencyCode;
  role: Role;
  /** Module ids pinned to the sidebar (max 8, App's pin cap). */
  pins: string[];
  /** KPI labels in priority order — must exist in the vertical dataset. */
  kpiOrder: string[];
  /** Module the workspace opens on after applying. */
  landing: string;
}

export const WORKSPACE_TEMPLATES: WorkspaceTemplate[] = [
  {
    id: 'pharma', label: 'Pharma Cold Chain', blurb: 'GDP lanes, FEFO expiry, batch discipline',
    vertical: 'pharma', industry: 'Pharma & Healthcare', currency: 'EUR', role: 'Manager',
    pins: ['coldchain', 'control', 'quality', 'risk', 'migration', 'yourdata'],
    kpiOrder: ['Cold-chain integrity', 'OTIF', 'Expiry write-off', 'Perfect order', 'DIO', 'Forecast MAPE'],
    landing: 'home',
  },
  {
    id: 'automotive', label: 'Automotive Tier-1', blurb: 'JIT/JIS sequencing, line-stop prevention',
    vertical: 'automotive', industry: 'Automotive', currency: 'EUR', role: 'Manager',
    pins: ['mrp', 'production', 'procurement', 'risk', 'control', 'migration'],
    kpiOrder: ['Line-stop minutes', 'OTIF', 'Premium freight', 'DIO', 'Perfect order', 'Forecast MAPE'],
    landing: 'home',
  },
  {
    id: 'retail', label: 'Retail & E-commerce', blurb: 'Availability, promo peaks, returns recovery',
    vertical: 'retail', industry: 'Retail & E-commerce', currency: 'USD', role: 'Manager',
    pins: ['demand', 'inventory', 'warehouse', 'returns', 'yourdata', 'migration'],
    kpiOrder: ['On-shelf availability', 'OTIF', 'Returns rate', 'DIO', 'Forecast MAPE', 'Perfect order'],
    landing: 'home',
  },
  {
    id: 'fnb', label: 'Food & Beverage', blurb: 'Shelf life, waste, chilled-network control',
    vertical: 'fnb', industry: 'Food & Beverage', currency: 'GBP', role: 'Manager',
    pins: ['coldchain', 'demand', 'inventory', 'quality', 'sustainability', 'migration'],
    kpiOrder: ['Waste / shrink', 'Shelf-life on delivery', 'Cold-chain integrity', 'OTIF', 'Perfect order', 'Forecast MAPE'],
    landing: 'home',
  },
  {
    id: 'logistics', label: 'Logistics / 3PL', blurb: 'Lane yield, dock-to-stock, client SLAs',
    vertical: 'logistics', industry: 'Logistics / 3PL', currency: 'USD', role: 'Logistics',
    pins: ['logistics', 'control', 'warehouse', 'network', 'finance', 'migration'],
    kpiOrder: ['Dock-to-stock', 'Cost / shipment', 'OTIF', 'Perfect order', 'CO₂ / shipment', 'Forecast MAPE'],
    landing: 'home',
  },
];

export const templateById = (id: string) => WORKSPACE_TEMPLATES.find((t) => t.id === id);

/* ---------------- Saved views ---------------- */
export interface SavedView {
  id: string; name: string; createdAt: number;
  view: string; vertical: Vertical; templateId: string | null;
  pins: string[]; currency: CurrencyCode; density: string; theme: string;
}
export const SAVED_VIEWS_KEY = 'orbit-scm-saved-views';
export const ACTIVE_TEMPLATE_KEY = 'orbit-scm-active-template';

export function makeSavedView(partial: Partial<SavedView> & { name: string }): SavedView {
  return {
    id: `VIEW-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
    name: partial.name.trim().slice(0, 48) || 'Untitled view',
    createdAt: Date.now(),
    view: partial.view ?? 'home',
    vertical: partial.vertical ?? 'general',
    templateId: partial.templateId ?? null,
    pins: (partial.pins ?? []).slice(0, 8),
    currency: partial.currency ?? 'USD',
    density: partial.density ?? 'comfortable',
    theme: partial.theme ?? 'light',
  };
}
export function parseSavedViews(raw: string | null): SavedView[] {
  try {
    const v = JSON.parse(raw || '[]');
    if (!Array.isArray(v)) return [];
    return v.filter((x) => x && typeof x.name === 'string' && typeof x.view === 'string')
      .map((x) => makeSavedView({ ...x, name: x.name })).slice(0, 24);
  } catch { return []; }
}
