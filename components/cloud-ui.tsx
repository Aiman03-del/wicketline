"use client";
import { useEffect, useState } from "react";
import { Check, Copy, Link2, ShieldCheck, UserPlus, X } from "lucide-react";
import { useStore } from "@/lib/store";
import { createInvite, liveSlug, matchAccess } from "@/lib/cloud";
import { btnGhost, btnPrimary } from "./ui";

/** Explicit guest -> account import prompt. Never auto-merges. */
export function ImportPrompt() {
  const { importPrompt, resolveImport } = useStore();
  if (!importPrompt) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4">
      <div role="dialog" aria-label="Import guest data"
        className="w-full max-w-md rounded-t-3xl bg-surface p-6 sm:rounded-3xl">
        <h2 className="text-xl font-extrabold">Import your guest data?</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          You have teams, matches or tournaments saved as a guest on this device.
          Import them into your account so they are in the cloud with a public live link?
          If you say no, guest data stays separate on this device only.
        </p>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <button onClick={() => resolveImport(false)} className={btnGhost}>No, keep separate</button>
          <button onClick={() => resolveImport(true)} className={btnPrimary}>Yes, import</button>
        </div>
      </div>
    </div>
  );
}

/** Login modal (Google + Email) reused wherever an action needs an account. */
export function LoginModal({ title, message, onClose, onDone }: {
  title?: string; message?: string; onClose: () => void; onDone: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
      onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title ?? "Log in"}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[88vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-surface p-6 sm:rounded-3xl">
        <div className="mb-1 flex items-start justify-between gap-3">
          <h2 className="text-xl font-extrabold">{title ?? "Log in"}</h2>
          <button onClick={onClose} aria-label="Close"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface2 text-muted transition hover:text-ink">
            <X size={18} /></button>
        </div>
        {message && <p className="mb-3 text-sm leading-relaxed text-muted">{message}</p>}
        <AuthForm onDone={onDone} />
      </div>
    </div>
  );
}

export function AuthForm({ onDone }: { onDone: () => void }) {
  const { signIn, signUp, signInGoogle, cloudReady, user, signOut } = useStore();
  const [tab, setTab] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (user) return (
    <div>
      <p className="text-sm text-muted">Logged in as <b className="text-ink">{user.email}</b>.
        Your data is in the cloud and matches get a public live link.</p>
      <button onClick={async () => { await signOut(); onDone(); }}
        className={`${btnGhost} mt-4 w-full`}>Log out (back to guest data)</button>
    </div>
  );
  if (!cloudReady) return (
    <p className="text-sm leading-relaxed text-muted">
      Cloud login is not configured on this deployment yet, so login is unavailable.
      Guest mode keeps working fully — data stays in this browser only.
    </p>
  );
  const submit = async () => {
    setBusy(true); setMsg(null);
    const err = tab === "in" ? await signIn(email.trim(), password)
      : await signUp(email.trim(), password);
    setBusy(false);
    if (err) setMsg(err);
    else if (tab === "up") setMsg("Account created. If email confirmation is on, check your inbox, then log in.");
    else onDone();
  };
  return (
    <div>
      <div className="mb-4 grid grid-cols-2 rounded-xl bg-surface2 p-1 text-sm font-bold">
        {(["in", "up"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`min-h-10 rounded-lg ${tab === t ? "bg-brand text-white" : "text-muted"}`}>
            {t === "in" ? "Log in" : "Sign up"}
          </button>
        ))}
      </div>
      <label className="mb-3 block text-sm font-bold">Email
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
          autoComplete="email" placeholder="you@example.com"
          className="mt-1 min-h-12 w-full rounded-xl border border-line bg-surface px-3 font-normal" />
      </label>
      <label className="mb-3 block text-sm font-bold">Password
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
          autoComplete={tab === "in" ? "current-password" : "new-password"}
          className="mt-1 min-h-12 w-full rounded-xl border border-line bg-surface px-3 font-normal" />
      </label>
      {msg && <p className="mb-3 rounded-xl bg-surface2 p-3 text-sm font-semibold">{msg}</p>}
      <button onClick={submit} disabled={busy || !email || password.length < 6}
        className={`${btnPrimary} w-full disabled:opacity-50`}>
        {busy ? "Please wait..." : tab === "in" ? "Log in" : "Create account"}
      </button>
      <button onClick={async () => { const e = await signInGoogle(); if (e) setMsg(e); }}
        className={`${btnGhost} mt-3 w-full`}>Continue with Google</button>
      <p className="mt-3 text-xs leading-relaxed text-muted">
        Owner / supervisor has full control and appoints the scorer. Opponent watches
        live read-only. Public link needs no login. Guest data never merges on its own.
      </p>
    </div>
  );
}

