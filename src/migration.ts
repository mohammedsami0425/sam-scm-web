// Migration Wizard engine — SAP / Oracle / NetSuite / Excel exports →
// ORBIT canonical SKU schema. Pure module (no React, no PapaParse) so it
// is unit-testable in Node; the UI parses CSV text and hands rows here.
// Everything runs in the browser: source files never leave the tab.

export type SourceSystem = 'sap' | 'oracle' | 'netsuite' | 'excel' | 'unknown';
export const SOURCE_LABELS: Record<SourceSystem, string> = {
  sap: 'SAP (ECC / S/4HANA)', oracle: 'Oracle SCM / EBS', netsuite: 'NetSuite',
  excel: 'Excel / generic spreadsheet', unknown: 'Unknown source',
};

export type CanonicalField =
  | 'sku' | 'annualDemand' | 'unitCost' | 'dailyDemand' | 'demandStd'
  | 'leadTimeDays' | 'leadTimeStdDays' | 'serviceLevelPct'
  | 'freightPerUnit' | 'dutyPct' | 'insurancePct';

export interface FieldDef {
  id: CanonicalField; label: string; csvHeader: string; required: boolean;
  hint: string; defaultValue?: number;
}
export const CANONICAL_FIELDS: FieldDef[] = [
  { id: 'sku', label: 'SKU / Material', csvHeader: 'sku', required: true, hint: 'Unique item identifier' },
  { id: 'annualDemand', label: 'Annual demand (units)', csvHeader: 'annual_demand_units', required: true, hint: 'Units consumed / sold per year' },
  { id: 'unitCost', label: 'Unit cost', csvHeader: 'unit_cost_usd', required: true, hint: 'Cost per unit (your currency)' },
  { id: 'dailyDemand', label: 'Daily demand (units)', csvHeader: 'daily_demand_units', required: false, hint: 'Defaults to annual ÷ 365' },
  { id: 'demandStd', label: 'Demand std dev (daily)', csvHeader: 'demand_std_units', required: false, hint: 'Defaults to 25% of daily demand' },
  { id: 'leadTimeDays', label: 'Lead time (days)', csvHeader: 'lead_time_days', required: false, hint: 'Defaults to 14 days', defaultValue: 14 },
  { id: 'leadTimeStdDays', label: 'Lead time std dev (days)', csvHeader: 'lead_time_std_days', required: false, hint: 'Defaults to 0', defaultValue: 0 },
  { id: 'serviceLevelPct', label: 'Service level %', csvHeader: 'service_level_pct', required: false, hint: 'Defaults to 95%', defaultValue: 95 },
  { id: 'freightPerUnit', label: 'Freight / unit', csvHeader: 'freight_per_unit_usd', required: false, hint: 'Defaults to 0', defaultValue: 0 },
  { id: 'dutyPct', label: 'Duty %', csvHeader: 'duty_pct', required: false, hint: 'Defaults to 0%', defaultValue: 0 },
  { id: 'insurancePct', label: 'Insurance %', csvHeader: 'insurance_pct', required: false, hint: 'Defaults to 0%', defaultValue: 0 },
];

/** Header aliases per canonical field, normalised (lowercase, _ separated).
 *  SAP: MARA/MARC/MBEW/MSEG field names as they appear in SE16/ALV exports.
 *  Oracle: MTL_SYSTEM_ITEMS / PO_HEADERS style column names.
 *  NetSuite: saved-search / CSV-import field labels. */
