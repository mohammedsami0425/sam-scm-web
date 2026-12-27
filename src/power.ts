// Power features engine: command-palette quick math, share-link codec,
// keyboard shortcut registry and print-dossier builder. Pure + tested.

/* ---------------- Quick math (safe recursive-descent, no eval) ----------------
 * Supports + - * / % ^ parentheses, k/M/B suffixes, % postfix (12% = 0.12),
 * functions sqrt/abs/round/min/max, and SCM helpers:
 *   eoq(demand, orderCost, holdingPerUnit)   rop(dailyDemand, leadDays, safetyStock)
 *   dio(avgInventory, cogs)                  turns(cogs, avgInventory)
 *   margin(price, cost)  markup(cost, pct)   cover(stock, dailyDemand)  -> days
 */
const FUNCTIONS: Record<string, (...a: number[]) => number> = {
  sqrt: (a) => Math.sqrt(a), abs: Math.abs, round: (a) => Math.round(a),
  min: (...a) => Math.min(...a), max: (...a) => Math.max(...a),
  eoq: (d, s, h) => (h > 0 ? Math.sqrt((2 * d * s) / h) : NaN),
  rop: (daily, lead, ss = 0) => daily * lead + ss,
  dio: (inv, cogs) => (cogs > 0 ? (inv / cogs) * 365 : NaN),
  turns: (cogs, inv) => (inv > 0 ? cogs / inv : NaN),
  margin: (price, cost) => (price > 0 ? ((price - cost) / price) * 100 : NaN),
  markup: (cost, pct) => cost * (1 + pct / 100),
  cover: (stock, daily) => (daily > 0 ? stock / daily : NaN),
};

export interface QuickMathResult { expr: string; value: number; formatted: string }

