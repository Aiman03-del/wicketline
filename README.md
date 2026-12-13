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
