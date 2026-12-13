"use client";
import Link from "next/link";
import { motion } from "framer-motion";
import { fadeUp, btnPrimary } from "@/components/ui";

const SECTIONS: [string, string[]][] = [
  ["Long pitch — international rules", [
    "Full international cricket rules, with no changes. Matches can be up to 50 overs.",
    "The ball after a no-ball is a free hit — only a run out can dismiss the batter.",
    "Bowling quota is automatic: each bowler may bowl at most one fifth of the total overs. 4 in a 20-over match, 2 in 10 overs, 10 in 50 overs.",
    "No bowler can bowl two overs in a row.",
  ]],
  ["Short pitch — local rules", [
    "Almost the same rules, with two differences. Matches can be up to 20 overs.",
    "No free hit after a no-ball.",
    "Hitting a six off a legal ball means the batter is OUT — no runs are added and the wicket falls. (A six off a no-ball is not out; the runs count.)",
    "The admin sets the bowling quota: the normal max per bowler, how many bowlers may exceed it, and up to how many overs. For example, in 8 overs one bowler may bowl 3 and the rest at most 2; in 10 overs two bowlers may bowl 3; in 12 overs one may bowl 4 and the rest at most 3.",
    "The quota is locked once the match starts. When a bowler is out of quota, the system will not let you select them.",
  ]],
  ["In both formats", [
    "Wides and no-balls are not legal balls — an over needs 6 legal balls.",
    "No bowler can bowl two overs in a row.",
    "Points table: win = 2 points, tie = 1 point. For NRR, an all-out innings counts as the full overs.",
    "Scored a ball by mistake? Undo it and fix it.",
  ]],
  ["Guest mode and supervisor login", [
    "Guest (no login): everything works — tournaments, matches, scoring. But data stays in this browser only, and nobody else can see the live score.",
    "Supervisor login (coming in phase 2): whoever creates a tournament is its owner, with full control, and appoints the scorer. Data goes to the cloud, everyone can follow the public live link, and records are permanent.",
    "The opposing team can open the link and log in to watch the live score, but cannot change it unless the owner grants scorer permission. Only one scorer enters balls at a time, so the same ball is never recorded twice.",
    "Public viewers need no login — the link is enough to watch live.",
    "Guest data and account data never merge on their own. After logging in, you will get a separate option to import guest tournaments into your account.",
  ]],
];

export default function Rules() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <motion.div {...fadeUp}>
        <h1 className="text-3xl font-extrabold tracking-tight">Match rules</h1>
        <p className="mt-1.5 text-muted">Pick long pitch or short pitch when creating a match, and the system scores by those rules.</p>
      </motion.div>
      <div className="mt-7 space-y-4">
        {SECTIONS.map(([title, points], i) => (
          <motion.section key={title} {...fadeUp} transition={{ ...fadeUp.transition, delay: i * 0.05 }}
            className="rounded-2xl border border-line bg-surface p-5">
            <h2 className="mb-3 text-lg font-extrabold">{title}</h2>
            <ul className="space-y-2 text-[15px] leading-relaxed">
              {points.map((p) => (
                <li key={p} className="flex gap-2.5">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />{p}
                </li>
              ))}
            </ul>
          </motion.section>
        ))}
      </div>
      <Link href="/create" className={`${btnPrimary} mt-7 min-h-14 w-full text-lg`}>Start match</Link>
    </div>
  );
}
