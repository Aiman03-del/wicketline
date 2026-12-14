"use client";
import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Crown, PlusCircle, Swords } from "lucide-react";
import { useStore } from "@/lib/store";
import { knockoutPlan, plural, pointsTable, qualifyingSpots, quotaSummary, showQualifyBadge } from "@/lib/engine";
import { tournamentAwardStandings } from "@/lib/awards";
import type { Match } from "@/lib/types";
import { uid } from "@/lib/types";
import { EmptyState, fadeUp, inningsLine, LoadingSkeleton, MatchCard, TeamBadge, btnGhost, btnPrimary } from "@/components/ui";
import { TournamentCodePanel } from "@/components/join-code";
import { TournamentRoom } from "@/components/tournament-room";
import { normalizeJoinCode } from "@/lib/join-code";

const TABS = [
  ["fixtures", "Fixtures"], ["table", "Points table"], ["awards", "Awards"],
  ["bracket", "Knockout"], ["teams", "Teams"],
] as const;

function BracketCard({ match, teams, label }: { match?: Match; teams: ReturnType<typeof useStore>["data"] extends infer D ? (D extends { teams: infer T } ? T : never) : never; label: string }) {
  if (!match)
    return (
      <div className="rounded-2xl border border-dashed border-line bg-surface p-4 text-center text-sm text-muted">
        <p className="mb-1 text-[11px] font-bold uppercase tracking-wide">{label}</p>To be decided
      </div>
    );
  const a = teams.find((t) => t.id === match.teamAId); const b = teams.find((t) => t.id === match.teamBId);
  return (
    <Link href={`/match?id=${match.id}`}
      className="block rounded-2xl border border-line bg-surface p-4 transition hover:border-brand/50">
      <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-muted">{label} · {match.status}</p>
      {[a, b].map((team) => (
        <div key={team?.id} className="flex items-center gap-2.5 py-1">
          <TeamBadge team={team} size={28} />
          <span className={`flex-1 truncate text-sm ${match.winnerId === team?.id ? "font-extrabold" : "font-medium"}`}>{team?.name}</span>
          <span className="score-num text-sm font-bold">{match.status === "upcoming" ? "" : inningsLine(match, team!.id)}</span>
        </div>
      ))}
      {match.result && <p className="mt-1.5 text-[13px] text-muted">{match.result}</p>}
    </Link>
  );
}

