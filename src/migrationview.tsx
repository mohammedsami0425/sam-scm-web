import { useMemo, useRef, useState } from 'react';
import Papa from 'papaparse';
import {
  ArrowRight, CheckCircle2, ClipboardPaste, Download, FileSpreadsheet, ShieldCheck,
  Sparkles, UploadCloud, Wand2,
} from 'lucide-react';
import { Card, Page } from './ui';
import type { View } from './modules';
import {
  CANONICAL_FIELDS, MIGRATED_KEY, MIGRATION_CHECKLIST, SAMPLE_FILES, SOURCE_LABELS,
  applyMapping, autoMap, checklistProgress, detectSource, mappingIssues,
  type Mapping, type SourceSystem,
} from './migration';

const CHECK_KEY = 'orbit-scm-migration-checklist';

function download(filename: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

export function MigrationView({ go }: { go: (v: View) => void }) {
  const [fileName, setFileName] = useState('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [mapping, setMapping] = useState<Mapping | null>(null);
  const [paste, setPaste] = useState('');
  const [pasteOpen, setPasteOpen] = useState(false);
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);
  const [done, setDone] = useState<string[]>(() => {
    try { const v = JSON.parse(localStorage.getItem(CHECK_KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
  });
  const inputRef = useRef<HTMLInputElement>(null);

  const detection = useMemo(() => (headers.length ? detectSource(headers) : null), [headers]);
  const issues = useMemo(() => (mapping ? mappingIssues(mapping) : []), [mapping]);
  const result = useMemo(
    () => (mapping && rows.length && !issues.length ? applyMapping(rows, mapping) : null),
    [mapping, rows, issues],
  );

  function ingest(text: string, name: string) {
    setError('');
    const parsed = Papa.parse<Record<string, unknown>>(text, {
      header: true, skipEmptyLines: 'greedy', dynamicTyping: false,
    });
    const hdrs = (parsed.meta.fields ?? []).filter((h) => h && h.trim());
    const data = parsed.data.filter((r) => Object.values(r).some((v) => String(v ?? '').trim() !== ''));
    if (hdrs.length < 2 || !data.length) {
      setError('Could not read a header row + data rows from that file. Export as CSV (UTF-8) — in Excel: File → Save As → CSV; SAP ALV: Spreadsheet → CSV; Oracle/NetSuite: export saved search as CSV.');
      return;
    }
    setHeaders(hdrs);
    setRows(data);
    setFileName(name);
    setMapping(autoMap(hdrs).mapping);
  }

  function onFile(file: File | undefined) {
    if (!file) return;
    if (/\.(xlsx|xls)$/i.test(file.name)) {
      setError(`“${file.name}” is a binary Excel workbook. Open it and Save As CSV (UTF-8), then drop the CSV here — or paste the cells below.`);
      setPasteOpen(true);
      return;
    }
    file.text().then((t) => ingest(t, file.name)).catch(() => setError('Could not read that file.'));
  }

  function toggleCheck(id: string) {
    const next = done.includes(id) ? done.filter((d) => d !== id) : [...done, id];
    setDone(next);
    try { localStorage.setItem(CHECK_KEY, JSON.stringify(next)); } catch { /* quota */ }
  }

  function importToYourData() {
    if (!result || !detection) return;
    try {
      localStorage.setItem(MIGRATED_KEY, JSON.stringify({
        csv: result.csv, source: detection.source, fileName, rows: result.valid, at: Date.now(),
      }));
    } catch { setError('Import too large for browser storage — trim rows and retry.'); return; }
    if (!done.includes('import')) toggleCheck('import');
    go('yourdata');
  }

  const selectCls = 'w-full rounded-xl border border-sand bg-white px-3 py-2.5 text-sm font-semibold text-teal outline-none focus:border-accent';

  return (
    <Page title="Migration Wizard" badge="SAP · Oracle · NetSuite · Excel → ORBIT"
      sub="Bring your ERP extract as-is. ORBIT fingerprints the source system, auto-maps columns like MATNR and MENGE, lets you fix the mapping, then imports straight into Your Data analysis — all in this browser tab.">
      <div className="rise mt-6 space-y-6">
        {/* Step 1 — source */}
        <Card>
          <h3 className="flex items-center gap-2 font-display text-lg font-bold text-teal">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-sm font-extrabold text-white">1</span>
            Drop your ERP export
          </h3>
          <div role="button" tabIndex={0} aria-label="Upload ERP CSV export"
            onClick={() => inputRef.current?.click()}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click(); }}
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); onFile(e.dataTransfer.files?.[0]); }}
            className={`mt-4 flex cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed px-6 py-9 text-center transition ${dragging ? 'border-accent bg-accent-soft/60' : 'border-sand bg-cream/60 hover:border-amber'}`}>
            <UploadCloud size={36} className="text-teal" />
            <p className="mt-3 font-display text-xl font-bold text-teal">{fileName || 'Drag a CSV / TSV export here, or click to choose'}</p>
            <p className="mt-1 max-w-xl text-sm text-ink/55">
              SAP ALV/SE16, Oracle MTL, NetSuite saved search, or an Excel sheet saved as CSV.
              Semicolon and tab delimiters and European decimals (1.234,56) are handled.
            </p>
            <input ref={inputRef} type="file" accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values" className="hidden"
              onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <span className="text-xs font-extrabold uppercase tracking-wider text-ink/45">Try a sample:</span>
            {(Object.entries(SAMPLE_FILES) as [Exclude<SourceSystem, 'unknown'>, typeof SAMPLE_FILES.sap][]).map(([id, s]) => (
              <span key={id} className="flex overflow-hidden rounded-full border border-sand bg-white">
                <button onClick={() => ingest(s.csv, s.filename)}
                  className="flex items-center gap-1.5 px-3.5 py-2 text-sm font-extrabold text-teal transition hover:bg-accent-soft/60">
                  <Sparkles size={14} className="text-accent" /> {SOURCE_LABELS[id].split(' (')[0]}
                </button>
                <button onClick={() => download(s.filename, s.csv)} title={`Download ${s.label}`}
                  aria-label={`Download ${s.label}`} className="border-l border-sand px-2.5 text-ink/45 transition hover:bg-cream hover:text-teal">
                  <Download size={14} />
                </button>
              </span>
            ))}
            <button onClick={() => setPasteOpen((o) => !o)}
              className="flex items-center gap-1.5 rounded-full border border-sand bg-white px-3.5 py-2 text-sm font-extrabold text-teal transition hover:border-amber">
              <ClipboardPaste size={14} /> Paste cells instead
            </button>
          </div>

          {pasteOpen && (
            <div className="mt-4">
              <textarea value={paste} onChange={(e) => setPaste(e.target.value)} rows={6}
                placeholder={'Paste rows including the header line — tab-separated from Excel/SAP GUI works too.\nMATNR\tMENGE\tSTPRS\tPLIFZ\n1001042\t48200\t38.40\t14'}
                className="w-full rounded-2xl border border-sand bg-white px-4 py-3 font-mono text-xs text-ink outline-none focus:border-accent" />
              <button disabled={!paste.trim()} onClick={() => ingest(paste, 'pasted-cells')}
                className="mt-2 rounded-full bg-accent px-5 py-2.5 text-sm font-extrabold text-white transition enabled:hover:bg-accent-deep disabled:opacity-40">
                Detect &amp; map pasted data
              </button>
            </div>
          )}

          {error && <p className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</p>}
          <p className="mt-4 flex items-start gap-2 text-xs font-semibold leading-relaxed text-ink/50">
            <ShieldCheck size={15} className="mt-0.5 shrink-0 text-emerald-600" />
            Parsed in this browser tab only — never uploaded. The imported rows hand off to Your Data via browser storage on this device.
          </p>

          {detection && (
            <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-accent/30 bg-accent-soft/50 px-4 py-3.5">
              <Wand2 size={18} className="shrink-0 text-accent" />
              <p className="text-sm font-semibold text-ink/70">
                Detected <b className="text-teal">{SOURCE_LABELS[detection.source]}</b>
                {detection.matched.length > 0 && <> from fingerprint columns <span className="font-mono text-xs">{detection.matched.slice(0, 6).join(', ')}</span></>}
                {' '}· {rows.length.toLocaleString()} rows · {headers.length} columns
              </p>
              <span className="ml-auto rounded-full bg-white px-3 py-1 text-xs font-extrabold text-accent-deep">
                {Math.round(detection.confidence * 100)}% match
              </span>
            </div>
          )}
        </Card>

        {/* Step 2 — mapping */}
        {mapping && (
          <Card>
            <h3 className="flex items-center gap-2 font-display text-lg font-bold text-teal">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-sm font-extrabold text-white">2</span>
              Review the column mapping
            </h3>
            <p className="mt-1.5 text-sm text-ink/55">Auto-mapped by alias (MATNR → SKU, MENGE → annual demand, STPRS → unit cost…). Fix any row with its dropdown; optional fields fall back to stated defaults.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {CANONICAL_FIELDS.map((f) => (
                <label key={f.id} className="block rounded-2xl border border-sand bg-cream/50 p-3.5">
                  <span className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-ink/55">
                    {f.label}
                    {f.required
                      ? <span className="rounded-full bg-clay/10 px-2 py-0.5 text-[10px] text-clay">Required</span>
                      : <span className="rounded-full bg-sand/70 px-2 py-0.5 text-[10px] text-ink/45">Optional</span>}
                    {mapping[f.id] && <CheckCircle2 size={14} className="ml-auto text-accent" />}
                  </span>
                  <select aria-label={`Source column for ${f.label}`} className={`${selectCls} mt-2`} value={mapping[f.id]}
                    onChange={(e) => setMapping({ ...mapping, [f.id]: e.target.value })}>
                    <option value="">{f.required ? '— choose column —' : `— use default (${f.hint.replace('Defaults to ', '')}) —`}</option>
                    {headers.map((h) => <option key={h} value={h}>{h}</option>)}
                  </select>
                  <span className="mt-1.5 block text-[11px] font-semibold text-ink/40">{f.hint}</span>
                </label>
              ))}
            </div>
            {issues.map((i) => (
              <p key={i} className="mt-3 rounded-2xl border border-amber/50 bg-amber/10 px-4 py-2.5 text-sm font-semibold text-teal">{i}</p>
            ))}

            {result && (
              <>
                <div className="mt-5 flex flex-wrap gap-2.5 text-sm font-bold">
                  <span className="rounded-full bg-accent-soft px-3.5 py-1.5 text-accent-deep">{result.valid.toLocaleString()} rows ready</span>
                  {result.skipped > 0 && <span className="rounded-full bg-clay/10 px-3.5 py-1.5 text-clay">{result.skipped.toLocaleString()} skipped</span>}
                  <span className="rounded-full bg-cream px-3.5 py-1.5 text-ink/55">Preview — first {Math.min(8, result.rows.length)} mapped rows</span>
                </div>
                {result.skipReasons.map((r) => <p key={r} className="mt-1.5 text-xs font-semibold text-clay">{r}</p>)}
                {result.warnings.map((w) => <p key={w} className="mt-1.5 text-xs font-semibold text-ink/55">⚠ {w}</p>)}
                <div className="mt-3 overflow-x-auto rounded-2xl border border-sand">
                  <table className="w-full min-w-[820px] text-sm">
                    <thead><tr className="bg-teal text-left text-cream">
                      {CANONICAL_FIELDS.map((f) => <th key={f.id} className="px-4 py-3">{f.csvHeader}</th>)}
                    </tr></thead>
                    <tbody>
                      {result.rows.slice(0, 8).map((r, i) => (
                        <tr key={i} className="border-t border-sand/70">
                          {CANONICAL_FIELDS.map((f) => (
                            <td key={f.id} className={`px-4 py-2.5 ${f.id === 'sku' ? 'font-bold text-teal' : ''}`}>{String(r[f.csvHeader])}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </Card>
        )}

        {/* Step 3 — import + checklist */}
        <div className="grid gap-6 lg:grid-cols-5">
          <Card className="lg:col-span-2">
            <h3 className="flex items-center gap-2 font-display text-lg font-bold text-teal">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-sm font-extrabold text-white">3</span>
              Import &amp; analyse
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-ink/60">
              One click hands the mapped rows to <b className="text-teal">Your Data</b> — ABC classes,
              safety stock, reorder points and landed cost run immediately on your SKUs.
            </p>
            <button disabled={!result || result.valid === 0} onClick={importToYourData}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-accent px-5 py-3.5 text-sm font-extrabold text-white shadow-glow transition enabled:hover:bg-accent-deep disabled:opacity-40">
              <FileSpreadsheet size={16} /> Import {result ? result.valid.toLocaleString() : ''} rows into Your Data <ArrowRight size={15} />
            </button>
            {result && (
              <button onClick={() => download('orbit-migrated-skus.csv', result.csv)}
                className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-full border border-sand bg-white px-5 py-3 text-sm font-extrabold text-teal transition hover:border-amber">
                <Download size={15} /> Download mapped CSV
              </button>
            )}
            {!mapping && <p className="mt-3 text-xs font-semibold text-ink/45">Load a file or a sample above to enable import.</p>}
          </Card>

          <Card className="lg:col-span-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-lg font-bold text-teal">Migration checklist</h3>
              <span className="rounded-full bg-accent-soft px-3 py-1 text-xs font-extrabold text-accent-deep">{checklistProgress(done)}% complete</span>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-sand">
              <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${checklistProgress(done)}%` }} />
            </div>
            <ul className="mt-4 space-y-2">
              {MIGRATION_CHECKLIST.map((c) => (
                <li key={c.id}>
                  <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-sand bg-cream/50 px-4 py-3 transition hover:border-accent/50">
                    <input type="checkbox" checked={done.includes(c.id)} onChange={() => toggleCheck(c.id)}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-[#2F6F6A]" />
                    <span>
                      <span className={`block text-sm font-bold ${done.includes(c.id) ? 'text-ink/40 line-through' : 'text-teal'}`}>
                        <span className="mr-2 rounded-full bg-white px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-ink/45">{c.phase}</span>
                        {c.label}
                      </span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-ink/55">{c.detail}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </Page>
  );
}
