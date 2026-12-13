import { applyDelivery, bowlerEligibility, matchResult, newInnings, quotaFor, summarise } from "./engine";
import type { AppData, Format, Innings, Match, Quota, Stage, Team, Tournament } from "./types";

const NAMES = [
  "Ariful Islam", "Tanvir Hasan", "Rakibul Hasan", "Mehedi Hasan", "Shakib Rahman",
  "Naimul Islam", "Fahim Ahmed", "Sajid Hossain", "Imran Khan", "Rifat Chowdhury",
  "Hasibul Islam", "Kamrul Hasan", "Shariful Islam", "Touhidul Islam", "Jahid Hasan",
  "Rubel Hossain", "Anisur Rahman", "Mamunur Rashid", "Sohel Rana", "Biplob Kumar",
  "Ashraful Islam", "Nazmul Huda", "Sumon Ali", "Delwar Hossain", "Faruk Ahmed",
  "Shahin Alam", "Monir Hossain", "Emon Chowdhury", "Parvez Hossain", "Sakibul Hasan",
  "Tanzid Hasan", "Mahmudul Hasan", "Rony Talukder", "Afif Hossain", "Mosaddek Hossain",
  "Yasir Ali", "Nurul Hasan", "Taskin Ahmed", "Mustafizur Rahman", "Shoriful Islam",
  "Hasan Mahmud", "Ebadot Hossain", "Nasum Ahmed", "Mahedi Hasan", "Taijul Islam",
  "Mominul Haque", "Litton Das", "Shanto Kumar", "Towhid Hridoy", "Jaker Ali",
  "Shamim Hossain", "Rishad Hossain", "Tanzim Hasan", "Khaled Ahmed", "Abu Jayed",
  "Sunzamul Islam", "Arifur Rahman", "Zakir Hasan", "Mahidul Islam", "Akbar Ali",
  "Parvez Emon", "Shahadat Hossain", "Arafat Sunny", "Al-Amin Hossain", "Rubel Mia",
  "Shuvagata Hom", "Marshall Ayub", "Naeem Islam", "Farhad Reza", "Ziaur Rahman",
];
const ROLES = ["Batter", "Batter", "All-rounder", "Batter", "Wicket-keeper", "All-rounder",
  "Bowler", "Bowler", "All-rounder", "Bowler", "Bowler"];

function makeTeam(id: string, name: string, short: string, color: string, offset: number): Team {
  return {
    id, name, short, color,
    players: ROLES.map((role, i) => ({
      id: `${id}-p${i + 1}`, name: NAMES[(offset + i) % NAMES.length], role,
    })),
  };
}

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface SimCfg { format: Format; overs: number; playersPerSide: number; quota: Quota }

