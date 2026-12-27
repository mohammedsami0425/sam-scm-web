import { useEffect, useMemo, useRef, useState } from 'react';
import { Calculator, ChevronDown, ChevronRight, Clock3, CornerDownLeft, Globe2, LogOut, Menu, Pin, Search, Sparkles, X, Zap } from 'lucide-react';
import { LoginPage, loadSession, clearSession, SessionUser } from './auth';
import { InventoryView, ControlView } from './pages1';
import { ProcurementView, LogisticsView, WarehouseView } from './pages2';
import { SopView, AnalyticsView, KnowledgeView, CopilotView, CareerView } from './pages3';
import {
  DemandView, MrpView, ProductionView, QualityView, MaintenanceView, ReturnsView,
  SustainabilityView, RiskView, FinanceView, MasterDataView, NetworkView, ColdChainView,
} from './pages4';
import { OrbitHome } from './pages5';
import { Profile, Role, loadProfile, saveProfile } from './personalization';
import { InnovationLabView, LAB_TOOLS } from './pages6';
import { YourDataView } from './yourdata';
import { WarRoomView } from './warroom';
import { ErrorBoundary } from './ErrorBoundary';
import { GROUPS, Group, MODULES, View, moduleById } from './modules';
import { LogoMark } from './ui';
import { PilotModeToggle, VerticalSelect, Walkthrough, TrustView, JournalView } from './v6ui';
import type { PilotMode, Vertical } from './v6';
import { cloudConfigured, supabase, syncOnLogin, installCloudPush, stopCloudPush, userToSession } from './cloud';

const FAV_KEY = 'orbit-scm-favourites';
const RECENT_KEY = 'orbit-scm-recents';
const ROLE_KEY = 'orbit-scm-role';