export function quickMath(raw: string): QuickMathResult | null {
  // Strip thousand separators (12,000) only at paren depth 0, so
  // function-arg commas like rop(132,14,240) survive intact.
  let s = raw.trim().replace(/×/g, '*').replace(/÷/g, '/');
  {
    let depth = 0; let out = '';
    for (let j = 0; j < s.length; j += 1) {
      const c = s[j];
      if (c === '(') depth += 1;
      if (c === ')') depth = Math.max(0, depth - 1);
      if (c === ',' && depth === 0 && /\d/.test(s[j - 1] ?? '') && /^\d{3}\b/.test(s.slice(j + 1))) continue;
      out += c;
    }
    s = out;
  }
  if (!s || s.length > 120) return null;
  // Must look like maths, not a module search: digit/function + operator,
  // or a bare function call. Plain words return null.
  const hasFn = new RegExp(`^(${Object.keys(FUNCTIONS).join('|')})\\s*\\(`, 'i').test(s);
  if (!hasFn && !/[\d%kmb]\s*[-+*/^%]\s*[\d(]/i.test(s) && !/^\d+(\.\d+)?[kmb%]$/i.test(s)) return null;
  s = s.replace(/(\d+(?:\.\d+)?)\s*([kKmMbB])\b/g, (_, n, suf) =>
    String(parseFloat(n) * ({ k: 1e3, m: 1e6, b: 1e9 } as Record<string, number>)[suf.toLowerCase()]));
  let i = 0;
  const peek = () => s[i];
  const eat = (c: string) => { if (s[i] === c) { i += 1; return true; } return false; };
  function parseExpr(): number {
    let v = parseTerm();
    for (;;) { if (eat('+')) v += parseTerm(); else if (eat('-')) v -= parseTerm(); else return v; }
  }
  function parseTerm(): number {
    let v = parseFactor();
    for (;;) {
      if (eat('*')) v *= parseFactor();
      else if (eat('/')) v /= parseFactor();
      else if (eat('%') && /[\d(]/.test(peek() ?? '')) v %= parseFactor(); // binary modulo only before operand
      else return v;
    }
  }
  function parseFactor(): number {
    let v = parseUnary();
    if (eat('^')) v = Math.pow(v, parseFactor());
    if (eat('%')) v /= 100; // postfix percent
    return v;
  }
  function parseUnary(): number {
    if (eat('-')) return -parseUnary();
    if (eat('+')) return parseUnary();
    return parseAtom();
  }
  function parseAtom(): number {
    while (peek() === ' ') i += 1;
    if (eat('(')) { const v = parseExpr(); if (!eat(')')) throw new Error('paren'); return v; }
    const fn = /^[a-zA-Z]+/.exec(s.slice(i));
    if (fn && FUNCTIONS[fn[0].toLowerCase()]) {
      i += fn[0].length;
      while (peek() === ' ') i += 1;
      if (!eat('(')) throw new Error('fn');
      const args: number[] = [];
      if (!eat(')')) {
        args.push(parseExpr());
        while (eat(',')) args.push(parseExpr());
        if (!eat(')')) throw new Error('fn');
      }
      return FUNCTIONS[fn[0].toLowerCase()](...args);
    }
    const num = /^\d+(?:\.\d+)?/.exec(s.slice(i));
    if (!num) throw new Error('num');
    i += num[0].length;
    return parseFloat(num[0]);
  }
  try {
    // spaces inside are fine for atoms but operators: strip for simplicity
    s = s.replace(/\s+/g, '');
    i = 0;
    const value = parseExpr();
    if (i !== s.length || !Number.isFinite(value)) return null;
    const formatted = Math.abs(value) >= 1000 || Number.isInteger(value)
      ? value.toLocaleString('en-US', { maximumFractionDigits: 2 })
      : String(Math.round(value * 10000) / 10000);
    return { expr: raw.trim(), value, formatted };
  } catch { return null; }
}

/* ---------------- Share-link codec (base64url JSON, URL-safe) ---------------- */
export function encodeShare(payload: Record<string, unknown>): string {
  const json = JSON.stringify(payload);
  const b64 = typeof btoa === 'function'
    ? btoa(unescape(encodeURIComponent(json)))
    : Buffer.from(json, 'utf8').toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function decodeShare<T = Record<string, unknown>>(code: string): T | null {
  try {
    const b64 = code.replace(/-/g, '+').replace(/_/g, '/');
    const json = typeof atob === 'function'
      ? decodeURIComponent(escape(atob(b64)))
      : Buffer.from(b64, 'base64').toString('utf8');
    const v = JSON.parse(json);
    return v && typeof v === 'object' ? (v as T) : null;
  } catch { return null; }
}

/* ---------------- Keyboard shortcuts ---------------- */
export interface Shortcut { keys: string; action: string }
export const SHORTCUTS: Shortcut[] = [
  { keys: 'Ctrl / ⌘ + K', action: 'Command palette — search modules, tools, actions, or type maths (e.g. 48200*38.4, eoq(12000,50,4))' },
  { keys: '?', action: 'This shortcuts help' },
  { keys: 'g then h', action: 'Go to Command Center' },
  { keys: 'g then m', action: 'Go to Migration Wizard' },
  { keys: 'g then y', action: 'Go to Your Data' },
  { keys: 'g then w', action: 'Go to War Room' },
  { keys: 'g then c', action: 'Go to AI Copilot' },
  { keys: 'g then j', action: 'Go to Decision Journal (scenarios)' },
  { keys: '[ / ]', action: 'Previous / next module' },
  { keys: 'Ctrl / ⌘ + P', action: 'Print / save PDF dossier of the current workspace' },
  { keys: 'Esc', action: 'Close palette, drawer or dialog' },
];
export const GO_KEYS: Record<string, string> = {
  h: 'home', m: 'migration', y: 'yourdata', w: 'warroom', c: 'copilot', j: 'journal',
};

/* ---------------- Print dossier (markdown twin of the print view) ---------------- */
export interface DossierInput {
  generatedAt: string; user: string; moduleLabel: string; verticalLabel: string;
  templateLabel: string | null; currency: string;
  kpis: { label: string; value: string; delta: string }[];
  pins: string[]; recents: string[]; migrationNote: string | null;
}
export function buildDossier(d: DossierInput): string {
  const lines = [
    '# ORBIT SCM — Workspace Dossier',
    '',
    `Generated ${d.generatedAt} · ${d.user} · Currency ${d.currency}`,
    `Workspace: ${d.templateLabel ?? 'Custom'} · Vertical: ${d.verticalLabel} · Viewing: ${d.moduleLabel}`,
    '',
    '## Headline KPIs (sample network unless Your Data import noted)',
    ...d.kpis.map((k) => `- **${k.label}**: ${k.value} (${k.delta} vs last cycle)`),
    '',
    `## Pinned modules\n${d.pins.length ? d.pins.map((p) => `- ${p}`).join('\n') : '- None pinned'}`,
    '',
    `## Recently visited\n${d.recents.length ? d.recents.map((p) => `- ${p}`).join('\n') : '- —'}`,
  ];
  if (d.migrationNote) lines.push('', '## Data migration', d.migrationNote);
  lines.push('', '_ORBIT SCM — sample figures are labelled sample; imported CSV analysis runs browser-only._');
  return lines.join('\n');
}
