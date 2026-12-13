"use client";
import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Download, Play, RotateCcw, Trash2, Upload } from "lucide-react";
import { useStore } from "@/lib/store";
import { quotaFor, quotaSummary } from "@/lib/engine";
import type { Format, Match, Quota, Team, Tournament } from "@/lib/types";
import { uid } from "@/lib/types";
import { inputCls, labelCls, LoadingSkeleton, btnGhost, btnPrimary } from "@/components/ui";

const OVER_PRESETS = [5, 8, 10, 12, 15, 20, 50];
const COLORS = ["#14532d", "#7c2d12", "#1e3a5f", "#713f12", "#581c87", "#831843", "#0f766e", "#374151"];

/** Sensible short-pitch defaults matching local patterns:
 *  8ov → one bowler 3, rest 2 · 10ov → two bowlers 3 · 12ov → one bowler 4, rest 3 */
function suggestQuota(overs: number): Quota {
  if (overs <= 6) return { normalMax: 1, exceedCount: 1, exceedMax: 2 };
  if (overs <= 8) return { normalMax: 2, exceedCount: 1, exceedMax: 3 };
  if (overs <= 10) return { normalMax: 2, exceedCount: 2, exceedMax: 3 };
  if (overs <= 12) return { normalMax: 3, exceedCount: 1, exceedMax: 4 };
  return { normalMax: Math.floor(overs / 4), exceedCount: 1, exceedMax: Math.floor(overs / 4) + 1 };
}

function FormatPicker({ value, onChange }: { value: Format; onChange: (f: Format) => void }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {([
        ["short", "Short pitch", "6 মারলে out · free hit নেই · quota নিজের মতো"],
        ["long", "Long pitch", "আন্তর্জাতিক নিয়ম · free hit আছে"],
      ] as [Format, string, string][]).map(([f, title, desc]) => (
        <button key={f} type="button" onClick={() => onChange(f)}
          className={`min-h-24 rounded-2xl border-2 p-4 text-left transition active:scale-[0.98] ${
            value === f ? "border-brand bg-brand/5" : "border-line bg-surface"}`}>
          <span className="block text-lg font-extrabold">{title}</span>
          <span className="mt-1 block text-[13px] leading-snug text-muted">{desc}</span>
        </button>
      ))}
    </div>
  );
}

