import { useState } from 'react';
import { Eye, EyeOff, Lock, Mail, User, Globe2, Zap, ShieldCheck, ArrowRight, Sparkles, AlertCircle, CheckCircle2 } from 'lucide-react';
import { LogoMark } from './ui';
import { cloudConfigured, supabase, syncOnLogin, installCloudPush, userToSession } from './cloud';

export interface SessionUser { name: string; email: string; guest?: boolean; id?: string; cloud?: boolean }
interface Account {
  name: string; email: string; salt: string; hash: string; created: number;
  /** Absent on pre-PBKDF2 accounts (legacy salted SHA-256); migrated on login. */
  algo?: 'pbkdf2-sha256' | 'sha256';
  iterations?: number;
}

const ACCOUNTS_KEY = 'sam-scm-accounts';
const SESSION_KEY = 'sam-scm-session';

function loadAccounts(): Account[] {
  try { return JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || '[]'); } catch { return []; }
}
function saveAccounts(a: Account[]) { localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(a)); }

const PBKDF2_ITERATIONS = 600_000; // OWASP guidance for PBKDF2-HMAC-SHA256

const toHex = (buf: ArrayBuffer) =>
  [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const fromHex = (hex: string) =>
  new Uint8Array((hex.match(/.{2}/g) || []).map((b) => parseInt(b, 16)));

/** Legacy hash, kept only to verify + migrate pre-PBKDF2 demo accounts. */
async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return toHex(buf);
}

/** PBKDF2-HMAC-SHA256 via Web Crypto — deliberately slow to brute-force,
 *  unlike a single SHA-256 round. Salt is per-account random hex. */
async function pbkdf2(password: string, saltHex: string, iterations = PBKDF2_ITERATIONS): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: fromHex(saltHex), iterations }, key, 256,
  );
  return toHex(bits);
}

async function hashNewPassword(password: string): Promise<Pick<Account, 'salt' | 'hash' | 'algo' | 'iterations'>> {
  const salt = makeSalt();
  return { salt, hash: await pbkdf2(password, salt), algo: 'pbkdf2-sha256', iterations: PBKDF2_ITERATIONS };
}

