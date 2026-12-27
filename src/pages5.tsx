import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle, ArrowRight, Check, ChevronRight, Clock3, Lightbulb, Pin, PinOff,
  Radar, RotateCcw, Settings2, Sparkles, TrendingDown, TrendingUp, X,
} from 'lucide-react';
import { Area, AreaChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AnimatedValue, Card, SampleNote } from './ui';
import { ExplainNumber, PilotModeToggle, VerticalSelect, WhatChangedStrip } from './v6ui';
import { VERTICAL_DATA, perfectOrderRate, type PilotMode, type Vertical } from './v6';
import { TICKER } from './demo';
import { WORKSPACE_TEMPLATES, type WorkspaceTemplate } from './workspace';
import { LayoutTemplate } from 'lucide-react';
import { MODULES, View, moduleById } from './modules';
import {
  CURRENCIES, INDUSTRIES, PRESETS, ROLES, Profile, Role, computeInsights, formatMoney,
  greetingFor, nextBestActions, savingsTicker,
} from './personalization';

export type { Role };

const DONE_KEY = 'orbit-scm-actions-done';


function loadDone(): string[] {
  try { const v = JSON.parse(localStorage.getItem(DONE_KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
}

export function OrbitHome({ go, profile, updateProfile, favourites, toggleFavourite, recents, pilotMode, setPilotMode, vertical, setVertical, openWalkthrough, activeTemplate, applyTemplate, templateKpiOrder }: {
  go: (v: View, seed?: string) => void;
  profile: Profile;
  updateProfile: (p: Profile) => void;
  favourites: View[];
  toggleFavourite: (v: View) => void;
  recents: View[];
  pilotMode: PilotMode;
  setPilotMode: (m: PilotMode) => void;
  vertical: Vertical;
  setVertical: (v: Vertical) => void;
  openWalkthrough: () => void;
  activeTemplate: string | null;
  applyTemplate: (t: WorkspaceTemplate) => void;
  templateKpiOrder: string[] | null;
}) {
  const vdata = VERTICAL_DATA[vertical];
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [done, setDone] = useState<string[]>(loadDone);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  const preset = PRESETS[profile.role];
  const first = (profile.displayName || 'Operator').trim().split(' ')[0];
  const insights = useMemo(() => computeInsights(profile.currency), [profile.currency]);
  const actions = useMemo(() => nextBestActions(profile.role, profile.currency), [profile.role, profile.currency]);
  const ticker = useMemo(() => [...savingsTicker(profile.currency), ...TICKER], [profile.currency]);
  const kpiOrder = templateKpiOrder ?? preset.kpiOrder;
  const orderedKpis = [...vdata.kpis].sort((a, b) => { const ia = kpiOrder.indexOf(a.label); const ib = kpiOrder.indexOf(b.label); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); });
  const suggested = preset.suggestedPins.filter((id) => !favourites.includes(id as View)) as View[];

  function toggleDone(id: string) {
    const next = done.includes(id) ? done.filter((d) => d !== id) : [...done, id];
    setDone(next);
    try { localStorage.setItem(DONE_KEY, JSON.stringify(next)); } catch { /* quota */ }
  }

  const dateLine = now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const timeLine = now.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

  /* ---------- sections (order driven by workspace preset) ---------- */

  const kpiSection = (
    <section key="kpi" aria-label="Key performance indicators">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        {orderedKpis.map((k) => (
          <div key={k.label} className="glass hover-lift rise rounded-2xl p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-ink/45">{k.label}</span>
              <ExplainNumber label={k.label} />
            </div>
            <div className="mt-1 font-display text-[1.55rem] font-bold leading-none text-teal">
              <AnimatedValue value={k.value} />
            </div>
            <div className={`mt-1.5 flex items-center gap-1 text-xs font-bold ${k.up ? 'text-accent' : 'text-clay'}`}>
              {k.up ? <TrendingUp size={13} /> : <TrendingDown size={13} />}{k.delta}
              <span className="font-semibold text-ink/35">vs last cycle</span>
            </div>
            <div className="mt-2 h-8">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={k.spark.map((v, i) => ({ i, v }))}>
                  <Line type="monotone" dataKey="v" stroke={k.up ? '#2F6F6A' : '#A96A55'} strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        ))}
      </div>
      <SampleNote text={`KPI strip: ${pilotMode === 'sample' ? `sample ${vdata.network}` : pilotMode === 'yourdata' ? 'your CSV drives Your Data; this strip stays sample until pilot mapping' : 'Connected Live requires pilot onboarding — showing sample, never fabricated live data'}. Click Explain for lineage.`} />
    </section>
  );

  const insightsSection = (
    <section key="insights" aria-label="Computed insights">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-teal">
          <Lightbulb size={18} className="text-accent" /> Insights for you
        </h2>
        <span className="text-xs font-semibold text-ink/40">Computed from sample data</span>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        {insights.map((ins) => (
          <button key={ins.id} onClick={() => go(ins.target as View)}
            className="glass hover-lift rise rounded-2xl p-5 text-left">
            <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${
              ins.tone === 'risk' ? 'bg-clay/10 text-clay' : ins.tone === 'watch' ? 'bg-amber/15 text-teal' : 'bg-accent-soft text-accent-deep'}`}>
              {ins.tone === 'risk' ? 'Act now' : ins.tone === 'watch' ? 'Watch' : 'Healthy'}
            </span>
            <span className="mt-2.5 block font-display text-[1.05rem] font-bold leading-snug text-teal">{ins.title}</span>
            <span className="mt-1 block text-sm font-bold text-accent">{ins.metric}</span>
            <span className="mt-1.5 block text-sm leading-relaxed text-ink/60">{ins.detail}</span>
            <span className="mt-3 flex items-center gap-1 text-sm font-bold text-accent">Open module <ArrowRight size={14} /></span>
          </button>
        ))}
      </div>
    </section>
  );

  const actionsSection = (
    <section key="actions" aria-label="Next best actions and your tools" className="grid gap-4 lg:grid-cols-5">
      <Card className="lg:col-span-3 !p-5 sm:!p-6">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-display text-lg font-bold text-teal">Next best actions</h2>
          <span className="text-xs font-semibold text-ink/40">{done.filter((d) => actions.some((a) => a.id === d)).length}/{actions.length} done · ranked for {profile.role}</span>
        </div>
        <ol className="mt-3 divide-y divide-sand/80">
          {actions.map((a, i) => {
            const isDone = done.includes(a.id);
            return (
              <li key={a.id} className="flex items-start gap-3 py-3">
                <button onClick={() => toggleDone(a.id)} aria-label={isDone ? `Reopen: ${a.title}` : `Mark done: ${a.title}`}
                  className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold transition ${
                    isDone ? 'border-accent bg-accent text-white' : 'border-sand bg-white text-ink/40 hover:border-accent hover:text-accent'}`}>
                  {isDone ? <Check size={13} /> : i + 1}
                </button>
                <button onClick={() => go(a.target as View)} className="min-w-0 flex-1 text-left">
                  <span className={`block text-[15px] font-bold leading-snug ${isDone ? 'text-ink/40 line-through' : 'text-teal'}`}>{a.title}</span>
                  <span className="mt-0.5 block text-sm leading-relaxed text-ink/55">{a.detail}</span>
                  <span className="mt-1 flex flex-wrap gap-x-3 text-xs font-bold text-accent">
                    <span>{a.impact}</span>
                    <span className="flex items-center gap-1 font-semibold text-ink/40"><Clock3 size={12} /> ~{a.minutes} min</span>
                  </span>
                </button>
                <ChevronRight size={16} className="mt-1 shrink-0 text-ink/30" />
              </li>
            );
          })}
        </ol>
        <SampleNote text="Actions derived from the sample exception queue." />
      </Card>

      <div className="space-y-4 lg:col-span-2">
        <Card className="!p-5 sm:!p-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-teal">
            <Pin size={17} className="text-accent" /> Pinned tools
          </h2>
          {favourites.length === 0 ? (
            <>
              <p className="mt-2 text-sm leading-relaxed text-ink/55">
                Nothing pinned yet. Suggested for a {profile.role} workspace:
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {suggested.map((id) => { const m = moduleById(id); return (
                  <span key={id} className="flex items-center overflow-hidden rounded-full border border-sand bg-white text-sm font-bold text-teal">
                    <button onClick={() => go(id)} className="flex items-center gap-1.5 py-1.5 pl-3.5 pr-2 hover:text-accent"><m.icon size={14} /> {m.label}</button>
                    <button onClick={() => toggleFavourite(id)} aria-label={`Pin ${m.label}`} className="border-l border-sand px-2 py-1.5 text-ink/40 hover:text-accent"><Pin size={13} /></button>
                  </span>); })}
              </div>
            </>
          ) : (
            <div className="mt-3 flex flex-wrap gap-2">
              {favourites.map((id) => { const m = moduleById(id); return (
                <button key={id} onClick={() => go(id)}
                  className="flex items-center gap-1.5 rounded-full bg-accent px-3.5 py-1.5 text-sm font-bold text-white transition hover:bg-accent-deep">
                  <m.icon size={14} /> {m.label}
                </button>); })}
            </div>
          )}
        </Card>
        <Card className="!p-5 sm:!p-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-teal">
            <Clock3 size={17} className="text-accent" /> Recent
          </h2>
          {recents.length === 0
            ? <p className="mt-2 text-sm text-ink/55">Modules you open will appear here for one-tap return.</p>
            : <div className="mt-3 flex flex-wrap gap-2">{recents.map((id) => { const m = moduleById(id); return (
                <button key={id} onClick={() => go(id)}
                  className="flex items-center gap-1.5 rounded-full border border-sand bg-white px-3.5 py-1.5 text-sm font-bold text-teal transition hover:border-accent hover:text-accent">
                  <m.icon size={14} /> {m.label}
                </button>); })}</div>}
        </Card>
      </div>
    </section>
  );

  const chartsSection = (
    <section key="charts" aria-label="Demand outlook and exceptions" className="grid gap-4 lg:grid-cols-5">
      <Card className="lg:col-span-3 !p-5 sm:!p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-teal">Demand outlook</h2>
          <button onClick={() => go('demand')} className="flex items-center gap-1 text-sm font-bold text-accent">Demand Planning <ChevronRight size={15} /></button>
        </div>
        <ResponsiveContainer width="100%" height={220}>
          <AreaChart data={vdata.forecast}>
            <CartesianGrid stroke="#E4E7EB" />
            <XAxis dataKey="month" tick={{ fontSize: 12 }} />
            <YAxis tick={{ fontSize: 12 }} />
            <Tooltip />
            <Legend />
            <Area type="monotone" dataKey="actual" stroke="#22303E" fill="#22303E" fillOpacity={0.08} strokeWidth={2} name="Actual (k units)" connectNulls />
            <Area type="monotone" dataKey="forecast" stroke="#2F6F6A" fill="#2F6F6A" fillOpacity={0.14} strokeWidth={2} name="Forecast" />
          </AreaChart>
        </ResponsiveContainer>
      </Card>
      <Card className="lg:col-span-2 !p-5 sm:!p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-teal">Exception queue</h2>
          <button onClick={() => go('control')} className="flex items-center gap-1 text-sm font-bold text-accent">Control Tower <ChevronRight size={15} /></button>
        </div>
        <div className="mt-3 space-y-2">
          {vdata.exceptions.slice(0, 4).map((e) => (
            <div key={e.id} className="flex gap-3 rounded-xl bg-cream px-3.5 py-2.5">
              <AlertTriangle size={16} className={e.severity === 'High' ? 'mt-0.5 shrink-0 text-clay' : 'mt-0.5 shrink-0 text-amber'} />
              <div className="min-w-0">
                <div className="text-sm font-bold text-teal">{e.title}</div>
                <div className="text-xs leading-relaxed text-ink/55">{e.detail}</div>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </section>
  );

  const boardSection = (
    <section key="board" aria-label="Board lens">
      <Card className="!p-5 sm:!p-6">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-display text-lg font-bold text-teal">Board lens</h2>
          <span className="text-xs font-semibold text-ink/40">Sample board metrics · {profile.currency}</span>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {[
            { label: 'Cash-to-cash', value: vdata.board.cashToCash, target: 'finance' as View },
            { label: 'Perfect order rate', value: `${perfectOrderRate(vdata.perfectOrder)}%`, target: 'analytics' as View },
            { label: 'Spend at elevated risk', value: formatMoney(vdata.board.spendAtRiskUsd, profile.currency, { compact: true }), target: 'risk' as View },
          ].map((s) => (
            <button key={s.label} onClick={() => go(s.target)} className="hover-lift rounded-2xl border border-sand bg-white p-4 text-left">
              <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-ink/45">{s.label}</div>
              <div className="mt-1 font-display text-2xl font-bold text-teal"><AnimatedValue value={s.value} /></div>
              <div className="mt-1 flex items-center gap-1 text-xs font-bold text-accent">Open module <ChevronRight size={13} /></div>
            </button>
          ))}
        </div>
      </Card>
    </section>
  );

  const sections: Record<string, JSX.Element> = {
    kpi: kpiSection, insights: insightsSection, actions: actionsSection,
    charts: chartsSection, board: boardSection,
  };

  const inputCls = 'w-full rounded-xl border border-sand bg-white px-3.5 py-2.5 text-sm font-semibold text-ink outline-none focus:border-accent';
  const labelCls = 'mb-1.5 block text-[11px] font-bold uppercase tracking-[0.12em] text-ink/45';

  return (
    <div className="h-full overflow-y-auto">
      {/* Guided start path — the UI tells you where to go next */}
      <nav aria-label="Start here" className="border-b border-sand bg-white/80 px-4 py-3 sm:px-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2">
          <span className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-ink/40">Start here</span>
          {([
            ['1', 'See what needs attention', 'control'],
            ['2', 'Plan stock & demand', 'inventory'],
            ['3', 'Run your own data', 'yourdata'],
            ['4', 'Stress-test decisions', 'warroom'],
          ] as const).map(([n, label, target], i, arr) => (
            <span key={target} className="flex items-center gap-2">
              <button onClick={() => go(target as View)}
                className="flex items-center gap-2 rounded-full border border-sand bg-white px-3.5 py-1.5 text-[13px] font-bold text-teal transition hover:border-accent hover:text-accent">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-accent text-[11px] font-extrabold text-white">{n}</span>
                {label}
              </button>
              {i < arr.length - 1 && <ChevronRight size={14} className="text-ink/25" aria-hidden />}
            </span>
          ))}
          <span className="ml-auto hidden text-xs font-semibold text-ink/40 xl:inline">{ticker[0]}</span>
        </div>
      </nav>

      <div className="px-4 py-6 sm:px-8 sm:py-8">
        <div className="mx-auto max-w-6xl">
          {/* Command deck header — compact, personal, no hero card */}
          <header className="rise">
            <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-ink/40">
                  {dateLine} · {timeLine} · {preset.focus}
                </p>
                <h1 className="mt-1.5 font-display text-[2rem] font-bold leading-tight text-teal sm:text-4xl">
                  {greetingFor(now)}, {first}.
                </h1>
                <p className="mt-1.5 max-w-xl text-[15px] leading-relaxed text-ink/60">
                  {preset.tagline} {profile.industry !== 'General' ? `Tuned for ${profile.industry}, figures in ${profile.currency}.` : `Figures in ${profile.currency}.`}
                </p>
              </div>
              <div className="flex flex-col items-start gap-2.5 sm:items-end">
                <div className="flex items-center gap-1 rounded-full border border-sand bg-white p-1" role="tablist" aria-label="Workspace preset">
                  {ROLES.map((r) => (
                    <button key={r} role="tab" aria-selected={profile.role === r}
                      onClick={() => updateProfile({ ...profile, role: r })}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${profile.role === r ? 'bg-teal text-cream' : 'text-ink/55 hover:text-teal'}`}>
                      {r}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => go('copilot')} className="flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-sm font-bold text-white transition hover:bg-accent-deep">
                    <Sparkles size={15} /> Ask the Copilot
                  </button>
                  <button onClick={() => go('control')} className="flex items-center gap-1.5 rounded-full border border-sand bg-white px-4 py-2 text-sm font-bold text-teal transition hover:border-accent hover:text-accent">
                    <Radar size={15} /> Control Tower
                  </button>
                  <button onClick={() => setSettingsOpen((o) => !o)} aria-expanded={settingsOpen}
                    className={`flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-bold transition ${settingsOpen ? 'border-accent bg-accent-soft text-accent-deep' : 'border-sand bg-white text-teal hover:border-accent hover:text-accent'}`}>
                    <Settings2 size={15} /> Personalise
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl border border-sand bg-white/70 px-4 py-3">
              <PilotModeToggle mode={pilotMode} setMode={setPilotMode} go={go} />
              <VerticalSelect vertical={vertical} setVertical={setVertical} />
              <button onClick={openWalkthrough} className="flex items-center gap-1.5 rounded-full bg-teal px-4 py-2 text-sm font-bold text-cream transition hover:bg-accent-deep">
                ▶ Director walkthrough · 90 seconds
              </button>
              <span className="text-xs font-semibold text-ink/45">{vdata.network}</span>
            </div>
                        {/* Adaptable workspace templates — one click reconfigures pins,
                KPI priority, vertical dataset, industry and currency. */}
            <section aria-label="Workspace templates" className="mt-4 rounded-2xl border border-sand bg-white/70 px-4 py-3.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="flex items-center gap-2 text-sm font-extrabold text-teal">
                  <LayoutTemplate size={16} className="text-accent" /> Workspace templates
                </h2>
                <span className="text-xs font-semibold text-ink/45">One click: pinned modules · KPI order · vertical · currency</span>
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
                {WORKSPACE_TEMPLATES.map((t) => {
                  const active = activeTemplate === t.id;
                  return (
                    <button key={t.id} onClick={() => applyTemplate(t)} aria-pressed={active}
                      className={`rounded-2xl border p-3.5 text-left transition hover:-translate-y-0.5 ${active ? 'border-accent bg-accent-soft/70 shadow-glow' : 'border-sand bg-white hover:border-accent/60'}`}>
                      <span className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-bold leading-tight text-teal">{t.label}</span>
                        {active && <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">Active</span>}
                      </span>
                      <span className="mt-1 block text-xs leading-relaxed text-ink/55">{t.blurb}</span>
                      <span className="mt-2 block text-[11px] font-extrabold uppercase tracking-wider text-accent-deep">{t.currency} · {t.pins.length} pins · {t.kpiOrder[0]} first</span>
                    </button>
                  );
                })}
              </div>
            </section>
<div className="mt-4"><WhatChangedStrip vertical={vertical} go={go} /></div>
            {settingsOpen && (
              <div className="glass rise mt-5 rounded-2xl p-5 sm:p-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-bold text-teal">Your workspace</h2>
                    <p className="mt-0.5 text-sm text-ink/55">Saved on this device. Presets reorder this deck, KPI priority and the module directory; currency reformats money figures.</p>
                  </div>
                  <button onClick={() => setSettingsOpen(false)} aria-label="Close personalisation" className="rounded-full p-1.5 text-ink/40 hover:bg-cream hover:text-teal"><X size={17} /></button>
                </div>
                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <label className="block">
                    <span className={labelCls}>Display name</span>
                    <input className={inputCls} value={profile.displayName} maxLength={60}
                      onChange={(e) => updateProfile({ ...profile, displayName: e.target.value })}
                      placeholder="Your name" autoComplete="name" />
                  </label>
                  <label className="block">
                    <span className={labelCls}>Role / workspace preset</span>
                    <select className={inputCls} value={profile.role}
                      onChange={(e) => updateProfile({ ...profile, role: e.target.value as Role })}>
                      {ROLES.map((r) => <option key={r} value={r}>{r} — {PRESETS[r].focus}</option>)}
                    </select>
                  </label>
                  <label className="block">
                    <span className={labelCls}>Industry</span>
                    <select className={inputCls} value={profile.industry}
                      onChange={(e) => updateProfile({ ...profile, industry: e.target.value as Profile['industry'] })}>
                      {INDUSTRIES.map((i) => <option key={i} value={i}>{i}</option>)}
                    </select>
                  </label>
                  <label className="block">
                    <span className={labelCls}>Currency</span>
                    <select className={inputCls} value={profile.currency}
                      onChange={(e) => updateProfile({ ...profile, currency: e.target.value as Profile['currency'] })}>
                      {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
                    </select>
                  </label>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <div className="flex flex-wrap gap-2">
                    {ROLES.map((r) => (
                      <button key={r} onClick={() => updateProfile({ ...profile, role: r })}
                        className={`rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${profile.role === r ? 'border-accent bg-accent-soft text-accent-deep' : 'border-sand bg-white text-ink/55 hover:border-accent hover:text-accent'}`}>
                        {r} preset
                      </button>
                    ))}
                  </div>
                  <button onClick={() => updateProfile({ displayName: profile.displayName, role: 'Manager', industry: 'General', currency: 'USD' })}
                    className="ml-auto flex items-center gap-1.5 text-xs font-bold text-ink/45 hover:text-clay">
                    <RotateCcw size={13} /> Reset workspace
                  </button>
                </div>
              </div>
            )}
          </header>

          <div className="mt-7 space-y-7">
            {preset.sectionOrder.map((s) => sections[s])}
          </div>

          {/* Module directory, group order follows the preset */}
          <div className="mt-10 border-t border-sand pt-8">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-display text-xl font-bold text-teal">All modules</h2>
              <span className="text-xs font-semibold text-ink/40">28 modules + 50 concept tools · Ctrl+K to jump</span>
            </div>
            {preset.groupOrder.map((group) => (
              <div key={group} className="mt-7">
                <h3 className="text-[11px] font-bold uppercase tracking-[0.2em] text-ink/40">{group}</h3>
                <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {MODULES.filter((m) => m.group === group).map((m) => {
                    const pinned = favourites.includes(m.id);
                    return (
                      <div key={m.id} className="glass hover-lift group relative rounded-2xl p-5">
                        <button onClick={() => toggleFavourite(m.id)} title={pinned ? 'Unpin' : 'Pin to your deck'}
                          aria-label={`${pinned ? 'Unpin' : 'Pin'} ${m.label}`}
                          className={`absolute right-3.5 top-3.5 rounded-full p-1.5 transition ${pinned ? 'bg-accent text-white' : 'text-ink/30 hover:bg-cream hover:text-accent'}`}>
                          {pinned ? <Pin size={14} /> : <PinOff size={14} />}
                        </button>
                        <button onClick={() => go(m.id)} className="block w-full text-left">
                          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent-deep transition group-hover:bg-accent group-hover:text-white"><m.icon size={20} /></span>
                          <span className="mt-3 block font-display text-[1.05rem] font-bold text-teal">{m.label}</span>
                          <span className="mt-0.5 block text-sm leading-relaxed text-ink/55">{m.desc}</span>
                          <span className="mt-2.5 flex items-center gap-1 text-sm font-bold text-accent">Open <ChevronRight size={15} className="transition group-hover:translate-x-0.5" /></span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
