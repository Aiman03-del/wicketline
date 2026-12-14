"use client";
import { useState } from "react";
import { Trash2, X } from "lucide-react";
import { useStore } from "@/lib/store";
import { deleteMatch, deleteTeam, deleteTournament } from "@/lib/delete";

/** Individual delete with confirm modal (tournament / match / team). */
export function DeleteButton({ kind, id, name, onDeleted, className }: {
  kind: "tournament" | "match" | "team"; id: string; name: string;
  onDeleted?: () => void; className?: string;
}) {
  const { update, flushSave } = useStore();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const label = kind === "tournament" ? "Delete tournament"
    : kind === "match" ? "Delete match" : "Delete team";
  const detail = kind === "tournament"
    ? "Its matches will be deleted too."
    : kind === "team" ? "Matches involving this team will be deleted too."
    : "This match and its scorecard will be deleted.";
  const confirm = async () => {
    setBusy(true);
    update((d) => kind === "tournament" ? deleteTournament(d, id)
      : kind === "match" ? deleteMatch(d, id) : deleteTeam(d, id));
    await flushSave();
    setBusy(false); setOpen(false); onDeleted?.();
  };
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}
        className={className ?? "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-live/50 bg-surface px-4 text-sm font-bold text-live transition hover:border-live active:scale-[0.98]"}>
        <Trash2 size={16} /> {label}
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
          onClick={() => setOpen(false)}>
          <div role="dialog" aria-modal="true" aria-label={label}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-2xl bg-surface p-6 sm:rounded-2xl">
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-xl font-extrabold">{label}?</h2>
              <button type="button" aria-label="Close" onClick={() => setOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-surface2 text-muted">
                <X size={18} />
              </button>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              <b className="text-ink">{name}</b> will be deleted. {detail} This cannot be undone.
            </p>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <button type="button" onClick={() => setOpen(false)}
                className="min-h-12 rounded-xl border border-line bg-surface px-4 text-sm font-bold">Cancel</button>
              <button type="button" disabled={busy} onClick={() => void confirm()}
                className="min-h-12 rounded-xl bg-live px-4 text-sm font-extrabold text-white disabled:opacity-50">
                {busy ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