function TournamentDetail() {
  const params = useSearchParams();
  const id = params.get("id");
  const code = normalizeJoinCode(params.get("code") ?? "");
  const { data, update } = useStore();
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("fixtures");
  if (!data) return <LoadingSkeleton />;
  const t = data.tournaments.find((x) => x.id === id);
  // Room link with a join code: anyone can view/join, no login. If it is
  // already in this device's data (owner/member), the normal page below
  // shows the big code panel instead.
  if (code && !t) return <TournamentRoom code={code} />;
  if (!t) return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <EmptyState title="Tournament not found" hint="The link may be wrong, or the guest data may have been cleared."
        action={<Link href="/tournaments" className={btnPrimary}>View all tournaments</Link>} />
    </div>
  );
  const matches = data.matches.filter((m) => m.tournamentId === t.id);
  const league = matches.filter((m) => m.stage === "league");
  const semis = matches.filter((m) => m.stage === "semi");
  const final = matches.find((m) => m.stage === "final");
  const table = pointsTable(matches, t.teamIds);
  const awardRows = tournamentAwardStandings(matches, data.teams);
  const champion = final?.status === "completed" && final.winnerId
    ? data.teams.find((x) => x.id === final.winnerId) : undefined;
  const teamName = (tid: string) => data.teams.find((x) => x.id === tid);

  const plan = knockoutPlan(table.map((r) => r.teamId));
  const leagueDone = league.length > 0 && league.every((m) => m.status === "completed");
  const mkMatch = (a: string, b: string, stage: Match["stage"], name: string): Match => ({
    id: uid(), tournamentId: t.id, name, format: t.format, overs: t.overs,
    playersPerSide: t.playersPerSide, quota: t.quota, teamAId: a, teamBId: b,
    venue: t.venue, date: new Date().toISOString().slice(0, 10),
    status: "upcoming", stage, innings: [],
  });
  /** Works for every size: 2 teams → direct final; 3 teams → 2nd v 3rd
   *  semi with 1st getting a bye; 4+ teams → semi-finals 1v4, 2v3. */
  const makeKnockout = () => {
    update((d) => {
      const ms = d.matches.filter((m) => m.tournamentId === t.id);
      const p = knockoutPlan(pointsTable(ms, t.teamIds).map((r) => r.teamId));
      if (p.directFinal && !ms.some((m) => m.stage === "final"))
        d.matches.push(mkMatch(p.directFinal[0], p.directFinal[1], "final", "Final"));
      if (p.semis.length > 0 && !ms.some((m) => m.stage === "semi"))
        p.semis.forEach(([a, b], i) =>
          d.matches.push(mkMatch(a, b, "semi",
            p.semis.length === 1 ? "Semi-final" : `Semi-final ${i + 1}`)));
      return d;
    });
  };
  const makeFinal = () => {
    const winners = semis.filter((s) => s.status === "completed" && s.winnerId).map((s) => s.winnerId!);
    const finalists = plan.byeTeamId
      ? (winners.length >= 1 ? [plan.byeTeamId, winners[0]] : [])
      : winners;
    if (finalists.length < 2) return;
    update((d) => {
      if (d.matches.some((m) => m.tournamentId === t.id && m.stage === "final")) return d;
      d.matches.push(mkMatch(finalists[0], finalists[1], "final", "Final"));
      return d;
    });
  };
  const canMakeFinal = !final && semis.length > 0 &&
    semis.every((s) => s.status === "completed" && s.winnerId);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <motion.div {...fadeUp}>
        <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-accent">
          {t.format === "short" ? "Short pitch" : "Long pitch"} · {plural(t.overs, "over")} · {t.playersPerSide} players a side
        </p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight md:text-4xl">{t.name}</h1>
        <p className="mt-1.5 text-muted">{t.venue} · Bowling: {quotaSummary(t.format, t.overs, t.quota)}</p>
        {champion && (
          <motion.p initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
            className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-accent/15 px-4 py-2.5 font-extrabold text-accent">
            <Crown size={20} /> Champion: {champion.name}
          </motion.p>
        )}
        <div className="mt-5 flex flex-wrap gap-2.5">
          <Link href={`/create?tab=match&tournament=${t.id}`} className={btnPrimary}>
            <PlusCircle size={18} /> Add a match to this tournament
          </Link>
          <Link href="/rules" className={btnGhost}>Match rules</Link>
        </div>
        <TournamentCodePanel tournamentId={t.id} />
      </motion.div>

      <div className="mt-7 flex gap-1 overflow-x-auto rounded-2xl border border-line bg-surface p-1.5" role="tablist">
        {TABS.map(([key, label]) => (
          <button key={key} role="tab" aria-selected={tab === key} onClick={() => setTab(key)}
            className={`relative min-h-11 flex-1 whitespace-nowrap rounded-xl px-3 text-sm font-bold transition ${tab === key ? "text-white" : "text-muted hover:text-ink"}`}>
            {tab === key && <motion.span layoutId="tab-pill" className="absolute inset-0 rounded-xl bg-brand"
              transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
            <span className="relative">{label}</span>
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={tab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.22 }} className="py-6">
          {tab === "fixtures" && (
            matches.length === 0
              ? <EmptyState title="No matches yet" hint="Add the first match — fixtures will appear here."
                  action={<Link href={`/create?tab=match&tournament=${t.id}`} className={btnPrimary}>Add match</Link>} />
              : <div className="grid gap-4 sm:grid-cols-2">
                  {matches.map((m, i) => <MatchCard key={m.id} match={m} teams={data.teams} index={i} />)}
                </div>
          )}

          {tab === "table" && (
            <div className="rounded-2xl border border-line bg-surface">
              <table className="w-full text-[12px] sm:text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-[12px] uppercase tracking-wide text-muted">
                    <th className="px-2 py-3 sm:px-4">#</th><th className="px-1 py-3">Team</th>
                    <th className="px-1 py-3 text-center">P</th><th className="px-1 py-3 text-center">W</th>
                    <th className="px-1 py-3 text-center">L</th><th className="px-1 py-3 text-center">T</th>
                    <th className="px-1 py-3 text-center">Pts</th><th className="px-2 py-3 text-right sm:px-4">NRR</th>
                  </tr>
                </thead>
                <tbody>
                  {table.map((row, i) => {
                    const team = teamName(row.teamId);
                    return (
                      <motion.tr key={row.teamId} layout
                        transition={{ type: "spring", stiffness: 300, damping: 30 }}
                        className={`border-b border-line/60 last:border-0 ${showQualifyBadge(i, t.teamIds.length, table.some((r) => r.played > 0)) ? "bg-brand/[0.04]" : ""}`}>
                        <td className="px-2 py-3 font-bold text-muted sm:px-4">{i + 1}</td>
                        <td className="px-1 py-3">
                          <span className="flex items-center gap-1.5 font-bold">
                            <TeamBadge team={team} size={24} />
                            <span className="min-w-0">
                              <span className="block truncate">{team?.name}</span>
                              {showQualifyBadge(i, t.teamIds.length, table.some((r) => r.played > 0)) &&
                                <span className="rounded bg-brand/10 px-1 py-0.5 text-[9px] font-bold text-brand">QUALIFY</span>}
                            </span>
                          </span>
                        </td>
                        <td className="score-num px-1 py-3 text-center">{row.played}</td>
                        <td className="score-num px-1 py-3 text-center">{row.won}</td>
                        <td className="score-num px-1 py-3 text-center">{row.lost}</td>
                        <td className="score-num px-1 py-3 text-center">{row.tied}</td>
                        <td className="score-num px-1 py-3 text-center font-extrabold">{row.points}</td>
                        <td className="score-num px-2 py-3 text-right font-semibold sm:px-4">
                          {row.nrr >= 0 ? "+" : ""}{row.nrr.toFixed(3)}
                        </td>
                      </motion.tr>
                    );
                  })}
                </tbody>
              </table>
              <p className="px-4 py-3 text-[12px] text-muted">
                Win = 2 points, tie = 1 point. For NRR, an all-out innings counts as the full overs.{" "}
                {t.teamIds.length <= 2 ? "Both teams go straight to the final."
                  : t.teamIds.length === 3 ? "1st place goes straight to the final; 2nd plays 3rd in the semi-final."
                  : t.teamIds.length === 4 ? "All 4 teams reach the semi-finals (1st v 4th, 2nd v 3rd)."
                  : `Top ${qualifyingSpots(t.teamIds.length)} teams reach the semi-finals.`}
              </p>
            </div>
          )}

          {tab === "awards" && (
            awardRows.length === 0
              ? <EmptyState title="No award points yet"
                  hint="Player of the Tournament points add up from every completed match — finish a match to start the standings." />
              : <div className="rounded-2xl border border-line bg-surface">
                  <h2 className="border-b border-line px-4 py-3 font-extrabold">Player of the Tournament</h2>
                  <table className="w-full text-[12px] sm:text-sm">
                    <thead>
                      <tr className="border-b border-line text-left text-[12px] uppercase tracking-wide text-muted">
                        <th className="px-4 py-3">#</th><th className="px-2 py-3">Player</th>
                        <th className="px-2 py-3 text-center">Matches</th>
                        <th className="px-2 py-3 text-center">Runs</th>
                        <th className="px-2 py-3 text-center">Wickets</th>
                        <th className="px-2 py-3 text-center">Man of the Match</th>
                        <th className="px-4 py-3 text-right">Points</th>
                      </tr>
                    </thead>
                    <tbody>
                      {awardRows.map((row, i) => (
                        <tr key={row.playerId} className={`border-b border-line/60 last:border-0 ${i === 0 ? "bg-accent/10" : ""}`}>
                          <td className="px-2 py-3 font-bold text-muted sm:px-4">{i + 1}</td>
                          <td className="px-2 py-3">
                            <span className="font-bold">{row.name}</span>
                            {i === 0 && <span className="ml-2 rounded bg-accent/15 px-1.5 py-0.5 text-[10px] font-bold text-accent">LEADING</span>}
                            <span className="block text-[12px] text-muted">{row.teamName}</span>
                          </td>
                          <td className="score-num px-2 py-3 text-center">{row.matches}</td>
                          <td className="score-num px-2 py-3 text-center">{row.runs}</td>
                          <td className="score-num px-2 py-3 text-center">{row.wickets}</td>
                          <td className="score-num px-2 py-3 text-center">{row.awards}</td>
                          <td className="score-num px-4 py-3 text-right font-extrabold">{row.points}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="px-4 py-3 text-[12px] text-muted">
                    Same points as Man of the Match, added up over every completed match in this tournament.
                  </p>
                </div>
          )}

          {tab === "bracket" && (
            <div>
              <div className="grid items-center gap-4 md:grid-cols-[1fr_auto_1fr_auto_1fr]">
                <div className="space-y-4">
                  {plan.directFinal ? (
                    <div className="rounded-2xl border border-dashed border-line bg-surface p-4 text-center text-sm text-muted">
                      <p className="mb-1 text-[11px] font-bold uppercase tracking-wide">2 teams</p>
                      Both teams go straight to the final — no semi-finals.
                    </div>
                  ) : plan.byeTeamId ? (
                    <>
                      <div className="rounded-2xl border border-line bg-surface p-4 text-center">
                        <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-muted">Bye to the final</p>
                        <p className="font-extrabold">{teamName(plan.byeTeamId)?.name ?? "1st place"}</p>
                        <p className="text-[12px] text-muted">League winners wait in the final</p>
                      </div>
                      <BracketCard match={semis[0]} teams={data.teams} label="Semi-final · 2nd v 3rd" />
                    </>
                  ) : (
                    <>
                      <BracketCard match={semis[0]} teams={data.teams} label="Semi-final 1" />
                      <BracketCard match={semis[1]} teams={data.teams} label="Semi-final 2" />
                    </>
                  )}
                </div>
                <Swords className="mx-auto hidden text-muted md:block" />
                <BracketCard match={final} teams={data.teams} label="Final" />
                <Crown className="mx-auto hidden text-accent md:block" />
                <div className={`rounded-2xl border p-5 text-center ${champion ? "border-accent/50 bg-accent/10" : "border-dashed border-line bg-surface"}`}>
                  <p className="text-[11px] font-bold uppercase tracking-wide text-muted">Champion</p>
                  {champion ? (
                    <motion.div initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
                      transition={{ type: "spring", stiffness: 260, damping: 18 }} className="mt-2">
                      <TeamBadge team={champion} size={52} />
                      <p className="mt-2 font-extrabold">{champion.name}</p>
                    </motion.div>
                  ) : <p className="mt-2 text-sm text-muted">Decided after the final</p>}
                </div>
              </div>
              <div className="mt-6 flex flex-wrap items-center gap-2.5">
                {semis.length === 0 && !final && league.length > 0 && (
                  <button onClick={makeKnockout} className={btnPrimary}>
                    {plan.directFinal ? "Create the final (both teams)"
                      : plan.byeTeamId ? "Create the semi-final (2nd v 3rd)"
                      : "Create semi-finals from the top 4 teams"}
                  </button>
                )}
                {semis.length > 0 && !final && (
                  <button onClick={makeFinal} disabled={!canMakeFinal} className={btnPrimary}>
                    {plan.byeTeamId
                      ? "Create the final (league winners v semi-final winners)"
                      : "Create the final from the semi-final winners"}
                  </button>
                )}
                {!leagueDone && league.length > 0 && semis.length === 0 && !final && (
                  <p className="text-[13px] font-semibold text-muted">
                    League matches are still to play — knockout teams come from the current table.
                  </p>
                )}
                {semis.length > 0 && !final && !canMakeFinal && (
                  <p className="text-[13px] font-semibold text-muted">
                    Finish the semi-final{semis.length > 1 ? "s" : ""} first — the final is created from the winners.
                  </p>
                )}
              </div>
              {semis.length === 0 && league.length === 0 && (
                <EmptyState title="Knockout stage has not started" hint="Play the league matches first, then create the semi-finals from here." />
              )}
            </div>
          )}

          {tab === "teams" && (
            <div className="grid gap-4 sm:grid-cols-2">
              {t.teamIds.map((tid) => {
                const team = teamName(tid);
                if (!team) return null;
                return (
                  <div key={tid} className="rounded-2xl border border-line bg-surface p-5">
                    <div className="mb-3 flex items-center gap-3">
                      <TeamBadge team={team} size={40} />
                      <h3 className="font-extrabold">{team.name}</h3>
                    </div>
                    <ul className="space-y-1 text-sm">
                      {team.players.map((p, i) => (
                        <li key={p.id} className="flex justify-between gap-3 border-b border-line/50 py-1.5 last:border-0">
                          <span>{i + 1}. {p.name}</span><span className="text-muted">{p.role}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export default function TournamentPage() {
  return <Suspense fallback={<LoadingSkeleton />}><TournamentDetail /></Suspense>;
}
