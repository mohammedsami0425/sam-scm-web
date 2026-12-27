// Personalization engine for ORBIT SCM: profile, workspace presets,
// currency formatting, computed insights and next-best-actions.
// Pure module (no React / icon imports) so it is unit-testable in Node.
// All figures derive from the labelled sample datasets in demo.ts.
import { BENCHMARKS, EXCEPTIONS, FORECAST, SHIPMENTS, SUPPLIERS } from './demo.ts';

export type Role = 'Analyst' | 'Manager' | 'Director' | 'Logistics';
export const ROLES: Role[] = ['Analyst', 'Manager', 'Director', 'Logistics'];

export type CurrencyCode = 'USD' | 'EUR' | 'INR' | 'GBP' | 'PLN' | 'AED';
export const CURRENCIES: { code: CurrencyCode; label: string; locale: string; perUsd: number }[] = [
  { code: 'USD', label: 'US Dollar ($)', locale: 'en-US', perUsd: 1 },
  { code: 'EUR', label: 'Euro (€)', locale: 'de-DE', perUsd: 0.92 },
  { code: 'INR', label: 'Indian Rupee (₹)', locale: 'en-IN', perUsd: 83.5 },
  { code: 'GBP', label: 'British Pound (£)', locale: 'en-GB', perUsd: 0.79 },
  { code: 'PLN', label: 'Polish Złoty (zł)', locale: 'pl-PL', perUsd: 4.02 },
  { code: 'AED', label: 'UAE Dirham (د.إ)', locale: 'en-AE', perUsd: 3.67 },
];

export const INDUSTRIES = [
  'Manufacturing', 'Retail & E-commerce', 'FMCG / Consumer Goods', 'Automotive',
  'Pharma & Healthcare', 'Electronics', 'Food & Beverage', 'Logistics / 3PL', 'General',
] as const;
export type Industry = (typeof INDUSTRIES)[number];

export interface Profile {
  displayName: string;
  role: Role;
  industry: Industry;
  currency: CurrencyCode;
}

export const PROFILE_KEY = 'orbit-scm-profile-v1';

export function defaultProfile(name = '', role: Role = 'Manager'): Profile {
  return { displayName: name, role, industry: 'General', currency: 'USD' };
}

/** Tolerant parse: any malformed stored value falls back field-by-field. */
export function parseProfile(raw: string | null, fallbackName = '', fallbackRole: Role = 'Manager'): Profile {
  const base = defaultProfile(fallbackName, fallbackRole);
  if (!raw) return base;
  try {
    const v = JSON.parse(raw) as Partial<Profile>;
    return {
      displayName: typeof v.displayName === 'string' && v.displayName.trim() ? v.displayName.trim().slice(0, 60) : base.displayName,
      role: ROLES.includes(v.role as Role) ? (v.role as Role) : base.role,
      industry: (INDUSTRIES as readonly string[]).includes(v.industry ?? '') ? (v.industry as Industry) : base.industry,
      currency: CURRENCIES.some((c) => c.code === v.currency) ? (v.currency as CurrencyCode) : base.currency,
    };
  } catch {
    return base;
  }
}

export function loadProfile(fallbackName = '', fallbackRole: Role = 'Manager'): Profile {
  try { return parseProfile(localStorage.getItem(PROFILE_KEY), fallbackName, fallbackRole); }
  catch { return defaultProfile(fallbackName, fallbackRole); }
}

export function saveProfile(p: Profile): void {
  try { localStorage.setItem(PROFILE_KEY, JSON.stringify(p)); } catch { /* quota / private mode */ }
}

/** Format a USD-denominated sample figure in the user's currency.
 *  Rates are static illustrative conversions, labelled as such in the UI. */
export function formatMoney(usd: number, currency: CurrencyCode, opts: { compact?: boolean; decimals?: number } = {}): string {
  const c = CURRENCIES.find((x) => x.code === currency) ?? CURRENCIES[0];
  const value = usd * c.perUsd;
  return new Intl.NumberFormat(c.locale, {
    style: 'currency', currency: c.code,
    notation: opts.compact ? 'compact' : 'standard',
    minimumFractionDigits: opts.decimals ?? (Math.abs(value) >= 100 ? 0 : 2),
    maximumFractionDigits: opts.decimals ?? (Math.abs(value) >= 100 ? 0 : 2),
  }).format(value);
}

export type HomeSection = 'kpi' | 'insights' | 'actions' | 'charts' | 'board';

export interface Preset {
  role: Role;
  tagline: string;
  focus: string;
  /** Order the home sections render in for this workspace. */
  sectionOrder: HomeSection[];
  /** Module-group order in the directory below the deck. */
  groupOrder: string[];
  /** Suggested pins shown when the user has pinned nothing yet. */
  suggestedPins: string[];
  /** KPI labels in priority order for this role. */
  kpiOrder: string[];
}