function simulateInnings(
  cfg: SimCfg, batting: Team, bowling: Team, rand: () => number,
  target?: number, stopAfterLegalBalls?: number
): Innings {
  let inn = newInnings(batting.id, bowling.id);
  inn.started = true;
  const order = batting.players.slice(0, Math.max(cfg.playersPerSide, 2)).map((p) => p.id);
  let nextIn = 2;
  inn.strikerId = order[0]; inn.nonStrikerId = order[1];
  const bowlers = bowling.players.slice(0, Math.max(cfg.playersPerSide, 2)).map((p) => p.id);
  inn.currentBowlerId = bowlers[bowlers.length - 1];
  let guard = 0;
  while (!inn.completed && guard++ < 2000) {
    if (stopAfterLegalBalls !== undefined && summarise(inn).legalBalls >= stopAfterLegalBalls) break;
    if (inn.awaitingBatter) {
      const incoming = order[nextIn++];
      if (!incoming) break;
      if (inn.awaitingBatter === "striker") inn.strikerId = incoming; else inn.nonStrikerId = incoming;
      inn.awaitingBatter = null;
    }
    if (inn.awaitingBowler) {
      const eligible = bowlers.filter((id) => bowlerEligibility(inn, id, cfg.quota).ok);
      if (!eligible.length) break;
      eligible.sort((x, y) =>
        bowlerEligibility(inn, x, cfg.quota).bowled - bowlerEligibility(inn, y, cfg.quota).bowled);
      inn.currentBowlerId = eligible[Math.floor(rand() * Math.min(3, eligible.length))];
      inn.awaitingBowler = false;
    }
    const r = rand();
    const wicketTypes = ["bowled", "caught", "caught", "lbw", "runout", "stumped"] as const;
    const input =
      r < 0.30 ? { runs: 0 }
      : r < 0.62 ? { runs: 1 }
      : r < 0.74 ? { runs: 2 }
      : r < 0.76 ? { runs: 3 }
      : r < 0.87 ? { runs: 4 }
      : r < 0.905 ? { runs: 6 }
      : r < 0.975 ? { runs: 0, wicketType: wicketTypes[Math.floor(rand() * wicketTypes.length)],
                     fielder: bowling.players[Math.floor(rand() * 8)].name }
      : r < 0.985 ? { runs: 0, extraType: "wide" as const }
      : { runs: rand() < 0.5 ? 0 : 1, extraType: "noball" as const };
    // On a free hit only run-out is possible; downgrade other wickets to a dot.
    const safe = inn.nextFreeHit && "wicketType" in input && input.wicketType !== "runout"
      ? { runs: 0 } : input;
    inn = applyDelivery(cfg, inn, safe, target).innings;
  }
  return inn;
}

function simMatch(
  id: string, tournamentId: string, cfg: SimCfg, a: Team, b: Team,
  stage: Stage, date: string, venue: string, seed: number,
  opts: { live?: boolean; upcoming?: boolean } = {}
): Match {
  const base: Match = {
    id, tournamentId, name: `${a.name} vs ${b.name}`, format: cfg.format, overs: cfg.overs,
    playersPerSide: cfg.playersPerSide, quota: cfg.quota, teamAId: a.id, teamBId: b.id,
    venue, date, status: "upcoming", stage, innings: [], demo: true,
  };
  if (opts.upcoming) return base;
  const rand = rng(seed);
  const first = rand() < 0.5 ? a : b;
  const second = first === a ? b : a;
  base.battingFirstId = first.id;
  const inn1 = simulateInnings(cfg, first, second, rand);
  const target = summarise(inn1).runs + 1;
  if (opts.live) {
    let inn2 = simulateInnings(cfg, second, first, rng(seed + 7), target, Math.floor(cfg.overs * 3.4));
    let tries = 0;
    while ((inn2.completed || summarise(inn2).wickets >= cfg.playersPerSide - 2) && tries++ < 20)
      inn2 = simulateInnings(cfg, second, first, rng(seed + 100 + tries), target, Math.floor(cfg.overs * 3.4));
    return { ...base, status: "live", innings: [inn1, inn2] };
  }
  const inn2 = simulateInnings(cfg, second, first, rand, target);
  const done: Match = { ...base, status: "completed", innings: [inn1, inn2] };
  const res = matchResult(done, [a, b]);
  done.result = res.text; done.winnerId = res.winnerId;
  return done;
}