async function verifyPassword(account: Account, password: string): Promise<boolean> {
  if (account.algo === 'pbkdf2-sha256') {
    return (await pbkdf2(password, account.salt, account.iterations || PBKDF2_ITERATIONS)) === account.hash;
  }
  return (await sha256(account.salt + ':' + password)) === account.hash;
}
function makeSalt(): string {
  return [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function loadSession(): SessionUser | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}
function storeSession(user: SessionUser, remember: boolean) {
  const raw = JSON.stringify(user);
  if (remember) { localStorage.setItem(SESSION_KEY, raw); sessionStorage.removeItem(SESSION_KEY); }
  else { sessionStorage.setItem(SESSION_KEY, raw); localStorage.removeItem(SESSION_KEY); }
}
export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(SESSION_KEY);
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

type Mode = 'login' | 'signup' | 'forgot';

export function LoginPage({ onLogin }: { onLogin: (u: SessionUser) => void }) {
  const [mode, setMode] = useState<Mode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  function switchMode(m: Mode) { setMode(m); setError(''); setNotice(''); }

  function validateBasic(): string {
    if (!EMAIL_RE.test(email.trim())) return 'Enter a valid email address.';
    if (mode !== 'forgot' && password.length < 8) return 'Password must be at least 8 characters.';
    if (mode === 'signup' && name.trim().length < 2) return 'Enter your full name.';
    if (mode === 'forgot' && !cloudConfigured && newPassword.length < 8) return 'New password must be at least 8 characters.';
    return '';
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(''); setNotice('');
    const v = validateBasic();
    if (v) { setError(v); return; }
    const em = email.trim().toLowerCase();
    const accounts = loadAccounts();
    const existing = accounts.find((a) => a.email === em);
    setBusy(true);
    try {
      if (cloudConfigured) {
        const sb = supabase()!;
        if (mode === 'signup') {
          const { data, error } = await sb.auth.signUp({
            email: em, password,
            options: { data: { full_name: name.trim() }, emailRedirectTo: window.location.origin },
          });
          if (error) { setError(error.message); return; }
          if (!data.session || !data.user) {
            setNotice('Account created — check your email to confirm, then sign in.');
            setMode('login'); return;
          }
          const user = userToSession(data.user);
          setNotice(await syncOnLogin(user.id)); installCloudPush(user.id); onLogin(user);
        } else if (mode === 'login') {
          const { data, error } = await sb.auth.signInWithPassword({ email: em, password });
          if (error || !data.user) { setError(error?.message || 'Sign-in failed.'); return; }
          const user = userToSession(data.user);
          setNotice(await syncOnLogin(user.id)); installCloudPush(user.id); onLogin(user);
        } else {
          const { error } = await sb.auth.resetPasswordForEmail(em, { redirectTo: window.location.origin });
          if (error) { setError(error.message); return; }
          setNotice('Password-reset email sent — follow the link in your inbox.');
          setMode('login');
        }
        return;
      }
      if (mode === 'signup') {
        if (existing) { setError('An account with this email already exists. Sign in instead.'); return; }
        const hashed = await hashNewPassword(password);
        const account: Account = { name: name.trim(), email: em, ...hashed, created: Date.now() };
        saveAccounts([...accounts, account]);
        const user = { name: account.name, email: em };
        storeSession(user, remember);
        onLogin(user);
      } else if (mode === 'login') {
        if (!existing) { setError('No account found for this email. Create one — it takes 20 seconds.'); return; }
        if (!(await verifyPassword(existing, password))) { setError('Incorrect password. Check it and try again, or reset it below.'); return; }
        // Graceful migration: legacy SHA-256 accounts are re-hashed with
        // PBKDF2 on first successful login; no password reset needed.
        if (existing.algo !== 'pbkdf2-sha256') {
          Object.assign(existing, await hashNewPassword(password));
          saveAccounts(accounts);
        }
        const user = { name: existing.name, email: em };
        storeSession(user, remember);
        onLogin(user);
      } else {
        if (!existing) { setError('No account found for this email on this device.'); return; }
        Object.assign(existing, await hashNewPassword(newPassword));
        saveAccounts(accounts);
        setNotice('Password reset. Sign in with your new password.');
        setMode('login'); setPassword('');
      }
    } finally { setBusy(false); }
  }

  function guest() {
    const user = { name: 'Guest Operator', email: 'guest@demo.orbitscm', guest: true };
    storeSession(user, false);
    onLogin(user);
  }

  const inputCls = 'w-full rounded-2xl border border-sand bg-cream/60 py-3.5 pl-11 pr-11 text-sm font-semibold text-ink outline-none transition placeholder:font-medium placeholder:text-ink/35 focus:border-accent focus:bg-white focus:ring-4 focus:ring-accent/15';

  return (
    <div className="flex min-h-screen">
      {/* Brand panel */}
      <div className="relative hidden w-[46%] shrink-0 flex-col justify-between overflow-hidden bg-teal-deep p-12 text-cream lg:flex">
        <div className="hero-grid pointer-events-none absolute inset-0" /><div className="aurora-orb pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-accent/25 blur-3xl" />
        <div className="aurora-orb pointer-events-none absolute -bottom-40 -left-24 h-96 w-96 rounded-full bg-accent/20 blur-3xl" style={{ animationDelay: '-7s' }} />
        <div className="relative flex items-center gap-3">
          <LogoMark size={50} />
          <span>
            <span className="block font-display text-3xl font-bold leading-none">ORBIT SCM</span>
            <span className="mt-1 block text-[11px] font-bold uppercase tracking-[0.22em] text-cream/55">The Supply Chain Operating System</span>
          </span>
        </div>

        <div className="relative">
          <div className="inline-flex items-center gap-2 rounded-full border border-cream/20 bg-cream/5 px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-widest text-accent-soft">
            <Sparkles size={13} /> Plan · Source · Make · Deliver · Return
          </div>
          <h1 className="mt-6 font-display text-5xl font-bold leading-[1.08]">
            Every supply chain<br />decision, <span className="text-accent-soft">one command<br />center.</span>
          </h1>
          <p className="mt-5 max-w-md text-base leading-relaxed text-cream/70">
            AI copilot, control tower, planning, sourcing, manufacturing, logistics, returns and intelligence —
            a demo workspace with sample data for exploring the whole operation in one place.
          </p>
          <div className="mt-9 grid max-w-md grid-cols-3 gap-4">
            {[['27', 'modules'], ['50', 'concept lab tools'], cloudConfigured ? ['Cloud', 'real account + DB'] : ['Demo', 'local account']].map(([n, l]) => (
              <div key={l} className="rounded-2xl border border-cream/12 bg-cream/5 px-4 py-3.5">
                <div className="font-display text-2xl font-bold text-cream">{n}</div>
                <div className="mt-0.5 text-[11px] font-bold uppercase tracking-wider text-cream/55">{l}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative space-y-2.5 text-sm font-semibold text-cream/75">
          <div className="flex items-center gap-2.5"><Zap size={16} className="text-accent-soft" /> AI copilot via the providers configured for this deployment</div>
          <div className="flex items-center gap-2.5"><Globe2 size={16} className="text-accent-soft" /> Built for global trade — Incoterms, freight, customs</div>
          <div className="flex items-center gap-2.5"><ShieldCheck size={16} className="text-accent-soft" /> {cloudConfigured ? 'Real account — your workspace syncs to the cloud database' : 'Demo account & chat history stored in this browser'}</div>
        </div>
      </div>

      {/* Form panel */}
      <div className="flex flex-1 items-center justify-center overflow-y-auto px-6 py-10">
        <div className="glass rise w-full max-w-md rounded-[2rem] p-7 shadow-lift sm:p-9">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <LogoMark size={46} />
            <span className="font-display text-2xl font-bold text-teal">ORBIT SCM</span>
          </div>

          <h2 className="font-display text-4xl font-bold text-teal">
            {mode === 'login' ? 'Welcome back' : mode === 'signup' ? 'Create your account' : 'Reset password'}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-ink/60">
            {mode === 'login' ? 'Sign in to your supply chain command center.'
              : mode === 'signup' ? (cloudConfigured ? 'Create your real ORBIT account — workspace saved in the cloud.' : 'Create a demo account stored only in this browser.')
              : (cloudConfigured ? 'We will email you a secure password-reset link.' : 'Set a new password for the account stored on this device.')}
          </p>

          {mode !== 'forgot' && (
            <div className="mt-7 grid grid-cols-2 gap-1.5 rounded-full border border-sand bg-white p-1.5 shadow-cozy">
              {(['login', 'signup'] as Mode[]).map((m) => (
                <button key={m} type="button" onClick={() => switchMode(m)}
                  className={`rounded-full py-2.5 text-sm font-extrabold transition ${mode === m ? 'bg-teal text-cream' : 'text-teal hover:bg-cream'}`}>
                  {m === 'login' ? 'Sign in' : 'Create account'}
                </button>
              ))}
            </div>
          )}

          <form onSubmit={submit} className="mt-7 space-y-4" noValidate>
            {mode === 'signup' && (
              <div className="relative">
                <User size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink/35" />
                <input className={inputCls} placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
              </div>
            )}
            <div className="relative">
              <Mail size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink/35" />
              <input className={inputCls} type="email" placeholder="Work email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            </div>
            {mode !== 'forgot' ? (
              <div className="relative">
                <Lock size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink/35" />
                <input className={inputCls} type={show ? 'text' : 'password'} placeholder="Password (min. 8 characters)"
                  value={password} onChange={(e) => setPassword(e.target.value)}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} />
                <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-ink/40 transition hover:text-teal">
                  {show ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            ) : cloudConfigured ? null : (
              <div className="relative">
                <Lock size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink/35" />
                <input className={inputCls} type={show ? 'text' : 'password'} placeholder="New password (min. 8 characters)"
                  value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" />
                <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-ink/40 transition hover:text-teal">
                  {show ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            )}

            {error && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
                <AlertCircle size={17} className="mt-0.5 shrink-0" /> {error}
              </div>
            )}
            {notice && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
                <CheckCircle2 size={17} className="mt-0.5 shrink-0" /> {notice}
              </div>
            )}

            {mode === 'login' && (
              <div className="flex items-center justify-between text-sm">
                <label className="flex cursor-pointer items-center gap-2 font-semibold text-ink/65">
                  <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)}
                    className="h-4 w-4 rounded accent-[#22303E]" />
                  Remember me
                </label>
                <button type="button" onClick={() => switchMode('forgot')} className="font-extrabold text-teal underline-offset-4 hover:underline">
                  Forgot password?
                </button>
              </div>
            )}
            {mode === 'signup' && (
              <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-ink/65">
                <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#22303E]" />
                Keep me signed in on this device
              </label>
            )}

            <button type="submit" disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-teal py-4 text-sm font-extrabold text-cream shadow-lift transition hover:bg-teal-soft disabled:opacity-60">
              {busy ? 'One moment…' : mode === 'login' ? 'Enter Command Center' : mode === 'signup' ? 'Create account & enter' : 'Reset password'}
              {!busy && <ArrowRight size={17} />}
            </button>

            {mode === 'forgot' && (
              <button type="button" onClick={() => switchMode('login')} className="w-full text-center text-sm font-extrabold text-teal underline-offset-4 hover:underline">
                Back to sign in
              </button>
            )}
          </form>

          <div className="my-6 flex items-center gap-4 text-xs font-extrabold uppercase tracking-widest text-ink/35">
            <span className="h-px flex-1 bg-sand" /> or <span className="h-px flex-1 bg-sand" />
          </div>
          <button onClick={guest}
            className="w-full rounded-2xl border border-accent/50 bg-accent-soft/60 py-3.5 text-sm font-extrabold text-accent-deep transition hover:bg-accent-soft">
            Explore as guest — instant demo access
          </button>

          <p className="mt-7 text-center text-[11px] leading-relaxed text-ink/40">
{cloudConfigured
              ? 'Real authentication via Supabase — your decisions, scenarios, personalization and audit log sync to your private cloud workspace (row-level security: only you can read them). Chat messages are transmitted to the configured AI providers to generate replies.'
              : 'Demo authentication only — your account is stored locally in this browser (PBKDF2 password hash), not on a server, so don\'t reuse a password from elsewhere. Chat messages you send are transmitted to the configured AI providers to generate replies; chat history is stored in this browser only.'}
          </p>
        </div>
      </div>
    </div>
  );
}
