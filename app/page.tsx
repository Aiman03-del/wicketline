"use client";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, ClipboardList, Play, Trophy } from "lucide-react";
import { useStore } from "@/lib/store";
import { EmptyState, fadeUp, LoadingSkeleton, MatchCard, btnGhost, btnPrimary } from "@/components/ui";

export default function Home() {
  const { data } = useStore();
  if (!data) return <LoadingSkeleton />;
  const live = data.matches.filter((m) => m.status === "live");
  const upcoming = data.matches.filter((m) => m.status === "upcoming").slice(0, 4);
  const results = data.matches.filter((m) => m.status === "completed").slice(-4).reverse();

  return (
    <div className="mx-auto max-w-5xl px-4">
      <motion.section {...fadeUp} className="py-8 md:py-12">
        <p className="text-[13px] font-bold uppercase tracking-[0.14em] text-accent">Long pitch · Short pitch</p>
        <h1 className="mt-2 max-w-2xl text-4xl font-extrabold leading-[1.08] tracking-tight md:text-5xl">
          Every match, live on the scoreboard.
        </h1>
        <p className="mt-3 max-w-xl text-[16px] leading-relaxed text-muted">
          Create a tournament, set up fixtures, and score ball by ball from your phone with one tap.
          Points table, NRR and knockout bracket — every calculation is automatic.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/create" className={btnPrimary}><Play size={18} /> Start a match</Link>
          <Link href="/create?tab=tournament" className={btnGhost}><Trophy size={17} /> Create tournament</Link>
        </div>
        <div className="mt-8 grid gap-3 sm:grid-cols-3">
          {[
            ["1 · Create a tournament", "Long or short pitch, how many overs — pick from presets."],
            ["2 · Teams and fixtures", "Add teams and the fixtures and points table build themselves."],
            ["3 · Score the match", "Big one-thumb buttons — runs, wickets and wides in a single tap."],
          ].map(([t, d]) => (
            <div key={t} className="rounded-2xl border border-line bg-surface p-4">
              <p className="font-bold">{t}</p><p className="mt-1 text-sm text-muted">{d}</p>
            </div>
          ))}
        </div>
      </motion.section>

      {live.length > 0 && (
        <section className="pb-8">
          <h2 className="mb-3 flex items-center gap-2 text-xl font-extrabold">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-live" /> Live now
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {live.map((m, i) => <MatchCard key={m.id} match={m} teams={data.teams} index={i} />)}
          </div>
        </section>
      )}

      <section className="pb-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xl font-extrabold">Tournaments</h2>
          <Link href="/tournaments" className="flex items-center gap-1 text-sm font-bold text-brand">
            View all <ArrowRight size={15} />
          </Link>
        </div>
        {data.tournaments.length === 0 ? (
          <EmptyState title="No tournaments yet"
            hint="Create your first tournament in under a minute."
            action={<Link href="/create?tab=tournament" className={btnPrimary}>Create tournament</Link>} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {data.tournaments.map((t, i) => {
              const ms = data.matches.filter((m) => m.tournamentId === t.id);
              const final = ms.find((m) => m.stage === "final" && m.status === "completed");
              const champ = final?.winnerId ? data.teams.find((x) => x.id === final.winnerId) : undefined;
              return (
                <motion.div key={t.id} {...fadeUp} transition={{ ...fadeUp.transition, delay: i * 0.05 }}>
                  <Link href={`/tournament?id=${t.id}`}
                    className="block rounded-2xl border border-line bg-surface p-5 transition hover:border-brand/50 hover:shadow-md">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-lg font-extrabold leading-snug">{t.name}</h3>
                      <span className="shrink-0 rounded-full bg-surface2 px-2.5 py-1 text-[11px] font-bold">
                        {t.format === "short" ? "SHORT PITCH" : "LONG PITCH"}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm text-muted">
                      {t.teamIds.length} team · {t.overs} overs · {t.playersPerSide} players a side · {t.venue}
                    </p>
                    <p className="mt-3 text-sm font-semibold text-brand">
                      {champ ? `Champion: ${champ.name}` :
                        `${ms.filter((m) => m.status === "completed").length}/${ms.length} matches played`}
                    </p>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        )}
      </section>

      {upcoming.length > 0 && (
        <section className="pb-8">
          <h2 className="mb-3 text-xl font-extrabold">Upcoming matches</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {upcoming.map((m, i) => <MatchCard key={m.id} match={m} teams={data.teams} index={i} />)}
          </div>
        </section>
      )}

      {results.length > 0 && (
        <section className="pb-4">
          <h2 className="mb-3 flex items-center gap-2 text-xl font-extrabold">
            <ClipboardList size={20} className="text-brand" /> Recent results
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {results.map((m, i) => <MatchCard key={m.id} match={m} teams={data.teams} index={i} />)}
          </div>
        </section>
      )}
    </div>
  );
}
