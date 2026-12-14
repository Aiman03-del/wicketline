"use client";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Search, Undo2, UserPlus } from "lucide-react";

export type PickerItem = {
  id: string;
  label: string;
  sub?: string;
  right?: string;
  rightSub?: string;
  dashed?: boolean;
  group?: string;
};

/**
 * "Who is next?" modal, the way scorer apps do it: scoring waits, a popup
 * asks, you tap a player from the list or type a name — typing filters the
 * list, and a name that is not in the squad can be added on the spot.
 * The caller decides who is in the list (exclusions live there).
 */
export function PlayerPickerModal({
  open, title, subtitle, items, emptyText, canAdd, addLabel, searchLabel,
  error, onPick, onAdd, onUndo,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  items: PickerItem[];
  emptyText?: string;
  canAdd: boolean;
  addLabel: string; // e.g. "Add batter"
  searchLabel: string; // aria-label / placeholder base, e.g. "batsman"
  error?: string | null;
  onPick: (id: string) => void;
  onAdd: (name: string) => void;
  onUndo?: () => void;
}) {
  const [query, setQuery] = useState("");
  useEffect(() => { if (open) setQuery(""); }, [open, title]);

  const q = query.trim().toLowerCase();
  const shown = useMemo(
    () => (q ? items.filter((i) => i.label.toLowerCase().includes(q)) : items),
    [items, q],
  );
  const exact = items.some((i) => i.label.split(" · ")[0].toLowerCase() === q);
  const showAdd = canAdd && q.length > 0 && !exact;

  let lastGroup: string | undefined;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.12 } }}
          role="dialog" aria-modal="true" aria-label={title}>
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
            transition={{ duration: 0.15 }}
            className="flex max-h-[calc(100dvh-1rem)] w-full max-w-md flex-col rounded-t-2xl bg-surface p-4 sm:max-h-[calc(100dvh-2rem)] sm:rounded-2xl">
            <h2 className="text-xl font-extrabold">{title}</h2>
            {subtitle && <p className="mt-0.5 text-[13px] text-muted">{subtitle}</p>}

            <div className="relative mt-3">
              <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && showAdd) onAdd(query.trim()); }}
                aria-label={`Search or type a new ${searchLabel} name`}
                placeholder={canAdd ? `Search, or type a new ${searchLabel} name` : `Search ${searchLabel}s`}
                autoComplete="off"
                className="min-h-14 w-full rounded-xl border border-line bg-bg pl-11 pr-3.5 text-base font-semibold" />
            </div>

            {error && (
              <p className="mt-3 rounded-xl bg-live/10 px-4 py-3 text-sm font-bold text-live">{error}</p>
            )}

            <div className="mt-3 grid gap-2 overflow-y-auto pb-1">
              {shown.map((item) => {
                const heading = item.group && item.group !== lastGroup ? item.group : null;
                lastGroup = item.group;
                return (
                  <div key={item.id} className="contents">
                    {heading && (
                      <p className="pt-1 text-[12px] font-extrabold uppercase tracking-wide text-muted">
                        {heading}
                      </p>
                    )}
                    <button type="button" onClick={() => onPick(item.id)}
                      className={`flex min-h-14 items-center justify-between gap-3 rounded-xl border bg-bg px-4 text-left font-bold hover:border-brand active:opacity-80 ${
                        item.dashed ? "border-dashed border-line" : "border-line"}`}>
                      <span className="min-w-0">
                        <span className="block truncate">{item.label}</span>
                        {item.sub && (
                          <span className="score-num block text-[12px] font-medium text-muted">{item.sub}</span>
                        )}
                      </span>
                      {item.right && (
                        <span className="shrink-0 text-right text-[12px] font-bold text-good">
                          {item.right}
                          {item.rightSub && (
                            <span className="block font-semibold text-muted">{item.rightSub}</span>
                          )}
                        </span>
                      )}
                    </button>
                  </div>
                );
              })}
              {shown.length === 0 && !showAdd && (
                <p className="rounded-xl bg-surface2 px-4 py-3 text-sm font-semibold text-muted">
                  {q ? `No player matches “${query.trim()}”.` : emptyText ?? "No players available."}
                </p>
              )}
              {showAdd && (
                <button type="button" onClick={() => onAdd(query.trim())}
                  className="flex min-h-14 items-center gap-2.5 rounded-xl border-2 border-dashed border-brand/50 bg-bg px-4 text-left font-extrabold text-brand hover:border-brand active:opacity-80">
                  <UserPlus size={19} className="shrink-0" />
                  <span className="min-w-0 truncate">{addLabel}: “{query.trim()}”</span>
                </button>
              )}
            </div>

            {onUndo && (
              <button type="button" onClick={onUndo}
                className="mt-3 flex min-h-12 w-full shrink-0 items-center justify-center gap-2 rounded-xl border border-line text-sm font-extrabold text-muted active:opacity-80">
                <Undo2 size={17} /> Wrong ball? Undo last ball
              </button>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
