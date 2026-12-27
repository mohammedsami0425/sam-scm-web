# ORBIT SCM — Real Login + Database setup (for Sam, ~10 minutes)

The code is already done. ORBIT switches from **demo local login** to
**real Supabase login + cloud database** automatically the moment two
environment variables exist in Vercel. Until then it keeps working in
labelled demo mode — nothing breaks.

## Step 1 — Create the Supabase project (free)
1. Go to https://supabase.com → **Start your project** → sign in with GitHub.
2. **New project** → name: `orbit-scm` → set a strong database password
   (save it in your password manager; you won't need it day to day).
3. Region: **South Asia (Mumbai)** if offered, else Singapore.
4. Plan: **Free**. Wait ~2 minutes for it to provision.

## Step 2 — Create the table + security rules
1. In the project, open **SQL Editor** (left sidebar) → **New query**.
2. Open `docs/supabase-setup.sql` from this repo, copy everything, paste, **Run**.
3. You should see "Success. No rows returned." This creates
   `orbit_user_data` with Row Level Security: every user can only ever
   read/write their own rows.

## Step 3 — Copy the two public values
1. **Project Settings → API** (or **Data API**).
2. Copy **Project URL** — looks like `https://abcdefgh.supabase.co`.
3. Copy the **anon / publishable key** — this one is *meant* to be public;
   RLS is what protects the data.
4. ⚠️ **NEVER copy the `service_role` key** into Vercel, the repo, or chat.
   It bypasses all security. ORBIT does not need it, ever.

## Step 4 — Put them in Vercel
1. https://vercel.com → project **sam-scm-web** → **Settings →
   Environment Variables**.
2. Add (Production + Preview + Development):
   - `VITE_SUPABASE_URL` = the Project URL from Step 3
   - `VITE_SUPABASE_ANON_KEY` = the anon/publishable key from Step 3
3. **Deployments → ⋯ → Redeploy** (env vars only apply to new builds).

## Step 5 — Tell Supabase your site URL
1. Supabase → **Authentication → URL Configuration**.
2. **Site URL**: `https://sam-scm-web.vercel.app`
3. **Redirect URLs**: add `https://sam-scm-web.vercel.app/**`
   (needed for email-confirmation and password-reset links).
4. Optional: **Authentication → Providers → Email** — turn *Confirm email*
   off while testing so signups log in instantly; turn it back on for clients.

## Step 6 — Verify (2 minutes)
1. Open https://sam-scm-web.vercel.app — login panel should now say
   **"Cloud · real account + DB"** instead of "Demo".
2. Create an account with your email → you enter the command center.
3. Change something (pin a module, add a decision), log out, log back in —
   it's still there. Open in a private/incognito window and log in —
   same workspace. That's the database working.
4. In Supabase → **Table Editor → orbit_user_data** you'll see your rows.
5. Anything you had in demo mode on that browser (decisions, scenarios,
   personalization, audit) uploads automatically on first cloud login.

## What syncs
Decisions · scenarios · personalization/profile · audit log · favourites ·
recents · role · pilot mode · vertical · completed actions.
Chat history and CSV uploads stay in the browser by design (privacy).

## If something looks wrong
- Still says "Demo"? Env vars weren't in the build — check names are exact
  (`VITE_` prefix matters) and redeploy.
- "Invalid API key"? You pasted the wrong key — use anon/publishable, not service_role.
- Signup says check email? Confirm-email is on (Step 5.4) — click the link, then sign in.
- Data not syncing? Re-run Step 2 SQL and check Table Editor for rows.
