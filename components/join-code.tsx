"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, KeyRound, Share2, Users } from "lucide-react";
import { useStore } from "@/lib/store";
import { ensureTournamentCode, listTournamentMembers, tournamentAccess, type TournamentMember } from "@/lib/cloud";
import { normalizeJoinCode } from "@/lib/join-code";
import { btnGhost, btnPrimary } from "./ui";

/** eFootball-style room entry: type the code, land in the tournament room.
 *  No login needed to view or join. */
export function JoinWithCode() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const go = () => {
    const normalized = normalizeJoinCode(code);
    if (!normalized) {
      setErr("That code does not look right. Codes look like WL-7K4P9Q — check and try again.");
      return;
    }
    router.push(`/tournament?code=${normalized}`);
  };
  return (
    <div className="rounded-3xl border border-brand/25 bg-brand/[0.04] p-5">
      <h2 className="flex items-center gap-2 font-extrabold">
        <KeyRound size={19} className="text-brand" /> Join a tournament with a code
      </h2>
      <p className="mt-1 text-sm text-muted">
        Got a room code from the organizer? Enter it to see the tournament and
        join — no account needed, just your name.
      </p>
      <div className="mt-3 flex flex-col gap-2.5 sm:flex-row">
        <input value={code} aria-label="Tournament join code"
          onChange={(e) => { setCode(e.target.value.toUpperCase()); setErr(""); }}
          onKeyDown={(e) => { if (e.key === "Enter") go(); }}
          placeholder="WL-XXXXXX" autoCapitalize="characters" autoCorrect="off" spellCheck={false}
          className="score-num min-h-14 flex-1 rounded-2xl border border-line bg-surface px-4 text-center text-2xl font-extrabold uppercase tracking-[0.18em] placeholder:text-muted/50" />
        <button onClick={go} className={`${btnPrimary} min-h-14 px-7 text-base`}>Enter room</button>
      </div>
      {err && <p className="mt-2 text-sm font-bold text-live">{err}</p>}
    </div>
  );
}

export function MembersList({ members }: { members: TournamentMember[] }) {
  if (members.length === 0)
    return <p className="text-sm text-muted">Nobody has joined with the code yet. Share it with your players.</p>;
  return (
    <ul className="space-y-1.5">
      {members.map((m, i) => (
        <li key={`${m.displayName}-${m.createdAt}-${i}`}
          className="flex items-center justify-between gap-3 rounded-xl bg-surface2 px-3.5 py-2.5 text-sm">
          <span className="font-bold">{i + 1}. {m.displayName}</span>
          <span className="rounded-full bg-brand/10 px-2 py-0.5 text-[11px] font-bold uppercase text-brand">
            {m.role}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Big room code on the owner's tournament page + who joined.
 *  Guest tournaments have no code until the owner logs in. */
export function TournamentCodePanel({ tournamentId }: { tournamentId: string }) {
  const { user, mode } = useStore();
  const [code, setCode] = useState("");
  const [members, setMembers] = useState<TournamentMember[] | null>(null);
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState("");
  const access = tournamentAccess(tournamentId);

  useEffect(() => {
    if (mode !== "cloud" || !user) return;
    let live = true;
    listTournamentMembers(tournamentId)
      .then((m) => { if (live) setMembers(m); })
      .catch(() => { if (live) setMembers([]); });
    if (access === "viewer" || access === "scorer") return () => { live = false; };
    // Owner (or just created, access not recorded yet): fetch/create code.
    // A brand-new tournament may still be saving — retry a few times.
    let tries = 0;
    const attempt = () => {
      ensureTournamentCode(tournamentId)
        .then((c) => { if (live) { setCode(c); setErr(""); } })
        .catch((e) => {
          if (!live) return;
          if (++tries < 4) setTimeout(attempt, 1500);
          else setErr(e instanceof Error ? e.message : "Could not load the join code");
        });
    };
    attempt();
    return () => { live = false; };
  }, [tournamentId, mode, user, access]);

  if (mode !== "cloud" || !user) return (
    <div className="mt-5 rounded-3xl border border-dashed border-line bg-surface p-5">
      <h2 className="flex items-center gap-2 font-extrabold">
        <KeyRound size={19} className="text-brand" /> Tournament join code
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-muted">
        Log in as the organizer to get a room code like <b className="text-ink">WL-7K4P9Q</b> for
        this tournament. Players enter the code and join with just their name — no account needed for them.
      </p>
    </div>
  );

  const copy = async (text: string, label: string) => {
    try { await navigator.clipboard.writeText(text); setCopied(label); }
    catch { setCopied("Copy failed — long-press the code"); }
    setTimeout(() => setCopied(""), 2500);
  };
  const share = async () => {
    const url = `${window.location.origin}/tournament?code=${code}`;
    const text = `Join my Wicketline tournament room with code ${code}: ${url}`;
    if (navigator.share) { try { await navigator.share({ title: "Wicketline tournament", text, url }); return; } catch { /* fall through */ } }
    void copy(text, "share");
  };

  return (
    <div className="mt-5 rounded-3xl border border-brand/25 bg-brand/[0.04] p-5">
      <h2 className="flex items-center gap-2 font-extrabold">
        <KeyRound size={19} className="text-brand" /> Tournament join code
      </h2>
      {access === "viewer" || access === "scorer" ? (
        <p className="mt-1 text-sm text-muted">
          You joined this tournament room as a {access}. The organizer shares the code with players.
        </p>
      ) : code ? (
        <>
          <p className="mt-1 text-sm text-muted">
            Share this code with your players. They enter it on Wicketline and join
            with just their name — no account needed.
          </p>
          <p className="score-num mt-3 rounded-2xl bg-brand px-4 py-4 text-center text-4xl font-extrabold tracking-[0.14em] text-white sm:text-5xl">
            {code}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <button onClick={() => copy(code, "code")} className={btnGhost}>
              {copied === "code" ? <><Check size={16} /> Copied</> : <><Copy size={16} /> Copy code</>}
            </button>
            <button onClick={share} className={btnPrimary}>
              <Share2 size={16} /> {copied === "share" ? "Copied" : "Share code"}
            </button>
          </div>
        </>
      ) : err ? (
        <p className="mt-2 text-sm font-bold text-live">
          Join code could not be loaded: {err}
        </p>
      ) : (
        <p className="mt-2 text-sm font-semibold text-muted">Loading your join code...</p>
      )}
      <h3 className="mb-2 mt-5 flex items-center gap-2 text-sm font-extrabold uppercase tracking-wide text-muted">
        <Users size={16} /> Joined players{members ? ` (${members.length})` : ""}
      </h3>
      {members === null
        ? <p className="text-sm text-muted">Loading...</p>
        : <MembersList members={members} />}
    </div>
  );
}
