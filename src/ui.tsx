import { ReactNode, useEffect, useRef, useState } from 'react';

/** Animated KPI counter: parses the first number out of a formatted value
 *  ("$1,234", "94.2%", "48 days") and counts to it, preserving affixes. */
export function AnimatedValue({ value, className = '' }: { value: string; className?: string }) {
  const match = value.match(/-?[\d,]+(?:\.\d+)?/);
  const target = match ? parseFloat(match[0].replace(/,/g, '')) : NaN;
  const decimals = match?.[0].includes('.') ? match[0].split('.')[1].length : 0;
  const [shown, setShown] = useState(0);
  const raf = useRef(0);
  useEffect(() => {
    if (!Number.isFinite(target)) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setShown(target); return; }
    const start = performance.now();
    const duration = 750;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(target * eased);
      if (t < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [target]);
  if (!match || !Number.isFinite(target)) return <span className={className}>{value}</span>;
  const formatted = shown.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  return <span className={className}>{value.slice(0, match.index)}{formatted}{value.slice((match.index ?? 0) + match[0].length)}</span>;
}

export function Skeleton({ className = 'h-24' }: { className?: string }) {
  return <div aria-hidden className={`skeleton ${className}`} />;
}

export function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-3xl border border-dashed border-sand bg-white/60 px-8 py-12 text-center">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-aurora-soft font-display text-2xl font-bold text-teal">◐</div>
      <h3 className="mt-4 font-display text-xl font-bold text-teal">{title}</h3>
      <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-ink/55">{body}</p>
    </div>
  );
}

export function Page({ title, sub, badge, children }: { title: string; sub: string; badge?: string; children: ReactNode }) {
  return (
    <div className="h-full overflow-y-auto px-4 py-6 sm:px-8 sm:py-10">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-3xl font-bold leading-tight text-teal sm:text-4xl">{title}</h2>
            <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-ink/60">{sub}</p>
          </div>
          {badge && <span className="rounded-full border border-amber/40 bg-amber/15 px-4 py-1.5 text-xs font-extrabold uppercase tracking-wider text-teal shadow-cozy">{badge}</span>}
        </div>
        {children}
      </div>
    </div>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`glass hover-lift rounded-3xl p-6 shadow-cozy ${className}`}>{children}</div>;
}

export function NumField({ label, value, set, step = 1, suffix }: { label: string; value: number; set: (n: number) => void; step?: number; suffix?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-extrabold uppercase tracking-wide text-ink/50">{label}</span>
      <div className="flex items-center gap-2 rounded-2xl border border-sand bg-white/80 px-4 py-3 shadow-inner transition focus-within:border-aurora-violet focus-within:ring-4 focus-within:ring-aurora-violet/15">
        <input type="number" value={value} step={step} onChange={(e) => set(parseFloat(e.target.value) || 0)}
          className="w-full bg-transparent font-bold text-teal outline-none" />
        {suffix && <span className="whitespace-nowrap text-xs font-semibold text-ink/40">{suffix}</span>}
      </div>
    </label>
  );
}

export function Metric({ label, value, note, accent }: { label: string; value: string; note?: string; accent?: boolean }) {
  return (
    <div className={`hover-lift rounded-3xl border p-5 shadow-cozy ${accent ? 'border-amber/50 bg-aurora-soft gold-ring' : 'glass'}`}>
      <div className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink/45">{label}</div>
      <div className="mt-1.5 font-display text-[2rem] font-bold leading-none text-teal"><AnimatedValue value={value} /></div>
      {note && <div className="mt-1 text-xs font-semibold text-ink/45">{note}</div>}
    </div>
  );
}

export function Tabs<T extends string>({ tabs, tab, setTab }: { tabs: { id: T; label: string }[]; tab: T; setTab: (t: T) => void }) {
  return (
    <div className="mt-6 flex flex-wrap gap-1.5 rounded-3xl border border-sand bg-white p-1.5 shadow-cozy sm:inline-flex sm:rounded-full">
      {tabs.map((t) => (
        <button key={t.id} onClick={() => setTab(t.id)}
          className={`rounded-full px-4 py-2.5 text-sm font-bold transition ${tab === t.id ? 'bg-aurora text-white shadow-glow' : 'text-teal hover:bg-cream'}`}>
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function Bar({ pct, color = 'bg-amber' }: { pct: number; color?: string }) {
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-sand">
      <div className={`h-full rounded-full ${color} transition-all`} style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} />
    </div>
  );
}

export function SampleNote({ text = 'Sample data for demonstration — connect your ERP/TMS/WMS to go live.' }: { text?: string }) {
  return <p className="mt-4 text-xs font-semibold text-ink/40">◐ {text}</p>;
}

export function LogoMark({ size = 44 }: { size?: number }) {
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center rounded-2xl bg-aurora shadow-glow" style={{ width: size, height: size }}>
      <svg width={size * 0.78} height={size * 0.78} viewBox="0 0 48 48" fill="none" aria-label="ORBIT SCM logo">
        <circle cx="24" cy="24" r="7" fill="#070E24" />
        <circle cx="24" cy="24" r="3" fill="#fff" />
        <g className="orbit-ring">
          <ellipse cx="24" cy="24" rx="19" ry="8" stroke="#070E24" strokeWidth="2.4" transform="rotate(-24 24 24)" />
          <circle cx="41" cy="16" r="3.4" fill="#fff" stroke="#070E24" strokeWidth="1.6" />
        </g>
        <ellipse cx="24" cy="24" rx="19" ry="8" stroke="rgba(255,255,255,.75)" strokeWidth="1.6" transform="rotate(38 24 24)" />
      </svg>
    </span>
  );
}