export function seedData(): AppData {
  const teams: Team[] = [
    makeTeam("t-harbor", "Harbor Strikers", "HBR", "#14532d", 0),
    makeTeam("t-agrabad", "Agrabad Royals", "AGR", "#7c2d12", 11),
    makeTeam("t-pahartali", "Pahartali Panthers", "PAH", "#1e3a5f", 22),
    makeTeam("t-halishahar", "Halishahar Heroes", "HAL", "#713f12", 33),
    makeTeam("t-patenga", "Patenga Pirates", "PAT", "#581c87", 44),
    makeTeam("t-khulshi", "Khulshi Knights", "KHU", "#831843", 55),
  ];
  const [hbr, agr, pah, hal, pat, khu] = teams;

  const shortQuota: Quota = { normalMax: 2, exceedCount: 1, exceedMax: 3 };
  const t1: Tournament = {
    id: "trn-short-cup", name: "Chattogram Short Pitch Cup 2026", format: "short", overs: 8,
    playersPerSide: 8, quota: shortQuota, teamIds: teams.map((t) => t.id),
    venue: "Halishahar Math, Chattogram", createdAt: "2026-12-01", demo: true,
  };
  const cfg1: SimCfg = { format: "short", overs: 8, playersPerSide: 8, quota: shortQuota };
  const v1 = "Halishahar Math";
  const m1: Match[] = [
    simMatch("m-s1", t1.id, cfg1, hbr, agr, "league", "2026-12-05", v1, 101),
    simMatch("m-s2", t1.id, cfg1, pah, hal, "league", "2026-12-06", v1, 202),
    simMatch("m-s3", t1.id, cfg1, pat, khu, "league", "2026-12-07", v1, 303),
    simMatch("m-s4", t1.id, cfg1, hbr, pah, "league", "2026-12-09", v1, 404),
    simMatch("m-s5", t1.id, cfg1, agr, pat, "league", "2026-12-10", v1, 505),
    simMatch("m-s6", t1.id, cfg1, hal, khu, "league", "2026-12-11", v1, 606),
    simMatch("m-s7", t1.id, cfg1, hbr, hal, "league", "2026-12-13", v1, 707, { live: true }),
    simMatch("m-s8", t1.id, cfg1, agr, pah, "league", "2026-12-15", v1, 808, { upcoming: true }),
    simMatch("m-s9", t1.id, cfg1, pat, hbr, "league", "2026-12-16", v1, 909, { upcoming: true }),
    simMatch("m-s10", t1.id, cfg1, khu, agr, "league", "2026-12-17", v1, 1010, { upcoming: true }),
  ];

  const longQuota = quotaFor("long", 10);
  const t2: Tournament = {
    id: "trn-long-trophy", name: "Mirsarai Long Pitch Trophy 2026", format: "long", overs: 10,
    playersPerSide: 11, quota: longQuota, teamIds: [hbr.id, agr.id, pah.id, hal.id],
    venue: "Mirsarai Stadium", createdAt: "2026-11-10", demo: true,
  };
  const cfg2: SimCfg = { format: "long", overs: 10, playersPerSide: 11, quota: longQuota };
  const v2 = "Mirsarai Stadium";
  const league: Match[] = [
    simMatch("m-l1", t2.id, cfg2, hbr, agr, "league", "2026-11-15", v2, 1111),
    simMatch("m-l2", t2.id, cfg2, pah, hal, "league", "2026-11-16", v2, 1212),
    simMatch("m-l3", t2.id, cfg2, hbr, pah, "league", "2026-11-18", v2, 1313),
    simMatch("m-l4", t2.id, cfg2, agr, hal, "league", "2026-11-19", v2, 1414),
    simMatch("m-l5", t2.id, cfg2, hbr, hal, "league", "2026-11-21", v2, 1515),
    simMatch("m-l6", t2.id, cfg2, agr, pah, "league", "2026-11-22", v2, 1616),
  ];
  const semi1 = simMatch("m-lsf1", t2.id, cfg2, hbr, hal, "semi", "2026-11-25", v2, 1717);
  const semi2 = simMatch("m-lsf2", t2.id, cfg2, agr, pah, "semi", "2026-11-26", v2, 1818);
  const finalA = teams.find((t) => t.id === semi1.winnerId) ?? hbr;
  const finalB = teams.find((t) => t.id === semi2.winnerId) ?? agr;
  const final = simMatch("m-lf", t2.id, cfg2, finalA, finalB, "final", "2026-11-29", v2, 1919);

  return { teams, tournaments: [t1, t2], matches: [...m1, ...league, semi1, semi2, final] };
}
