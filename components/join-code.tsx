"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, KeyRound, Loader2, Share2, Users, X } from "lucide-react";
import { useStore } from "@/lib/store";
import { ensureTournamentCode, findTournamentByCode, listTournamentMembers, tournamentAccess, type TournamentMember } from "@/lib/cloud";
import { normalizeJoinCode } from "@/lib/join-code";
import { btnGhost, btnPrimary } from "./ui";
import { LoginModal } from "./cloud-ui";

/** eFootball-style room entry: "Join tournament" button beside
 *  "Create tournament" opens a modal; entering the code in the modal
 *  validates it, then takes you to the tournament room. Joining requires
 *  login: guests get the login modal first, then the code modal. */
export function JoinTournamentButton({ className }: { className?: string }) {
  const { user } = useStore();
  const [step, setStep] = useState<null | "login" | "code">(null);

  // Return from Google login: reopen the code modal automatically.
  useEffect(() => {
    if (!user) return;
    try {
      if (sessionStorage.getItem("wicketline:pending-join") === "code") {
        sessionStorage.removeItem("wicketline:pending-join");
        setStep("code");
      }
    } catch { /* private mode */ }
  }, [user]);

  const start = () => {
    if (user) { setStep("code"); return; }
    try { sessionStorage.setItem("wicketline:pending-join", "code"); } catch { /* ignore */ }
    setStep("login");
  };
  return (
    <>
      <button type="button" onClick={start}
        className={className ?? btnPrimary}>
        <KeyRound size={17} /> Join tournament
      </button>
      {step === "login" && (
        <LoginModal title="Log in to join"
          message="Joining a tournament needs an account. Log in with Google or email, then enter the room code."
          onClose={() => setStep(null)}
          onDone={() => setStep("code")} />
      )}
      {step === "code" && <JoinTournamentModal onClose={() => setStep(null)} />}
    </>
  );
}

function JoinTournamentModal({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  const go = async () => {
    const normalized = normalizeJoinCode(code);
    if (!normalized) {
      setErr("That code does not look right. Codes look like WL-7K4P9Q — check and try again.");
      return;
    }
    setBusy(true); setErr("");
    try {
      const found = await findTournamentByCode(normalized);
      if (!found) {
        setErr("No tournament found for this code. Check the code and try again.");
        setBusy(false);
        return;
      }
      onClose();
      router.push(`/tournament?code=${normalized}`);
    } catch {
      setErr("Could not check that code. Check your connection and try again.");
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
      onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Join tournament"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-3xl bg-surface p-6 sm:rounded-3xl">
        <div className="flex items-start justify-between gap-3">
          <h2 className="flex items-center gap-2 text-xl font-extrabold">
            <KeyRound size={20} className="text-brand" /> Join tournament
          </h2>
          <button type="button" onClick={onClose} aria-label="Close"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface2 text-muted transition hover:text-ink">
            <X size={18} />
          </button>
        </div>
        <p className="mt-1.5 text-sm leading-relaxed text-muted">
          Enter the room code from the organizer to open the tournament and join it.
        </p>
        <form className="mt-4" onSubmit={(e) => { e.preventDefault(); void go(); }}>
          <input ref={inputRef} value={code} aria-label="Tournament join code"
            onChange={(e) => { setCode(e.target.value.toUpperCase()); setErr(""); }}
            placeholder="WL-XXXXXX" autoCapitalize="characters" autoCorrect="off" spellCheck={false}
            className="score-num min-h-16 w-full rounded-2xl border border-line bg-surface px-4 text-center text-3xl font-extrabold uppercase tracking-[0.18em] placeholder:text-muted/50" />
          {err && <p className="mt-2.5 text-sm font-bold text-live">{err}</p>}
          <button type="submit" disabled={busy}
            className={`${btnPrimary} mt-4 min-h-14 w-full text-base`}>
            {busy ? <><Loader2 size={18} className="animate-spin" /> Checking code...</> : "Join tournament"}
          </button>
        </form>
      </div>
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
        this tournament. Players log in, enter the code, and join the tournament.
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
            Share this code with your players. They log in on Wicketline, tap
            Join tournament, enter this code, and join.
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
