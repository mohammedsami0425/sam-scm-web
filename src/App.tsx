import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark, Calculator, Check, ChevronDown, ChevronRight, Clock3, Copy, CornerDownLeft,
  Globe2, Keyboard, LogOut, Menu, Moon, Pin, Plus, Printer, Rows3, Search, Share2,
  Sparkles, Sun, Trash2, X, Zap, PanelLeftClose, PanelLeftOpen,
} from 'lucide-react';
import { LoginPage, loadSession, clearSession, SessionUser } from './auth';
import { Profile, Role, loadProfile, saveProfile } from './personalization';
import { LAB_TOOLS } from './labtools';
import { ErrorBoundary } from './ErrorBoundary';
import { GROUPS, Group, MODULES, View, moduleById } from './modules';
import { LogoMark, Skeleton } from './ui';
import { JournalView, PilotModeToggle, TrustView, VerticalSelect, Walkthrough } from './v6ui';
import { VERTICAL_DATA, VERTICALS, type PilotMode, type Vertical } from './v6';
import { cloudConfigured, supabase, syncOnLogin, installCloudPush, stopCloudPush, userToSession } from './cloud';
import {
  ACTIVE_TEMPLATE_KEY, SAVED_VIEWS_KEY, makeSavedView,
  parseSavedViews, templateById, type SavedView, type WorkspaceTemplate,
} from './workspace';
import { GO_KEYS, SHORTCUTS, buildDossier, decodeShare, encodeShare, quickMath } from './power';
import { MIGRATED_KEY, SOURCE_LABELS, type MigratedPayload } from './migration';

/* Code-splitting: every heavy module view is its own chunk, loaded on
 * first visit. The shell + palette + lab catalogue stay in the entry
 * bundle; recharts/papaparse ride with the modules that use them. */
const lazyView = <K extends string>(load: () => Promise<Record<K, React.ComponentType<any>>>, name: K) =>
  lazy(() => load().then((m) => ({ default: m[name] })));
const OrbitHome = lazyView(() => import('./pages5'), 'OrbitHome');
const InventoryView = lazyView(() => import('./pages1'), 'InventoryView');
const ControlView = lazyView(() => import('./pages1'), 'ControlView');
const ProcurementView = lazyView(() => import('./pages2'), 'ProcurementView');
const LogisticsView = lazyView(() => import('./pages2'), 'LogisticsView');
const WarehouseView = lazyView(() => import('./pages2'), 'WarehouseView');
const SopView = lazyView(() => import('./pages3'), 'SopView');
const AnalyticsView = lazyView(() => import('./pages3'), 'AnalyticsView');
const KnowledgeView = lazyView(() => import('./pages3'), 'KnowledgeView');
const CopilotView = lazyView(() => import('./pages3'), 'CopilotView');
const CareerView = lazyView(() => import('./pages3'), 'CareerView');
const DemandView = lazyView(() => import('./pages4'), 'DemandView');
const MrpView = lazyView(() => import('./pages4'), 'MrpView');
const ProductionView = lazyView(() => import('./pages4'), 'ProductionView');
const QualityView = lazyView(() => import('./pages4'), 'QualityView');
const MaintenanceView = lazyView(() => import('./pages4'), 'MaintenanceView');
const ReturnsView = lazyView(() => import('./pages4'), 'ReturnsView');
const SustainabilityView = lazyView(() => import('./pages4'), 'SustainabilityView');
const RiskView = lazyView(() => import('./pages4'), 'RiskView');
const FinanceView = lazyView(() => import('./pages4'), 'FinanceView');
const MasterDataView = lazyView(() => import('./pages4'), 'MasterDataView');
const NetworkView = lazyView(() => import('./pages4'), 'NetworkView');
const ColdChainView = lazyView(() => import('./pages4'), 'ColdChainView');
const InnovationLabView = lazyView(() => import('./pages6'), 'InnovationLabView');
const YourDataView = lazyView(() => import('./yourdata'), 'YourDataView');
const MigrationView = lazyView(() => import('./migrationview'), 'MigrationView');
const WarRoomView = lazyView(() => import('./warroom'), 'WarRoomView');

const FAV_KEY = 'orbit-scm-favourites';
const RECENT_KEY = 'orbit-scm-recents';
const ROLE_KEY = 'orbit-scm-role';