function OversPicker({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {OVER_PRESETS.map((o) => (
          <button key={o} type="button" onClick={() => onChange(o)}
            className={`score-num min-h-12 min-w-14 rounded-xl border-2 px-3 text-base font-extrabold transition active:scale-95 ${
              value === o ? "border-brand bg-brand text-white" : "border-line bg-surface"}`}>
            {o}
          </button>
        ))}
        <label className="flex items-center gap-2 rounded-xl border border-line bg-surface px-3">
          <span className="text-[13px] font-bold text-muted">Custom</span>
          <input type="number" min={1} max={50} value={value}
            onChange={(e) => onChange(Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
            className="score-num min-h-12 w-16 bg-transparent text-base font-extrabold" />
        </label>
      </div>
    </div>
  );
}

function Stepper({ label, value, onChange, min = 0, max = 20 }: {
  label: string; value: number; onChange: (n: number) => void; min?: number; max?: number;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface px-3.5 py-2">
      <span className="text-sm font-bold">{label}</span>
      <span className="flex items-center gap-2">
        <button type="button" aria-label={`${label} কমান`} onClick={() => onChange(Math.max(min, value - 1))}
          className="flex h-10 w-10 items-center justify-center rounded-lg bg-surface2 text-lg font-extrabold active:scale-95">−</button>
        <span className="score-num w-8 text-center text-lg font-extrabold">{value}</span>
        <button type="button" aria-label={`${label} বাড়ান`} onClick={() => onChange(Math.min(max, value + 1))}
          className="flex h-10 w-10 items-center justify-center rounded-lg bg-surface2 text-lg font-extrabold active:scale-95">+</button>
      </span>
    </div>
  );
}

function QuotaFields({ format, overs, quota, onChange }: {
  format: Format; overs: number; quota: Quota; onChange: (q: Quota) => void;
}) {
  if (format === "long")
    return (
      <p className="rounded-xl bg-surface2 px-4 py-3 text-sm font-semibold">
        Bowling quota automatic: {quotaSummary("long", overs, quotaFor("long", overs))}।
        একজন পরপর 2 over করতে পারবেন না।
      </p>
    );
  return (
    <div className="space-y-2">
      <p className="text-[13px] font-bold text-muted">Bowling quota (match শুরু হলে আর বদলানো যাবে না)</p>
      <Stepper label="সাধারণভাবে একজন সর্বোচ্চ (over)" value={quota.normalMax} min={1}
        onChange={(n) => onChange({ ...quota, normalMax: n, exceedMax: Math.max(quota.exceedMax, n) })} />
      <Stepper label="কয়জন bowler তার বেশি করতে পারবেন" value={quota.exceedCount} min={0}
        onChange={(n) => onChange({ ...quota, exceedCount: n })} />
      <Stepper label="তাঁরা সর্বোচ্চ কয় over পর্যন্ত" value={quota.exceedMax} min={quota.normalMax}
        onChange={(n) => onChange({ ...quota, exceedMax: n })} />
      <p className="text-[13px] font-semibold text-brand">{quotaSummary("short", overs, quota)}</p>
    </div>
  );
}

function makeTeam(name: string, color: string, playersPerSide: number): Team {
  const short = name.replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase() || "TM";
  const id = uid();
  return {
    id, name, short, color,
    players: Array.from({ length: Math.max(playersPerSide, 11) }, (_, i) => ({
      id: `${id}-p${i + 1}`, name: `${name} ${i + 1}`,
      role: i < 5 ? "Batter" : i === 5 ? "Wicket-keeper" : i < 8 ? "All-rounder" : "Bowler",
    })),
  };
}

const TABS = [["match", "Quick match"], ["tournament", "Tournament"], ["team", "Team"], ["player", "Player"]] as const;

function CreateInner() {
  const router = useRouter();
  const params = useSearchParams();
  const { data, update, resetDemo, clearAll, importData } = useStore();
  const [tab, setTab] = useState<(typeof TABS)[number][0]>(
    (params.get("tab") as (typeof TABS)[number][0]) || "match");
  const [format, setFormat] = useState<Format>("short");
  const [overs, setOversState] = useState(8);
  const [pps, setPps] = useState(8);
  const [quota, setQuota] = useState<Quota>(suggestQuota(8));
  const [teamAId, setTeamAId] = useState(""); const [teamBId, setTeamBId] = useState("");
  const [newA, setNewA] = useState(""); const [newB, setNewB] = useState("");
  const [venue, setVenue] = useState("");
  const [tName, setTName] = useState("");
  const [selectedTeams, setSelectedTeams] = useState<string[]>([]);
  const [autoFixtures, setAutoFixtures] = useState(true);
  const [teamName, setTeamName] = useState(""); const [teamColor, setTeamColor] = useState(COLORS[0]);
  const [playersText, setPlayersText] = useState("");
  const [playerTeamId, setPlayerTeamId] = useState(""); const [playerName, setPlayerName] = useState("");
  const [playerRole, setPlayerRole] = useState("Batter");
  const [msg, setMsg] = useState<string | null>(null);
  const tournamentId = params.get("tournament") ?? undefined;

  const setOvers = (n: number) => { setOversState(n); if (format === "short") setQuota(suggestQuota(n)); };
  const changeFormat = (f: Format) => {
    setFormat(f);
    if (f === "short") { setQuota(suggestQuota(overs)); if (pps === 11) setPps(8); }
    else setPps(11);
  };
  const effectiveQuota = format === "long" ? quotaFor("long", overs) : quota;

  const tournament = useMemo(
    () => data?.tournaments.find((t) => t.id === tournamentId), [data, tournamentId]);

  if (!data) return <LoadingSkeleton />;

  const resolveTeam = (existingId: string, newName: string, color: string, draft: typeof data): Team | null => {
    if (existingId) return draft.teams.find((t) => t.id === existingId) ?? null;
    if (!newName.trim()) return null;
    const team = makeTeam(newName.trim(), color, pps);
    draft.teams.push(team);
    return team;
  };

  const createQuickMatch = () => {
    let matchId = "";
    update((d) => {
      const a = resolveTeam(teamAId, newA, COLORS[0], d);
      const b = resolveTeam(teamBId, newB, COLORS[1], d);
      if (!a || !b || a.id === b.id) return d;
      const cfg = tournament
        ? { format: tournament.format, overs: tournament.overs, playersPerSide: tournament.playersPerSide, quota: tournament.quota }
        : { format, overs, playersPerSide: pps, quota: effectiveQuota };
      const match: Match = {
        id: uid(), tournamentId, name: `${a.name} vs ${b.name}`, ...cfg,
        teamAId: a.id, teamBId: b.id, venue: venue.trim() || tournament?.venue || "Local ground",
        date: new Date().toISOString().slice(0, 10), status: "upcoming",
        stage: tournamentId ? "league" : "friendly", innings: [],
      };
      matchId = match.id;
      d.matches.push(match);
      if (tournamentId) {
        const t = d.tournaments.find((x) => x.id === tournamentId);
        if (t) for (const tm of [a, b]) if (!t.teamIds.includes(tm.id)) t.teamIds.push(tm.id);
      }
      return d;
    });
    if (matchId) router.push(`/score?id=${matchId}`);
    else setMsg("দুইটা আলাদা team বেছে নিন, অথবা নতুন team-এর নাম লিখুন।");
  };

  const createTournament = () => {
    if (!tName.trim()) { setMsg("Tournament-এর নাম লিখুন।"); return; }
    if (selectedTeams.length < 2) { setMsg("কমপক্ষে 2টা team বেছে নিন।"); return; }
    const t: Tournament = {
      id: uid(), name: tName.trim(), format, overs, playersPerSide: pps, quota: effectiveQuota,
      teamIds: selectedTeams, venue: venue.trim() || "Local ground",
      createdAt: new Date().toISOString().slice(0, 10),
    };
    update((d) => {
      d.tournaments.push(t);
      if (autoFixtures) {
        for (let i = 0; i < selectedTeams.length; i++)
          for (let j = i + 1; j < selectedTeams.length; j++) {
            const a = d.teams.find((x) => x.id === selectedTeams[i])!;
            const b = d.teams.find((x) => x.id === selectedTeams[j])!;
            d.matches.push({
              id: uid(), tournamentId: t.id, name: `${a.name} vs ${b.name}`, format, overs,
              playersPerSide: pps, quota: effectiveQuota, teamAId: a.id, teamBId: b.id,
              venue: t.venue, date: new Date().toISOString().slice(0, 10),
              status: "upcoming", stage: "league", innings: [],
            });
          }
      }
      return d;
    });
    router.push(`/tournament?id=${t.id}`);
  };

  const createTeam = () => {
    if (!teamName.trim()) { setMsg("Team-এর নাম লিখুন।"); return; }
    const team = makeTeam(teamName.trim(), teamColor, 11);
    const names = playersText.split("\n").map((s) => s.trim()).filter(Boolean);
    if (names.length) {
      team.players = names.map((name, i) => ({
        id: `${team.id}-p${i + 1}`, name,
        role: i < 5 ? "Batter" : i === 5 ? "Wicket-keeper" : i < 8 ? "All-rounder" : "Bowler",
      }));
    }
    update((d) => { d.teams.push(team); return d; });
    setTeamName(""); setPlayersText(""); setMsg(`${team.name} যোগ হয়েছে।`);
  };

  const addPlayer = () => {
    const tid = playerTeamId || data.teams[0]?.id;
    if (!tid || !playerName.trim()) { setMsg("Team বেছে player-এর নাম লিখুন।"); return; }
    update((d) => {
      const t = d.teams.find((x) => x.id === tid);
      t?.players.push({ id: uid(), name: playerName.trim(), role: playerRole });
      return d;
    });
    setPlayerName(""); setMsg("Player যোগ হয়েছে।");
  };

  const teamPicker = (label: string, value: string, setValue: (v: string) => void,
    newName: string, setNewName: (v: string) => void) => (
    <div>
      <span className={labelCls}>{label}</span>
      <select value={value} onChange={(e) => setValue(e.target.value)} className={inputCls}>
        <option value="">নতুন team (নিচে নাম লিখুন)</option>
        {data.teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
      </select>
      {!value && (
        <input value={newName} onChange={(e) => setNewName(e.target.value)}
          placeholder="নতুন team-এর নাম, যেমন: Para XI" className={`${inputCls} mt-2`} />
      )}
    </div>
  );

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "wicketline-guest-data.json"; a.click();
    URL.revokeObjectURL(a.href);
  };
  const importJson = (file: File) => {
    file.text().then((text) => {
      try {
        const parsed = JSON.parse(text);
        if (parsed && Array.isArray(parsed.teams) && Array.isArray(parsed.matches)) {
          importData(parsed); setMsg("Data import হয়েছে।");
        } else setMsg("এই file-টা Wicketline-এর data নয়।");
      } catch { setMsg("File পড়া যায়নি।"); }
    });
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="text-3xl font-extrabold tracking-tight">নতুন শুরু করুন</h1>
      <p className="mt-1 text-muted">Guest mode-এ সব চলবে — data থাকবে এই browser-এই।</p>

      <div className="mt-6 grid grid-cols-4 gap-1 rounded-2xl border border-line bg-surface p-1.5" role="tablist">
        {TABS.map(([key, label]) => (
          <button key={key} role="tab" aria-selected={tab === key} onClick={() => { setTab(key); setMsg(null); }}
            className={`relative min-h-11 whitespace-nowrap rounded-xl px-1 text-[13px] font-bold sm:text-sm ${tab === key ? "text-white" : "text-muted"}`}>
            {tab === key && <motion.span layoutId="create-pill" className="absolute inset-0 rounded-xl bg-brand"
              transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
            <span className="relative">{label}</span>
          </button>
        ))}
      </div>

      {msg && <p className="mt-4 rounded-xl bg-surface2 px-4 py-3 text-sm font-bold">{msg}</p>}

      <AnimatePresence mode="wait">
        <motion.div key={tab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="py-6">
          {tab === "match" && (
            <div className="space-y-5">
              {tournament ? (
                <p className="rounded-xl bg-brand/5 px-4 py-3 font-semibold">
                  {tournament.name} — {tournament.format === "short" ? "Short pitch" : "Long pitch"},{" "}
                  {tournament.overs} overs, প্রতি দলে {tournament.playersPerSide} জন।
                  নিয়ম tournament থেকেই আসবে।
                </p>
              ) : (
                <>
                  <div><span className={labelCls}>কোন ধরনের খেলা?</span>
                    <FormatPicker value={format} onChange={changeFormat} /></div>
                  <div><span className={labelCls}>কয় over?</span>
                    <OversPicker value={overs} onChange={setOvers} /></div>
                  <Stepper label="প্রতি দলে কয়জন player" value={pps} min={2} max={11} onChange={setPps} />
                  <QuotaFields format={format} overs={overs} quota={quota} onChange={setQuota} />
                </>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                {teamPicker("Team A", teamAId, setTeamAId, newA, setNewA)}
                {teamPicker("Team B", teamBId, setTeamBId, newB, setNewB)}
              </div>
              <div><span className={labelCls}>মাঠ / venue (না লিখলেও চলবে)</span>
                <input value={venue} onChange={(e) => setVenue(e.target.value)}
                  placeholder="যেমন: Halishahar Math" className={inputCls} /></div>
              <button onClick={createQuickMatch} className={`${btnPrimary} min-h-14 w-full text-lg`}>
                <Play size={20} /> Match বানিয়ে scoring শুরু করুন
              </button>
            </div>
          )}

          {tab === "tournament" && (
            <div className="space-y-5">
              <div><span className={labelCls}>Tournament-এর নাম</span>
                <input value={tName} onChange={(e) => setTName(e.target.value)}
                  placeholder="যেমন: Para Short Pitch Cup 2026" className={inputCls} /></div>
              <div><span className={labelCls}>কোন ধরনের খেলা?</span>
                <FormatPicker value={format} onChange={changeFormat} /></div>
              <div><span className={labelCls}>কয় over?</span>
                <OversPicker value={overs} onChange={setOvers} /></div>
              <Stepper label="প্রতি দলে কয়জন player" value={pps} min={2} max={11} onChange={setPps} />
              <QuotaFields format={format} overs={overs} quota={quota} onChange={setQuota} />
              <div><span className={labelCls}>মাঠ / venue</span>
                <input value={venue} onChange={(e) => setVenue(e.target.value)}
                  placeholder="যেমন: Halishahar Math" className={inputCls} /></div>
              <div>
                <span className={labelCls}>কোন কোন team খেলবে? (tap করে বেছে নিন)</span>
                {data.teams.length === 0
                  ? <p className="text-sm text-muted">আগে Team tab থেকে team বানান।</p>
                  : <div className="flex flex-wrap gap-2">
                      {data.teams.map((t) => {
                        const on = selectedTeams.includes(t.id);
                        return (
                          <button key={t.id} type="button"
                            onClick={() => setSelectedTeams(on
                              ? selectedTeams.filter((x) => x !== t.id) : [...selectedTeams, t.id])}
                            className={`min-h-12 rounded-xl border-2 px-4 font-bold transition active:scale-95 ${
                              on ? "border-brand bg-brand text-white" : "border-line bg-surface"}`}>
                            {t.name}
                          </button>
                        );
                      })}
                    </div>}
              </div>
              <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-line bg-surface px-4 font-semibold">
                <input type="checkbox" checked={autoFixtures} onChange={(e) => setAutoFixtures(e.target.checked)}
                  className="h-5 w-5 accent-[#5b1220]" />
                Fixture automatic বানিয়ে দিন (সবাই সবার সাথে একবার)
              </label>
              <button onClick={createTournament} className={`${btnPrimary} min-h-14 w-full text-lg`}>
                Tournament বানান
              </button>
            </div>
          )}

          {tab === "team" && (
            <div className="space-y-5">
              <div><span className={labelCls}>Team-এর নাম</span>
                <input value={teamName} onChange={(e) => setTeamName(e.target.value)}
                  placeholder="যেমন: Agrabad Royals" className={inputCls} /></div>
              <div><span className={labelCls}>Team-এর রঙ</span>
                <div className="flex flex-wrap gap-2">
                  {COLORS.map((c) => (
                    <button key={c} type="button" aria-label={`রঙ ${c}`} onClick={() => setTeamColor(c)}
                      className={`h-12 w-12 rounded-full transition active:scale-90 ${teamColor === c ? "ring-4 ring-brand/40" : ""}`}
                      style={{ background: c }} />
                  ))}
                </div></div>
              <div><span className={labelCls}>Player-দের নাম (প্রতি লাইনে একজন — না লিখলেও চলবে, পরে যোগ করা যাবে)</span>
                <textarea value={playersText} onChange={(e) => setPlayersText(e.target.value)} rows={6}
                  placeholder={"Ariful Islam\nTanvir Hasan\nRakibul Hasan"}
                  className={`${inputCls} py-3`} /></div>
              <button onClick={createTeam} className={`${btnPrimary} min-h-14 w-full text-lg`}>Team যোগ করুন</button>
              {data.teams.length > 0 && (
                <div className="rounded-2xl border border-line bg-surface p-4">
                  <p className="mb-2 font-extrabold">আপনার team গুলো ({data.teams.length})</p>
                  <ul className="space-y-1.5 text-sm">
                    {data.teams.map((t) => (
                      <li key={t.id} className="flex justify-between">
                        <span className="font-semibold">{t.name}</span>
                        <span className="text-muted">{t.players.length} player</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {tab === "player" && (
            <div className="space-y-5">
              <div><span className={labelCls}>কোন team-এ?</span>
                <select value={playerTeamId || data.teams[0]?.id || ""} onChange={(e) => setPlayerTeamId(e.target.value)}
                  className={inputCls}>
                  {data.teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select></div>
              <div><span className={labelCls}>Player-এর নাম</span>
                <input value={playerName} onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="যেমন: Ariful Islam" className={inputCls} /></div>
              <div><span className={labelCls}>Role</span>
                <div className="flex flex-wrap gap-2">
                  {["Batter", "Bowler", "All-rounder", "Wicket-keeper"].map((r) => (
                    <button key={r} type="button" onClick={() => setPlayerRole(r)}
                      className={`min-h-12 rounded-xl border-2 px-4 font-bold transition active:scale-95 ${
                        playerRole === r ? "border-brand bg-brand text-white" : "border-line bg-surface"}`}>{r}</button>
                  ))}
                </div></div>
              <button onClick={addPlayer} className={`${btnPrimary} min-h-14 w-full text-lg`}>Player যোগ করুন</button>
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      <section className="mt-2 rounded-2xl border border-line bg-surface p-5">
        <h2 className="font-extrabold">আপনার data (Guest mode)</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted">
          সব data শুধু এই browser-এ আছে। Backup রাখতে export করুন। পরে supervisor login এলে
          এই data account-এ import করার option পাবেন — নিজে নিজে মিশবে না।
        </p>
        <div className="mt-4 flex flex-wrap gap-2.5">
          <button onClick={exportJson} className={btnGhost}><Download size={16} /> Backup export</button>
          <label className={`${btnGhost} cursor-pointer`}>
            <Upload size={16} /> Backup import
            <input type="file" accept="application/json" className="hidden"
              onChange={(e) => e.target.files?.[0] && importJson(e.target.files[0])} />
          </label>
          <button onClick={() => { resetDemo(); setMsg("Demo data আবার সাজানো হয়েছে।"); }} className={btnGhost}>
            <RotateCcw size={16} /> Demo data reset
          </button>
          <button onClick={() => { if (confirm("সব data মুছে যাবে। নিশ্চিত?")) { clearAll(); setMsg("সব data মোছা হয়েছে।"); } }}
            className={`${btnGhost} text-live`}>
            <Trash2 size={16} /> সব মুছুন
          </button>
        </div>
      </section>
    </div>
  );
}

export default function CreatePage() {
  return <Suspense fallback={<LoadingSkeleton />}><CreateInner /></Suspense>;
}
