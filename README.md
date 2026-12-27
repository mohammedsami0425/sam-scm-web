# ORBIT SCM — The Supply Chain Operating System

A global SCM operating system (Vite + React + TypeScript + Tailwind + Recharts)
organised the way supply chains actually run — **Command · Plan · Source · Make ·
Deliver · Return · Intelligence** — with 28 modules:

- **Command:** personalised Command Center (role lenses for Analyst / Manager /
  Director, pinned tools, recents), War Room (Chaos Monkey, scenario
  comparator, ABC-XYZ, tariff/FVA, bullwhip, ROI ticker, audit log),
  Control Tower, AI Copilot (history saved, Privacy Shield, Explain This Screen),
  Decision Journal (decisions, scenario branching, data-quality cockpit,
  audit CSV/JSON export)
- **Plan:** Demand Planning (WMAPE/bias), S&OP/IBP Studio, Inventory Suite
  (EOQ, safety stock, ABC, DIO, landed cost), Network Design scoring
- **Source:** Procurement Studio (scorecard, should-cost, RFQ), Risk &
  Resilience heatmap, Supply Chain Finance (cash-to-cash)
- **Make:** Supply & MRP (BOM explosion), Production/OEE, Quality & CAPA
  (PPM/DPMO/sigma), Maintenance (MTBF/MTTR, spares criticality)
- **Deliver:** Logistics & Trade (Incoterms 2020, CBM/container, freight
  comparator), Warehouse Studio, Cold Chain excursion checker
- **Return:** Returns & Reverse triage, Sustainability Scope 3 CO₂e
- **Intelligence:** Analytics & benchmarks, Master Data health, Knowledge
  Base, Career Studio, Trust Center (security/data/AI posture stated as
  implemented), Migration Wizard (SAP/Oracle/NetSuite/Excel exports
  auto-detected and column-mapped — MATNR/MENGE/STPRS… — then imported
  into Your Data), Your Data (upload a SKU CSV — ABC, safety stock and
  landed cost run live in-browser via PapaParse; nothing is uploaded)
- **Concept Lab:** 50 interactive concept mock-ups (pilot builds on client data) (Intelligence / Operations /
  Procurement / Finance / Experience / Future) — digital twin, war room,
  autonomous replenishment, carbon-aware routing, self-healing supply chain…

**Pilot Mode** separates Sample Data / Your Data / Connected Live honestly —
Connected requires pilot onboarding and never fabricates live data. Vertical
presets (General, Pharma, Automotive, Retail, F&B, Logistics) swap coherent KPIs,
exceptions, shipments and forecast together. A 90-second Director Walkthrough
ends in a quantified, journalled decision; every KPI carries "Explain"
lineage; Perfect Order is the SCOR product of its four components (~91–95%
on sample networks). Installable PWA: calculators work offline after first
load; security headers (CSP, frame denial, HSTS) ship via `vercel.json`.

One-click workspace templates (Pharma / Automotive / Retail / F&B / Logistics)
re-pin modules, reorder KPIs and set vertical + currency. Ctrl+K command
palette jumps to any module or Concept Lab tool, runs actions (templates,
dark mode, density, print/PDF dossier, share link, saved views) and does
quick maths (`48200*38.4`, `eoq(12000,50,4)`); `?` lists keyboard shortcuts
(`g`+`m` Migration, `[`/`]` cycle modules). Scenario branches and whole
workspaces share via encoded links. Heavy modules are code-split
(React.lazy) — entry bundle ~590 kB vs 1,159 kB before. All tools run client-side —
zero API quota, always on. Demo datasets are clearly labelled sample data.
Chat streams through a provider chain (Groq → Cerebras → OpenRouter → Gemini)
via a serverless function, so keys never reach the browser and one provider's
limit never stops the chat. The API is origin-locked to the production
domain (+ localhost), validates mode/roles, caps payload size, rate-limits
per IP, and times out hanging upstreams at 10s. Login is demo auth
(PBKDF2-HMAC-SHA256, on-device; legacy accounts migrate on login);
production connects enterprise SSO / Supabase Auth.

## Deploy on Vercel (free)

1. Push this folder to a GitHub repo (or import the folder in Vercel).
2. Vercel → **Add New Project** → import the repo. Framework preset: **Vite**.
   Build command `npm run build`, output directory `dist` (auto-detected).
3. Project → **Settings → Environment Variables**, add any of these
   (all optional — providers without keys are skipped; chain order is
   Groq → Cerebras → OpenRouter → Gemini, and within a provider the next
   key is tried automatically on 401/403/429 or any failure):

   | Provider | Env vars | Get a free key | Default model |
   |---|---|---|---|
   | Groq (primary, fastest) | `GROQ_API_KEY`, `GROQ_API_KEY_2` … `_5` | console.groq.com | `llama-3.3-70b-versatile` |
   | Cerebras | `CEREBRAS_API_KEY`, `_2`, `_3` | cloud.cerebras.ai | `llama-3.3-70b` |
   | OpenRouter (free models) | `OPENROUTER_API_KEY`, `_2`, `_3` | openrouter.ai/keys | `meta-llama/llama-3.3-70b-instruct:free` |
   | Gemini (last fallback) | `GOOGLE_API_KEY`, `_2` … `_5` (or `GEMINI_API_KEY[_2..5]`) | aistudio.google.com | `gemini-2.5-flash-lite` |

   Any single var may also hold several keys comma-separated. Optional
   model overrides: `GROQ_MODEL`, `CEREBRAS_MODEL`, `OPENROUTER_MODEL`,
   `GEMINI_MODEL`. Note: extra keys only multiply your limits if they come
   from **different accounts** — keys on one account share its rate limit.
   Redeploy after adding/changing env vars.
4. **Deploy**. Your app is live at `https://<project>.vercel.app`.

Keys live only in Vercel env vars. Never commit them, never paste them in chat.

## Local development

```bash
npm install
npm run dev        # UI at http://localhost:5173 (chat needs `vercel dev` for /api)
npm run build      # production build
npm run preview    # preview the build
npm test           # formula, API-security and War Room logic tests
```

For local chat with the API route: `npm i -g vercel && vercel dev`
(set the same env vars in `.env.local`, which is gitignored).

## Structure

- `src/App.tsx` — shell: grouped nav, Ctrl+K palette, breadcrumbs, personalization
- `src/modules.ts` — module registry (28 modules, 8 groups)
- `src/pages1-6.tsx` — module pages; `src/warroom.tsx` — War Room;
  `src/yourdata.tsx` — CSV upload analytics; `src/auth.tsx` — login;
  `src/chat.tsx` — copilot chat; `src/shock.ts` — War Room logic;
  `src/bridge.ts` — cross-module result bridges; `src/ErrorBoundary.tsx`
- `src/calc.ts` — EOQ, safety stock/ROP, ABC maths (client-side)
- `src/migration.ts` + `src/migrationview.tsx` — ERP import wizard;
  `src/workspace.ts` — templates/saved views; `src/power.ts` — palette
  maths, share codec, shortcuts, dossier; `src/labtools.ts` — Concept
  Lab catalogue (split so palette search stays in the entry bundle)
- `src/data.ts` — Incoterms 2020 data
- `api/chat.js` — Vercel Edge function: provider-chain SSE streaming proxy (Groq → Cerebras → OpenRouter → Gemini, multi-key rotation)

## Real login + database
Supabase Auth + Postgres with RLS; demo fallback when env absent. Setup: docs/SETUP-LOGIN-DB.md, SQL: docs/supabase-setup.sql
