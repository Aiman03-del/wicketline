"use client";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, ClipboardList, Play, Trophy } from "lucide-react";
import { useStore } from "@/lib/store";
import { EmptyState, fadeUp, LoadingSkeleton, MatchCard, btnGhost, btnPrimary } from "@/components/ui";

export default function Home() {
  const { data } = useStore();
  if (!data) return <LoadingSkeleton />;
  const live = data.matches.filter((m) => m.status === "live");
  const upcoming = data.matches.filter((m) => m.status === "upcoming").slice(0, 4);
  const results = data.matches.filter((m) => m.status === "completed").slice(-4).reverse();

  return (
    <div className="mx-auto max-w-5xl px-4">
      <motion.section {...fadeUp} className="py-8 md:py-12">
        <p className="text-[13px] font-bold uppercase tracking-[0.14em] text-accent">Long pitch · Short pitch</p>
        <h1 className="mt-2 max-w-2xl text-4xl font-extrabold leading-[1.08] tracking-tight md:text-5xl">
          মাঠের খেলা, এখন live scoreboard-এ।
        </h1>
        <p className="mt-3 max-w-xl text-[16px] leading-relaxed text-muted">
          Tournament বানান, fixture সাজান, phone থেকে এক tap-এ ball-by-ball score দিন।
          Points table, NRR আর knockout bracket — হিসাব সব automatic।
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/create" className={btnPrimary}><Play size={18} /> নতুন খেলা শুরু করুন</Link>
          <Link href="/tournaments" className={btnGhost}><Trophy size={17} /> Tournaments দেখুন</Link>
        </div>
        <div className="mt-8 grid gap-3 sm:grid-cols-3">
          {[
            ["1 · Tournament বানান", "Long না short pitch, কয় over — preset থেকে বেছে নিন।"],
            ["2 · Team ও fixture", "Team যোগ করলেই fixture আর points table তৈরি।"],
            ["3 · Score দিন", "বড় বড় button, এক হাতে — run, wicket, wide সব এক tap-এ।"],
          ].map(([t, d]) => (
            <div key={t} className="rounded-2xl border border-line bg-surface p-4">
              <p className="font-bold">{t}</p><p className="mt-1 text-sm text-muted">{d}</p>
            </div>
          ))}
        </div>
      </motion.section>

      {live.length > 0 && (
        <section className="pb-8">
          <h2 className="mb-3 flex items-center gap-2 text-xl font-extrabold">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-live" /> এখন live
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {live.map((m, i) => <MatchCard key={m.id} match={m} teams={data.teams} index={i} />)}
          </div>
        </section>
      )}

      <section className="pb-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xl font-extrabold">Tournaments</h2>
          <Link href="/tournaments" className="flex items-center gap-1 text-sm font-bold text-brand">
            সব দেখুন <ArrowRight size={15} />
          </Link>
        </div>
        {data.tournaments.length === 0 ? (
          <EmptyState title="এখনো কোনো tournament নেই"
            hint="প্রথম tournament বানাতে এক মিনিটও লাগবে না।"
            action={<Link href="/create" className={btnPrimary}>Tournament বানান</Link>} />
        ) : (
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
                      {t.teamIds.length} team · {t.overs} overs · {t.playersPerSide} জন করে · {t.venue}
                    </p>
                    <p className="mt-3 text-sm font-semibold text-brand">
                      {champ ? `Champion: ${champ.name}` :
                        `${ms.filter((m) => m.status === "completed").length}/${ms.length} match শেষ`}
                    </p>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        )}
      </section>

      {upcoming.length > 0 && (
        <section className="pb-8">
          <h2 className="mb-3 text-xl font-extrabold">সামনের খেলা</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {upcoming.map((m, i) => <MatchCard key={m.id} match={m} teams={data.teams} index={i} />)}
          </div>
        </section>
      )}

      {results.length > 0 && (
        <section className="pb-4">
          <h2 className="mb-3 flex items-center gap-2 text-xl font-extrabold">
            <ClipboardList size={20} className="text-brand" /> সাম্প্রতিক result
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {results.map((m, i) => <MatchCard key={m.id} match={m} teams={data.teams} index={i} />)}
          </div>
        </section>
      )}
    </div>
  );
}
