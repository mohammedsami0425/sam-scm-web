import { useEffect, useMemo, useRef, useState } from 'react';
import Papa from 'papaparse';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Download, FileSpreadsheet, ShieldCheck, Trash2, UploadCloud } from 'lucide-react';
import { abcAnalysis, fmt, landedCost, money, safetyStock } from './calc';
import { Card, EmptyState, Metric, Page, Skeleton } from './ui';
import { MIGRATED_KEY, SOURCE_LABELS, type MigratedPayload } from './migration';

/* Your Data — bring your own SKU sheet.
 * The CSV is parsed with PapaParse entirely in this browser tab and held
 * in component state only: nothing is uploaded, stored, or sent anywhere,
 * and a refresh clears it. Deterministic calc.ts maths (ABC 70/90/100,
 * safety stock, landed cost) runs live on the uploaded rows. */

interface SkuInput {
  sku: string;
  annualDemand: number;
  unitCost: number;
  dailyDemand: number;
  demandStd: number;
  leadTimeDays: number;
  leadTimeStdDays: number;
  serviceLevelPct: number;
  freightPerUnit: number;
  dutyPct: number;
  insurancePct: number;
}

interface SkuResult extends SkuInput {
  annualValue: number;
  cls: 'A' | 'B' | 'C';
  share: number;
  cumulative: number;
  safetyStockUnits: number;
  reorderPoint: number;
  safetyStockValue: number;
  landedPerUnit: number;
  upliftPct: number;
}

const TEMPLATE = [
  'sku,annual_demand_units,unit_cost_usd,daily_demand_units,demand_std_units,lead_time_days,lead_time_std_days,service_level_pct,freight_per_unit_usd,duty_pct,insurance_pct',
  'SKU-1001,12000,42.50,34,9,14,3,95,2.10,6.5,0.35',
  'SKU-1002,8500,18.20,24,7,21,5,95,1.40,4.0,0.35',
  'SKU-1003,3000,96.00,9,3,30,7,98,4.75,8.0,0.50',
  'SKU-1004,25000,6.40,70,18,10,2,92,0.55,2.5,0.25',
  'SKU-1005,1200,210.00,4,2,45,10,99,9.80,10.0,0.60',
].join('\n');

const MAX_ROWS = 5000;

// Accept the template headers plus common ERP-export aliases.
const ALIASES: Record<keyof SkuInput, string[]> = {
  sku: ['sku', 'item', 'item_code', 'material', 'part_number', 'product'],
  annualDemand: ['annual_demand_units', 'annual_demand', 'demand_units', 'yearly_demand', 'annual_usage'],
  unitCost: ['unit_cost_usd', 'unit_cost', 'cost_usd', 'unit_price', 'price'],
  dailyDemand: ['daily_demand_units', 'daily_demand', 'demand_per_day'],
  demandStd: ['demand_std_units', 'demand_std', 'demand_std_dev', 'std_dev_demand'],
  leadTimeDays: ['lead_time_days', 'lead_time', 'leadtime_days'],
  leadTimeStdDays: ['lead_time_std_days', 'lead_time_std', 'leadtime_std'],
  serviceLevelPct: ['service_level_pct', 'service_level', 'service_pct'],
  freightPerUnit: ['freight_per_unit_usd', 'freight_per_unit', 'freight_usd'],
  dutyPct: ['duty_pct', 'duty', 'duty_rate_pct'],
  insurancePct: ['insurance_pct', 'insurance'],
};

const normHeader = (h: string) => h.trim().toLowerCase().replace(/[\s-]+/g, '_');
const num = (v: unknown, fallback = 0) => {
  const n = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(/[$,]/g, ''));
  return Number.isFinite(n) ? n : fallback;
};

function toSkuInput(row: Record<string, unknown>): SkuInput | null {
  const byNorm: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) byNorm[normHeader(k)] = v;
  const pick = (field: keyof SkuInput) => {
    for (const alias of ALIASES[field]) if (byNorm[alias] !== undefined && byNorm[alias] !== '') return byNorm[alias];
    return undefined;
  };
  const sku = String(pick('sku') ?? '').trim();
  const annualDemand = Math.max(0, num(pick('annualDemand')));
  const unitCost = Math.max(0, num(pick('unitCost')));
  if (!sku || annualDemand <= 0 || unitCost <= 0) return null;
  const dailyDemand = Math.max(0, num(pick('dailyDemand'), annualDemand / 365));
  return {
    sku,
    annualDemand,
    unitCost,
    dailyDemand,
    demandStd: Math.max(0, num(pick('demandStd'), dailyDemand * 0.25)),
    leadTimeDays: Math.max(0, num(pick('leadTimeDays'), 14)),
    leadTimeStdDays: Math.max(0, num(pick('leadTimeStdDays'), 0)),
    serviceLevelPct: Math.min(99.99, Math.max(50, num(pick('serviceLevelPct'), 95))),
    freightPerUnit: Math.max(0, num(pick('freightPerUnit'))),
    dutyPct: Math.max(0, num(pick('dutyPct'))),
    insurancePct: Math.max(0, num(pick('insurancePct'))),
  };
}

