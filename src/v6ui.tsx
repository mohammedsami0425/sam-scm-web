import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight, CheckCircle2, Database, Download, FileSpreadsheet, GitBranch, History, Share2,
  Info, Play, PlugZap, ShieldCheck, Sparkles, X,
} from 'lucide-react';
import { Card, Page, SampleNote } from './ui';
import {
  PILOT_MODES, VERTICALS, VERTICAL_DATA, PilotMode, Vertical, lineageFor, whatChanged,
  walkthroughSteps, walkthroughTotalSeconds, Decision, makeDecision, scoreDecision,
  ScenarioBranch, forkScenario, compareScenarios, scenarioOutcome,
  dataQualityCockpit, auditToCsv, auditToJson,
} from './v6';
import { logAudit, readAudit } from './shock';
import { decodeShare, encodeShare } from './power';
import type { View } from './modules';

/* ---------------- Pilot Mode toggle (honest states) ---------------- */
export function PilotModeToggle({ mode, setMode, go }: { mode: PilotMode; setMode: (m: PilotMode) => void; go: (v: View) => void }) {
  const active = PILOT_MODES.find((m) => m.id === mode)!;
  return (
    <div className="flex flex-col items-start gap-1.5 sm:items-end">
      <div className="flex items-center gap-1 rounded-full border border-sand bg-white p-1" role="tablist" aria-label="Pilot mode">
        {PILOT_MODES.map((m) => (
          <button key={m.id} role="tab" aria-selected={mode === m.id} title={m.blurb}
            onClick={() => { setMode(m.id); logAudit('Pilot mode', m.label); if (m.id === 'yourdata') go('yourdata'); }}
            className={`flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold transition ${mode === m.id ? 'bg-teal text-cream' : 'text-ink/55 hover:text-teal'}`}>
            {m.id === 'sample' ? <Sparkles size={12} /> : m.id === 'yourdata' ? <FileSpreadsheet size={12} /> : <PlugZap size={12} />}
            <span className="hidden xl:inline">{m.label}</span><span className="xl:hidden">{m.label.split(' ')[0]}</span>
          </button>
        ))}
      </div>
      <p className="max-w-xs text-right text-[11px] font-semibold leading-snug text-ink/45">{active.blurb}</p>
    </div>
  );
}

