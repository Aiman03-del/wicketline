# Wicketline

Live cricket scoring and tournament management for **long pitch** (full
international rules, free hit, automatic bowling quota) and **short pitch**
(no free hit, hitting a six is out, admin-customised bowling quota).

## Features

- Ball-by-ball scorer console built for one thumb: big run buttons, extras,
  wicket sheet, undo, quota-aware bowler picker (blocked bowlers show why).
- Tournaments with fixtures, points table (NRR), knockout bracket to champion.
- Match centre: full scorecard, fall of wickets, over-by-over runs, ball-by-ball.
- Flexible overs (presets + custom) and players per side.

## Storage modes

1. **Guest (no login)** — everything works, data stays in this browser's
   localStorage only. No public live link.
2. **Supervisor login (phase 2, Supabase)** — the tournament creator is the
   owner with full control and appoints the scorer. Data lives in the cloud,
   public live link, permanent record. Opponent team members who open the
   link and log in can watch live read-only; public viewers need no login.
   Only one appointed scorer controls a match at a time (scorer lock).

Guest and account data are kept strictly separate and never auto-merged;
guest tournaments can be explicitly imported after login. See
`lib/storage.ts` for the adapter layer (local adapter now, cloud interface
ready).

## Develop

```bash
npm install
npm run dev
npm test        # score-engine unit tests
npm run build
```

Stack: Next.js, React, TypeScript, Tailwind CSS, Framer Motion, Lucide.
Colors live in CSS variables in `app/globals.css` so the theme can be
swapped cleanly.

## Tournament join codes (room code)

Every cloud tournament gets a big room code like `WL-7K4P9Q` (shown on the
tournament page, copy/share). Anyone with the code enters it under
"Join a tournament with a code" (home Tournaments tab / Tournaments page),
sees the tournament room (fixtures, points table, teams, joined players)
and joins with just their name — **no account needed for players**. Only
the organizer logs in to create the tournament and get the code. Guest
tournaments get a code after the organizer logs in and imports them.
DB: `supabase/patch-join-code.sql` (also in `schema.sql`).

## Phase 2 — supervisor login + public live link (Supabase, free tier)

1. Host project: the dedicated **`wicketline`** Supabase project
   (ap-south-1, Mumbai) in the **Siam** organization of the
   aimanuddin003@gmail.com account. Every table/RPC is `wl_`-prefixed
   (`wl_matches`, `wl_claim_scorer`, ...). Note: free projects pause after
   ~1 week of inactivity; open the Supabase dashboard to wake it.
2. In the **wicketline** project: SQL Editor -> run `supabase/schema.sql`
   once (wl_ tables, RLS, scorer-lock and invite RPCs, realtime on
   `wl_matches`). The script is idempotent and safe to re-run.
3. Authentication -> Providers: Email on. For instant signup during testing,
   turn OFF "Confirm email". Google: enable and add the Google OAuth client;
   add redirect URLs `https://wicketline.vercel.app` and `http://localhost:3000`.
   Authentication -> URL Configuration: Site URL `https://wicketline.vercel.app`.
   Google caveat: the OAuth client currently lives in the Visimet Google
   Cloud project (account project limit), so the consent screen is
   Visimet-branded and under verification with a 100-login limit until
   verified/rebranded or moved to a dedicated GCP project.
4. Project Settings -> API: copy Project URL + publishable/anon key into
   Vercel env `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   (Production) and local `.env.local`. NEVER use the service-role key here.
5. Redeploy. Login appears in the header; logged-in matches get
   `/live?m=<slug>` public read-only links, scorer lock (one scorer at a
   time, 45s heartbeat expiry), and scorer/viewer invite links.
   Guest data is never auto-merged: first login offers explicit import.

Without the env vars the site stays in honest guest mode — login says it is
not configured, everything else keeps working offline.

## Android app (Capacitor, same codebase)

Easiest first: the website is an installable PWA — Android Chrome ->
wicketline.vercel.app -> menu -> "Add to Home screen" / Install app.

Real APK: `npm run cap:sync` (static export + sync), then
`npx cap open android` in Android Studio (free) -> Build -> Build APK(s)
for a debug APK to share directly (free), or Generate Signed Bundle for
Play Store (one-time $25 Play Console fee, only if store listing wanted).
Create your own keystore in Android Studio and KEEP IT SAFE AND PRIVATE —
never commit it (gitignored); losing it means you cannot update the app.
App icon/splash: set from the final chosen logo (same as website) via
Android Studio Image Asset once the logo is picked.
TWA/Bubblewrap alternative: wraps the live PWA URL as a Play Store app with
almost no code, but needs the site online + Digital Asset Links on domain.