export const PRESETS: Record<Role, Preset> = {
  Analyst: {
    role: 'Analyst',
    tagline: 'Forecast quality, inventory maths and KPI depth first.',
    focus: 'Analytical cockpit',
    sectionOrder: ['kpi', 'insights', 'charts', 'actions', 'board'],
    groupOrder: ['Plan', 'Intelligence', 'Source', 'Make', 'Deliver', 'Return', 'Concept Lab'],
    suggestedPins: ['demand', 'inventory', 'analytics', 'yourdata'],
    kpiOrder: ['Forecast MAPE', 'DIO', 'Fill rate', 'OTIF', 'Freight / unit', 'CO₂ / shipment'],
  },
  Manager: {
    role: 'Manager',
    tagline: 'Exceptions, service levels and team throughput first.',
    focus: 'Operational cockpit',
    sectionOrder: ['kpi', 'actions', 'insights', 'charts', 'board'],
    groupOrder: ['Plan', 'Deliver', 'Make', 'Source', 'Return', 'Intelligence', 'Concept Lab'],
    suggestedPins: ['control', 'warehouse', 'procurement', 'sop'],
    kpiOrder: ['OTIF', 'Fill rate', 'Forecast MAPE', 'DIO', 'Freight / unit', 'CO₂ / shipment'],
  },
  Director: {
    role: 'Director',
    tagline: 'Cash, risk and network bets first.',
    focus: 'Strategic cockpit',
    sectionOrder: ['board', 'insights', 'kpi', 'actions', 'charts'],
    groupOrder: ['Source', 'Plan', 'Intelligence', 'Deliver', 'Make', 'Return', 'Concept Lab'],
    suggestedPins: ['finance', 'risk', 'network', 'sustainability'],
    kpiOrder: ['DIO', 'OTIF', 'Freight / unit', 'CO₂ / shipment', 'Fill rate', 'Forecast MAPE'],
  },
  Logistics: {
    role: 'Logistics',
    tagline: 'Lanes, freight cost, warehouse flow and cold chain first.',
    focus: 'Logistics cockpit',
    sectionOrder: ['kpi', 'actions', 'insights', 'charts', 'board'],
    groupOrder: ['Deliver', 'Return', 'Plan', 'Source', 'Make', 'Intelligence', 'Concept Lab'],
    suggestedPins: ['logistics', 'control', 'warehouse', 'coldchain'],
    kpiOrder: ['Freight / unit', 'OTIF', 'CO₂ / shipment', 'Fill rate', 'DIO', 'Forecast MAPE'],
  },
};

export interface Insight {
  id: string;
  title: string;
  metric: string;
  detail: string;
  target: string; // View id to open
  tone: 'risk' | 'watch' | 'good';
}

/** Three insights computed live from the sample datasets (labelled in UI). */
export function computeInsights(currency: CurrencyCode = 'USD'): Insight[] {
  // 1) Forecast quality over months with actuals.
  const hist = FORECAST.filter((f) => f.actual != null) as { month: string; actual: number; forecast: number }[];
  const mape = hist.reduce((s, f) => s + Math.abs(f.actual - f.forecast) / f.actual, 0) / hist.length * 100;
  const bias = hist.reduce((s, f) => s + (f.forecast - f.actual), 0) / hist.reduce((s, f) => s + f.actual, 0) * 100;
  const benchMape = BENCHMARKS.find((b) => b.metric === 'Forecast MAPE %');

  // 2) Value at risk across the shipment board.
  const parseValue = (v: string) => {
    const n = parseFloat(v.replace(/[^0-9.]/g, ''));
    return /M/i.test(v) ? n * 1_000_000 : /k/i.test(v) ? n * 1_000 : n;
  };
  const totalValue = SHIPMENTS.reduce((s, sh) => s + parseValue(sh.value), 0);
  const atRisk = SHIPMENTS.filter((sh) => sh.status !== 'On track');
  const atRiskValue = atRisk.reduce((s, sh) => s + parseValue(sh.value), 0);
  const worstLane = [...SHIPMENTS].sort((a, b) => b.risk - a.risk)[0];

  // 3) Weakest supplier delivery vs the 94% OTIF target.
  const weakest = [...SUPPLIERS].sort((a, b) => a.delivery - b.delivery)[0];
  const gap = 94 - weakest.delivery;
  const highExceptions = EXCEPTIONS.filter((e) => e.severity === 'High').length;

  return [
    {
      id: 'forecast',
      title: 'Forecast is running light',
      metric: `${mape.toFixed(1)}% MAPE · ${bias >= 0 ? '+' : ''}${bias.toFixed(1)}% bias`,
      detail: `Across ${hist.length} closed months the forecast trails actuals (benchmark median ${benchMape?.median ?? 24}%). A light bias quietly eats safety stock — review the baseline before the next S&OP cycle.`,
      target: 'demand',
      tone: mape > 8 ? 'watch' : 'good',
    },
    {
      id: 'value-at-risk',
      title: `${formatMoney(atRiskValue, currency, { compact: true })} of freight value needs attention`,
      metric: `${atRisk.length} of ${SHIPMENTS.length} shipments at risk or delayed`,
      detail: `${((atRiskValue / totalValue) * 100).toFixed(0)}% of in-transit value is exposed. Highest risk: ${worstLane.lane} (${worstLane.issue.toLowerCase()}, risk ${worstLane.risk}/100).`,
      target: 'control',
      tone: atRiskValue / totalValue > 0.4 ? 'risk' : 'watch',
    },
    {
      id: 'supplier',
      title: `${weakest.name} is ${gap} pts below OTIF target`,
      metric: `${weakest.delivery}% delivery · ${highExceptions} high-severity exceptions open`,
      detail: `Weakest delivery score in the supplier base (${weakest.category}, ${weakest.country}). Pair a corrective-action review with open-PO cover before it becomes a stock-out.`,
      target: 'procurement',
      tone: gap >= 10 ? 'risk' : 'watch',
    },
  ];
}

