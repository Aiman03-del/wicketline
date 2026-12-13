"use client";
import Link from "next/link";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeftRight, ChevronLeft, Undo2, X } from "lucide-react";
import { useStore } from "@/lib/store";
import {
  applyDelivery, bowlerEligibility, matchResult, newInnings, summarise, undoLastBall,
  type DeliveryInput,
} from "@/lib/engine";
import type { ExtraType, Innings, Match, Team, WicketType } from "@/lib/types";
import { BallChip, EmptyState, LoadingSkeleton, ScoreFlip, TeamBadge, btnGhost, btnPrimary } from "@/components/ui";

const WICKETS: { type: WicketType; label: string }[] = [
  { type: "bowled", label: "Bowled" }, { type: "caught", label: "Caught" },
  { type: "lbw", label: "LBW" }, { type: "runout", label: "Run out" },
  { type: "stumped", label: "Stumped" }, { type: "hitwicket", label: "Hit wicket" },
];

function Scorer() {
  const id = useSearchParams().get("id");
  const { data, update } = useStore();
  const [extraMode, setExtraMode] = useState<ExtraType | null>(null);
  const [wicketOpen, setWicketOpen] = useState(false);
  const [runOutRuns, setRunOutRuns] = useState(0);
  const [runOutWho, setRunOutWho] = useState<"striker" | "nonStriker">("striker");
  const [event, setEvent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [setup, setSetup] = useState<{ striker: string; nonStriker: string; bowler: string } | null>(null);
  const eventTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const match = data?.matches.find((m) => m.id === id);
  const teamA = data?.teams.find((t) => t.id === match?.teamAId);
  const teamB = data?.teams.find((t) => t.id === match?.teamBId);
  const inn: Innings | undefined = match?.innings[match.innings.length - 1];
  const batTeam = data?.teams.find((t) => t.id === inn?.battingTeamId);
  const bowlTeam = data?.teams.find((t) => t.id === inn?.bowlingTeamId);
  const summary = useMemo(() => (inn ? summarise(inn) : null), [inn]);
  const target = match && match.innings.length === 2 ? summarise(match.innings[0]).runs + 1 : undefined;

  useEffect(() => () => { if (eventTimer.current) clearTimeout(eventTimer.current); }, []);

  if (!data) return <LoadingSkeleton />;
  if (!match || !teamA || !teamB) return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <EmptyState title="Match not found" action={<Link href="/" className={btnPrimary}>Go home</Link>} />
    </div>
  );

  const playerName = (team: Team | undefined, pid: string | null) =>
    team?.players.find((p) => p.id === pid)?.name ?? "—";

  const flashEvent = (label: string) => {
    setEvent(label);
    if (eventTimer.current) clearTimeout(eventTimer.current);
    eventTimer.current = setTimeout(() => setEvent(null), 1400);
  };

  const saveMatch = (next: Match) => update((d) => {
    const i = d.matches.findIndex((m) => m.id === next.id);
    if (i >= 0) d.matches[i] = next;
    return d;
  });

  const startInnings = (batting: Team, bowling: Team) => {
    const s = setup ?? {
      striker: batting.players[0]?.id, nonStriker: batting.players[1]?.id,
      bowler: bowling.players[bowling.players.length - 1]?.id,
    };
    if (!s.striker || !s.nonStriker || !s.bowler || s.striker === s.nonStriker) {
      setError("Pick two different batters and a bowler."); return;
    }
    const fresh = newInnings(batting.id, bowling.id);
    fresh.started = true; fresh.strikerId = s.striker; fresh.nonStrikerId = s.nonStriker;
    fresh.currentBowlerId = s.bowler;
    const next: Match = JSON.parse(JSON.stringify(match));
    next.battingFirstId = next.battingFirstId ?? batting.id;
    next.innings = [...next.innings.filter((i) => i.started), fresh];
    next.status = "live";
    setSetup(null); setError(null);
    saveMatch(next);
  };

  const deliver = (input: DeliveryInput) => {
    if (!inn) return;
    const res = applyDelivery(match, inn, input, target);
    if (res.error) { setError(res.error); return; }
    setError(null); setExtraMode(null); setWicketOpen(false);
    const next: Match = JSON.parse(JSON.stringify(match));
    next.innings[next.innings.length - 1] = res.innings;
    next.status = "live";
    if (next.innings.length === 2 && res.innings.completed) {
      const r = matchResult(next, data.teams);
      next.result = r.text; next.winnerId = r.winnerId; next.status = "completed";
    }
    saveMatch(next);
    if (res.event === "four") flashEvent("FOUR!");
    else if (res.event === "six") flashEvent("SIX!");
    else if (res.event === "sixout") flashEvent("OUT — hit a six!");
    else if (res.event === "wicket") flashEvent("WICKET!");
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(res.event ? 60 : 12);
  };

  const undo = () => {
    if (!inn || inn.balls.length === 0) return;
    const first = inn.balls[0];
    const restored = undoLastBall(match, inn,
      { strikerId: first.strikerId, nonStrikerId: first.nonStrikerId, bowlerId: first.bowlerId }, target);
    const next: Match = JSON.parse(JSON.stringify(match));
    next.innings[next.innings.length - 1] = restored;
    if (next.status === "completed") { next.status = "live"; next.result = undefined; next.winnerId = undefined; }
    setError(null); setExtraMode(null); setWicketOpen(false);
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(20);
    saveMatch(next);
  };

  /* ---------- Setup screens ---------- */
  const needsFirstInnings = match.innings.length === 0;
  const needsSecondInnings = match.innings.length === 1 && match.innings[0].completed;
  if (needsFirstInnings || needsSecondInnings) {
    const battingOptions = needsFirstInnings ? [teamA, teamB]
      : [data.teams.find((t) => t.id === match.innings[0].bowlingTeamId)!];
    const chosenBatting = setup
      ? data.teams.find((t) => t.players.some((p) => p.id === setup.striker))
      : battingOptions[0];
    const batting = chosenBatting ?? battingOptions[0];
    const bowling = batting.id === teamA.id ? teamB : teamA;
    const sel = setup ?? {
      striker: batting.players[0]?.id ?? "", nonStriker: batting.players[1]?.id ?? "",
      bowler: bowling.players[bowling.players.length - 1]?.id ?? "",
    };
    const picker = (label: string, team: Team, value: string, key: keyof typeof sel) => (
      <label className="block">
        <span className="mb-1.5 block text-[13px] font-bold text-muted">{label}</span>
        <select value={value} onChange={(e) => setSetup({ ...sel, [key]: e.target.value })}
          className="min-h-14 w-full rounded-xl border border-line bg-surface px-3.5 text-base font-semibold">
          {team.players.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.role}</option>)}
        </select>
      </label>
    );
    return (
      <div className="mx-auto max-w-2xl px-4 py-8">
        <Link href={`/match?id=${match.id}`} className="mb-4 inline-flex items-center gap-1 text-sm font-bold text-muted">
          <ChevronLeft size={16} /> Match centre
        </Link>
        <h1 className="text-3xl font-extrabold tracking-tight">
          {needsFirstInnings ? "Start match" : "Start second innings"}
        </h1>
        {needsSecondInnings && (
          <p className="mt-2 text-muted">
            Target <b className="text-ink">{summarise(match.innings[0]).runs + 1}</b> —{" "}
            {battingOptions[0].name} needs {match.overs} overs.
          </p>
        )}
        {needsFirstInnings && (
          <>
            <p className="mt-4 text-[13px] font-bold text-muted">Who bats first?</p>
            <div className="mt-2 grid grid-cols-2 gap-3">
              {battingOptions.map((team) => (
                <button key={team.id}
                  onClick={() => setSetup({
                    striker: team.players[0]?.id ?? "", nonStriker: team.players[1]?.id ?? "",
                    bowler: (team.id === teamA.id ? teamB : teamA).players.at(-1)?.id ?? "",
                  })}
                  className={`flex min-h-20 flex-col items-center justify-center gap-2 rounded-2xl border-2 p-3 font-extrabold transition active:scale-[0.98] ${
                    batting.id === team.id ? "border-brand bg-brand/5" : "border-line bg-surface"}`}>
                  <TeamBadge team={team} size={40} />{team.name}
                </button>
              ))}
            </div>
          </>
        )}
        <div className="mt-5 space-y-4">
          {picker("Striker (faces the first ball)", batting, sel.striker, "striker")}
          {picker("Non-striker", batting, sel.nonStriker, "nonStriker")}
          {picker("Bowler for the first over", bowling, sel.bowler, "bowler")}
        </div>
        <button onClick={() => { setSetup(sel); startInnings(batting, bowling); }}
          className={`${btnPrimary} mt-6 min-h-14 w-full text-lg`}>
          Start innings
        </button>
        {needsSecondInnings && inn && inn.balls.length > 0 && (
          <button onClick={undo}
            className="mt-3 flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl border-2 border-brand/50 bg-surface text-base font-extrabold text-brand transition active:scale-[0.98]">
            <Undo2 size={19} /> Undo last ball of first innings
          </button>
        )}
        <p className="mt-3 text-center text-[13px] text-muted">
          {match.format === "short"
            ? "Short pitch: no free hit after a no-ball, and hitting a six means the batter is out."
            : "Long pitch: international rules, with a free hit after a no-ball."}
        </p>
      </div>
    );
  }

  if (!inn || !summary || !batTeam || !bowlTeam) return <LoadingSkeleton />;
  const outIds = new Set(summary.batting.filter((b) => b.out).map((b) => b.playerId));
  const availableBatters = batTeam.players.filter(
    (p) => !outIds.has(p.id) && p.id !== inn.strikerId && p.id !== inn.nonStrikerId);
  const strikerCard = summary.batting.find((b) => b.playerId === inn.strikerId);
  const nonStrikerCard = summary.batting.find((b) => b.playerId === inn.nonStrikerId);
  const bowlerCard = summary.bowling.find((b) => b.playerId === inn.currentBowlerId);
  const ballsLeft = match.overs * 6 - summary.legalBalls;
  const scoringLocked = inn.completed || !!inn.awaitingBatter || inn.awaitingBowler;

  return (
    <div className="mx-auto max-w-2xl px-4 py-5">
      <div className="mb-3 flex items-center justify-between">
        <Link href={`/match?id=${match.id}`} className="inline-flex items-center gap-1 text-sm font-bold text-muted">
          <ChevronLeft size={16} /> Match centre
        </Link>
        <span className="rounded-full bg-surface2 px-2.5 py-1 text-[11px] font-bold">
          {match.format === "short" ? "SHORT PITCH" : "LONG PITCH"} · {match.overs} OVERS
        </span>
      </div>

      {/* Score header */}
      <section className="relative overflow-hidden rounded-3xl border border-line bg-surface p-5">
        <AnimatePresence>
          {event && (
            <motion.div initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.15 }} transition={{ type: "spring", stiffness: 300, damping: 20 }}
              className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-brand/90">
              <span className="text-5xl font-extrabold tracking-tight text-white">{event}</span>
            </motion.div>
          )}
        </AnimatePresence>
        <div className="flex items-center gap-3">
          <TeamBadge team={batTeam} size={44} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-extrabold">{batTeam.name}</p>
            <p className="text-sm text-muted">
              {target ? `Target ${target} · Need ${Math.max(0, target - summary.runs)} runs off ${ballsLeft} ball`
                : `CRR ${summary.crr}`}
            </p>
          </div>
          <p className="text-right">
            <ScoreFlip value={`${summary.runs}/${summary.wickets}`} className="text-4xl font-extrabold" />
            <span className="score-num block text-sm font-semibold text-muted">({summary.oversText}/{match.overs} overs)</span>
          </p>
        </div>
        <div className="mt-4 space-y-1.5 border-t border-line pt-3.5 text-[15px]">
          <div className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 truncate font-extrabold">{playerName(batTeam, inn.strikerId)} *</span>
            <span className="score-num shrink-0 font-extrabold">{strikerCard ? `${strikerCard.runs} (${strikerCard.balls})` : "0 (0)"}</span>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 truncate font-medium">{playerName(batTeam, inn.nonStrikerId)}</span>
            <span className="score-num shrink-0 font-bold">{nonStrikerCard ? `${nonStrikerCard.runs} (${nonStrikerCard.balls})` : "0 (0)"}</span>
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-line/70 pt-2.5">
            <span className="min-w-0 truncate text-sm text-muted">{playerName(bowlTeam, inn.currentBowlerId)}</span>
            <span className="flex shrink-0 items-center gap-2">
              <span className="score-num whitespace-nowrap text-sm font-extrabold">
                {bowlerCard ? `${bowlerCard.overs}-${bowlerCard.maidens}-${bowlerCard.runs}-${bowlerCard.wickets}` : "0.0-0-0-0"}
              </span>
              {inn.currentBowlerId && (
                <span className="whitespace-nowrap rounded-full bg-surface2 px-2 py-0.5 text-[11px] font-extrabold text-brand">
                  {Math.max(0, bowlerEligibility(inn, inn.currentBowlerId, match.quota).remaining - 1)} ov left
                </span>
              )}
            </span>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] font-extrabold uppercase tracking-wide text-muted">This over</span>
          {summary.thisOver.map((b) => <BallChip key={b.id} label={b.label} freeHit={b.freeHit} />)}
          {inn.nextFreeHit && (
            <span className="rounded-full bg-accent px-2.5 py-1 text-[11px] font-extrabold uppercase text-white">Free hit</span>
          )}
        </div>
      </section>

      {!inn.completed && inn.balls.length > 0 && (
        <button onClick={undo} aria-label="Undo last ball"
          className="mt-3 flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl border-2 border-brand/50 bg-surface text-base font-extrabold text-brand transition hover:border-brand active:scale-[0.98]">
          <Undo2 size={19} /> Undo last ball
          <span className="score-num rounded-full bg-surface2 px-2 py-0.5 text-[12px] font-extrabold">
            {inn.balls[inn.balls.length - 1].label}
          </span>
        </button>
      )}

      {error && <p className="mt-3 rounded-xl bg-live/10 px-4 py-3 text-sm font-bold text-live">{error}</p>}

      {/* Next-batter picker */}
      {inn.awaitingBatter && !inn.completed && (
        <section className="mt-4 rounded-3xl border-2 border-brand/40 bg-surface p-4">
          <h2 className="mb-3 text-lg font-extrabold">Who is the next batter?</h2>
          <div className="grid gap-2">
            {availableBatters.map((p) => (
              <button key={p.id} onClick={() => {
                const next: Match = JSON.parse(JSON.stringify(match));
                const ni = next.innings[next.innings.length - 1];
                if (ni.awaitingBatter === "striker") ni.strikerId = p.id; else ni.nonStrikerId = p.id;
                ni.awaitingBatter = null; saveMatch(next);
              }}
                className="flex min-h-14 items-center justify-between rounded-xl border border-line bg-bg px-4 text-left font-bold transition hover:border-brand active:scale-[0.99]">
                {p.name}<span className="text-sm font-medium text-muted">{p.role}</span>
              </button>
            ))}
            {availableBatters.length === 0 && <p className="text-muted">No batters left.</p>}
          </div>
        </section>
      )}

      {/* Next-bowler picker with quota */}
      {inn.awaitingBowler && !inn.completed && !inn.awaitingBatter && (
        <section className="mt-4 rounded-3xl border-2 border-brand/40 bg-surface p-4">
          <h2 className="mb-1 text-lg font-extrabold">Who bowls the next over?</h2>
          <p className="mb-3 text-[13px] text-muted">Bowlers who are out of quota or bowled the previous over are disabled.</p>
          <div className="grid gap-2">
            {bowlTeam.players.map((p) => {
              const e = bowlerEligibility(inn, p.id, match.quota);
              const card = summary.bowling.find((b) => b.playerId === p.id);
              return (
                <button key={p.id} disabled={!e.ok} onClick={() => {
                  const next: Match = JSON.parse(JSON.stringify(match));
                  const ni = next.innings[next.innings.length - 1];
                  ni.currentBowlerId = p.id; ni.awaitingBowler = false; saveMatch(next);
                }}
                  className="flex min-h-14 items-center justify-between gap-3 rounded-xl border border-line bg-bg px-4 text-left font-bold transition enabled:hover:border-brand enabled:active:scale-[0.99] disabled:opacity-45">
                  <span>{p.name}
                    {card && <span className="score-num block text-[12px] font-medium text-muted">
                      {card.overs} ov · {card.runs} run · {card.wickets} wicket</span>}
                  </span>
                  <span className={`shrink-0 text-right text-[12px] font-bold ${e.ok ? "text-good" : "text-live"}`}>
                    {e.ok ? `${e.remaining} overs left` : e.reason}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {inn.completed && (
        <section className="mt-4 rounded-3xl border border-line bg-surface p-5 text-center">
          <h2 className="text-xl font-extrabold">
            {match.status === "completed" ? match.result : "Innings complete"}
          </h2>
          <p className="mt-1 text-muted">{batTeam.name} {summary.runs}/{summary.wickets} ({summary.oversText} overs)</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2.5">
            <Link href={`/match?id=${match.id}`} className={btnPrimary}>View full scorecard</Link>
            <button onClick={undo} className={btnGhost}><Undo2 size={17} /> Undo last ball</button>
          </div>
        </section>
      )}

      {/* Scoring pad */}
      {!inn.completed && (
        <section className={`mt-4 ${scoringLocked ? "pointer-events-none opacity-40" : ""}`}
          aria-disabled={scoringLocked}>
          {extraMode && (
            <p className="mb-2 rounded-xl bg-accent/15 px-4 py-2.5 text-center text-sm font-extrabold text-accent">
              {extraMode === "wide" ? "Wide" : extraMode === "noball" ? "No ball" : extraMode === "bye" ? "Bye" : "Leg bye"}
              {" "}— now tap the number of runs
            </p>
          )}
          <div className="mb-2 flex items-baseline justify-between">
            <span className="font-extrabold">Tap to score</span>
            <span className="text-[12px] font-semibold text-muted">
              {match.format === "short" ? "Short pitch · 6 = out" : "Long pitch"}{inn.nextFreeHit ? " · Free hit" : ""}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-2.5">
            {[0, 1, 2, 3].map((runs) => (
              <button key={runs}
                onClick={() => deliver({ runs, extraType: extraMode ?? undefined })}
                className="score-num flex min-h-[72px] items-center justify-center rounded-2xl border-2 border-line bg-surface text-3xl font-extrabold text-brand transition hover:border-brand/60 active:scale-95">
                {runs}
              </button>
            ))}
            {[4, 6].map((runs) => (
              <button key={runs}
                onClick={() => deliver({ runs, extraType: extraMode ?? undefined })}
                className="flex min-h-[72px] flex-col items-center justify-center rounded-2xl bg-brand text-white transition active:scale-95">
                <span className="score-num text-3xl font-extrabold">{runs}</span>
                {runs === 6 && match.format === "short" && !extraMode && (
                  <span className="text-[10px] font-extrabold uppercase">6 = OUT!</span>
                )}
              </button>
            ))}
            {([["wide", "WD"], ["noball", "NB"]] as [ExtraType, string][]).map(([type, label]) => (
              <button key={type}
                onClick={() => setExtraMode(extraMode === type ? null : type)}
                className={`min-h-[72px] rounded-2xl border-2 text-xl font-extrabold transition active:scale-95 ${
                  extraMode === type ? "border-accent bg-accent text-white" : "border-line bg-surface text-brand hover:border-accent/70"}`}>
                {label}
              </button>
            ))}
          </div>
          <button onClick={() => setWicketOpen(true)} disabled={!!extraMode}
            className="mt-2.5 min-h-16 w-full rounded-2xl bg-live text-2xl font-extrabold uppercase tracking-wide text-white transition active:scale-[0.98] disabled:opacity-40">
            Wicket
          </button>
          <div className="mt-2.5 grid grid-cols-3 gap-2.5">
            {([["bye", "Bye"], ["legbye", "Leg bye"]] as [ExtraType, string][]).map(([type, label]) => (
              <button key={type}
                onClick={() => setExtraMode(extraMode === type ? null : type)}
                className={`min-h-12 rounded-xl border-2 text-sm font-extrabold transition active:scale-95 ${
                  extraMode === type ? "border-accent bg-accent text-white" : "border-line bg-surface hover:border-accent/70"}`}>
                {label}
              </button>
            ))}
            <button onClick={() => deliver({ runs: 5, extraType: extraMode ?? undefined })}
              className={`${btnGhost} score-num min-h-12 font-extrabold`}>5 run</button>
          </div>
          <button onClick={() => {
              const next: Match = JSON.parse(JSON.stringify(match));
              const ni = next.innings[next.innings.length - 1];
              [ni.strikerId, ni.nonStrikerId] = [ni.nonStrikerId, ni.strikerId];
              saveMatch(next);
            }} className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 text-sm font-bold text-muted transition hover:text-brand">
            <ArrowLeftRight size={15} /> Swap striker (if wrong)
          </button>
          <p className="mt-3 text-center text-[12px] text-muted">
            For a wide, no-ball or bye, tap that button first, then the runs.
          </p>
        </section>
      )}

      {/* Wicket sheet */}
      <AnimatePresence>
        {wicketOpen && (
          <motion.div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => setWicketOpen(false)}>
            <motion.div role="dialog" aria-label="How was the batter out"
              initial={{ y: 60 }} animate={{ y: 0 }} exit={{ y: 60 }}
              transition={{ type: "spring", stiffness: 340, damping: 32 }}
              className="w-full max-w-md rounded-t-3xl bg-surface p-5 sm:rounded-3xl"
              onClick={(e) => e.stopPropagation()}>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-lg font-extrabold">How was the batter out?</h2>
                <button onClick={() => setWicketOpen(false)} aria-label="Close"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-surface2"><X size={18} /></button>
              </div>
              {inn.nextFreeHit && (
                <p className="mb-3 rounded-xl bg-accent/15 px-3 py-2 text-sm font-bold text-accent">
                  Free hit in play — only a run out is possible.
                </p>
              )}
              <div className="grid grid-cols-2 gap-2.5">
                {WICKETS.filter((w) => w.type !== "runout").map(({ type, label }) => (
                  <button key={type} disabled={inn.nextFreeHit}
                    onClick={() => deliver({ runs: 0, wicketType: type })}
                    className="min-h-14 rounded-xl border-2 border-line bg-bg font-extrabold transition hover:border-live active:scale-95 disabled:opacity-40">
                    {label}
                  </button>
                ))}
              </div>
              <div className="mt-4 rounded-2xl bg-surface2 p-4">
                <p className="font-extrabold">Run out</p>
                <p className="mt-2 text-[13px] font-bold text-muted">Who is out?</p>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  {(["striker", "nonStriker"] as const).map((who) => (
                    <button key={who} onClick={() => setRunOutWho(who)}
                      className={`min-h-12 truncate rounded-xl border-2 px-2 text-sm font-bold ${
                        runOutWho === who ? "border-live bg-live/5" : "border-line bg-surface"}`}>
                      {playerName(batTeam, who === "striker" ? inn.strikerId : inn.nonStrikerId)}
                    </button>
                  ))}
                </div>
                <p className="mt-3 text-[13px] font-bold text-muted">How many runs were completed before the run out?</p>
                <div className="mt-1.5 grid grid-cols-4 gap-2">
                  {[0, 1, 2, 3].map((r) => (
                    <button key={r} onClick={() => setRunOutRuns(r)}
                      className={`score-num min-h-12 rounded-xl border-2 text-lg font-extrabold ${
                        runOutRuns === r ? "border-live bg-live/5" : "border-line bg-surface"}`}>{r}</button>
                  ))}
                </div>
                <button onClick={() => deliver({ runs: runOutRuns, wicketType: "runout", outBatter: runOutWho })}
                  className="mt-3 min-h-13 w-full rounded-xl bg-live py-3.5 font-extrabold text-white active:scale-[0.98]">
                  Confirm run out
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function ScorePage() {
  return <Suspense fallback={<LoadingSkeleton />}><Scorer /></Suspense>;
}