function loadList<T>(key: string): T[] {
  try { const v = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
}

/* ---- Hash routing: #/<view> and #/lab/<tool-id> ---- */
function parseHash(): { view: View; labSeed?: string } {
  const parts = window.location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  const head = parts[0];
  if (!head || !MODULES.some((m) => m.id === head)) return { view: 'home' };
  if (head === 'lab' && parts[1]) {
    let tool = parts[1];
    try { tool = decodeURIComponent(tool); } catch { /* keep raw */ }
    if (LAB_TOOLS.some((t) => t.id === tool)) return { view: 'lab', labSeed: tool };
    return { view: 'lab' };
  }
  return { view: head as View };
}

function hashFor(v: View, labSeed?: string): string {
  return v === 'lab' && labSeed ? `#/lab/${encodeURIComponent(labSeed)}` : `#/${v}`;
}

/* ---- AI provider status (honest header claim) ---- */
type AiStatus = { state: 'loading' | 'ready' | 'none'; providers: string[] };

const PROVIDER_LABELS: Record<string, string> = {
  groq: 'Groq', cerebras: 'Cerebras', openrouter: 'OpenRouter', gemini: 'Gemini',
  google: 'Gemini', openai: 'OpenAI', anthropic: 'Anthropic', mistral: 'Mistral',
  together: 'Together', deepseek: 'DeepSeek',
};

function providerLabel(raw: string): string {
  const key = raw.trim().toLowerCase().replace(/[\s_-]+/g, '');
  return PROVIDER_LABELS[key] || raw.trim().replace(/^\w/, (c) => c.toUpperCase());
}

/** Tolerantly read provider names from /api/chat?status=1, whatever its exact shape. */
function parseProviders(data: unknown): string[] {
  if (!data || typeof data !== 'object') return [];
  const d = data as Record<string, unknown>;
  const candidates = [d.providers, d.configuredProviders, d.configured, d.availableProviders, d.engines];
  const names: string[] = [];
  for (const c of candidates) {
    if (Array.isArray(c)) {
      for (const item of c) {
        if (typeof item === 'string') names.push(item);
        else if (item && typeof item === 'object') {
          const o = item as Record<string, unknown>;
          if (o.configured === false || o.enabled === false || o.available === false || o.keyCount === 0) continue;
          const n = o.name ?? o.label ?? o.id ?? o.provider;
          if (typeof n === 'string') names.push(n);
        }
      }
    } else if (c && typeof c === 'object') {
      for (const [k, v] of Object.entries(c as Record<string, unknown>)) {
        if (v === true || (typeof v === 'number' && v > 0)) names.push(k);
        else if (v && typeof v === 'object' && (v as Record<string, unknown>).configured !== false) names.push(k);
      }
    }
    if (names.length) break;
  }
  if (!names.length && d.configured === true && typeof d.provider === 'string') names.push(d.provider);
  return [...new Set(names.map(providerLabel).filter(Boolean))];
}

export default function App() {
  const [user, setUser] = useState<SessionUser | null>(() => (cloudConfigured ? null : loadSession()));
  const [authChecking, setAuthChecking] = useState(cloudConfigured);
  useEffect(() => {
    if (!cloudConfigured) return;
    const sb = supabase()!;
    let alive = true;
    sb.auth.getSession().then(async ({ data }) => {
      if (!alive) return;
      if (data.session?.user) {
        const u = userToSession(data.session.user);
        await syncOnLogin(u.id); installCloudPush(u.id);
        if (alive) setUser(u);
      }
      if (alive) setAuthChecking(false);
    }).catch(() => { if (alive) setAuthChecking(false); });
    const { data: sub } = sb.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') { stopCloudPush(); setUser(null); }
    });
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, []);
  const [view, setView] = useState<View>(() => parseHash().view);
  const [seed, setSeed] = useState<string | undefined>(undefined);
  const [labSeed, setLabSeed] = useState<string | undefined>(() => parseHash().labSeed);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [aiStatus, setAiStatus] = useState<AiStatus>({ state: 'loading', providers: [] });
  const [collapsed, setCollapsed] = useState<Group[]>([]);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [pilotMode, setPilotModeState] = useState<PilotMode>(() => (localStorage.getItem('orbit-scm-pilot-mode') as PilotMode) || 'sample');
  const [vertical, setVerticalState] = useState<Vertical>(() => (localStorage.getItem('orbit-scm-vertical') as Vertical) || 'general');
  const [walkOpen, setWalkOpen] = useState(false);
  const setPilotMode = (m: PilotMode) => { setPilotModeState(m); try { localStorage.setItem('orbit-scm-pilot-mode', m); } catch { /* noop */ } };
  const setVertical = (v: Vertical) => { setVerticalState(v); try { localStorage.setItem('orbit-scm-vertical', v); } catch { /* noop */ } };
  const [query, setQuery] = useState('');
  const [highlight, setHighlight] = useState(0);
  const [profile, setProfile] = useState<Profile>(() => loadProfile('', ((localStorage.getItem(ROLE_KEY) as Role) || 'Manager')));
  const role = profile.role;
  const [favourites, setFavourites] = useState<View[]>(() => loadList<View>(FAV_KEY));
  const [recents, setRecents] = useState<View[]>(() => loadList<View>(RECENT_KEY));
  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (user && !profile.displayName) updateProfile({ ...profile, displayName: user.name });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);
  const recentsRef = useRef<View[]>(recents);

  function recordRecent(v: View) {
    if (v === 'home') return;
    const next = [v, ...recentsRef.current.filter((r) => r !== v)].slice(0, 5);
    recentsRef.current = next;
    setRecents(next);
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)); } catch { /* quota */ }
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((o) => !o);
        setQuery('');
        setHighlight(0);
      }
      if (e.key === 'Escape') { setPaletteOpen(false); setDrawerOpen(false); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => { if (paletteOpen) setTimeout(() => searchRef.current?.focus(), 30); }, [paletteOpen]);

  // Back / forward / manual hash edits drive the view.
  useEffect(() => {
    const onHash = () => {
      const route = parseHash();
      setView(route.view);
      setLabSeed(route.labSeed);
      setDrawerOpen(false);
      recordRecent(route.view);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Ask the deployment which AI providers are actually configured.
  // In local dev there is no /api/chat function, so this fails gracefully
  // to "AI not configured" instead of claiming engines are ready.
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 6000);
    fetch('/api/chat?status=1', { headers: { Accept: 'application/json' }, signal: ctrl.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`status ${res.status}`);
        const providers = parseProviders(await res.json());
        if (!cancelled) setAiStatus(providers.length ? { state: 'ready', providers } : { state: 'none', providers: [] });
      })
      .catch(() => { if (!cancelled) setAiStatus({ state: 'none', providers: [] }); })
      .finally(() => clearTimeout(timer));
    return () => { cancelled = true; ctrl.abort(); clearTimeout(timer); };
  }, [user]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const mods = MODULES.filter((m) => !q || `${m.label} ${m.desc} ${m.keywords} ${m.group}`.toLowerCase().includes(q))
      .map((m) => ({ key: m.id, view: m.id as View, seed: undefined as string | undefined, label: m.label, desc: m.desc, group: m.group as string, icon: m.icon }));
    const lab = !q ? [] : LAB_TOOLS.filter((t) => `${t.name} ${t.desc} ${t.group} concept lab innovation lab`.toLowerCase().includes(q))
      .map((t) => ({ key: `lab-${t.id}`, view: 'lab' as View, seed: t.id as string | undefined, label: t.name, desc: t.desc, group: `Concept Lab · ${t.group}`, icon: moduleById('lab').icon }));
    if (!q) {
      // Empty query: pinned first, then recent, then the rest — search
      // opens on *your* tools, not the full directory.
      const rank = (id: string) => {
        const f = favourites.indexOf(id as View);
        if (f >= 0) return f;
        const r = recents.indexOf(id as View);
        return r >= 0 ? 100 + r : 200;
      };
      return [...mods].sort((a, b) => rank(a.key) - rank(b.key)).slice(0, 9);
    }
    return [...mods, ...lab].slice(0, 9);
  }, [query, favourites, recents]);

  if (authChecking) return <div className="flex min-h-screen items-center justify-center text-sm font-bold text-teal">Restoring your ORBIT workspace…</div>;
  if (!user) return <LoginPage onLogin={setUser} />;

  function logout() {
    if (user?.cloud) { stopCloudPush(); void supabase()?.auth.signOut(); }
    clearSession(); setUser(null); setView('home');
    setSeed(undefined); setLabSeed(undefined); setDrawerOpen(false);
    if (window.location.hash !== '#/home') window.location.hash = '#/home';
  }

  function go(v: View, s?: string) {
    // Copilot seed is a prompt (state only); lab seed is a tool id (in the hash).
    setSeed(v === 'copilot' ? s : undefined);
    const tool = v === 'lab' && s && LAB_TOOLS.some((t) => t.id === s) ? s : undefined;
    setLabSeed(tool);
    setView(v);
    setPaletteOpen(false);
    setDrawerOpen(false);
    recordRecent(v);
    const h = hashFor(v, tool);
    if (window.location.hash !== h) window.location.hash = h;
  }

  function explainThisScreen() {
    const main = document.querySelector('main');
    const excerpt = (main?.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 1800);
    const prompt = [
      `Explain this ORBIT SCM screen to me: ${current.label} (${current.group}).`,
      `Module purpose: ${current.desc}.`,
      excerpt ? `Visible screen context (sample data unless stated): "${excerpt}"` : '',
      'Structure your answer: 1) What am I looking at, 2) The 3 numbers that matter most and why,',
      '3) What decision this screen drives, 4) My next action in the next 10 minutes.',
      'Be specific to the numbers on screen, not generic SCM theory.',
    ].filter(Boolean).join('\n');
    go('copilot', prompt);
  }

  function updateProfile(next: Profile) {
    setProfile(next);
    saveProfile(next);
    try { localStorage.setItem(ROLE_KEY, next.role); } catch { /* quota */ }
  }

  function toggleFavourite(v: View) {
    const next = favourites.includes(v) ? favourites.filter((f) => f !== v) : [...favourites, v].slice(-8);
    setFavourites(next);
    localStorage.setItem(FAV_KEY, JSON.stringify(next));
  }

  function toggleGroup(g: Group) {
    setCollapsed((c) => (c.includes(g) ? c.filter((x) => x !== g) : [...c, g]));
  }

  const current = moduleById(view);
  const aiLabel = aiStatus.state === 'ready'
    ? `AI ready · ${aiStatus.providers.join(', ')}`
    : aiStatus.state === 'loading' ? 'Checking AI…' : 'AI not configured';

  return (
    <div className="relative flex h-screen overflow-hidden">
      {drawerOpen && (
        <button aria-label="Close navigation" onClick={() => setDrawerOpen(false)}
          className="fixed inset-0 z-30 bg-teal-deep/60 backdrop-blur-sm md:hidden" />
      )}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-72 max-w-[85vw] shrink-0 flex-col overflow-hidden border-r border-white/10 bg-teal-deep text-cream shadow-lift transition-transform duration-300 md:static md:z-auto md:max-w-none md:translate-x-0 md:shadow-none ${drawerOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <button onClick={() => setDrawerOpen(false)} aria-label="Close navigation"
          className="absolute right-4 top-6 z-10 rounded-xl p-2 text-cream/70 transition hover:bg-white/10 hover:text-cream md:hidden">
          <X size={19} />
        </button>
        <button onClick={() => go('home')} className="relative flex items-center gap-3 px-6 pb-2 pt-7 text-left">
          <LogoMark size={46} />
          <span>
            <span className="block font-display text-2xl font-bold leading-none tracking-wide">ORBIT SCM</span>
            <span className="mt-1 block text-[10px] font-bold uppercase tracking-[0.18em] text-cream/55">The Supply Chain Operating System</span>
          </span>
        </button>

        <button onClick={() => { setPaletteOpen(true); setQuery(''); }}
          className="relative mx-4 mt-5 flex items-center gap-2.5 rounded-xl border border-white/20 bg-white/10 px-4 py-3.5 text-sm font-semibold text-cream/70 shadow-inner transition hover:border-accent-soft/60 hover:bg-white/15 hover:text-cream">
          <Search size={17} className="shrink-0 text-accent-soft" /> <span className="truncate whitespace-nowrap text-left">Search modules &amp; tools…</span>
          <span className="ml-auto shrink-0 whitespace-nowrap rounded-md border border-white/20 px-1.5 py-0.5 text-[10px] font-extrabold text-cream/60">Ctrl K</span>
        </button>

        <nav className="relative mt-2 flex-1 overflow-y-auto px-4 pb-4">
          {(favourites.length > 0 || recents.length > 0) && (
            <div className="mt-3 space-y-4 border-b border-white/10 pb-4">
              {favourites.length > 0 && (
                <div>
                  <div className="flex items-center gap-1.5 px-3 pb-1.5 text-[11px] font-extrabold uppercase tracking-[0.2em] text-cream/45"><Pin size={11} /> Pinned</div>
                  {favourites.map((id) => { const m = moduleById(id); return (
                    <button key={id} onClick={() => go(id)}
                      className={`mb-0.5 flex w-full items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-bold transition ${view === id ? 'bg-white/12 text-white' : 'text-cream/85 hover:bg-white/10 hover:text-cream'}`}>
                      <m.icon size={16} className="shrink-0 text-accent-soft" /><span className="flex-1 text-left">{m.label}</span>
                    </button>); })}
                </div>
              )}
              {recents.length > 0 && (
                <div>
                  <div className="flex items-center gap-1.5 px-3 pb-1.5 text-[11px] font-extrabold uppercase tracking-[0.2em] text-cream/45"><Clock3 size={11} /> Recent</div>
                  {recents.slice(0, 4).map((id) => { const m = moduleById(id); return (
                    <button key={id} onClick={() => go(id)}
                      className={`mb-0.5 flex w-full items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${view === id ? 'bg-white/12 text-white' : 'text-cream/70 hover:bg-white/10 hover:text-cream'}`}>
                      <m.icon size={16} className="shrink-0" /><span className="flex-1 text-left">{m.label}</span>
                    </button>); })}
                </div>
              )}
            </div>
          )}
          {GROUPS.map((group) => {
            const isCollapsed = collapsed.includes(group);
            return (
              <div key={group} className="mt-4">
                <button onClick={() => toggleGroup(group)}
                  className="flex w-full items-center justify-between px-3 pb-1.5 text-[11px] font-extrabold uppercase tracking-[0.2em] text-cream/45 transition hover:text-cream/80">
                  {group}
                  <ChevronDown size={14} className={`transition-transform ${isCollapsed ? '-rotate-90' : ''}`} />
                </button>
                {!isCollapsed && MODULES.filter((m) => m.group === group).map((m) => (
                  <button key={m.id} onClick={() => go(m.id)}
                    className={`group relative mb-0.5 flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-bold transition ${view === m.id ? 'bg-white/12 text-white shadow-[inset_2px_0_0_#6E9A94]' : 'text-cream/75 hover:bg-white/10 hover:text-cream'}`}>
                    <m.icon size={17} className="shrink-0" />
                    <span className="flex-1 text-left">{m.label}</span>
                    {favourites.includes(m.id) && <Pin size={12} className={view === m.id ? 'text-accent-soft' : 'text-accent-soft/70'} />}
                  </button>
                ))}
              </div>
            );
          })}
        </nav>

        <div className="relative border-t border-white/10 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent font-display text-base font-bold text-white">
              {(profile.displayName || user.name).split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-extrabold text-cream">{profile.displayName || user.name}</span>
              <span className="block truncate text-[11px] font-semibold text-cream/55">{`${role} workspace · ${profile.currency}`}</span>
            </span>
            <button onClick={logout} title="Sign out" aria-label="Sign out"
              className="rounded-xl p-2 text-cream/60 transition hover:bg-white/10 hover:text-cream">
              <LogOut size={17} />
            </button>
          </div>
        </div>
        <div className="relative border-t border-white/10 px-6 py-3.5 text-xs leading-relaxed text-cream/55">
          <div className="flex items-center gap-2 font-bold text-cream/80"><Zap size={14} className="shrink-0 text-amber-soft" /> <span className="truncate" title={aiLabel}>{aiStatus.state === 'ready' ? `AI configured · ${aiStatus.providers.join(', ')}` : aiLabel}</span></div>
          <div className="mt-1 flex items-center gap-2"><Globe2 size={13} className="text-accent-soft" /> Plan · Source · Make · Deliver · Return</div>
        </div>
      </aside>

      <main className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="glass flex items-center justify-between gap-3 border-b border-white/60 px-4 py-3.5 sm:px-8">
          <div className="flex min-w-0 items-center gap-2 text-sm font-bold text-ink/50">
            <button onClick={() => setDrawerOpen(true)} aria-label="Open navigation" aria-expanded={drawerOpen}
              className="shrink-0 rounded-xl border border-sand bg-white/80 p-2 text-teal transition hover:border-accent md:hidden">
              <Menu size={18} />
            </button>
            <span className="hidden whitespace-nowrap xl:inline">ORBIT SCM</span> <ChevronRight size={15} className="hidden shrink-0 md:block" />
            <span className="hidden whitespace-nowrap lg:inline">{current.group}</span> <ChevronRight size={15} className="hidden shrink-0 sm:block" />
            <span className="truncate whitespace-nowrap font-extrabold text-teal">{current.label}</span>
          </div>
          <button onClick={() => { setPaletteOpen(true); setQuery(''); }}
            className="hidden min-w-72 items-center gap-2.5 whitespace-nowrap rounded-full border border-sand bg-white px-4 py-2.5 text-sm font-semibold text-ink/45 shadow-cozy transition hover:border-accent hover:text-ink/70 lg:flex">
            <Search size={16} className="text-accent" /> Search modules, tools, KPIs…
            <span className="ml-auto rounded-md border border-sand px-1.5 py-0.5 text-[10px] font-extrabold">Ctrl K</span>
          </button>
          <div className="hidden shrink-0 items-center gap-2.5 2xl:flex">
            <VerticalSelect vertical={vertical} setVertical={setVertical} />
            <PilotModeToggle mode={pilotMode} setMode={setPilotMode} go={go} />
          </div>
          <div className="flex shrink-0 items-center gap-2.5 text-xs font-extrabold">
            <button onClick={() => setWalkOpen(true)} title="90-second Director walkthrough"
              className="hidden items-center gap-1.5 rounded-full border border-sand bg-white px-3.5 py-2 text-teal transition hover:border-accent hover:text-accent md:flex">
              ▶ <span className="hidden xl:inline">Director walkthrough · 90s</span><span className="xl:hidden">90s tour</span>
            </button>
            <button onClick={explainThisScreen} title="Send this screen's context to the AI Copilot"
              className="flex items-center gap-1.5 rounded-full bg-accent px-3.5 py-2 text-white transition hover:bg-accent-deep">
              <Sparkles size={13} /> <span className="hidden sm:inline">Explain this screen</span><span className="sm:hidden">Explain</span>
            </button>
            <span title={aiLabel} className="flex max-w-[46vw] items-center gap-1.5 rounded-full border border-sand bg-white px-3.5 py-1.5 text-teal sm:max-w-none">
              <span className={`h-2 w-2 shrink-0 rounded-full ${aiStatus.state === 'ready' ? 'pulse-dot bg-emerald-500' : aiStatus.state === 'loading' ? 'pulse-dot bg-amber' : 'bg-red-400'}`} />
              <span className="truncate">{aiLabel}</span>
            </span>
            <span className="hidden items-center gap-1.5 whitespace-nowrap rounded-full border border-sand bg-white px-3.5 py-1.5 text-teal 2xl:flex"><Calculator size={13} /> 27 modules + 50 concept tools</span>
          </div>
        </header>

        <div className="min-h-0 flex-1">
          <ErrorBoundary key={view}>
          {view === 'home' && <OrbitHome go={go} profile={profile} updateProfile={updateProfile} favourites={favourites} toggleFavourite={toggleFavourite} recents={recents} pilotMode={pilotMode} setPilotMode={setPilotMode} vertical={vertical} setVertical={setVertical} openWalkthrough={() => setWalkOpen(true)} />}
          {view === 'copilot' && <CopilotView seed={seed} />}
          {view === 'inventory' && <InventoryView />}
          {view === 'control' && <ControlView />}
          {view === 'procurement' && <ProcurementView />}
          {view === 'logistics' && <LogisticsView />}
          {view === 'warehouse' && <WarehouseView />}
          {view === 'sop' && <SopView />}
          {view === 'analytics' && <AnalyticsView />}
          {view === 'career' && <CareerView />}
          {view === 'knowledge' && <KnowledgeView />}
          {view === 'demand' && <DemandView />}
          {view === 'mrp' && <MrpView />}
          {view === 'production' && <ProductionView />}
          {view === 'quality' && <QualityView />}
          {view === 'maintenance' && <MaintenanceView />}
          {view === 'returns' && <ReturnsView />}
          {view === 'sustainability' && <SustainabilityView />}
          {view === 'risk' && <RiskView />}
          {view === 'finance' && <FinanceView />}
          {view === 'masterdata' && <MasterDataView />}
          {view === 'network' && <NetworkView />}
          {view === 'coldchain' && <ColdChainView />}
          {view === 'yourdata' && <YourDataView />}
          {view === 'warroom' && <WarRoomView />}
          {view === 'lab' && <InnovationLabView seed={labSeed} />}
          {view === 'trust' && <TrustView aiProviders={aiStatus.providers} />}
          {view === 'journal' && <JournalView vertical={vertical} />}
          </ErrorBoundary>
        </div>
      </main>

      {walkOpen && <Walkthrough vertical={vertical} go={go} onClose={() => setWalkOpen(false)} />}
      {paletteOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-teal-deep/60 px-4 pt-[10vh] backdrop-blur-sm" onClick={() => setPaletteOpen(false)}>
          <div className="rise w-full max-w-xl overflow-hidden rounded-[1.75rem] bg-white shadow-lift" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-3 border-b border-sand px-6 py-4">
              <Sparkles size={19} className="shrink-0 text-accent" />
              <input ref={searchRef} value={query}
                onChange={(e) => { setQuery(e.target.value); setHighlight(0); }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') { e.preventDefault(); setHighlight((h) => Math.min(results.length - 1, h + 1)); }
                  if (e.key === 'ArrowUp') { e.preventDefault(); setHighlight((h) => Math.max(0, h - 1)); }
                  if (e.key === 'Enter' && results[highlight]) go(results[highlight].view, results[highlight].seed);
                }}
                placeholder="Jump to a module or tool — try “EOQ”, “OEE”, “risk”…"
                className="w-full bg-transparent text-[15px] font-semibold text-ink outline-none placeholder:text-ink/35" />
              <button onClick={() => setPaletteOpen(false)} aria-label="Close" className="rounded-full p-1.5 text-ink/40 transition hover:bg-cream hover:text-teal"><X size={17} /></button>
            </div>
            <div className="max-h-[52vh] overflow-y-auto p-2.5">
              {results.length === 0 && <p className="px-4 py-6 text-center text-sm font-semibold text-ink/45">No module matches “{query}” — try a KPI or tool name.</p>}
              {results.map((m, i) => (
                <button key={m.key} onClick={() => go(m.view, m.seed)} onMouseEnter={() => setHighlight(i)}
                  className={`flex w-full items-center gap-3.5 rounded-2xl px-4 py-3 text-left transition ${i === highlight ? 'bg-accent-soft/70' : ''}`}>
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${i === highlight ? 'bg-accent text-white' : 'bg-cream text-teal'}`}><m.icon size={19} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-extrabold text-teal">{m.label}</span>
                    <span className="block truncate text-xs font-semibold text-ink/50">{m.desc}</span>
                  </span>
                  {favourites.includes(m.view) && <span className="flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-accent-deep"><Pin size={10} /> Pinned</span>}
                  {!favourites.includes(m.view) && recents.includes(m.view) && <span className="flex items-center gap-1 rounded-full bg-cream px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-ink/45"><Clock3 size={10} /> Recent</span>}
                  <span className="hidden rounded-full bg-cream px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-ink/45 sm:block">{m.group}</span>
                  {i === highlight && <CornerDownLeft size={15} className="shrink-0 text-accent" />}
                </button>
              ))}
            </div>
            <div className="border-t border-sand bg-cream/70 px-6 py-2.5 text-[11px] font-bold text-ink/45">↑↓ navigate · Enter open · Esc close · Ctrl+K anywhere</div>
          </div>
        </div>
      )}
    </div>
  );
}