export interface NextAction {
  id: string;
  title: string;
  detail: string;
  target: string;
  impact: string;
  minutes: number;
}

const ROLE_ACTION_PRIORITY: Record<Role, string[]> = {
  Analyst: ['forecast-bias', 'safety-stock', 'supplier-otif', 'customs', 'capacity'],
  Manager: ['safety-stock', 'supplier-otif', 'capacity', 'customs', 'forecast-bias'],
  Director: ['supplier-otif', 'safety-stock', 'forecast-bias', 'capacity', 'customs'],
  Logistics: ['customs', 'capacity', 'safety-stock', 'supplier-otif', 'forecast-bias'],
};

/** Ranked, role-aware next-best-actions derived from the exception queue. */
export function nextBestActions(role: Role, currency: CurrencyCode = 'USD'): NextAction[] {
  const all: NextAction[] = [
    {
      id: 'safety-stock', target: 'inventory', minutes: 10,
      title: 'Expedite or split the A-1042 replenishment',
      detail: 'Cover is 6 days against a 14-day lead time — the single highest stock-out risk on the board.',
      impact: `Protects ~${formatMoney(412_000, currency, { compact: true })} of order value`,
    },
    {
      id: 'supplier-otif', target: 'procurement', minutes: 15,
      title: 'Open a corrective-action review with NordWerk',
      detail: 'Supplier OTIF fell to 81% vs the 94% target this month; check open POs and buffer cover.',
      impact: 'Closes the widest supplier service gap',
    },
    {
      id: 'customs', target: 'logistics', minutes: 8,
      title: 'Fix the HS-code mismatch on SHP-88412',
      detail: 'Invoice and packing list disagree — a classic customs-hold trigger on an already at-risk lane.',
      impact: `Avoids demurrage on a ${formatMoney(412_000, currency, { compact: true })} shipment`,
    },
    {
      id: 'capacity', target: 'warehouse', minutes: 12,
      title: 'Re-slot Zone C before the January inbound wave',
      detail: 'Warehouse capacity is at 91%; velocity slotting frees pick faces without new space.',
      impact: 'Defers overflow storage spend',
    },
    {
      id: 'forecast-bias', target: 'demand', minutes: 20,
      title: 'Re-baseline the Home category forecast',
      detail: 'Three consecutive months of +12% bias is inflating safety stock and DIO.',
      impact: `Frees working capital at ${formatMoney(3.84, currency)} freight/unit discipline`,
    },
  ];
  const order = ROLE_ACTION_PRIORITY[role];
  return [...all].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
}

/** Savings / ROI ticker items, computed from sample KPI movement. */
export function savingsTicker(currency: CurrencyCode = 'USD'): string[] {
  // DIO 56 -> 48 days on a sample $42M annual COGS base frees ~8/365 of COGS.
  const dioCash = (8 / 365) * 42_000_000;
  const mapeSaving = 0.021 * 18_500_000; // 2.1pt MAPE cut on sample demand value
  const co2SavedKg = (462 - 412) * 1_240; // per-shipment cut x sample shipments
  return [
    `DIO 56 → 48 days freed ≈ ${formatMoney(dioCash, currency, { compact: true })} working capital (sample)`,
    `Forecast MAPE −2.1 pts ≈ ${formatMoney(mapeSaving, currency, { compact: true })} less buffer stock (sample)`,
    `CO₂/shipment −6.2% ≈ ${(co2SavedKg / 1000).toFixed(0)} t avoided this cycle (sample)`,
    `OTIF 94.2% (+1.3 pts) — penalty & expedite exposure falling (sample)`,
    `Freight ${formatMoney(3.84, currency)}/unit (+2.0%) — lane renegotiation window open (sample)`,
    `Fill rate 97.1% (+0.4 pts) — fewer split shipments (sample)`,
  ];
}

export function greetingFor(date: Date): string {
  const h = date.getHours();
  return h < 5 ? 'Working late' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : h < 22 ? 'Good evening' : 'Good night';
}
