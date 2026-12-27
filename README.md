# SAM SCM — The Supply Chain Operating System

A global SCM operating system (Vite + React + TypeScript + Tailwind + Recharts):
Command Center with trade-pulse ticker and KPI strip, AI Copilot (expert chat +
Notes Forge, history saved on-device), Control Tower (shipment risk board,
exception queue, OTIF gauge), Inventory Suite (EOQ, safety stock, ABC, DIO/turns,
fill rate & OTIF, landed cost), Procurement Studio (supplier scorecard,
should-cost, RFQ builder), Logistics & Trade (Incoterms 2020, CBM/container,
freight comparator), Warehouse Studio (slotting, capacity, pick productivity),
S&OP Studio (forecast + scenario simulator), Analytics (KPI dictionary +
benchmarks), Career Studio, and a searchable Knowledge Base.

All tools run client-side — zero API quota, always on. Demo datasets are
clearly labelled sample data. Chat streams through a provider chain
(Groq → Cerebras → OpenRouter → Gemini) via a serverless function, so keys
never reach the browser and one provider's limit never stops the chat.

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
```

For local chat with the API route: `npm i -g vercel && vercel dev`
(set the same env vars in `.env.local`, which is gitignored).

## Structure

- `src/App.tsx` — layout (sidebar + top bar), home dashboard, chat, calculators, Incoterms, Polish trainer
- `src/calc.ts` — EOQ, safety stock/ROP, ABC maths (client-side)
- `src/data.ts` — Incoterms 2020 data, 30 Polish SCM terms
- `api/chat.js` — Vercel Edge function: provider-chain SSE streaming proxy (Groq → Cerebras → OpenRouter → Gemini, multi-key rotation)
