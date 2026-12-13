"use client";
import { useState } from "react";
import { Award, ChevronDown, Trophy } from "lucide-react";
import { manOfTheMatch } from "@/lib/awards";
import type { Match, Team } from "@/lib/types";

/** Man of the Match card: automatic points winner with breakdown and
 *  runners-up; the supervisor can override the choice. */
export function ManOfMatchCard({ match, teams, onOverride }: {
  match: Match;
  teams: Team[];
  /** store the supervisor's pick (player id), or undefined for automatic */
  onOverride?: (playerId: string | undefined) => void;
}) {
  const [changing, setChanging] = useState(false);
  const [howOpen, setHowOpen] = useState(false);
  const motm = manOfTheMatch(match, teams);
  if (!motm) return null;
  const { winner, automatic, runnersUp, candidates, overridden } = motm;
  const squadPlayers = teams
    .filter((t) => t.id === match.teamAId || t.id === match.teamBId)
    .flatMap((t) => t.players.map((p) => ({ ...p, teamName: t.name })));

  return (
    <section className="mt-4 rounded-3xl border-2 border-accent/60 bg-surface p-5 text-left">
      <p className="flex items-center gap-2 text-[12px] font-extrabold uppercase tracking-[0.14em] text-accent">
        <Trophy size={16} /> Man of the Match
      </p>
      <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight">{winner.name}</h2>
      <p className="text-sm font-semibold text-muted">
        {winner.teamName}{winner.figures ? ` · ${winner.figures}` : ""}
      </p>
      <p className="score-num mt-2 text-lg font-extrabold text-brand">
        {winner.points} points
        {overridden && (
          <span className="ml-2 rounded-full bg-accent/15 px-2 py-0.5 align-middle text-[11px] font-extrabold uppercase text-accent">
            Supervisor&apos;s choice
          </span>
        )}
      </p>
      {overridden && (
        <p className="mt-1 text-[13px] text-muted">
          By points it was {automatic.name} ({automatic.points} points) — the supervisor chose {winner.name}.
        </p>
      )}

      {winner.breakdown.length > 0 && (
        <ul className="mt-3 space-y-1 border-t border-line pt-3 text-sm">
          {winner.breakdown.map((line, i) => (
            <li key={i} className="flex items-baseline justify-between gap-3">
              <span className="text-muted">{line.label}</span>
              <span className={`score-num shrink-0 font-extrabold ${line.points < 0 ? "text-live" : ""}`}>
                {line.points > 0 ? `+${line.points}` : line.points}
              </span>
            </li>
          ))}
        </ul>
      )}

      {runnersUp.length > 0 && (
        <p className="mt-3 border-t border-line pt-3 text-sm text-muted">
          <span className="font-extrabold text-ink">Runners-up: </span>
          {runnersUp.map((c, i) => (
            <span key={c.playerId}>
              {i > 0 && " · "}{candidates.findIndex((x) => x.playerId === c.playerId) + 1}. {c.name} ({c.teamName}, {c.points} pts)
            </span>
          ))}
        </p>
      )}

      <button type="button" onClick={() => setHowOpen(!howOpen)} aria-expanded={howOpen}
        className="mt-3 flex min-h-11 items-center gap-1 text-sm font-bold text-brand">
        How is this decided?
        <ChevronDown size={16} className={`transition ${howOpen ? "rotate-180" : ""}`} />
      </button>
      {howOpen && (
        <div className="rounded-2xl bg-surface2 p-4 text-[13px] leading-relaxed text-muted">
          <p><b className="text-ink">Batting:</b> 1 point per run, four +1, six +2 (long pitch only — on short
            pitch a six is out: no runs, no bonus, −5 points). 30+ runs +10, 50+ runs +20 (highest tier only).
            Not out +10. Strike rate over 150 +10, under 100 −5 (after facing 10 balls).</p>
          <p className="mt-1.5"><b className="text-ink">Bowling:</b> wicket 20 points, maiden over 10,
            economy under 6 +10, over 10 −5 (after bowling 1 over).</p>
          <p className="mt-1.5"><b className="text-ink">Fielding:</b> catch, run out or stumping 10 points each
            (when the fielder is recorded). <b className="text-ink">Winning team</b> player +10.</p>
          <p className="mt-1.5">Ties go to the winning-team player, then batting + bowling points.
            The supervisor can change the winner below.</p>
        </div>
      )}

      {!onOverride ? null : !changing ? (
        <button type="button" onClick={() => setChanging(true)}
          className="mt-2 flex min-h-11 items-center gap-1.5 text-sm font-bold text-brand">
          <Award size={16} /> Change Man of the Match
        </button>
      ) : (
        <div className="mt-3 border-t border-line pt-3">
          <p className="mb-2 text-sm font-extrabold">Supervisor: pick the Man of the Match</p>
          <div className="grid gap-2">
            {candidates.map((c) => (
              <button key={c.playerId} type="button"
                onClick={() => { onOverride?.(c.playerId === automatic.playerId ? undefined : c.playerId); setChanging(false); }}
                className={`flex min-h-12 items-center justify-between gap-3 rounded-xl border px-3.5 text-left text-sm font-bold transition active:scale-[0.99] ${
                  c.playerId === winner.playerId ? "border-accent bg-accent/10" : "border-line bg-bg"}`}>
                <span className="min-w-0 truncate">{c.name}
                  <span className="block truncate text-[12px] font-medium text-muted">{c.teamName} · {c.figures}</span>
                </span>
                <span className="score-num shrink-0 font-extrabold">{c.points} pts</span>
              </button>
            ))}
            {squadPlayers.filter((p) => !candidates.some((c) => c.playerId === p.id)).map((p) => (
              <button key={p.id} type="button"
                onClick={() => { onOverride?.(p.id); setChanging(false); }}
                className={`flex min-h-12 items-center justify-between gap-3 rounded-xl border px-3.5 text-left text-sm font-bold transition active:scale-[0.99] ${
                  p.id === winner.playerId ? "border-accent bg-accent/10" : "border-line bg-bg"}`}>
                <span className="min-w-0 truncate">{p.name}
                  <span className="block truncate text-[12px] font-medium text-muted">{p.teamName}</span>
                </span>
                <span className="score-num shrink-0 font-extrabold">0 pts</span>
              </button>
            ))}
          </div>
          <button type="button" onClick={() => setChanging(false)}
            className="mt-2 min-h-11 text-sm font-bold text-muted">Cancel</button>
        </div>
      )}
    </section>
  );
}
