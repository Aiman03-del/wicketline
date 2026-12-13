"use client";
import Link from "next/link";
import { motion } from "framer-motion";
import { PlusCircle, Trophy } from "lucide-react";
import { useStore } from "@/lib/store";
import { EmptyState, fadeUp, LoadingSkeleton, btnPrimary } from "@/components/ui";

export default function Tournaments() {
  const { data } = useStore();
  if (!data) return <LoadingSkeleton />;
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 text-3xl font-extrabold tracking-tight">
          <Trophy className="text-brand" /> Tournaments
        </h1>
        <Link href="/create?tab=tournament" className={btnPrimary}><PlusCircle size={18} /> নতুন tournament</Link>
      </div>
      {data.tournaments.length === 0 ? (
        <EmptyState title="কোনো tournament নেই"
          hint="Long pitch হোক বা short pitch — preset বেছে এক মিনিটে বানিয়ে ফেলুন।"
          action={<Link href="/create?tab=tournament" className={btnPrimary}>Tournament বানান</Link>} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {data.tournaments.map((t, i) => {
            const ms = data.matches.filter((m) => m.tournamentId === t.id);
            const final = ms.find((m) => m.stage === "final" && m.status === "completed");
            const champ = final?.winnerId ? data.teams.find((x) => x.id === final.winnerId) : undefined;
            const liveCount = ms.filter((m) => m.status === "live").length;
            return (
              <motion.div key={t.id} {...fadeUp} transition={{ ...fadeUp.transition, delay: i * 0.05 }}>
                <Link href={`/tournament?id=${t.id}`}
                  className="block rounded-2xl border border-line bg-surface p-5 transition hover:border-brand/50 hover:shadow-md">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="text-lg font-extrabold leading-snug">{t.name}</h2>
                    <span className="shrink-0 rounded-full bg-surface2 px-2.5 py-1 text-[11px] font-bold">
                      {t.format === "short" ? "SHORT PITCH" : "LONG PITCH"}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm text-muted">
                    {t.teamIds.length} team · {t.overs} overs · প্রতি দলে {t.playersPerSide} জন
                  </p>
                  <p className="text-sm text-muted">{t.venue}</p>
                  <p className="mt-3 text-sm font-semibold">
                    {champ ? <span className="text-accent">Champion: {champ.name}</span>
                      : liveCount ? <span className="text-live">{liveCount}টা match এখন live</span>
                      : <span className="text-brand">{ms.filter((m) => m.status === "completed").length}/{ms.length} match শেষ</span>}
                  </p>
                </Link>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