export const FIELD_ALIASES: Record<CanonicalField, string[]> = {
  sku: ['sku', 'matnr', 'material', 'material_number', 'item', 'item_code', 'item_id', 'itemid',
    'segment1', 'inventory_item_id', 'part_number', 'part', 'product', 'product_code', 'article',
    'article_number', 'item_name', 'name', 'internal_id', 'upc', 'ean', 'gtin'],
  annualDemand: ['annual_demand_units', 'annual_demand', 'menge', 'annual_usage', 'yearly_demand',
    'demand_units', 'annual_consumption', 'consumption_qty', 'usage_qty', 'quantity_sold',
    'qty_sold', 'sales_qty', 'annual_sales_units', 'forecast_qty', 'demand', 'qty', 'quantity',
    'total_quantity', 'annual_qty'],
  unitCost: ['unit_cost_usd', 'unit_cost', 'stprs', 'verpr', 'peinh_price', 'standard_price',
    'moving_average_price', 'map_price', 'cost', 'item_cost', 'purchase_price', 'last_purchase_price',
    'netpr', 'net_price', 'unit_price', 'price', 'cost_usd', 'average_cost', 'item_unit_cost',
    'base_price', 'rate'],
  dailyDemand: ['daily_demand_units', 'daily_demand', 'demand_per_day', 'avg_daily_usage', 'daily_usage'],
  demandStd: ['demand_std_units', 'demand_std', 'demand_std_dev', 'std_dev_demand', 'demand_variability', 'sigma_demand'],
  leadTimeDays: ['lead_time_days', 'lead_time', 'leadtime_days', 'plifz', 'planned_delivery_time',
    'gr_processing_time', 'webaz', 'total_replenishment_lead_time', 'fixed_lead_time',
    'lead_time_in_days', 'supplier_lead_time', 'replenishment_lead_time', 'delivery_time_days'],
  leadTimeStdDays: ['lead_time_std_days', 'lead_time_std', 'leadtime_std', 'lead_time_variability'],
  serviceLevelPct: ['service_level_pct', 'service_level', 'service_pct', 'target_service_level', 'fill_rate_target'],
  freightPerUnit: ['freight_per_unit_usd', 'freight_per_unit', 'freight_usd', 'freight_cost_per_unit', 'shipping_per_unit'],
  dutyPct: ['duty_pct', 'duty', 'duty_rate_pct', 'customs_duty_pct', 'tariff_pct'],
  insurancePct: ['insurance_pct', 'insurance', 'insurance_rate_pct'],
};

/** Columns that fingerprint a source system (strong, unambiguous names). */
const SOURCE_SIGNATURES: Record<Exclude<SourceSystem, 'unknown'>, string[]> = {
  sap: ['matnr', 'werks', 'lgort', 'menge', 'meins', 'stprs', 'verpr', 'plifz', 'mtart', 'matkl',
    'ebeln', 'lifnr', 'kunnr', 'bwart', 'charg', 'netpr', 'waers', 'bukrs'],
  oracle: ['segment1', 'inventory_item_id', 'organization_id', 'organization_code', 'primary_uom_code',
    'item_type', 'planner_code', 'buyer_id', 'po_header_id', 'vendor_id', 'vendor_site_id', 'line_type'],
  netsuite: ['internal_id', 'itemid', 'subsidiary', 'location', 'preferred_vendor', 'purchase_description',
    'sales_description', 'item_type_netsuite', 'units_type', 'tax_schedule'],
  excel: ['sku', 'annual_demand_units', 'unit_cost_usd', 'annual_demand', 'unit_cost', 'daily_demand',
    'lead_time_days', 'service_level_pct', 'freight_per_unit'],
};