function loadList<T>(key: string): T[] {
  try { const v = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
}

/* ---- Hash routing: #/<view> and #/lab/<tool-id> ---- */
function parseHash(): { view: View; labSeed?: string } {
  const parts = window.location.hash.replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean);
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

const PALETTE_ACTIONS: { id: string; label: string; desc: string }[] = [
  { id: 'template-pharma', label: 'Apply Pharma workspace template', desc: 'Cold chain pins, KPIs, EUR' },
  { id: 'template-automotive', label: 'Apply Automotive workspace template', desc: 'JIT/JIS pins, KPIs, EUR' },
  { id: 'template-retail', label: 'Apply Retail workspace template', desc: 'Availability pins, KPIs, USD' },
  { id: 'template-fnb', label: 'Apply F&B workspace template', desc: 'Shelf-life pins, KPIs, GBP' },
  { id: 'template-logistics', label: 'Apply Logistics workspace template', desc: '3PL pins, KPIs, USD' },
  { id: 'toggle-dark', label: 'Toggle dark mode', desc: 'Light / dark theme' },
  { id: 'toggle-density', label: 'Toggle compact density', desc: 'Comfortable / compact spacing' },
  { id: 'print-dossier', label: 'Print / PDF dossier', desc: 'Workspace summary for stakeholders' },
  { id: 'share-workspace', label: 'Copy share link for this workspace', desc: 'Template, pins, vertical, currency' },
  { id: 'save-view', label: 'Save current view', desc: 'Bookmark module + workspace setup' },
  { id: 'shortcuts', label: 'Keyboard shortcuts', desc: 'Press ? anywhere' },
];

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
  // Adjustable sidebar: drag the right edge (180-340px), collapse to an
  // icon rail (68px), width + collapsed state persist per user.
  const [navWidth, setNavWidth] = useState<number>(() => {
    const v = Number(localStorage.getItem('orbit-scm-nav-width'));
    return v >= 180 && v <= 340 ? v : 224;
  });
  const [navRail, setNavRail] = useState<boolean>(() => localStorage.getItem('orbit-scm-nav-rail') === '1');
  const navDrag = useRef<{ startX: number; startW: number } | null>(null);
  const setRail = (r: boolean) => { setNavRail(r); try { localStorage.setItem('orbit-scm-nav-rail', r ? '1' : '0'); } catch { /* noop */ } };
  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (!navDrag.current) return;
      const w = Math.min(340, Math.max(180, navDrag.current.startW + e.clientX - navDrag.current.startX));
      setNavWidth(w);
    };
    const up = () => {
      if (!navDrag.current) return;
      navDrag.current = null;
      document.body.style.cursor = ''; document.body.style.userSelect = '';
      setNavWidth((w) => { try { localStorage.setItem('orbit-scm-nav-width', String(w)); } catch { /* noop */ } return w; });
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
  }, []);
  const [aiStatus, setAiStatus] = useState<AiStatus>({ state: 'loading', providers: [] });
  const [collapsed, setCollapsed] = useState<Group[]>([]);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [pilotMode, setPilotModeState] = useState<PilotMode>(() => (localStorage.getItem('orbit-scm-pilot-mode') as PilotMode) || 'sample');
  const [vertical, setVerticalState] = useState<Vertical>(() => (localStorage.getItem('orbit-scm-vertical') as Vertical) || 'general');
  const [walkOpen, setWalkOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [viewsOpen, setViewsOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [density, setDensityState] = useState<'comfortable' | 'compact'>(
    () => (localStorage.getItem('orbit-scm-density') === 'compact' ? 'compact' : 'comfortable'));
  const [theme, setThemeState] = useState<'light' | 'dark'>(
    () => (localStorage.getItem('orbit-scm-theme') === 'dark' ? 'dark' : 'light'));
  const [activeTemplate, setActiveTemplate] = useState<string | null>(
    () => localStorage.getItem(ACTIVE_TEMPLATE_KEY));
  const [savedViews, setSavedViews] = useState<SavedView[]>(
    () => parseSavedViews(localStorage.getItem(SAVED_VIEWS_KEY)));
  const setDensity = (d: 'comfortable' | 'compact') => { setDensityState(d); try { localStorage.setItem('orbit-scm-density', d); } catch { /* noop */ } };
  const setTheme = (t: 'light' | 'dark') => { setThemeState(t); try { localStorage.setItem('orbit-scm-theme', t); } catch { /* noop */ } };
  const showToast = (msg: string) => { setToast(msg); window.setTimeout(() => setToast(''), 3200); };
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

  const goRef = useRef<(v: View, s?: string) => void>(() => {});
  const viewRef = useRef<View>(view);
  viewRef.current = view;
  useEffect(() => {
    let gPendingUntil = 0;
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((o) => !o);
        setQuery('');
        setHighlight(0);
        return;
      }
      if (e.key === 'Escape') { setPaletteOpen(false); setDrawerOpen(false); setHelpOpen(false); setViewsOpen(false); return; }
      const target = e.target as HTMLElement | null;
      const typing = !!target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);
      if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === '?') { e.preventDefault(); setHelpOpen(true); return; }
      if (e.key === '[' || e.key === ']') {
        const idx = MODULES.findIndex((m) => m.id === viewRef.current);
        const next = MODULES[(idx + (e.key === ']' ? 1 : MODULES.length - 1)) % MODULES.length];
        goRef.current(next.id);
        return;
      }
      if (Date.now() < gPendingUntil && GO_KEYS[e.key.toLowerCase()]) {
        gPendingUntil = 0;
        goRef.current(GO_KEYS[e.key.toLowerCase()] as View);
        return;
      }
      if (e.key.toLowerCase() === 'g') gPendingUntil = Date.now() + 900;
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

  // Shared workspace link (#/view?share=CODE): apply template/vertical/
  // pins/currency/density/theme encoded by the sender, once on load.
  const shareApplied = useRef(false);
  useEffect(() => {
    if (shareApplied.current) return;
    shareApplied.current = true;
    const code = new URLSearchParams(window.location.hash.split('?')[1] || '').get('share');
    if (!code) return;
    const payload = decodeShare<{ templateId?: string; vertical?: Vertical; pins?: string[]; currency?: Profile['currency']; density?: string; theme?: string }>(code);
    if (!payload) return;
    if (payload.templateId && templateById(payload.templateId)) {
      applyTemplate(templateById(payload.templateId)!, false);
    } else {
      if (payload.vertical && VERTICAL_DATA[payload.vertical]) setVertical(payload.vertical);
      if (Array.isArray(payload.pins)) {
        const pins = payload.pins.filter((id) => MODULES.some((m) => m.id === id)).slice(0, 8) as View[];
        setFavourites(pins);
        try { localStorage.setItem(FAV_KEY, JSON.stringify(pins)); } catch { /* noop */ }
      }
      if (payload.currency) updateProfile({ ...loadProfile('', 'Manager'), currency: payload.currency });
    }
    if (payload.density === 'compact' || payload.density === 'comfortable') setDensity(payload.density);
    if (payload.theme === 'dark' || payload.theme === 'light') setTheme(payload.theme);
    showToast('Shared workspace applied');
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
    const actions = PALETTE_ACTIONS
      .filter((a) => q && `${a.label} ${a.desc} action`.toLowerCase().includes(q))
      .map((a) => ({ key: `action-${a.id}`, view: 'home' as View, seed: undefined as string | undefined, label: a.label, desc: a.desc, group: 'Action', icon: Zap, actionId: a.id as string | undefined }));
    const math = quickMath(query);
    const mathRow = math ? [{
      key: 'quick-math', view: 'home' as View, seed: undefined as string | undefined,
      label: `${math.expr} = ${math.formatted}`, desc: 'Quick math — Enter copies the result',
      group: 'Calculator', icon: Calculator, actionId: `math:${math.formatted}` as string | undefined,
    }] : [];
    if (!q) {
      // Empty query: pinned first, then recent, then the rest — search
      // opens on *your* tools, not the full directory.
      const rank = (id: string) => {
        const f = favourites.indexOf(id as View);
        if (f >= 0) return f;
        const r = recents.indexOf(id as View);
        return r >= 0 ? 100 + r : 200;
      };
      return [...mods].sort((a, b) => rank(a.key) - rank(b.key)).slice(0, 9)
        .map((m) => ({ ...m, actionId: undefined as string | undefined }));
    }
    return [...mathRow, ...actions, ...mods.map((m) => ({ ...m, actionId: undefined as string | undefined })),
      ...lab.map((m) => ({ ...m, actionId: undefined as string | undefined }))].slice(0, 10);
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

  goRef.current = go;

  function applyTemplate(t: WorkspaceTemplate, navigate = true) {
    setVertical(t.vertical);
    const pins = t.pins.filter((id) => MODULES.some((m) => m.id === id)).slice(0, 8) as View[];
    setFavourites(pins);
    try {
      localStorage.setItem(FAV_KEY, JSON.stringify(pins));
      localStorage.setItem(ACTIVE_TEMPLATE_KEY, t.id);
    } catch { /* quota */ }
    setActiveTemplate(t.id);
    updateProfile({ ...profile, role: t.role, industry: t.industry, currency: t.currency });
    showToast(`${t.label} workspace applied — pins, KPIs, ${t.currency}`);
    if (navigate) go(t.landing as View);
  }

  function persistViews(next: SavedView[]) {
    setSavedViews(next);
    try { localStorage.setItem(SAVED_VIEWS_KEY, JSON.stringify(next)); } catch { /* quota */ }
  }
  function saveCurrentView() {
    const name = window.prompt('Name this saved view', `${current.label} · ${templateById(activeTemplate || '')?.label ?? VERTICALS.find((v) => v.id === vertical)?.label ?? ''}`.trim());
    if (!name) return;
    persistViews([makeSavedView({
      name, view, vertical, templateId: activeTemplate, pins: favourites,
      currency: profile.currency, density, theme,
    }), ...savedViews].slice(0, 24));
    showToast(`Saved view “${name}”`);
  }
  function applySavedView(sv: SavedView) {
    if (sv.templateId && templateById(sv.templateId)) applyTemplate(templateById(sv.templateId)!, false);
    else {
      setVertical(sv.vertical);
      const pins = sv.pins.filter((id) => MODULES.some((m) => m.id === id)).slice(0, 8) as View[];
      setFavourites(pins);
      try { localStorage.setItem(FAV_KEY, JSON.stringify(pins)); } catch { /* noop */ }
      updateProfile({ ...profile, currency: sv.currency });
    }
    setDensity(sv.density === 'compact' ? 'compact' : 'comfortable');
    setTheme(sv.theme === 'dark' ? 'dark' : 'light');
    setViewsOpen(false);
    go((MODULES.some((m) => m.id === sv.view) ? sv.view : 'home') as View);
    showToast(`View “${sv.name}” applied`);
  }

  async function copyText(text: string, msg: string) {
    try { await navigator.clipboard.writeText(text); showToast(msg); }
    catch { window.prompt('Copy this:', text); }
  }
  function shareWorkspace() {
    const code = encodeShare({
      templateId: activeTemplate, vertical, pins: favourites,
      currency: profile.currency, density, theme,
    });
    const url = `${window.location.origin}${window.location.pathname}#/${view}?share=${code}`;
    void copyText(url, 'Share link copied — opens this exact workspace');
  }
  function dossierText(): string {
    let migrationNote: string | null = null;
    try {
      const raw = localStorage.getItem(MIGRATED_KEY);
      if (raw) {
        const m = JSON.parse(raw) as MigratedPayload;
        migrationNote = `${m.rows} SKU rows imported from ${SOURCE_LABELS[m.source] ?? m.source} (${m.fileName}) via Migration Wizard; analysis in Your Data.`;
      }
    } catch { /* noop */ }
    return buildDossier({
      generatedAt: new Date().toLocaleString(),
      user: profile.displayName || user?.name || 'Operator',
      moduleLabel: current.label,
      verticalLabel: VERTICALS.find((v) => v.id === vertical)?.label ?? vertical,
      templateLabel: templateById(activeTemplate || '')?.label ?? null,
      currency: profile.currency,
      kpis: VERTICAL_DATA[vertical].kpis.map((k) => ({ label: k.label, value: k.value, delta: k.delta })),
      pins: favourites.map((id) => moduleById(id).label),
      recents: recents.map((id) => moduleById(id).label),
      migrationNote,
    });
  }
  function runPaletteAction(actionId: string) {
    setPaletteOpen(false);
    if (actionId.startsWith('math:')) { void copyText(actionId.slice(5), `Copied ${actionId.slice(5)}`); return; }
    if (actionId.startsWith('template-')) {
      const t = templateById(actionId.slice('template-'.length));
      if (t) applyTemplate(t);
      return;
    }
    if (actionId === 'toggle-dark') setTheme(theme === 'dark' ? 'light' : 'dark');
    else if (actionId === 'toggle-density') setDensity(density === 'compact' ? 'comfortable' : 'compact');
    else if (actionId === 'print-dossier') window.setTimeout(() => window.print(), 60);
    else if (actionId === 'share-workspace') shareWorkspace();
    else if (actionId === 'save-view') saveCurrentView();
    else if (actionId === 'shortcuts') setHelpOpen(true);
  }

  const current = moduleById(view);
  const aiLabel = aiStatus.state === 'ready'
    ? `AI ready · ${aiStatus.providers.join(', ')}`
    : aiStatus.state === 'loading' ? 'Checking AI…' : 'AI not configured';

  return (
    <div className={`relative flex h-screen overflow-hidden ${theme === 'dark' ? 'orbit-dark' : 'orbit-light'} ${density === 'compact' ? 'orbit-compact' : ''}`}>
      {drawerOpen && (
        <button aria-label="Close navigation" onClick={() => setDrawerOpen(false)}
          className="fixed inset-0 z-30 bg-teal-deep/60 backdrop-blur-sm md:hidden" />
      )}
      <aside style={{ ['--nav-w' as string]: `${navRail ? 68 : navWidth}px` }}
        className={`orbit-nav fixed inset-y-0 left-0 z-40 flex w-72 max-w-[85vw] shrink-0 flex-col overflow-hidden border-r border-white/10 bg-teal-deep text-cream shadow-lift transition-transform duration-300 md:static md:z-auto md:w-[var(--nav-w)] md:max-w-none md:translate-x-0 md:shadow-none ${drawerOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <button onClick={() => setDrawerOpen(false)} aria-label="Close navigation"
          className="absolute right-4 top-6 z-10 rounded-xl p-2 text-cream/70 transition hover:bg-white/10 hover:text-cream md:hidden">
          <X size={19} />
        </button>
        <button onClick={() => go('home')} title="ORBIT SCM — Command Center" className="nav-brand relative flex items-center gap-3 px-5 pb-2 pt-6 text-left">
          <LogoMark size={46} />
          <span>
            <span className="nav-label block font-display text-[1.35rem] font-bold leading-none tracking-wide">ORBIT SCM</span>
            <span className="nav-label mt-1 block whitespace-nowrap text-[9px] font-bold uppercase tracking-[0.14em] text-cream/55">SCM Operating System</span>
          </span>
        </button>

        <button onClick={() => { setPaletteOpen(true); setQuery(''); }}
          title="Search modules & tools (Ctrl+K)" className="nav-search relative mx-3 mt-4 flex items-center gap-2.5 rounded-xl border border-white/20 bg-white/10 px-4 py-3.5 text-sm font-semibold text-cream/70 shadow-inner transition hover:border-accent-soft/60 hover:bg-white/15 hover:text-cream">
          <Search size={17} className="shrink-0 text-accent-soft" /> <span className="nav-label truncate whitespace-nowrap text-left">Search…</span>
          <span className="nav-label ml-auto shrink-0 whitespace-nowrap rounded-md border border-white/20 px-1.5 py-0.5 text-[10px] font-extrabold text-cream/60">Ctrl K</span>
        </button>

        <nav className="relative mt-2 flex-1 overflow-y-auto overflow-x-hidden px-3 pb-4" aria-label="Modules">
          {(favourites.length > 0 || recents.length > 0) && (
            <div className="mt-3 space-y-4 border-b border-white/10 pb-4">
              {favourites.length > 0 && (
                <div>
                  <div className="nav-label flex items-center gap-1.5 px-3 pb-1.5 text-[11px] font-extrabold uppercase tracking-[0.2em] text-cream/45"><Pin size={11} /> Pinned</div>
                  {favourites.map((id) => { const m = moduleById(id); return (
                    <button key={id} onClick={() => go(id)}
                      className={`mb-0.5 flex w-full items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-bold transition ${view === id ? 'bg-white/12 text-white' : 'text-cream/85 hover:bg-white/10 hover:text-cream'}`}>
                      <m.icon size={16} className="shrink-0 text-accent-soft" /><span className="nav-label flex-1 truncate text-left">{m.label}</span>
                    </button>); })}
                </div>
              )}
              {recents.length > 0 && (
                <div>
                  <div className="nav-label flex items-center gap-1.5 px-3 pb-1.5 text-[11px] font-extrabold uppercase tracking-[0.2em] text-cream/45"><Clock3 size={11} /> Recent</div>
                  {recents.slice(0, 4).map((id) => { const m = moduleById(id); return (
                    <button key={id} onClick={() => go(id)}
                      className={`mb-0.5 flex w-full items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${view === id ? 'bg-white/12 text-white' : 'text-cream/70 hover:bg-white/10 hover:text-cream'}`}>
                      <m.icon size={16} className="shrink-0" /><span className="nav-label flex-1 truncate text-left">{m.label}</span>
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
                  <span className="nav-label">{group}</span><span className="nav-rail-dot" aria-hidden />
                  <ChevronDown size={14} className={`transition-transform ${isCollapsed ? '-rotate-90' : ''}`} />
                </button>
                {!isCollapsed && MODULES.filter((m) => m.group === group).map((m) => (
                  <button key={m.id} title={`${m.label} — ${m.desc}`} onClick={() => go(m.id)}
                    className={`group relative mb-0.5 flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-bold transition ${view === m.id ? 'bg-white/12 text-white shadow-[inset_2px_0_0_#6E9A94]' : 'text-cream/75 hover:bg-white/10 hover:text-cream'}`}>
                    <m.icon size={17} className="shrink-0" />
                    <span className="nav-label flex-1 truncate text-left">{m.label}</span>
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
            <span className="nav-label min-w-0 flex-1">
              <span className="block truncate text-sm font-extrabold text-cream">{profile.displayName || user.name}</span>
              <span className="block truncate text-[11px] font-semibold text-cream/55">{`${role} workspace · ${profile.currency}`}</span>
            </span>
            <button onClick={logout} title="Sign out" aria-label="Sign out"
              className="rounded-xl p-2 text-cream/60 transition hover:bg-white/10 hover:text-cream">
              <LogOut size={17} />
            </button>
          </div>
        </div>
        <div className="nav-label relative border-t border-white/10 px-5 py-3 text-xs leading-relaxed text-cream/55">
          <div className="flex items-center gap-2 font-bold text-cream/80"><Zap size={14} className="shrink-0 text-amber-soft" /> <span className="truncate" title={aiLabel}>{aiStatus.state === 'ready' ? `AI configured · ${aiStatus.providers.join(', ')}` : aiLabel}</span></div>
          <div className="mt-1 flex items-center gap-2"><Globe2 size={13} className="text-accent-soft" /> Plan · Source · Make · Deliver · Return</div>
        </div>
        <button onClick={() => setRail(!navRail)} aria-label={navRail ? 'Expand navigation' : 'Collapse navigation to icons'}
          title={navRail ? 'Expand navigation' : 'Collapse to icon rail'}
          className="absolute bottom-28 right-2 z-10 hidden rounded-lg p-1.5 text-cream/50 transition hover:bg-white/10 hover:text-cream md:block">
          {navRail ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
        </button>
        {!navRail && (
          <div role="separator" aria-orientation="vertical" aria-label="Drag to resize navigation"
            title="Drag to resize · double-click to collapse"
            onPointerDown={(e) => { navDrag.current = { startX: e.clientX, startW: navWidth }; document.body.style.cursor = 'col-resize'; document.body.style.userSelect = 'none'; }}
            onDoubleClick={() => setRail(true)}
            className="absolute inset-y-0 right-0 z-20 hidden w-1.5 cursor-col-resize touch-none transition hover:bg-accent/60 md:block" />
        )}
      </aside>

      <main className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="glass flex items-center justify-between gap-3 border-b border-white/60 px-4 py-3.5 sm:px-8">
          <div className="flex min-w-0 items-center gap-2 text-sm font-bold text-ink/50">
            <button onClick={() => setDrawerOpen(true)} aria-label="Open navigation" aria-expanded={drawerOpen}
              className="shrink-0 rounded-xl border border-sand bg-white/80 p-2 text-teal transition hover:border-accent md:hidden">
              <Menu size={18} />
            </button>
            <span className="hidden whitespace-nowrap 2xl:inline">ORBIT SCM</span> <ChevronRight size={15} className="hidden shrink-0 md:block" />
            <span className="hidden whitespace-nowrap 2xl:inline">{current.group}</span> <ChevronRight size={15} className="hidden shrink-0 sm:block" />
            <span className="truncate whitespace-nowrap font-extrabold text-teal">{current.label}</span>
            <span className="hidden truncate text-xs font-semibold text-ink/40 2xl:inline" title={current.desc}>— {current.desc}</span>
          </div>
          <button onClick={() => { setPaletteOpen(true); setQuery(''); }}
            className="hidden min-w-56 items-center gap-2.5 whitespace-nowrap rounded-full border border-sand bg-white px-4 py-2.5 text-sm font-semibold text-ink/45 shadow-cozy transition hover:border-accent hover:text-ink/70 xl:flex">
            <Search size={16} className="text-accent" /> Search modules, tools, KPIs…
            <span className="ml-auto rounded-md border border-sand px-1.5 py-0.5 text-[10px] font-extrabold">Ctrl K</span>
          </button>
          <div className="hidden shrink-0 items-center gap-2.5 2xl:flex">
            <VerticalSelect vertical={vertical} setVertical={setVertical} />
            <PilotModeToggle mode={pilotMode} setMode={setPilotMode} go={go} />
          </div>
          <div className="flex shrink-0 items-center gap-2.5 text-xs font-extrabold">
                        <span className="relative hidden md:block">
              <button onClick={() => setViewsOpen((o) => !o)} title="Saved views" aria-label="Saved views" aria-expanded={viewsOpen}
                className="flex items-center gap-1.5 rounded-full border border-sand bg-white px-3 py-2 text-teal transition hover:border-accent hover:text-accent">
                <Bookmark size={14} /> <span className="hidden xl:inline">Views{savedViews.length ? ` (${savedViews.length})` : ''}</span>
              </button>
              {viewsOpen && (
                <span className="absolute right-0 top-full z-50 mt-2 block w-72 rounded-2xl border border-sand bg-white p-2 shadow-lift">
                  <button onClick={() => { setViewsOpen(false); saveCurrentView(); }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-bold text-accent-deep transition hover:bg-accent-soft/60">
                    <Plus size={15} /> Save current view
                  </button>
                  {savedViews.length === 0 && <span className="block px-3 py-2 text-xs font-semibold text-ink/45">No saved views yet — save this module + workspace setup.</span>}
                  {savedViews.map((sv) => (
                    <span key={sv.id} className="flex items-center gap-1 rounded-xl px-1 py-0.5 hover:bg-cream">
                      <button onClick={() => applySavedView(sv)} className="min-w-0 flex-1 px-2 py-2 text-left">
                        <span className="block truncate text-sm font-bold text-teal">{sv.name}</span>
                        <span className="block truncate text-[11px] font-semibold text-ink/45">{moduleById((MODULES.some((m) => m.id === sv.view) ? sv.view : 'home') as View).label} · {new Date(sv.createdAt).toLocaleDateString()}</span>
                      </button>
                      <button aria-label={`Delete saved view ${sv.name}`} title="Delete"
                        onClick={() => persistViews(savedViews.filter((x) => x.id !== sv.id))}
                        className="rounded-lg p-1.5 text-ink/35 transition hover:bg-white hover:text-clay"><Trash2 size={14} /></button>
                    </span>
                  ))}
                </span>
              )}
            </span>
            <button onClick={shareWorkspace} title="Copy share link for this workspace" aria-label="Share workspace"
              className="hidden items-center gap-1.5 rounded-full border border-sand bg-white px-3 py-2 text-teal transition hover:border-accent hover:text-accent md:flex">
              <Share2 size={14} /> <span className="hidden xl:inline">Share</span>
            </button>
            <button onClick={() => window.print()} title="Print / save PDF dossier" aria-label="Print dossier"
              className="hidden items-center gap-1.5 rounded-full border border-sand bg-white px-3 py-2 text-teal transition hover:border-accent hover:text-accent md:flex">
              <Printer size={14} /> <span className="hidden xl:inline">Dossier</span>
            </button>
            <button onClick={() => setDensity(density === 'compact' ? 'comfortable' : 'compact')}
              title={`Density: ${density} — click for ${density === 'compact' ? 'comfortable' : 'compact'}`} aria-label="Toggle density"
              className={`hidden rounded-full border px-3 py-2 transition md:flex ${density === 'compact' ? 'border-accent bg-accent-soft text-accent-deep' : 'border-sand bg-white text-teal hover:border-accent hover:text-accent'}`}>
              <Rows3 size={14} />
            </button>
            <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              title={`Theme: ${theme} — click for ${theme === 'dark' ? 'light' : 'dark'}`} aria-label="Toggle dark mode"
              className="hidden rounded-full border border-sand bg-white px-3 py-2 text-teal transition hover:border-accent hover:text-accent md:flex">
              {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
            </button>
            <button onClick={() => setHelpOpen(true)} title="Keyboard shortcuts (?)" aria-label="Keyboard shortcuts"
              className="hidden rounded-full border border-sand bg-white px-3 py-2 text-teal transition hover:border-accent hover:text-accent lg:flex">
              <Keyboard size={14} />
            </button>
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
            <span className="hidden items-center gap-1.5 whitespace-nowrap rounded-full border border-sand bg-white px-3.5 py-1.5 text-teal 2xl:flex"><Calculator size={13} /> 28 modules + 50 concept tools</span>
          </div>
        </header>

        <div className="min-h-0 flex-1">
          <ErrorBoundary key={view}>
          <Suspense fallback={<div className="space-y-4 p-8" aria-label="Loading module"><Skeleton className="h-10 w-64" /><Skeleton className="h-40" /><Skeleton className="h-40" /></div>}>
          {view === 'home' && <OrbitHome go={go} profile={profile} updateProfile={updateProfile} favourites={favourites} toggleFavourite={toggleFavourite} recents={recents} pilotMode={pilotMode} setPilotMode={setPilotMode} vertical={vertical} setVertical={setVertical} openWalkthrough={() => setWalkOpen(true)} activeTemplate={activeTemplate} applyTemplate={applyTemplate} templateKpiOrder={templateById(activeTemplate || '')?.kpiOrder ?? null} />}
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
          {view === 'migration' && <MigrationView go={go} />}
          </Suspense>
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
                  if (e.key === 'Enter' && results[highlight]) { const r = results[highlight]; if (r.actionId) runPaletteAction(r.actionId); else go(r.view, r.seed); }
                }}
                placeholder="Jump to a module, run an action, or type maths — 48200*38.4, eoq(12000,50,4)…"
                className="w-full bg-transparent text-[15px] font-semibold text-ink outline-none placeholder:text-ink/35" />
              <button onClick={() => setPaletteOpen(false)} aria-label="Close" className="rounded-full p-1.5 text-ink/40 transition hover:bg-cream hover:text-teal"><X size={17} /></button>
            </div>
            <div className="max-h-[52vh] overflow-y-auto p-2.5">
              {results.length === 0 && <p className="px-4 py-6 text-center text-sm font-semibold text-ink/45">No module matches “{query}” — try a KPI or tool name.</p>}
              {results.map((m, i) => (
                <button key={m.key} onClick={() => (m.actionId ? runPaletteAction(m.actionId) : go(m.view, m.seed))} onMouseEnter={() => setHighlight(i)}
                  className={`flex w-full items-center gap-3.5 rounded-2xl px-4 py-3 text-left transition ${i === highlight ? 'bg-accent-soft/70' : ''}`}>
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${i === highlight ? 'bg-accent text-white' : 'bg-cream text-teal'}`}><m.icon size={19} /></span>
                  <span className="nav-label min-w-0 flex-1">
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
            <div className="border-t border-sand bg-cream/70 px-6 py-2.5 text-[11px] font-bold text-ink/45">↑↓ navigate · Enter open/copy · Esc close · Ctrl+K anywhere · ? shortcuts · try “dark”, “template”, “dossier”</div>
          </div>
        </div>
      )}
      {helpOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-teal-deep/60 px-4 pt-[8vh] backdrop-blur-sm" onClick={() => setHelpOpen(false)}>
          <div className="rise w-full max-w-lg rounded-[1.75rem] bg-white p-6 shadow-lift" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Keyboard shortcuts">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-display text-xl font-bold text-teal"><Keyboard size={20} className="text-accent" /> Keyboard shortcuts</h3>
              <button onClick={() => setHelpOpen(false)} aria-label="Close shortcuts" className="rounded-full p-1.5 text-ink/40 transition hover:bg-cream hover:text-teal"><X size={17} /></button>
            </div>
            <ul className="mt-4 space-y-2.5">
              {SHORTCUTS.map((sc) => (
                <li key={sc.keys} className="flex items-start gap-3 text-sm">
                  <kbd className="shrink-0 rounded-lg border border-sand bg-cream px-2.5 py-1 font-mono text-xs font-extrabold text-teal">{sc.keys}</kbd>
                  <span className="font-semibold leading-relaxed text-ink/65">{sc.action}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 flex items-center gap-2 text-xs font-semibold text-ink/45"><Copy size={13} /> Palette maths: 12.5k*3, 0.95*48200, cover(640,18) days, dio(4200000,38000000).</p>
          </div>
        </div>
      )}
      {toast && (
        <div role="status" className="rise fixed bottom-6 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-2 rounded-full bg-teal-deep px-5 py-3 text-sm font-bold text-cream shadow-lift">
          <Check size={16} className="text-accent-soft" /> {toast}
        </div>
      )}
      {/* Print-only dossier: Ctrl+P / Dossier button → clean PDF */}
      <div className="print-dossier" aria-hidden>
        <pre>{dossierText()}</pre>
      </div>
    </div>
  );
}