/** Share live link + invite scorer/viewer. Cloud mode only. */
export function ShareLive({ matchId }: { matchId: string }) {
  const { user, mode } = useStore();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState("");
  const [invite, setInvite] = useState("");
  const [err, setErr] = useState("");
  if (mode !== "cloud" || !user) return null;
  const access = matchAccess(matchId);
  const url = typeof window !== "undefined"
    ? `${window.location.origin}/live?m=${liveSlug(matchId)}` : "";
  const copy = async (text: string, label: string) => {
    try { await navigator.clipboard.writeText(text); setCopied(label); }
    catch { setCopied("Copy failed — long-press the link"); }
    setTimeout(() => setCopied(""), 2500);
  };
  const makeInvite = async (role: "scorer" | "viewer") => {
    setErr("");
    try {
      const code = await createInvite(matchId, role, user.id);
      setInvite(`${url}&invite=${code}`);
    } catch (e) { setErr(e instanceof Error ? e.message : "Invite failed"); }
  };
  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} className={btnGhost}>
        <Link2 size={16} /> Live link
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-[min(92vw,360px)] rounded-3xl border border-line bg-surface p-4 shadow-xl">
          <div className="mb-2 flex items-center justify-between">
            <b className="flex items-center gap-1.5 text-sm"><ShieldCheck size={16} /> Public live link</b>
            <button onClick={() => setOpen(false)} aria-label="Close"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-surface2"><X size={15} /></button>
          </div>
          <p className="break-all rounded-xl bg-surface2 p-2.5 text-xs font-semibold">{url}</p>
          <button onClick={() => copy(url, "link")} className={`${btnPrimary} mt-2 w-full`}>
            {copied === "link" ? <><Check size={16} /> Copied</> : <><Copy size={16} /> Copy live link</>}
          </button>
          {access?.owner && (
            <>
              <p className="mt-3 text-xs font-bold text-muted">Invite (they log in, then join this match):</p>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                <button onClick={() => makeInvite("scorer")} className={btnGhost}>
                  <UserPlus size={15} /> Scorer</button>
                <button onClick={() => makeInvite("viewer")} className={btnGhost}>
                  <UserPlus size={15} /> Viewer</button>
              </div>
              {invite && (
                <button onClick={() => copy(invite, "invite")}
                  className="mt-2 w-full break-all rounded-xl bg-surface2 p-2.5 text-left text-xs font-semibold">
                  {copied === "invite" ? "Copied invite link" : invite}
                </button>
              )}
            </>
          )}
          {err && <p className="mt-2 text-xs font-bold text-live">{err}</p>}
        </div>
      )}
    </div>
  );
}

export function CloudErrorBanner() {
  const { cloudError } = useStore();
  const [hide, setHide] = useState(false);
  useEffect(() => { setHide(false); }, [cloudError]);
  if (!cloudError || hide) return null;
  return (
    <div className="mx-auto mt-3 flex max-w-5xl items-center gap-2 px-4">
      <p className="flex-1 rounded-xl bg-live/10 p-3 text-sm font-semibold text-live">
        Cloud problem: {cloudError}. Guest data on this device is safe.
      </p>
      <button onClick={() => setHide(true)} aria-label="Dismiss"
        className="flex h-9 w-9 items-center justify-center rounded-full bg-surface2"><X size={16} /></button>
    </div>
  );
}
