import { useEffect, useMemo, useRef, useState } from 'react';
import { FlaskConical, Search, Sparkles } from 'lucide-react';
import { Page, Card, Metric, Bar, SampleNote } from './ui';
import { fmt } from './calc';

import { LAB_GROUPS, LAB_TOOLS, type LabGroup, type LabTool } from './labtools';
export { LAB_TOOLS };

export function InnovationLabView({ seed }: { seed?: string }) {
  const [group, setGroup] = useState<LabGroup | 'All'>('All');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(seed && LAB_TOOLS.some((t) => t.id === seed) ? seed : LAB_TOOLS[0].id);
  const detailRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (seed && LAB_TOOLS.some((t) => t.id === seed)) {
      setSelectedId(seed);
      setGroup('All');
      setTimeout(() => detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
    }
  }, [seed]);

  const selected = LAB_TOOLS.find((t) => t.id === selectedId) || LAB_TOOLS[0];
  const [vals, setVals] = useState<Record<string, [number, number, number]>>({});
  const current: [number, number, number] = vals[selected.id] || [selected.inputs[0][3], selected.inputs[1][3], selected.inputs[2][3]];
  const outs = selected.calc(current[0], current[1], current[2]);

  const visible = useMemo(() => LAB_TOOLS.filter((t) =>
    (group === 'All' || t.group === group) &&
    (!query || `${t.name} ${t.desc} ${t.group}`.toLowerCase().includes(query.toLowerCase()))), [group, query]);

  function open(t: LabTool) {
    setSelectedId(t.id);
    setTimeout(() => detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 40);
  }

  return (
    <Page title="Concept Lab" sub="Concept Lab — interactive concept mock-ups, pilot builds on your data. Fifty concept tools no ERP ships with, shown as working mock-ups on sample parameters — not live ERP features. Pick a concept, move the sliders, then pilot-build the winner on your data." badge="50 concept mock-ups">
      <div ref={detailRef} className="scroll-mt-4">
        <Card className="mt-6 bg-aurora-soft">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.2em] text-aurora-violet">
                <FlaskConical size={14} /> {selected.group} · Concept Lab — interactive concept mock-ups, pilot builds on your data
              </div>
              <h3 className="mt-1 font-display text-3xl font-bold text-teal">{selected.name}</h3>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink/65">{selected.desc}</p>
            </div>
            <span className="rounded-full bg-aurora px-3.5 py-1.5 text-xs font-extrabold text-white shadow-glow">CONCEPT MOCK-UP</span>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-5">
            <div className="glass rounded-3xl p-5 lg:col-span-2">
              <h4 className="mb-4 font-display text-base font-bold text-teal">Tune the inputs</h4>
              <div className="grid gap-5">
                {selected.inputs.map(([label, min, max, , unit], i) => (
                  <div key={label}>
                    <span className="mb-1.5 flex justify-between text-xs font-extrabold uppercase tracking-wide text-ink/50">
                      {label}<span className="text-teal">{fmt(current[i], current[i] % 1 ? 1 : 0)}{unit}</span>
                    </span>
                    <input type="range" min={min} max={max} step={(max - min) / 100} value={current[i]}
                      onChange={(e) => {
                        const next: [number, number, number] = [...current];
                        next[i] = parseFloat(e.target.value);
                        setVals({ ...vals, [selected.id]: next });
                      }}
                      className="w-full accent-[#5F7186]" />
                  </div>
                ))}
              </div>
            </div>
            <div className="lg:col-span-3">
              <div className="grid gap-4 sm:grid-cols-3">
                {selected.outs.map((label, i) => (
                  <Metric key={label} label={label} value={selected.fmtOut[i](outs[i])} accent={i === 0} />
                ))}
              </div>
              <div className="glass mt-4 flex items-start gap-3 rounded-3xl p-5">
                <Sparkles size={19} className="mt-0.5 shrink-0 text-aurora-violet" />
                <p className="text-sm leading-relaxed text-ink/75"><strong className="text-teal">Concept verdict:</strong> {selected.verdict(outs)}</p>
              </div>
              <div className="mt-4"><Bar pct={Math.max(6, Math.min(100, Math.abs(outs[0]) % 100))} color="bg-aurora" /></div>
            </div>
          </div>
        </Card>
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-3">
        <div className="glass flex min-w-72 flex-1 items-center gap-2.5 rounded-full px-5 py-3">
          <Search size={16} className="shrink-0 text-ink/40" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search 50 concept mock-ups…"
            className="w-full bg-transparent text-sm font-semibold outline-none placeholder:text-ink/35" />
        </div>
        <span className="text-sm font-extrabold text-ink/50">{visible.length} tools</span>
      </div>
      <div className="mt-4 flex flex-wrap gap-1.5">
        {(['All', ...LAB_GROUPS] as const).map((g) => (
          <button key={g} onClick={() => setGroup(g)}
            className={`rounded-full px-4 py-2.5 text-sm font-bold transition ${group === g ? 'bg-aurora text-white shadow-glow' : 'glass text-teal hover:border-aurora-violet'}`}>
            {g}{g !== 'All' && <span className="ml-1.5 opacity-70">{LAB_TOOLS.filter((t) => t.group === g).length}</span>}
          </button>
        ))}
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((t) => (
          <button key={t.id} onClick={() => open(t)}
            className={`glass hover-lift rise rounded-3xl p-5 text-left shadow-cozy ${t.id === selected.id ? 'ring-2 ring-aurora-violet/60' : ''}`}>
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-aurora-soft px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-teal">{t.group}</span>
              <FlaskConical size={15} className="text-aurora-violet" />
            </div>
            <h3 className="mt-3 font-display text-lg font-bold leading-snug text-teal">{t.name}</h3>
            <p className="mt-1 text-sm leading-relaxed text-ink/60">{t.desc}</p>
            <span className="mt-3 block text-sm font-extrabold text-aurora-violet">{t.id === selected.id ? '● Open above' : 'Open this concept →'}</span>
          </button>
        ))}
      </div>
      {visible.length === 0 && <p className="mt-8 text-center text-sm font-semibold text-ink/45">No concept mock-up matches “{query}”.</p>}
      <SampleNote text="Concept Lab — interactive concept mock-ups, pilot builds on your data. These mock-ups run on sample parameters and are not live ERP features; a pilot build wires the chosen concept to your data." />
    </Page>
  );
}

/* Concept Lab is the current name; InnovationLabView stays as the export
   App.tsx imports. Prefer this alias in new code. */
export const ConceptLabView = InnovationLabView;