export const normHeader = (h: string): string =>
  h.replace(/^\uFEFF/, '').trim().toLowerCase().replace(/[\s.\-/()]+/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');

export interface SourceDetection { source: SourceSystem; confidence: number; matched: string[] }
export function detectSource(headers: string[]): SourceDetection {
  const norm = headers.map(normHeader);
  let best: SourceDetection = { source: 'unknown', confidence: 0, matched: [] };
  for (const [source, sig] of Object.entries(SOURCE_SIGNATURES) as [Exclude<SourceSystem, 'unknown'>, string[]][]) {
    const matched = sig.filter((s) => norm.includes(s));
    // SAP/Oracle/NetSuite signatures are unambiguous; Excel headers are
    // generic, so they need more hits to win over a real ERP fingerprint.
    const score = source === 'excel' ? matched.length * 0.6 : matched.length;
    if (matched.length && score > best.confidence) {
      best = { source, confidence: Math.min(1, score / 4), matched };
    }
  }
  return best;
}

/** mapping: canonical field → source header (original casing) or '' = unmapped */
export type Mapping = Record<CanonicalField, string>;
export const emptyMapping = (): Mapping =>
  Object.fromEntries(CANONICAL_FIELDS.map((f) => [f.id, ''])) as Mapping;

export function autoMap(headers: string[]): { mapping: Mapping; matchedBy: Partial<Record<CanonicalField, string>> } {
  const mapping = emptyMapping();
  const matchedBy: Partial<Record<CanonicalField, string>> = {};
  const used = new Set<string>();
  // Required fields first so a generic 'quantity' can't steal a better column.
  const ordered = [...CANONICAL_FIELDS].sort((a, b) => Number(b.required) - Number(a.required));
  for (const field of ordered) {
    for (const alias of FIELD_ALIASES[field.id]) {
      const hit = headers.find((h) => !used.has(h) && normHeader(h) === alias);
      if (hit) { mapping[field.id] = hit; matchedBy[field.id] = alias; used.add(hit); break; }
    }
  }
  return { mapping, matchedBy };
}

export function mappingIssues(mapping: Mapping): string[] {
  const issues: string[] = [];
  for (const f of CANONICAL_FIELDS) {
    if (f.required && !mapping[f.id]) issues.push(`Required field “${f.label}” is not mapped.`);
  }
  const seen = new Map<string, string>();
  for (const f of CANONICAL_FIELDS) {
    const src = mapping[f.id];
    if (!src) continue;
    if (seen.has(src)) issues.push(`Column “${src}” is mapped to both ${seen.get(src)} and ${f.label}.`);
    seen.set(src, f.label);
  }
  return issues;
}

/** Parse ERP numbers: "1,234.56", "1.234,56" (SAP DE), "$42.50", "(12)" negatives, "95%". */
export function parseErpNumber(v: unknown): number {
  if (typeof v === 'number') return Number.isFinite(v) ? v : NaN;
  let s = String(v ?? '').trim().replace(/[$€£₹\s%]/g, '');
  if (!s) return NaN;
  const neg = /^\(.*\)$/.test(s) || s.endsWith('-');
  s = s.replace(/[()-]/g, '');
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); // 1.234,56
  else if (/^-?\d+,\d{1,4}$/.test(s)) s = s.replace(',', '.'); // 42,50
  else s = s.replace(/,/g, ''); // 1,234.56
  const n = parseFloat(s);
  return Number.isFinite(n) ? (neg ? -n : n) : NaN;
}

export interface ImportResult {
  csv: string;
  rows: Record<string, string | number>[];
  valid: number; skipped: number; skipReasons: string[];
  warnings: string[];
}

const MAX_ROWS = 5000;

