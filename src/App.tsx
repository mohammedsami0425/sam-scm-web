import { useState } from 'react';
import { Home, ChevronRight, Calculator, Zap, Globe2, LogOut } from 'lucide-react';
import { LoginPage, loadSession, clearSession, SessionUser } from './auth';
import { HomeView, InventoryView, ControlView, MODULES, View } from './pages1';
import { ProcurementView, LogisticsView, WarehouseView } from './pages2';
import { SopView, AnalyticsView, KnowledgeView, CopilotView, CareerView } from './pages3';

const TITLES: Record<View, string> = {
  home: 'Command Center', copilot: 'AI Copilot', inventory: 'Inventory Suite', control: 'Control Tower',
  procurement: 'Procurement Studio', logistics: 'Logistics & Trade', warehouse: 'Warehouse Studio',
  sop: 'S&OP Studio', analytics: 'Analytics & Benchmarks', career: 'Career Studio', knowledge: 'Knowledge Base',
};

export default function App() {
  const [user, setUser] = useState<SessionUser | null>(() => loadSession());
  const [view, setView] = useState<View>('home');
  const [seed, setSeed] = useState<string | undefined>(undefined);

  if (!user) return <LoginPage onLogin={setUser} />;

  function logout() { clearSession(); setUser(null); setView('home'); }

  function go(v: View, s?: string) {
    setSeed(s);
    setView(v);
  }

  return (
    <div className="flex h-screen overflow-hidden">
      <aside className="flex w-72 shrink-0 flex-col bg-teal text-cream">
        <button onClick={() => go('home')} className="flex items-center gap-3 px-6 pb-2 pt-7 text-left">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber font-display text-xl font-bold text-teal-deep">S</span>
          <span>
            <span className="block font-display text-2xl font-bold leading-none">SAM SCM</span>
            <span className="mt-1 block text-[11px] font-bold uppercase tracking-widest text-cream/55">Supply Chain OS</span>
          </span>
        </button>

        <nav className="mt-4 flex-1 overflow-y-auto px-4 pb-4">
          <button onClick={() => go('home')}
            className={`mb-1 flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-sm font-bold transition ${view === 'home' ? 'bg-amber text-teal-deep' : 'text-cream/85 hover:bg-teal-soft'}`}>
            <Home size={18} /> Command Center
          </button>
          {['Intelligence', 'Operations', 'Planning & Growth'].map((section) => (
            <div key={section} className="mt-5">
              <div className="px-4 pb-2 text-[11px] font-extrabold uppercase tracking-[0.18em] text-cream/45">{section}</div>
              {MODULES.filter((m) => m.section === section).map((m) => (
                <button key={m.id} onClick={() => go(m.id)}
                  className={`mb-1 flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-sm font-bold transition ${view === m.id ? 'bg-amber text-teal-deep' : 'text-cream/85 hover:bg-teal-soft'}`}>
                  <m.icon size={18} /> {m.label}
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="border-t border-cream/10 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber font-display text-base font-bold text-teal-deep">
              {user.name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-extrabold text-cream">{user.name}</span>
              <span className="block truncate text-[11px] font-semibold text-cream/55">{user.guest ? 'Guest demo session' : user.email}</span>
            </span>
            <button onClick={logout} title="Sign out" aria-label="Sign out"
              className="rounded-xl p-2 text-cream/60 transition hover:bg-teal-soft hover:text-cream">
              <LogOut size={17} />
            </button>
          </div>
        </div>
        <div className="border-t border-cream/10 px-6 py-4 text-xs leading-relaxed text-cream/55">
          <div className="flex items-center gap-2 font-bold text-cream/80"><Zap size={14} className="text-amber" /> Multi-engine AI · auto-failover</div>
          <div className="mt-1 flex items-center gap-2"><Globe2 size={13} className="text-amber" /> Plan · Source · Move · Store · Deliver</div>
        </div>
      </aside>

      <main className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-sand bg-cream/80 px-8 py-4 backdrop-blur">
          <div className="flex items-center gap-2 text-sm font-bold text-ink/50">
            <span>SAM SCM</span> <ChevronRight size={15} /> <span className="text-teal">{TITLES[view]}</span>
          </div>
          <div className="flex items-center gap-2.5 text-xs font-extrabold">
            <span className="hidden items-center gap-1.5 rounded-full border border-sand bg-white px-3.5 py-1.5 text-teal sm:flex">
              <span className="pulse-dot h-2 w-2 rounded-full bg-emerald-500" /> AI engines ready
            </span>
            <span className="flex items-center gap-1.5 rounded-full bg-amber px-3.5 py-1.5 text-teal-deep"><Calculator size={13} /> Tools always on</span>
          </div>
        </header>

        <div className="min-h-0 flex-1">
          {view === 'home' && <HomeView go={go} />}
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
        </div>
      </main>
    </div>
  );
}