function analyse(rows: SkuInput[]): SkuResult[] {
  const abc = new Map(
    abcAnalysis(rows.map((r) => ({ sku: r.sku, value: r.annualDemand * r.unitCost })))
      .map((r) => [r.sku, r]),
  );
  return rows
    .map((r) => {
      const a = abc.get(r.sku);
      const ss = safetyStock({
        dailyDemand: r.dailyDemand,
        demandStd: r.demandStd,
        leadTime: r.leadTimeDays,
        leadTimeStd: r.leadTimeStdDays,
        serviceLevel: r.serviceLevelPct / 100,
      });
      const landed = landedCost({
        unitPrice: r.unitCost,
        qty: r.annualDemand,
        freight: r.freightPerUnit * r.annualDemand,
        insurancePct: r.insurancePct,
        dutyPct: r.dutyPct,
        clearance: 0,
        handling: 0,
        dutyBase: 'CIF',
      });
      return {
        ...r,
        annualValue: r.annualDemand * r.unitCost,
        cls: a?.cls ?? 'C',
        share: a?.share ?? 0,
        cumulative: a?.cumulative ?? 0,
        safetyStockUnits: ss.safetyStock,
        reorderPoint: ss.reorderPoint,
        safetyStockValue: ss.safetyStock * r.unitCost,
        landedPerUnit: landed.perUnit,
        upliftPct: landed.upliftPct,
      } as SkuResult;
    })
    .sort((x, y) => y.annualValue - x.annualValue);
}

const CLASS_COLORS: Record<string, string> = { A: '#B98A44', B: '#6E9A94', C: '#94A3B8' };

