import { AlertTriangle, ChevronRight, Clock3, Globe2, Pin, PinOff, Radar, ShieldCheck, Sparkles, TrendingDown, TrendingUp, Zap } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AnimatedValue, Card, SampleNote } from './ui';
import { EXCEPTIONS, FORECAST, TICKER } from './demo';
import { GROUPS, MODULES, View, moduleById } from './modules';

export type Role = 'Analyst' | 'Manager' | 'Director';

const KPIS = [
  { label: 'OTIF', value: '94.2%', delta: '+1.3 pts', up: true, spark: [91, 92, 90.5, 92.8, 93.4, 94.2] },
  { label: 'Fill rate', value: '97.1%', delta: '+0.4 pts', up: true, spark: [96.2, 96.5, 96.1, 96.8, 97, 97.1] },
  { label: 'DIO', value: '48 days', delta: '−4 days', up: true, spark: [56, 54, 53, 51, 50, 48] },
  { label: 'Forecast MAPE', value: '18.6%', delta: '−2.1 pts', up: true, spark: [24, 22.5, 21.8, 20.4, 19.5, 18.6] },
  { label: 'Freight / unit', value: '$3.84', delta: '+2.0%', up: false, spark: [3.62, 3.66, 3.71, 3.75, 3.8, 3.84] },
  { label: 'CO₂ / shipment', value: '412 kg', delta: '−6.2%', up: true, spark: [462, 455, 448, 436, 424, 412] },
];

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? 'Burning the midnight oil' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : h < 22 ? 'Good evening' : 'Good night';
}

