"use client";
import Link from "next/link";
import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Play, Trophy } from "lucide-react";
import { useStore } from "@/lib/store";
import { EmptyState, fadeUp, LoadingSkeleton, MatchCard, btnGhost, btnPrimary } from "@/components/ui";
import { LogoZoom } from "@/components/logo-zoom";
import { JoinTournamentButton } from "@/components/join-code";

const HOME_TABS = [
  ["live", "Live now"],
  ["tournaments", "Tournaments"],
  ["upcoming", "Upcoming matches"],
  ["results", "Recent results"],
] as const;
type HomeTab = (typeof HOME_TABS)[number][0];

export default function Home() {
  const { data } = useStore();
  const [tab, setTab] = useState<HomeTab | null>(null);
  if (!data) return <LoadingSkeleton />;
  const live = data.matches.filter((m) => m.status === "live");
  const upcoming = data.matches.filter((m) => m.status === "upcoming");
  const results = data.matches.filter((m) => m.status === "completed").slice().reverse();
  const counts: Record<HomeTab, number> = {
    live: live.length,
    tournaments: data.tournaments.length,
    upcoming: upcoming.length,
    results: results.length,
  };
  const defaultTab: HomeTab = live.length > 0 ? "live"
    : data.tournaments.length > 0 ? "tournaments"
    : results.length > 0 ? "results"
    : upcoming.length > 0 ? "upcoming" : "tournaments";
  const active = tab ?? defaultTab;

  return (
    <div className="mx-auto max-w-5xl px-4">
      <motion.section {...fadeUp} className="flex items-center gap-6 py-6 md:gap-10 md:py-10">
        <div className="min-w-0 flex-1">
        <p className="text-[13px] font-bold uppercase tracking-[0.14em] text-accent">Long pitch · Short pitch</p>
        <h1 className="mt-2 max-w-2xl text-4xl font-extrabold leading-[1.08] tracking-tight md:text-5xl">
          Every match, live on the scoreboard.
        </h1>
        <p className="mt-3 max-w-xl text-[16px] leading-relaxed text-muted">
          Create a tournament, set up fixtures, and score ball by ball from your phone with one tap.
          Points table, NRR and knockout bracket — every calculation is automatic.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link href="/create" className={btnPrimary}><Play size={18} /> Start a match</Link>
          <Link href="/create?tab=tournament" className={btnGhost}><Trophy size={17} /> Create tournament</Link>
          <JoinTournamentButton className={btnGhost} />
        </div>
        </div>
        <div className="hidden shrink-0 sm:block">
          <LogoZoom size={220} />
        </div>
        <div className="shrink-0 sm:hidden">
          <LogoZoom size={104} />
        </div>
      </motion.section>

      {/* One section at a time — no long stacked scroll on the home page. */}
      <div className="grid grid-cols-4 gap-1 rounded-2xl border border-line bg-surface p-1.5" role="tablist"
        aria-label="Home sections">
        {HOME_TABS.map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={active === key}
            onClick={() => setTab(key)}
            className={`relative flex min-h-12 flex-col items-center justify-center rounded-xl px-1 py-1 text-[11px] font-extrabold leading-tight transition sm:text-sm ${
              active === key ? "text-white" : "text-muted hover:text-ink"}`}>
            {active === key && (
              <motion.span layoutId="home-pill" className="absolute inset-0 rounded-xl bg-brand"
                transition={{ type: "spring", stiffness: 420, damping: 34 }} />
            )}
            <span className="relative flex items-center gap-1.5">
              {key === "live" && live.length > 0 && (
                <span className={`h-2 w-2 shrink-0 animate-pulse rounded-full ${active === key ? "bg-white" : "bg-live"}`} />
              )}
              {label}
            </span>
            <span className={`relative text-[10px] font-bold ${active === key ? "text-white/80" : "text-muted"}`}>
              {counts[key]}
            </span>
          </button>
        ))}
      </div>

      <section className="py-6" role="tabpanel">
        {active === "live" && (
          live.length === 0 ? (
            <EmptyState title="No live matches"
              hint="Start a match and the live score will appear here."
              action={<Link href="/create" className={btnPrimary}>Start a match</Link>} />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {live.map((m, i) => <MatchCard key={m.id} match={m} teams={data.teams} index={i} />)}
            </div>
          )
        )}

        {active === "tournaments" && (
          <>
          <div className="mb-4 grid grid-cols-2 gap-2.5">
            <Link href="/create?tab=tournament" className={`${btnPrimary} min-h-14 px-2! text-sm whitespace-nowrap`}><Trophy size={18} /> Create tournament</Link>
            <JoinTournamentButton className={`${btnPrimary} min-h-14 px-2! text-sm whitespace-nowrap`} />
          </div>
          {data.tournaments.length === 0 ? (
            <EmptyState title="No tournaments yet"
              hint="Create your first tournament in under a minute, or join one with a room code." />
          ) : (
            <>
              <div className="mb-3 flex items-center justify-end">
                <Link href="/tournaments" className="flex items-center gap-1 text-sm font-bold text-brand">
                  View all <ArrowRight size={15} />
                </Link>
              </div>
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
                          {t.teamIds.length} {t.teamIds.length === 1 ? "team" : "teams"} · {t.overs} {t.overs === 1 ? "over" : "overs"} · {t.playersPerSide} players a side · {t.venue}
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
            </>
          )}
          </>
        )}

        {active === "upcoming" && (
          upcoming.length === 0 ? (
            <EmptyState title="No upcoming matches"
              hint="Fixtures you create will wait for you here."
              action={<Link href="/create" className={btnPrimary}>Start a match</Link>} />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {upcoming.map((m, i) => <MatchCard key={m.id} match={m} teams={data.teams} index={i} />)}
            </div>
          )
        )}

        {active === "results" && (
          results.length === 0 ? (
            <EmptyState title="No results yet"
              hint="Finished matches and their results will appear here."
              action={<Link href="/create" className={btnPrimary}>Start a match</Link>} />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {results.map((m, i) => <MatchCard key={m.id} match={m} teams={data.teams} index={i} />)}
            </div>
          )
        )}
      </section>
    </div>
  );
}