/** Apply a mapping to parsed source rows → canonical CSV for Your Data. */
export function applyMapping(sourceRows: Record<string, unknown>[], mapping: Mapping): ImportResult {
  const rows: Record<string, string | number>[] = [];
  const skipReasons: string[] = [];
  const warnings: string[] = [];
  const seenSku = new Map<string, number>();
  let dupes = 0; let serviceFixed = 0;
  const get = (row: Record<string, unknown>, field: CanonicalField) =>
    mapping[field] ? row[mapping[field]] : undefined;

  for (const [i, raw] of sourceRows.slice(0, MAX_ROWS).entries()) {
    const sku = String(get(raw, 'sku') ?? '').trim().replace(/^0+(?=\d)/, ''); // SAP MATNR leading zeros
    const annual = parseErpNumber(get(raw, 'annualDemand'));
    const cost = parseErpNumber(get(raw, 'unitCost'));
    if (!sku || !(annual > 0) || !(cost > 0)) {
      if (skipReasons.length < 5) {
        skipReasons.push(`Row ${i + 2}: ${!sku ? 'missing SKU' : !(annual > 0) ? `annual demand “${String(get(raw, 'annualDemand') ?? '')}” not > 0` : `unit cost “${String(get(raw, 'unitCost') ?? '')}” not > 0`}`);
      }
      continue;
    }
    if (seenSku.has(sku)) dupes += 1;
    seenSku.set(sku, (seenSku.get(sku) ?? 0) + 1);
    const numOr = (field: CanonicalField, fallback: number) => {
      const n = parseErpNumber(get(raw, field));
      return Number.isFinite(n) && n >= 0 ? n : fallback;
    };
    const daily = numOr('dailyDemand', annual / 365);
    let service = numOr('serviceLevelPct', 95);
    if (service > 0 && service <= 1) { service *= 100; serviceFixed += 1; } // 0.95 → 95
    rows.push({
      sku,
      annual_demand_units: round(annual),
      unit_cost_usd: round(cost),
      daily_demand_units: round(daily),
      demand_std_units: round(numOr('demandStd', daily * 0.25)),
      lead_time_days: round(numOr('leadTimeDays', 14)),
      lead_time_std_days: round(numOr('leadTimeStdDays', 0)),
      service_level_pct: round(Math.min(99.99, Math.max(50, service))),
      freight_per_unit_usd: round(numOr('freightPerUnit', 0)),
      duty_pct: round(numOr('dutyPct', 0)),
      insurance_pct: round(numOr('insurancePct', 0)),
    });
  }
  if (dupes) warnings.push(`${dupes} duplicate SKU row(s) kept — ABC will treat them as separate lines; merge in source for clean classes.`);
  if (serviceFixed) warnings.push(`${serviceFixed} service level(s) converted from fraction (0.95) to percent (95).`);
  if (sourceRows.length > MAX_ROWS) warnings.push(`Only the first ${MAX_ROWS.toLocaleString()} rows imported.`);
  const headers = CANONICAL_FIELDS.map((f) => f.csvHeader);
  const csv = [headers.join(','), ...rows.map((r) => headers.map((h) => csvCell(r[h])).join(','))].join('\n');
  return { csv, rows, valid: rows.length, skipped: Math.min(sourceRows.length, MAX_ROWS) - rows.length, skipReasons, warnings };
}