export function VerticalSelect({ vertical, setVertical }: { vertical: Vertical; setVertical: (v: Vertical) => void }) {
  return (
    <label className="flex items-center gap-2 text-xs font-bold text-ink/55">
      <span className="hidden uppercase tracking-wider lg:inline">Vertical</span>
      <select value={vertical} aria-label="Industry vertical preset"
        onChange={(e) => { setVertical(e.target.value as Vertical); logAudit('Vertical preset', e.target.value); }}
        className="rounded-full border border-sand bg-white px-3 py-2 text-xs font-bold text-teal outline-none focus:border-accent">
        {VERTICALS.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
      </select>
    </label>
  );
}

/* ---------------- What changed since last login ---------------- */
export function WhatChangedStrip({ vertical, go }: { vertical: Vertical; go: (v: View) => void }) {
  const [lastSeen] = useState<number | null>(() => {
    try { const raw = localStorage.getItem('orbit-scm-last-seen'); const n = raw ? Number(raw) : null; return Number.isFinite(n as number) ? n : null; } catch { return null; }
  });
  // Recompute when a workspace template switches the vertical.
  const data = useMemo(() => whatChanged(vertical, lastSeen), [vertical, lastSeen]);
  useEffect(() => {
    try { localStorage.setItem('orbit-scm-last-seen', String(Date.now())); } catch { /* noop */ }
  }, []);
  return (
    <section aria-label="What changed since last login" className="glass rise rounded-2xl p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-teal"><History size={18} className="text-accent" /> What changed</h2>
        <span className="text-xs font-semibold text-ink/40">{data.sinceLabel} · sample network</span>
      </div>
      <div className="mt-3 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
        {data.items.map((it) => (
          <button key={it.label} onClick={() => go(it.target as View)} className="hover-lift rounded-xl border border-sand bg-white p-3.5 text-left">
            <span className={`inline-block h-2 w-2 rounded-full ${it.tone === 'risk' ? 'bg-clay' : it.tone === 'watch' ? 'bg-amber' : 'bg-accent'}`} />
            <span className="mt-1.5 block text-sm font-bold leading-snug text-teal">{it.label}</span>
            <span className="mt-0.5 block text-xs leading-relaxed text-ink/55">{it.detail}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

/* ---------------- Explain this number (lineage popover) ---------------- */
export function ExplainNumber({ label }: { label: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  const lin = lineageFor(label);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <span ref={ref} className="relative inline-flex">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={`Explain ${label}`}
        className="flex items-center gap-1 rounded-full border border-sand bg-white px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-ink/45 transition hover:border-accent hover:text-accent">
        <Info size={11} /> Explain
      </button>
      {open && (
        <span className="absolute left-0 top-full z-30 mt-2 block w-72 rounded-2xl border border-sand bg-white p-4 text-left shadow-lift">
          <span className="block text-xs font-extrabold uppercase tracking-wider text-accent">{label} — lineage</span>
          <span className="mt-2 block text-sm font-bold leading-snug text-teal">{lin.formula}</span>
          <span className="mt-2 block text-xs leading-relaxed text-ink/60"><b>Inputs:</b> {lin.inputs}</span>
          <span className="mt-1 block text-xs leading-relaxed text-ink/60"><b>Source:</b> {lin.source}</span>
          <span className="mt-1 block text-xs leading-relaxed text-ink/60"><b>Refresh:</b> {lin.refresh}</span>
        </span>
      )}
    </span>
  );
}

/* ---------------- 90-second Director Walkthrough ---------------- */
export function Walkthrough({ vertical, go, onClose }: { vertical: Vertical; go: (v: View) => void; onClose: () => void }) {
  const steps = useMemo(() => walkthroughSteps(vertical), [vertical]);
  const total = walkthroughTotalSeconds(steps);
  const [i, setI] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const step = steps[i];
  useEffect(() => {
    const t = setInterval(() => setElapsed((e) => Math.min(total, e + 1)), 1000);
    return () => clearInterval(t);
  }, [total]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);
  const last = i === steps.length - 1;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-teal-deep/60 backdrop-blur-sm sm:items-center" role="dialog" aria-modal="true" aria-label="Director walkthrough">
      <div className="rise m-3 w-full max-w-xl rounded-[1.75rem] bg-white p-6 shadow-lift sm:p-8">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-accent">Director walkthrough · {total} seconds · step {i + 1}/{steps.length}</p>
            <h2 className="mt-1.5 font-display text-2xl font-bold leading-tight text-teal">{step.title}</h2>
          </div>
          <button onClick={onClose} aria-label="Close walkthrough" className="rounded-full p-1.5 text-ink/40 hover:bg-cream hover:text-teal"><X size={18} /></button>
        </div>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-sand" aria-label="Walkthrough progress">
          <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${((i + 1) / steps.length) * 100}%` }} />
        </div>
        <p className="mt-4 text-[15px] leading-relaxed text-ink/70">{step.body}</p>
        <p className="mt-3 text-xs font-semibold text-ink/40">Elapsed {elapsed}s of {total}s · sample network, quantified from the vertical preset</p>
        <div className="mt-6 flex flex-wrap gap-2">
          <button onClick={() => { go(step.view as View); if (last) onClose(); }}
            className="flex items-center gap-1.5 rounded-full border border-sand bg-white px-4 py-2.5 text-sm font-bold text-teal transition hover:border-accent hover:text-accent">
            <Play size={14} /> Open this screen
          </button>
          <button disabled={i === 0} onClick={() => setI(i - 1)}
            className="rounded-full border border-sand bg-white px-4 py-2.5 text-sm font-bold text-ink/55 transition enabled:hover:border-accent disabled:opacity-40">Back</button>
          <button onClick={() => {
            if (last) { logAudit('Director walkthrough completed', vertical); onClose(); }
            else setI(i + 1);
          }} className="ml-auto flex items-center gap-1.5 rounded-full bg-accent px-5 py-2.5 text-sm font-bold text-white transition hover:bg-accent-deep">
            {last ? 'Finish — decision logged' : 'Next'} <ArrowRight size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Trust Center ---------------- */
export function TrustView({ aiProviders }: { aiProviders: string[] }) {
  const rows: [string, string, string][] = [
    ['Authentication', 'Demo local account (PBKDF2-HMAC-SHA256, 600k iterations, per-account salt) or guest. No server account exists in this demo.', 'Production pilot: Supabase Auth / Auth0 with SSO (SAML/OIDC), SCIM and RBAC.'],
    ['Your data (CSV)', 'Parsed in your browser with PapaParse. Files are never uploaded; refresh clears them. Privacy Shield redacts identifiers before any AI call.', 'Pilot: encrypted tenant storage, retention + deletion controls, DPA.'],
    ['AI providers', aiProviders.length ? `Configured on this deployment: ${aiProviders.join(', ')}. Prompts go to that provider only; keys stay server-side in /api/chat.` : 'No AI provider is configured on this deployment right now — Copilot will say so honestly instead of faking answers.', 'Pilot: 1–2 contracted providers, model cards, data-processing terms, per-tenant quotas.'],
    ['API hardening', 'Origin lock, role validation (system-role injection rejected), message caps, 10s upstream timeouts, per-isolate rate limit, security headers (CSP, frame denial, nosniff).', 'Pilot: distributed rate limiting, signed session tokens, audit log of AI usage.'],
    ['Sample vs live', 'Every sample figure is labelled. Pilot Mode separates Sample / Your Data / Connected; Connected requires onboarding and never fabricates live data.', 'Connected: ERP (MM/SD/PP), TMS, WMS, EDI and IoT connectors with lineage per KPI.'],
    ['Maths integrity', 'Deterministic calculation engine (src/calc.ts) with unit tests; the LLM never does arithmetic. KPI lineage is one click away (“Explain”).', 'Pilot: formula registry versioned per tenant, textbook-verified test suite in CI.'],
    ['Audit & decisions', 'Browser-local audit log + decision journal, exportable as CSV/JSON from Decision Journal.', 'Pilot: immutable server audit trail, approval workflows, outcome scoring.'],
    ['Offline', 'PWA: installable, calculators work offline after first load (app-shell cache). AI and live data need network.', 'Pilot: offline queue with sync for floor/warehouse users.'],
  ];
  return (
    <Page title="Trust Center" badge="Security · Data · AI"
      sub="Exactly what this demo does with your data today, and what changes in a production pilot. No claim here outruns the code.">
      <div className="mt-6 grid gap-4">
        {rows.map(([title, now, pilot]) => (
          <Card key={title} className="!p-5 sm:!p-6">
            <h3 className="flex items-center gap-2 font-display text-lg font-bold text-teal"><ShieldCheck size={18} className="text-accent" /> {title}</h3>
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              <p className="rounded-xl bg-cream p-4 text-sm leading-relaxed text-ink/70"><b className="text-teal">Today (demo):</b> {now}</p>
              <p className="rounded-xl border border-accent/30 bg-accent-soft/50 p-4 text-sm leading-relaxed text-ink/70"><b className="text-accent-deep">Pilot → production:</b> {pilot}</p>
            </div>
          </Card>
        ))}
      </div>
      <SampleNote text="Trust posture is stated as implemented. SOC 2 / ISO 27001 are roadmap items for the pilot, not current certifications." />
    </Page>
  );
}

/* ---------------- Decision Journal + Scenario Branching + DQ Cockpit ---------------- */
const DEC_KEY = 'orbit-scm-decisions';
const SCN_KEY = 'orbit-scm-scenarios';
function load<T>(key: string, fallback: T): T {
  try { const v = JSON.parse(localStorage.getItem(key) || 'null'); return v ?? fallback; } catch { return fallback; }
}
function save(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* quota */ }
}
function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}

const SAMPLE_DQ_ROWS: Record<string, unknown>[] = [
  { sku: 'A-1042', demand: 1200, unit_cost: 42.5, lead_days: 14, on_hand: 310 },
  { sku: 'A-1042', demand: 1200, unit_cost: 42.5, lead_days: 14, on_hand: 310 },
  { sku: 'B-2210', demand: 640, unit_cost: -3, lead_days: 0, on_hand: 88 },
  { sku: 'C-0091', demand: '', unit_cost: 9.9, lead_days: 21, on_hand: 1200 },
  { sku: 'C-0092', demand: 95, unit_cost: 9100, lead_days: 30, on_hand: 12 },
  { sku: 'D-5510', demand: 2100, unit_cost: 18.2, lead_days: 10, on_hand: -40 },
  { sku: 'E-7781', demand: 430, unit_cost: 27.0, lead_days: 12, on_hand: 205 },
  { sku: 'F-3302', demand: 780, unit_cost: 12.4, lead_days: 9, on_hand: 540 },
];

export function JournalView({ vertical }: { vertical: Vertical }) {
  const [decisions, setDecisions] = useState<Decision[]>(() => load(DEC_KEY, []));
  const [form, setForm] = useState({ title: '', context: '', decision: '', owner: '', impact: '' });
  const [scenarios, setScenarios] = useState<ScenarioBranch[]>(() => load(SCN_KEY, [{
    id: 'SCN-BASE', name: 'Baseline plan', parentId: null, createdAt: Date.now(), vertical,
    inputs: { demandShockPct: 0, supplyShiftPct: 0, leadWeeks: 4, tariffPct: 0 },
  }]));
  const [activeId, setActiveId] = useState(scenarios[0]?.id);
  const [compareId, setCompareId] = useState<string>('');
  const [dqRows, setDqRows] = useState<Record<string, unknown>[]>(SAMPLE_DQ_ROWS);
  const [dqLabel, setDqLabel] = useState('Sample extract with planted defects');
  const audit = useMemo(() => readAudit(), [decisions]);
  const active = scenarios.find((s) => s.id === activeId) ?? scenarios[0];
  const compare = scenarios.find((s) => s.id === compareId);
  const dq = useMemo(() => dataQualityCockpit(dqRows), [dqRows]);

  function addDecision() {
    if (!form.title.trim() || !form.decision.trim()) return;
    const d = makeDecision({ ...form, expectedImpactUsd: parseFloat(form.impact) || 0 });
    const next = [d, ...decisions];
    setDecisions(next); save(DEC_KEY, next);
    logAudit('Decision logged', d.title);
    setForm({ title: '', context: '', decision: '', owner: '', impact: '' });
  }
  function updateScenario(patch: Partial<ScenarioBranch['inputs']>) {
    const next = scenarios.map((s) => (s.id === active.id ? { ...s, inputs: { ...s.inputs, ...patch } } : s));
    setScenarios(next); save(SCN_KEY, next);
  }
  function fork() {
    const child = forkScenario(active, `${active.name} — branch ${scenarios.length}`);
    const next = [...scenarios, child];
    setScenarios(next); save(SCN_KEY, next); setActiveId(child.id);
    logAudit('Scenario branched', child.name);
  }
  const [shareMsg, setShareMsg] = useState('');
  useEffect(() => {
    // Scenario share link: #/journal?scn=CODE imports the branch once.
    const code = new URLSearchParams(window.location.hash.split('?')[1] || '').get('scn');
    if (!code) return;
    const shared = decodeShare<{ name?: string; vertical?: Vertical; inputs?: ScenarioBranch['inputs'] }>(code);
    if (!shared?.inputs) return;
    const nums = ['demandShockPct', 'supplyShiftPct', 'leadWeeks', 'tariffPct'] as const;
    if (!nums.every((k) => Number.isFinite(shared.inputs![k]))) return;
    setScenarios((prev) => {
      if (prev.some((x) => x.name === shared.name)) return prev;
      const imported: ScenarioBranch = {
        id: `SCN-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
        name: (shared.name || 'Shared scenario').slice(0, 60),
        parentId: null, createdAt: Date.now(),
        vertical: shared.vertical && VERTICAL_DATA[shared.vertical] ? shared.vertical : vertical,
        inputs: shared.inputs!,
      };
      const next = [...prev, imported];
      save(SCN_KEY, next);
      setActiveId(imported.id);
      setShareMsg(`Imported shared scenario “${imported.name}”`);
      logAudit('Scenario imported from share link', imported.name);
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  async function shareScenario() {
    const code = encodeShare({ name: active.name, vertical: active.vertical, inputs: active.inputs });
    const url = `${window.location.origin}${window.location.pathname}#/journal?scn=${code}`;
    try { await navigator.clipboard.writeText(url); setShareMsg('Share link copied — it opens this exact scenario branch'); }
    catch { window.prompt('Copy this scenario link:', url); }
    logAudit('Scenario share link created', active.name);
  }
  async function onCsv(file: File) {
    const Papa = (await import('papaparse')).default;
    Papa.parse<Record<string, unknown>>(file, {
      header: true, skipEmptyLines: true,
      complete: (res) => { setDqRows(res.data.slice(0, 5000)); setDqLabel(file.name); logAudit('Data quality scan', file.name); },
    });
  }

  const inputCls = 'w-full rounded-xl border border-sand bg-white px-3.5 py-2.5 text-sm font-semibold text-ink outline-none focus:border-accent';
  const labelCls = 'mb-1.5 block text-[11px] font-bold uppercase tracking-[0.12em] text-ink/45';
  const cmp = compare ? compareScenarios(active, compare) : null;

  return (
    <Page title="Decision Journal" badge="Decisions · Scenarios · Data quality"
      sub="Every decision logged with owner and expected impact, scenarios branched and compared, data quality scored before you plan on it. Stored in this browser; export anytime.">
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card className="!p-5 sm:!p-6">
          <h3 className="font-display text-lg font-bold text-teal">Log a decision</h3>
          <div className="mt-4 grid gap-3">
            <label><span className={labelCls}>Title *</span><input className={inputCls} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Split-ship A-class SKUs by air" /></label>
            <label><span className={labelCls}>Context</span><input className={inputCls} value={form.context} onChange={(e) => setForm({ ...form, context: e.target.value })} placeholder="Port congestion +4d on Hamburg lane" /></label>
            <label><span className={labelCls}>Decision *</span><input className={inputCls} value={form.decision} onChange={(e) => setForm({ ...form, decision: e.target.value })} placeholder="Air-freight A-class, ocean for B/C" /></label>
            <div className="grid grid-cols-2 gap-3">
              <label><span className={labelCls}>Owner</span><input className={inputCls} value={form.owner} onChange={(e) => setForm({ ...form, owner: e.target.value })} placeholder="Name" /></label>
              <label><span className={labelCls}>Expected impact ($)</span><input className={inputCls} type="number" min="0" value={form.impact} onChange={(e) => setForm({ ...form, impact: e.target.value })} placeholder="186000" /></label>
            </div>
            <button onClick={addDecision} disabled={!form.title.trim() || !form.decision.trim()}
              className="rounded-full bg-accent px-5 py-2.5 text-sm font-bold text-white transition enabled:hover:bg-accent-deep disabled:opacity-40">
              Log decision
            </button>
          </div>
          <div className="mt-5 space-y-2.5">
            {decisions.length === 0 && <p className="text-sm text-ink/55">No decisions yet — the walkthrough ends by logging one here.</p>}
            {decisions.map((d) => (
              <div key={d.id} className="rounded-xl bg-cream p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-teal">{d.title}</span>
                  <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-ink/50">{d.status}</span>
                  <span className="text-xs font-semibold text-ink/40">{new Date(d.at).toLocaleString()} · {d.owner}</span>
                </div>
                <p className="mt-1 text-sm text-ink/65">{d.decision}{d.context ? ` — ${d.context}` : ''}</p>
                <p className="mt-1 text-xs font-bold text-accent">Expected impact ${d.expectedImpactUsd.toLocaleString()}{d.outcome ? ` · Outcome: ${d.outcome}` : ''}</p>
                {d.status !== 'scored' && (
                  <button onClick={() => {
                    const outcome = window.prompt('Outcome vs expectation? (e.g. “Protected OTIF, cost +$31k”)');
                    if (!outcome) return;
                    const next = decisions.map((x) => (x.id === d.id ? scoreDecision(x, outcome) : x));
                    setDecisions(next); save(DEC_KEY, next); logAudit('Decision scored', d.title);
                  }} className="mt-2 flex items-center gap-1 text-xs font-bold text-accent hover:text-accent-deep">
                    <CheckCircle2 size={13} /> Score outcome
                  </button>
                )}
              </div>
            ))}
          </div>
          <div className="mt-5 flex flex-wrap gap-2 border-t border-sand pt-4">
            <button onClick={() => download('orbit-audit-decisions.csv', auditToCsv(readAudit(), decisions), 'text/csv')}
              className="flex items-center gap-1.5 rounded-full border border-sand bg-white px-4 py-2 text-sm font-bold text-teal transition hover:border-accent hover:text-accent">
              <Download size={14} /> Export audit CSV ({audit.length} events)
            </button>
            <button onClick={() => download('orbit-audit-decisions.json', auditToJson(readAudit(), decisions), 'application/json')}
              className="flex items-center gap-1.5 rounded-full border border-sand bg-white px-4 py-2 text-sm font-bold text-teal transition hover:border-accent hover:text-accent">
              <Download size={14} /> Export JSON
            </button>
          </div>
        </Card>

        <div className="space-y-4">
          <Card className="!p-5 sm:!p-6">
            <h3 className="flex items-center gap-2 font-display text-lg font-bold text-teal"><GitBranch size={18} className="text-accent" /> Scenario branching</h3>
            <div className="mt-3 flex flex-wrap gap-2">
              {scenarios.map((s) => (
                <button key={s.id} onClick={() => setActiveId(s.id)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${s.id === active.id ? 'bg-teal text-cream' : 'border border-sand bg-white text-ink/60 hover:border-accent hover:text-accent'}`}>
                  {s.name}{s.parentId ? ' ⑂' : ''}
                </button>
              ))}
              <button onClick={fork} className="rounded-full bg-accent px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-accent-deep">Fork branch</button>
              <button onClick={shareScenario} className="flex items-center gap-1.5 rounded-full border border-sand bg-white px-3.5 py-1.5 text-xs font-bold text-teal transition hover:border-accent hover:text-accent"><Share2 size={13} /> Share scenario</button>
            </div>
            {([
              ['demandShockPct', 'Demand shock %', -20, 40],
              ['supplyShiftPct', 'Supply shift %', -20, 40],
              ['leadWeeks', 'Lead time (weeks)', 1, 16],
              ['tariffPct', 'Tariff %', 0, 60],
            ] as const).map(([key, label, min, max]) => (
              <label key={key} className="mt-4 block">
                <span className="flex justify-between text-xs font-bold text-ink/55"><span>{label}</span><span className="text-teal">{active.inputs[key]}</span></span>
                <input type="range" min={min} max={max} value={active.inputs[key]} aria-label={label}
                  onChange={(e) => updateScenario({ [key]: Number(e.target.value) })}
                  className="mt-1.5 w-full accent-[#2F6F6A]" />
              </label>
            ))}
            {(() => { const o = scenarioOutcome(active); return (
              <div className="mt-4 grid grid-cols-4 gap-2 text-center">
                {[['Service', `${o.servicePct}%`], ['Cash tied', `$${(o.cashUsd / 1e6).toFixed(1)}M`], ['CO₂', `${o.co2t}t`], ['Risk', `${o.risk}/100`]].map(([l, v]) => (
                  <div key={l} className="rounded-xl bg-cream p-3">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-ink/45">{l}</div>
                    <div className="mt-0.5 font-display text-lg font-bold text-teal">{v}</div>
                  </div>
                ))}
              </div>); })()}
            <label className="mt-4 block"><span className={labelCls}>Compare against</span>
              <select className={inputCls} value={compareId} onChange={(e) => setCompareId(e.target.value)}>
                <option value="">Select a branch…</option>
                {scenarios.filter((s) => s.id !== active.id).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
            {cmp && compare && (
              <p className="mt-3 rounded-xl border border-accent/30 bg-accent-soft/50 p-3.5 text-sm font-semibold leading-relaxed text-ink/70">
                <b className="text-teal">{compare.name} vs {active.name}:</b> service {cmp.delta.servicePts >= 0 ? '+' : ''}{cmp.delta.servicePts} pts ·
                cash {cmp.delta.cashUsd >= 0 ? '+' : '−'}${Math.abs(cmp.delta.cashUsd).toLocaleString()} ·
                CO₂ {cmp.delta.co2t >= 0 ? '+' : ''}{cmp.delta.co2t}t · risk {cmp.delta.risk >= 0 ? '+' : ''}{cmp.delta.risk}
              </p>
            )}
            {shareMsg && <p role="status" className="mt-3 rounded-xl border border-accent/30 bg-accent-soft/50 px-3.5 py-2.5 text-sm font-semibold text-accent-deep">{shareMsg}</p>}
            <SampleNote text="Branches persist in this browser. Outcome model is deterministic and illustrative — pilot calibrates it on your network." />
          </Card>

          <Card className="!p-5 sm:!p-6">
            <h3 className="flex items-center gap-2 font-display text-lg font-bold text-teal"><Database size={18} className="text-accent" /> Data-quality cockpit</h3>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <div className="rounded-2xl bg-cream px-5 py-3 text-center">
                <div className="font-display text-3xl font-bold text-teal">{dq.score}<span className="text-base text-ink/40">/100</span></div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-ink/45">{dq.grade}</div>
              </div>
              <p className="min-w-48 flex-1 text-sm leading-relaxed text-ink/60">
                {dq.rowCount} rows · {dq.duplicates} duplicate keys · {dq.issues.length} issue types. Source: {dqLabel} (browser-only).
              </p>
              <label className="cursor-pointer rounded-full border border-sand bg-white px-4 py-2 text-sm font-bold text-teal transition hover:border-accent hover:text-accent">
                Scan my CSV
                <input type="file" accept=".csv,text/csv" className="hidden"
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) void onCsv(f); }} />
              </label>
            </div>
            <div className="mt-4 space-y-2">
              {dq.issues.length === 0 && <p className="text-sm font-semibold text-accent">No issues found — pilot-ready extract.</p>}
              {dq.issues.map((iss, i) => (
                <div key={i} className="flex gap-3 rounded-xl bg-cream px-3.5 py-2.5">
                  <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${iss.severity === 'high' ? 'bg-clay' : iss.severity === 'medium' ? 'bg-amber' : 'bg-accent'}`} />
                  <p className="text-sm leading-relaxed text-ink/65">
                    <b className="text-teal">{iss.field}</b> — {iss.issue} ×{iss.count}. <span className="font-semibold text-ink/50">Fix: {iss.fix}</span>
                  </p>
                </div>
              ))}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {dq.fieldScores.map((f) => (
                <div key={f.field} className="rounded-xl border border-sand bg-white p-3">
                  <div className="truncate text-xs font-extrabold uppercase tracking-wider text-ink/45">{f.field}</div>
                  <div className="font-display text-xl font-bold text-teal">{f.score}</div>
                  <div className="text-[11px] font-semibold text-ink/45">missing {f.missing} · negative {f.negatives} · outliers {f.outliers}</div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </Page>
  );
}
