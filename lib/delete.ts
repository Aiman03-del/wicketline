import type { AppData } from "./types";

/** Individual deletes (not only Delete all). Pure so they are unit-tested;
 *  the store persist effect syncs the removal to cloud/local. */
export function deleteTournament(d: AppData, id: string): AppData {
  return {
    teams: d.teams,
    tournaments: d.tournaments.filter((t) => t.id !== id),
    matches: d.matches.filter((m) => m.tournamentId !== id),
  };
}
export function deleteMatch(d: AppData, id: string): AppData {
  return { ...d, matches: d.matches.filter((m) => m.id !== id) };
}
/** Deleting a team also removes its matches and its tournament entries,
 *  so nothing is left pointing at a missing team. */
export function deleteTeam(d: AppData, id: string): AppData {
  return {
    teams: d.teams.filter((t) => t.id !== id),
    tournaments: d.tournaments.map((t) => ({
      ...t, teamIds: t.teamIds.filter((x) => x !== id),
      groups: t.groups?.map((g) => g.filter((x) => x !== id)),
    })),
    matches: d.matches.filter((m) => m.teamAId !== id && m.teamBId !== id),
  };
}