const round = (n: number) => Math.round(n * 10000) / 10000;
const csvCell = (v: string | number) => {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/* ---------------- Sample source files (download / one-click load) ---------------- */
export const SAMPLE_FILES: Record<Exclude<SourceSystem, 'unknown'>, { filename: string; label: string; csv: string }> = {
  sap: {
    filename: 'orbit-sample-sap-marc-mbew.csv', label: 'SAP MARC/MBEW extract',
    csv: [
      'MATNR,WERKS,LGORT,MTART,MATKL,MEINS,MENGE,STPRS,VERPR,PLIFZ,WEBAZ,WAERS',
      '000000000010001042,1000,0001,FERT,FG01,EA,48200,38.40,38.40,14,2,EUR',
      '000000000010001087,1000,0001,HAWA,TG02,EA,19600,12.75,12.90,21,4,EUR',
      '000000000020000315,1000,0002,ROH,RM07,KG,9100,96.20,94.10,35,7,EUR',
      '000000000020000402,1000,0002,ROH,RM07,KG,127500,3.18,3.25,10,2,EUR',
      '000000000030000118,1000,0001,ERSA,SP11,EA,640,412.00,398.50,56,12,EUR',
      '000000000030000204,1000,0001,ERSA,SP11,EA,2350,87.60,87.60,28,6,EUR',
    ].join('\n'),
  },
  oracle: {
    filename: 'orbit-sample-oracle-mtl.csv', label: 'Oracle MTL items extract',
    csv: [
      'SEGMENT1,INVENTORY_ITEM_ID,ORGANIZATION_CODE,PRIMARY_UOM_CODE,ITEM_TYPE,PLANNER_CODE,ANNUAL_USAGE,ITEM_COST,FIXED_LEAD_TIME',
      'AS54888,20441,M1,Ea,FG,PLN-A,48200,41.20,14',
      'CM13139,20487,M1,Ea,FG,PLN-A,19600,13.10,21',
      'RM-7781,31002,M1,Kg,RM,PLN-B,9100,102.40,35',
      'RM-9012,31055,M1,Kg,RM,PLN-B,127500,3.42,10',
      'SP-4410,40218,M1,Ea,SP,PLN-C,640,438.00,56',
      'SP-4427,40231,M1,Ea,SP,PLN-C,2350,91.30,28',
    ].join('\n'),
  },
  netsuite: {
    filename: 'orbit-sample-netsuite-items.csv', label: 'NetSuite item saved search',
    csv: [
      'Internal ID,Item,Subsidiary,Location,Preferred Vendor,Quantity Sold,Item Cost,Lead Time in Days',
      '1042,SKU-1001,Parent Co,WH-East,Acme Supply,48200,42.50,14',
      '1087,SKU-1002,Parent Co,WH-East,Acme Supply,19600,14.20,21',
      '1315,SKU-1003,Parent Co,WH-West,Globex,9100,96.00,35',
      '1402,SKU-1004,Parent Co,WH-West,Globex,127500,6.40,10',
      '1518,SKU-1005,Parent Co,WH-East,Initech,640,210.00,56',
      '1604,SKU-1006,Parent Co,WH-West,Initech,2350,88.75,28',
    ].join('\n'),
  },
  excel: {
    filename: 'orbit-sample-excel-skus.csv', label: 'Excel SKU sheet (CSV)',
    csv: [
      'SKU,Annual Demand,Unit Cost,Daily Demand,Lead Time (days),Service Level %',
      'SKU-1001,48200,42.50,132,14,95',
      'SKU-1002,19600,14.20,54,21,95',
      'SKU-1003,9100,96.00,25,35,98',
      'SKU-1004,127500,6.40,349,10,92',
      'SKU-1005,640,210.00,2,56,99',
      'SKU-1006,2350,88.75,6,28,97',
    ].join('\n'),
  },
};

/* ---------------- Migration checklist ---------------- */
export interface ChecklistItem { id: string; phase: string; label: string; detail: string }
export const MIGRATION_CHECKLIST: ChecklistItem[] = [
  { id: 'extract', phase: 'Extract', label: 'Export item master + consumption', detail: 'SAP: MARC/MBEW + MSEG/MVER · Oracle: MTL_SYSTEM_ITEMS + usage · NetSuite: item saved search · Excel: save sheet as CSV (UTF-8).' },
  { id: 'scope', phase: 'Extract', label: 'One plant / location per file', detail: 'Mixing plants blends lead times and costs. Run the wizard once per plant, compare in Your Data.' },
  { id: 'uom', phase: 'Clean', label: 'Check units of measure', detail: 'KG vs EA vs case/pack is the #1 migration error. Demand and cost must be in the same base unit.' },
  { id: 'currency', phase: 'Clean', label: 'Confirm currency & price basis', detail: 'Standard (STPRS) vs moving average (VERPR) vs last PO price — pick one, note it for the dossier.' },
  { id: 'mapping', phase: 'Map', label: 'Review auto-mapping, fix dropdowns', detail: 'Every required field mapped; no column used twice; preview rows look like real SKUs.' },
  { id: 'validate', phase: 'Map', label: 'Skipped rows understood', detail: 'Zero-demand / zero-cost rows are skipped with reasons — confirm they are dead items, not parse failures.' },
  { id: 'import', phase: 'Import', label: 'Import into Your Data & sanity-check ABC', detail: 'A-class should be ~10–20% of SKUs holding ~70% of value. If not, re-check demand/cost columns.' },
  { id: 'safetystock', phase: 'Import', label: 'Spot-check safety stock on 3 A-items', detail: 'Compare against your ERP reorder points; large gaps usually mean lead-time or std-dev defaults.' },
  { id: 'dossier', phase: 'Sign-off', label: 'Export print dossier for stakeholders', detail: 'Ctrl+P / Dossier button — mapping, counts and KPIs in one PDF for the pilot review.' },
];
export const checklistProgress = (done: string[]) =>
  Math.round((MIGRATION_CHECKLIST.filter((c) => done.includes(c.id)).length / MIGRATION_CHECKLIST.length) * 100);

/** localStorage handoff key: Migration Wizard → Your Data. */
export const MIGRATED_KEY = 'orbit-scm-migrated-csv';
export interface MigratedPayload { csv: string; source: SourceSystem; fileName: string; rows: number; at: number }
