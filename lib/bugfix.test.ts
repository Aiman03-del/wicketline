import { describe, expect, it } from "vitest";
import { deleteMatch, deleteTeam, deleteTournament } from "./delete";
import { championForCard } from "./formats";
import { patternOptions, plural, quotaSummary } from "./engine";
import type { AppData, Match, Tournament } from "./types";

const team = (id: string) => ({ id, name: id, short: id.slice(0, 3).toUpperCase(), color: "#000", players: [] });
const match = (id: string, a: string, b: string, extra: Partial<Match> = {}): Match => ({
  id, name: `${a} vs ${b}`, format: "short", overs: 5, playersPerSide: 5,
  quota: { normalMax: 1, exceedCount: 1, exceedMax: 2 }, teamAId: a, teamBId: b,
  venue: "Ground", date: "2026-12-14", status: "completed", stage: "league",
  innings: [], winnerId: a, ...extra,
});
const tour = (type: Tournament["type"]): Tournament => ({
  id: "t1", name: "Cup", format: "short", overs: 5, playersPerSide: 5,
  quota: { normalMax: 1, exceedCount: 1, exceedMax: 2 },
  teamIds: ["A", "B"], venue: "Ground", type,
});
const data: AppData = {
  teams: [team("A"), team("B"), team("C")],
  tournaments: [tour("league")],
  matches: [match("m1", "A", "B", { tournamentId: "t1" }), match("m2", "A", "C")],
};

describe("individual delete", () => {
  it("deletes one tournament and its matches only", () => {
    const d = deleteTournament(data, "t1");
    expect(d.tournaments).toHaveLength(0);
    expect(d.matches.map((m) => m.id)).toEqual(["m2"]);
    expect(d.teams).toHaveLength(3);
  });
  it("deletes one match only", () => {
    expect(deleteMatch(data, "m1").matches.map((m) => m.id)).toEqual(["m2"]);
  });
  it("deletes a team and everything pointing at it", () => {
    const d = deleteTeam(data, "A");
    expect(d.teams.map((t) => t.id)).toEqual(["B", "C"]);
    expect(d.matches).toHaveLength(0);
    expect(d.tournaments[0].teamIds).toEqual(["B"]);
  });
});

describe("champion on list cards (all types)", () => {
  it("league table topper", () => {
    expect(championForCard(tour("league"), [match("m1", "A", "B")])).toBe("A");
  });
  it("double league table topper", () => {
    expect(championForCard(tour("double-league"),
      [match("m1", "A", "B"), match("m2", "B", "A", { winnerId: "A" })])).toBe("A");
  });
  it("knockout final winner", () => {
    expect(championForCard(tour("knockout"),
      [match("m1", "A", "B", { stage: "final" })])).toBe("A");
  });
  it("league+knockout final winner, none before final", () => {
    expect(championForCard(tour("league-knockout"), [match("m1", "A", "B")])).toBeUndefined();
    expect(championForCard(tour("league-knockout"),
      [match("m1", "A", "B"), match("m2", "A", "B", { stage: "final" })])).toBe("A");
  });
});

describe("wording", () => {
  it("singular/plural overs and players", () => {
    expect(plural(1, "OVER")).toBe("1 OVER");
    expect(plural(5, "player")).toBe("5 players");
  });
  it("5-over bowling text is consistent", () => {
    for (const opt of patternOptions(5)) {
      expect(opt.description).toMatch(/over/);
      expect(opt.description).not.toMatch(/up to \d+$/);
    }
    expect(quotaSummary("short", 5, { normalMax: 1, exceedCount: 1, exceedMax: 2 }))
      .toContain("1 bowler may bowl up to 2 overs");
  });
});