export function OrbitHome({ go, userName, role, setRole, favourites, toggleFavourite, recents }: {
  go: (v: View, seed?: string) => void;
  userName: string;
  role: Role;
  setRole: (r: Role) => void;
  favourites: View[];
  toggleFavourite: (v: View) => void;
  recents: View[];
}) {
  const first = userName.split(' ')[0];
  const focus: Record<Role, string> = {
    Analyst: 'Your analytical cockpit: forecast quality, inventory maths and KPI depth first.',
    Manager: 'Your operational cockpit: exceptions, service and team throughput first.',
    Director: 'Your strategic cockpit: cash, risk and network bets first.',
  };

  const kpiStrip = (
    <div key="kpi">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {KPIS.map((k) => (
          <div key={k.label} className="glass hover-lift rise rounded-3xl p-4 shadow-cozy">
            <div className="text-[11px] font-extrabold uppercase tracking-wide text-ink/45">{k.label}</div>
            <div className="mt-0.5 font-display text-[1.7rem] font-bold leading-none text-teal"><AnimatedValue value={k.value} /></div>
            <div className={`flex items-center gap-1 text-xs font-extrabold ${k.up ? 'text-emerald-600' : 'text-clay'}`}>
              {k.up ? <TrendingUp size={13} /> : <TrendingDown size={13} />}{k.delta}
            </div>
            <div className="mt-1 h-9">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={k.spark.map((v, i) => ({ i, v }))}>
                  <Line type="monotone" dataKey="v" stroke="#7C5CFF" strokeWidth={2.5} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        ))}
      </div>
      <SampleNote text="Command Center KPIs and trade pulse shown with sample data — connect your ERP/TMS for live values." />
    </div>
  );

  const forecastCard = (
    <Card key="forecast">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-lg font-bold text-teal">Demand outlook</h3>
        <button onClick={() => go('demand')} className="flex items-center gap-1 text-sm font-extrabold text-aurora-violet">Demand Planning <ChevronRight size={15} /></button>
      </div>
      <ResponsiveContainer width="100%" height={230}>
        <AreaChart data={FORECAST}>
          <CartesianGrid stroke="#E3EAF5" />
          <XAxis dataKey="month" tick={{ fontSize: 12 }} />
          <YAxis tick={{ fontSize: 12 }} />
          <Tooltip />
          <Legend />
          <Area type="monotone" dataKey="actual" stroke="#101E42" fill="#101E42" fillOpacity={0.10} strokeWidth={2.5} name="Actual (k units)" connectNulls />
          <Area type="monotone" dataKey="forecast" stroke="#7C5CFF" fill="#7C5CFF" fillOpacity={0.16} strokeWidth={2.5} name="Forecast" />
        </AreaChart>
      </ResponsiveContainer>
    </Card>
  );

  const exceptionCard = (
    <Card key="exceptions">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-lg font-bold text-teal">Exception queue</h3>
        <button onClick={() => go('control')} className="flex items-center gap-1 text-sm font-extrabold text-aurora-violet">Control Tower <ChevronRight size={15} /></button>
      </div>
      <div className="mt-4 space-y-3">
        {EXCEPTIONS.slice(0, 4).map((e) => (
          <div key={e.id} className="flex gap-3 rounded-2xl bg-cream px-4 py-3">
            <AlertTriangle size={18} className={e.severity === 'High' ? 'shrink-0 text-clay' : 'shrink-0 text-amber'} />
            <div>
              <div className="text-sm font-bold text-teal">{e.title}</div>
              <div className="text-xs leading-relaxed text-ink/55">{e.detail}</div>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );

  const strategicCard = (
    <Card key="strategic" className="bg-aurora-soft">
      <h3 className="font-display text-lg font-bold text-teal">Board lens</h3>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {[
          { label: 'Cash-to-cash', value: '33 days', go: 'finance' as View },
          { label: 'Spend at elevated risk', value: '$29M', go: 'risk' as View },
          { label: 'Scope 3 footprint', value: '2,554 t', go: 'sustainability' as View },
        ].map((s) => (
          <button key={s.label} onClick={() => go(s.go)} className="glass hover-lift rounded-2xl p-4 text-left">
            <div className="text-[11px] font-extrabold uppercase tracking-wide text-ink/45">{s.label}</div>
            <div className="mt-1 font-display text-2xl font-bold text-teal">{s.value}</div>
            <div className="mt-1 flex items-center gap-1 text-xs font-extrabold text-aurora-violet">Open module <ChevronRight size={13} /></div>
          </button>
        ))}
      </div>
      <p className="mt-4 text-sm leading-relaxed text-ink/65">Sample board metrics — the modules behind them are fully interactive.</p>
    </Card>
  );

  const personalRow = (favourites.length > 0 || recents.length > 0) && (
    <div key="personal" className="grid gap-6 lg:grid-cols-2">
      <Card>
        <h3 className="flex items-center gap-2 font-display text-lg font-bold text-teal"><Pin size={17} className="text-aurora-violet" /> Your pinned tools</h3>
        {favourites.length === 0
          ? <p className="mt-3 text-sm text-ink/55">Pin any module below and it lives here — your cockpit, your layout.</p>
          : <div className="mt-4 flex flex-wrap gap-2">{favourites.map((id) => { const m = moduleById(id); return (
              <button key={id} onClick={() => go(id)} className="flex items-center gap-2 rounded-full bg-aurora px-4 py-2 text-sm font-extrabold text-white shadow-glow transition hover:opacity-90">
                <m.icon size={15} /> {m.label}
              </button>); })}</div>}
      </Card>
      <Card>
        <h3 className="flex items-center gap-2 font-display text-lg font-bold text-teal"><Clock3 size={17} className="text-aurora-teal" /> Jump back in</h3>
        {recents.length === 0
          ? <p className="mt-3 text-sm text-ink/55">Recently opened modules will appear here for one-tap return.</p>
          : <div className="mt-4 flex flex-wrap gap-2">{recents.map((id) => { const m = moduleById(id); return (
              <button key={id} onClick={() => go(id)} className="flex items-center gap-2 rounded-full border border-sand bg-white px-4 py-2 text-sm font-extrabold text-teal transition hover:border-aurora-violet">
                <m.icon size={15} /> {m.label}
              </button>); })}</div>}
      </Card>
    </div>
  );

  const widgets: Record<Role, JSX.Element[]> = {
    Analyst: [kpiStrip, <div key="row" className="grid gap-6 lg:grid-cols-5"><div className="lg:col-span-3">{forecastCard}</div><div className="lg:col-span-2">{exceptionCard}</div></div>],
    Manager: [<div key="row" className="grid gap-6 lg:grid-cols-5"><div className="lg:col-span-2">{exceptionCard}</div><div className="lg:col-span-3">{forecastCard}</div></div>, kpiStrip],
    Director: [strategicCard, kpiStrip, <div key="row" className="grid gap-6 lg:grid-cols-5"><div className="lg:col-span-3">{forecastCard}</div><div className="lg:col-span-2">{exceptionCard}</div></div>],
  };

  return (
    <div className="h-full overflow-y-auto">
      <div className="overflow-hidden border-b border-teal-deep bg-teal-deep py-2 text-cream">
        <div className="ticker-track flex w-max gap-10 whitespace-nowrap px-4 text-xs font-bold">
          {[...TICKER, ...TICKER].map((t, i) => (
            <span key={i} className="flex items-center gap-2"><Globe2 size={13} className="text-aurora-teal" />{t}</span>
          ))}
        </div>
      </div>

      <div className="px-4 py-6 sm:px-8 sm:py-8">
        <div className="mx-auto max-w-6xl">
          <div className="rise gold-ring relative overflow-hidden rounded-[2.25rem] bg-teal-deep px-6 py-12 shadow-lift sm:px-12 sm:py-16">
            <div className="hero-grid pointer-events-none absolute inset-0" />
            <div className="aurora-orb absolute -right-20 -top-24 h-80 w-80 rounded-full bg-aurora-violet/40 blur-3xl" />
            <div className="aurora-orb absolute -bottom-28 right-44 h-72 w-72 rounded-full bg-aurora-teal/30 blur-3xl" style={{ animationDelay: '-6s' }} />
            <div className="aurora-orb absolute left-1/3 top-0 h-44 w-44 rounded-full bg-amber/25 blur-3xl" style={{ animationDelay: '-11s' }} />
            <svg aria-hidden className="pointer-events-none absolute -right-16 top-1/2 hidden -translate-y-1/2 opacity-25 lg:block" width="460" height="460" viewBox="0 0 460 460" fill="none">
              <circle cx="230" cy="230" r="54" stroke="url(#hg)" strokeWidth="1.5" />
              <ellipse cx="230" cy="230" rx="190" ry="78" stroke="url(#hg)" strokeWidth="1.5" transform="rotate(-24 230 230)" />
              <ellipse cx="230" cy="230" rx="190" ry="78" stroke="rgba(255,255,255,.5)" strokeWidth="1" transform="rotate(38 230 230)" />
              <circle cx="392" cy="148" r="7" fill="#F5A524" />
              <circle cx="96" cy="330" r="5" fill="#14D3C5" />
              <defs><linearGradient id="hg" x1="0" y1="0" x2="460" y2="460"><stop stopColor="#14D3C5" /><stop offset=".55" stopColor="#7C5CFF" /><stop offset="1" stopColor="#F5A524" /></linearGradient></defs>
            </svg>
            <div className="relative">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.25em] text-aurora-teal">
                  <span className="pulse-dot h-2 w-2 rounded-full bg-emerald-400" /> ORBIT SCM · The Supply Chain Operating System
                </div>
                <div className="flex items-center gap-1.5 rounded-full border border-white/20 bg-white/5 p-1.5">
                  {(['Analyst', 'Manager', 'Director'] as Role[]).map((r) => (
                    <button key={r} onClick={() => setRole(r)}
                      className={`rounded-full px-4 py-1.5 text-xs font-extrabold transition ${role === r ? 'bg-aurora text-white shadow-glow' : 'text-cream/70 hover:text-cream'}`}>{r}</button>
                  ))}
                </div>
              </div>
              <h1 className="mt-5 max-w-3xl font-display text-5xl font-bold leading-[1.02] text-cream sm:text-6xl">
                {greeting()}, <span className="aurora-text">{first}</span>.
              </h1>
              <p className="mt-4 max-w-2xl text-lg leading-relaxed text-cream/80 sm:text-xl">
                {focus[role]} Plan, source, make, deliver, return — every discipline in one orbit.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <button onClick={() => go('copilot')} className="flex items-center gap-2 rounded-full bg-aurora px-6 py-3 font-extrabold text-white shadow-glow transition hover:opacity-90">
                  <Sparkles size={18} /> Ask the Copilot
                </button>
                <button onClick={() => go('control')} className="flex items-center gap-2 rounded-full border border-cream/40 px-6 py-3 font-extrabold text-cream transition hover:bg-cream/10">
                  <Radar size={18} /> Open Control Tower
                </button>
              </div>
              <div className="mt-7 flex flex-wrap gap-2.5 text-xs font-extrabold">
                <span className="flex items-center gap-1.5 rounded-full bg-cream/10 px-3.5 py-1.5 text-cream"><Zap size={13} className="text-amber" /> Multi-engine AI, auto-failover</span>
                <span className="flex items-center gap-1.5 rounded-full bg-cream/10 px-3.5 py-1.5 text-cream"><ShieldCheck size={13} className="text-aurora-teal" /> 25 modules + 50 lab tools · always on</span>
                <span className="flex items-center gap-1.5 rounded-full bg-cream/10 px-3.5 py-1.5 text-cream"><Globe2 size={13} className="text-aurora-violet" /> Press Ctrl+K — jump anywhere</span>
              </div>
            </div>
          </div>

          <div className="mt-8 space-y-6">
            {personalRow}
            {widgets[role]}
          </div>

          {GROUPS.filter((g) => g !== 'Command').map((group) => (
            <div key={group} className="mt-10">
              <h2 className="text-xs font-extrabold uppercase tracking-[0.2em] text-aurora-violet">{group}</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {MODULES.filter((m) => m.group === group).map((m) => {
                  const pinned = favourites.includes(m.id);
                  return (
                    <div key={m.id} className="glass hover-lift rise group relative rounded-3xl p-6 shadow-cozy">
                      <button onClick={() => toggleFavourite(m.id)} title={pinned ? 'Unpin' : 'Pin to your cockpit'} aria-label={`${pinned ? 'Unpin' : 'Pin'} ${m.label}`}
                        className={`absolute right-4 top-4 rounded-full p-2 transition ${pinned ? 'bg-aurora text-white' : 'text-ink/30 hover:bg-cream hover:text-aurora-violet'}`}>
                        {pinned ? <Pin size={15} /> : <PinOff size={15} />}
                      </button>
                      <button onClick={() => go(m.id)} className="block w-full text-left">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-aurora-soft text-teal transition group-hover:bg-aurora group-hover:text-white"><m.icon size={24} /></div>
                        <h3 className="mt-4 font-display text-xl font-bold text-teal">{m.label}</h3>
                        <p className="mt-1 text-sm leading-relaxed text-ink/60">{m.desc}</p>
                        <span className="mt-4 flex items-center gap-1 text-sm font-extrabold text-aurora-violet">Open <ChevronRight size={16} className="transition group-hover:translate-x-1" /></span>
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
  );
}