function download(filename: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function YourDataView() {
  const [results, setResults] = useState<SkuResult[]>([]);
  const [fileName, setFileName] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [skipped, setSkipped] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [migratedFrom, setMigratedFrom] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  // Migration Wizard handoff: mapped ERP rows waiting in browser storage.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(MIGRATED_KEY);
      if (!raw) return;
      const payload = JSON.parse(raw) as MigratedPayload;
      if (payload?.csv) {
        parseCsv(payload.csv, payload.fileName || 'migrated-import.csv');
        setMigratedFrom(`${SOURCE_LABELS[payload.source] ?? payload.source} · ${payload.rows} rows migrated ${new Date(payload.at).toLocaleString()}`);
      }
    } catch { /* malformed handoff ignored */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const summary = useMemo(() => {
    const totalValue = results.reduce((s, r) => s + r.annualValue, 0);
    const byClass = (c: string) => results.filter((r) => r.cls === c);
    return {
      totalValue,
      a: byClass('A').length,
      b: byClass('B').length,
      c: byClass('C').length,
      ssValue: results.reduce((s, r) => s + r.safetyStockValue, 0),
      avgUplift: totalValue
        ? results.reduce((s, r) => s + r.upliftPct * r.annualValue, 0) / totalValue
        : 0,
    };
  }, [results]);

  function parseCsv(text: string, name: string) {
    const parsed = Papa.parse<Record<string, unknown>>(text, {
      header: true,
      skipEmptyLines: 'greedy',
      dynamicTyping: true,
    });
    const rows: SkuInput[] = [];
    let bad = 0;
    for (const raw of parsed.data.slice(0, MAX_ROWS)) {
      const row = toSkuInput(raw);
      if (row) rows.push(row);
      else bad += 1;
    }
    const errs = parsed.errors.slice(0, 3).map((e) => `Row ${(e.row ?? 0) + 2}: ${e.message}`);
    if (parsed.data.length > MAX_ROWS) errs.push(`Only the first ${fmt(MAX_ROWS)} rows were analysed.`);
    if (!rows.length) errs.push('No valid SKU rows found — check the headers against the template (sku, annual_demand_units, unit_cost_usd are required).');
    setResults(analyse(rows));
    setFileName(name);
    setSkipped(bad);
    setErrors(errs);
  }

  function onFile(file: File | undefined) {
    if (!file) return;
    file.text().then((text) => parseCsv(text, file.name)).catch(() => setErrors(['Could not read that file.']));
  }

  function exportResults() {
    const csv = Papa.unparse(results.map((r) => ({
      sku: r.sku,
      abc_class: r.cls,
      annual_value_usd: Math.round(r.annualValue),
      share_pct: +(r.share * 100).toFixed(2),
      cumulative_pct: +(r.cumulative * 100).toFixed(2),
      safety_stock_units: Math.round(r.safetyStockUnits),
      reorder_point_units: Math.round(r.reorderPoint),
      safety_stock_value_usd: Math.round(r.safetyStockValue),
      landed_cost_per_unit_usd: +r.landedPerUnit.toFixed(2),
      landed_uplift_pct: +r.upliftPct.toFixed(2),
    })));
    download('orbit-scm-your-data-results.csv', csv);
  }

  const chartData = results.slice(0, 10).map((r) => ({
    sku: r.sku, value: Math.round(r.annualValue), cls: r.cls,
  }));

  return (
    <Page
      title="Your Data"
      sub="Drop in your own SKU sheet and watch ABC classification, safety stock and landed cost run live on your rows — the same deterministic engine as the Inventory Suite."
      badge="CSV · Browser-only"
    >
      <div className="rise mt-6 space-y-6">
        {migratedFrom && results.length > 0 && (
          <p className="flex flex-wrap items-center gap-2 rounded-2xl border border-accent/30 bg-accent-soft/60 px-4 py-3 text-sm font-semibold text-ink/70">
            <ShieldCheck size={16} className="text-accent" />
            Imported via Migration Wizard — <b className="text-teal">{migratedFrom}</b>. Analysis below is live on those rows.
          </p>
        )}
        <Card>
          <div
            role="button"
            tabIndex={0}
            aria-label="Upload SKU CSV"
            onClick={() => inputRef.current?.click()}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click(); }}
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); onFile(e.dataTransfer.files?.[0]); }}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed px-6 py-10 text-center transition ${
              dragging ? 'border-aurora-violet bg-aurora-soft' : 'border-sand bg-cream/60 hover:border-amber'
            }`}
          >
            <UploadCloud size={38} className="text-teal" />
            <p className="mt-3 font-display text-xl font-bold text-teal">
              {fileName ? fileName : 'Drag your SKU CSV here, or click to choose'}
            </p>
            <p className="mt-1 max-w-xl text-sm text-ink/55">
              Required columns: <strong>sku</strong>, <strong>annual_demand_units</strong>, <strong>unit_cost_usd</strong>.
              Optional: daily demand, demand std, lead time + std, service level, freight/unit, duty %, insurance %.
            </p>
            <input
              ref={inputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }}
            />
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button onClick={() => download('orbit-scm-sku-template.csv', TEMPLATE)}
              className="flex items-center gap-2 rounded-full border border-sand bg-white px-4 py-2.5 text-sm font-extrabold text-teal transition hover:border-amber">
              <Download size={15} /> Download template CSV
            </button>
            <button onClick={() => parseCsv(TEMPLATE, 'sample-skus.csv (sample data)')}
              className="flex items-center gap-2 rounded-full border border-sand bg-white px-4 py-2.5 text-sm font-extrabold text-teal transition hover:border-amber">
              <FileSpreadsheet size={15} /> Try with sample SKUs
            </button>
            {results.length === 0 && (
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <EmptyState title="Your SKUs, analysed in seconds"
                body="Drop a CSV above — or try the sample — and ABC class, safety stock, reorder point and landed cost appear here. Nothing leaves this browser tab." />
            </div>
            <div className="space-y-4" aria-hidden>
              <Skeleton className="h-28" />
              <Skeleton className="h-28" />
              <Skeleton className="h-28" />
            </div>
          </div>
        )}
        {results.length > 0 && (
              <>
                <button onClick={exportResults}
                  className="flex items-center gap-2 rounded-full bg-aurora px-4 py-2.5 text-sm font-extrabold text-white shadow-glow transition hover:opacity-90">
                  <Download size={15} /> Export results CSV
                </button>
                <button onClick={() => { setResults([]); setFileName(''); setErrors([]); setSkipped(0); setMigratedFrom(''); try { localStorage.removeItem(MIGRATED_KEY); } catch { /* noop */ } }}
                  className="flex items-center gap-2 rounded-full border border-sand bg-white px-4 py-2.5 text-sm font-extrabold text-clay transition hover:border-clay">
                  <Trash2 size={15} /> Clear data
                </button>
              </>
            )}
          </div>

          <p className="mt-4 flex items-start gap-2 text-xs font-semibold leading-relaxed text-ink/50">
            <ShieldCheck size={15} className="mt-0.5 shrink-0 text-emerald-600" />
            Your file is parsed in this browser tab only (PapaParse) and held in page memory —
            it is never uploaded or stored, and refreshing the page clears it.
          </p>

          {errors.map((e) => (
            <p key={e} className="mt-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700">{e}</p>
          ))}
          {skipped > 0 && results.length > 0 && (
            <p className="mt-2 text-xs font-bold text-clay">{fmt(skipped)} row(s) skipped — missing SKU, annual demand or unit cost.</p>
          )}
        </Card>

        {results.length === 0 && (
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <EmptyState title="Your SKUs, analysed in seconds"
                body="Drop a CSV above — or try the sample — and ABC class, safety stock, reorder point and landed cost appear here. Nothing leaves this browser tab." />
            </div>
            <div className="space-y-4" aria-hidden>
              <Skeleton className="h-28" />
              <Skeleton className="h-28" />
              <Skeleton className="h-28" />
            </div>
          </div>
        )}
        {results.length > 0 && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Metric label="SKUs analysed" value={fmt(results.length)} accent note={`A ${summary.a} · B ${summary.b} · C ${summary.c} (70/90/100 cutoffs)`} />
              <Metric label="Annual consumption value" value={money(summary.totalValue)} accent />
              <Metric label="Safety stock cash tied up" value={money(summary.ssValue)} note="At unit cost, your service levels" />
              <Metric label="Avg landed uplift" value={`${fmt(summary.avgUplift, 1)}%`} note="Value-weighted, CIF duty base" />
            </div>

            <Card>
              <h3 className="mb-4 font-display text-lg font-bold text-teal">Top 10 SKUs by annual value — coloured by ABC class</h3>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={chartData}>
                  <CartesianGrid stroke="#EAE3D3" />
                  <XAxis dataKey="sku" tick={{ fontSize: 11 }} interval={0} angle={-18} textAnchor="end" height={52} />
                  <YAxis tick={{ fontSize: 12 }} tickFormatter={(v: number) => `$${fmt(v / 1000)}k`} />
                  <Tooltip formatter={(v: any) => money(Number(v))} />
                  <Bar dataKey="value" name="Annual value" radius={[8, 8, 0, 0]}>
                    {chartData.map((d) => <Cell key={d.sku} fill={CLASS_COLORS[d.cls]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
              <p className="mt-2 text-xs font-semibold text-ink/45">
                <span className="text-amber">■</span> A — first 70% of value ·{' '}
                <span className="text-aurora-teal">■</span> B — 70–90% ·{' '}
                <span className="text-ink/40">■</span> C — 90–100%
              </p>
            </Card>

            <div className="overflow-x-auto rounded-3xl border border-sand bg-white shadow-cozy">
              <table className="w-full min-w-[900px] text-sm">
                <thead>
                  <tr className="bg-teal text-left text-cream">
                    <th className="px-5 py-3.5">SKU</th>
                    <th className="px-5 py-3.5">Class</th>
                    <th className="px-5 py-3.5">Annual value</th>
                    <th className="px-5 py-3.5">Cumulative</th>
                    <th className="px-5 py-3.5">Safety stock</th>
                    <th className="px-5 py-3.5">Reorder point</th>
                    <th className="px-5 py-3.5">SS value</th>
                    <th className="px-5 py-3.5">Landed / unit</th>
                    <th className="px-5 py-3.5">Uplift</th>
                  </tr>
                </thead>
                <tbody>
                  {results.slice(0, 50).map((r) => (
                    <tr key={r.sku} className="border-t border-sand/70">
                      <td className="px-5 py-3 font-bold text-teal">{r.sku}</td>
                      <td className="px-5 py-3">
                        <span className={`rounded-full px-3 py-1 text-xs font-extrabold ${r.cls === 'A' ? 'bg-amber text-teal-deep' : r.cls === 'B' ? 'bg-sand text-teal' : 'bg-cream text-ink/50'}`}>{r.cls}</span>
                      </td>
                      <td className="px-5 py-3">{money(r.annualValue)}</td>
                      <td className="px-5 py-3">{fmt(r.cumulative * 100, 1)}%</td>
                      <td className="px-5 py-3">{fmt(r.safetyStockUnits)} units</td>
                      <td className="px-5 py-3">{fmt(r.reorderPoint)} units</td>
                      <td className="px-5 py-3">{money(r.safetyStockValue)}</td>
                      <td className="px-5 py-3">{money(r.landedPerUnit, 2)}</td>
                      <td className="px-5 py-3">{fmt(r.upliftPct, 1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {results.length > 50 && (
                <p className="border-t border-sand bg-cream px-5 py-3 text-xs font-semibold text-ink/55">
                  Showing top 50 of {fmt(results.length)} SKUs by annual value — export the results CSV for the full list.
                </p>
              )}
            </div>
          </>
        )}
      </div>
    </Page>
  );
}
