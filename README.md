# SAM SCM — Dedicated Supply Chain AI

A real web app (Vite + React + TypeScript + Tailwind), built because Streamlit
could not hold a structured, cozy UI. One dedicated home for supply chain:
expert chat with streaming, inventory calculators, Incoterms 2020 explorer,
Polish SCM trainer, notes forge, interview prep, email/resume polisher.

Calculators, Incoterms and the Polish trainer run entirely in the browser —
zero API quota, always on. Chat streams from Groq (fastest) with Gemini as
fallback, through a serverless function so keys never reach the browser.

## Deploy on Vercel (free)

1. Push this folder to a GitHub repo (or import the folder in Vercel).
2. Vercel → **Add New Project** → import the repo. Framework preset: **Vite**.
   Build command `npm run build`, output directory `dist` (auto-detected).
3. Project → **Settings → Environment Variables**, add:
   - `GROQ_API_KEY` — from console.groq.com (primary engine). You can save
     up to 5 Groq keys for auto failover: add `GROQ_API_KEY_2`,
     `GROQ_API_KEY_3`, `GROQ_API_KEY_4`, `GROQ_API_KEY_5`, or put several
     keys comma-separated in `GROQ_API_KEY` itself. If one key is rejected
     (401/403), rate-limited (429) or otherwise fails, the next key is
     tried automatically — no redeploy needed between keys, only after
     adding/changing env vars.
   - `GOOGLE_API_KEY` — from aistudio.google.com (fallback, optional)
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
- `api/chat.js` — Vercel Edge function: Groq SSE streaming proxy, Gemini fallback
