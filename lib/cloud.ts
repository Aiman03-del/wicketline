import { supabase } from "./supabase";
import type { AppData, Match, Team, Tournament } from "./types";

/** Cloud adapter over Supabase. Entity state is jsonb; matches carry a
 *  teams snapshot so the public live page renders without extra reads. */

export interface MatchAccess { owner: boolean; role: "scorer" | "viewer" | null; slug: string | null }
const access = new Map<string, MatchAccess>();
export const matchAccess = (id: string) => access.get(id) ?? null;
export const liveSlug = (id: string) => access.get(id)?.slug ?? id;

const slugFor = (id: string) => id.toLowerCase().replace(/[^a-z0-9-]/g, "");

export async function cloudLoad(userId: string): Promise<AppData> {
  const sb = supabase(); if (!sb) throw new Error("Cloud not configured");
  const [teams, tours, own, members] = await Promise.all([
    sb.from("wl_teams").select("id,state").eq("owner_id", userId),
    sb.from("wl_tournaments").select("id,state,slug").eq("owner_id", userId),
    sb.from("wl_matches").select("id,state,slug").eq("owner_id", userId),
    sb.from("wl_match_members").select("match_id,role").eq("user_id", userId),
  ]);
  for (const r of [teams, tours, own, members]) if (r.error) throw r.error;
  const data: AppData = {
    teams: (teams.data ?? []).map((r) => r.state as Team),
    tournaments: (tours.data ?? []).map((r) => r.state as Tournament),
    matches: [],
  };
  access.clear();
  for (const r of own.data ?? []) {
    const s = r.state as { match: Match; teams: Team[] };
    data.matches.push(s.match);
    access.set(r.id, { owner: true, role: null, slug: r.slug });
  }
  const memberIds = (members.data ?? []).map((m) => m.match_id)
    .filter((id) => !data.matches.some((m) => m.id === id));
  if (memberIds.length) {
    const rows = await sb.from("wl_matches").select("id,state,slug").in("id", memberIds);
    if (rows.error) throw rows.error;
    for (const r of rows.data ?? []) {
      const s = r.state as { match: Match; teams: Team[] };
      data.matches.push(s.match);
      for (const t of s.teams ?? [])
        if (!data.teams.some((x) => x.id === t.id)) data.teams.push(t);
      const role = (members.data ?? []).find((m) => m.match_id === r.id)?.role as "scorer" | "viewer";
      access.set(r.id, { owner: false, role, slug: r.slug });
    }
  }
  return data;
}

let lastSaved = "";
export async function cloudSave(userId: string, data: AppData): Promise<void> {
  const sb = supabase(); if (!sb) return;
  const key = JSON.stringify(data);
  if (key === lastSaved) return;
  const now = new Date().toISOString();
  const teamRows = data.teams
    .filter((t) => !data.matches.some((m) => access.get(m.id)?.owner === false &&
      (m.teamAId === t.id || m.teamBId === t.id) && !data.tournaments.length))
    .map((t) => ({ id: t.id, owner_id: userId, state: t, updated_at: now }));
  // Only upsert teams that belong to own matches/tournaments or standalone:
  // member-match snapshot teams are skipped via access check below.
  const memberTeamIds = new Set<string>();
  for (const m of data.matches) if (access.get(m.id)?.owner === false) {
    memberTeamIds.add(m.teamAId); memberTeamIds.add(m.teamBId);
  }
  const ownTeams = teamRows.filter((t) => !memberTeamIds.has(t.id) ||
    data.matches.some((m) => access.get(m.id)?.owner && (m.teamAId === t.id || m.teamBId === t.id)));
  if (ownTeams.length) {
    const r = await sb.from("wl_teams").upsert(ownTeams);
    if (r.error) throw r.error;
  }
  if (data.tournaments.length) {
    const r = await sb.from("wl_tournaments").upsert(data.tournaments.map((t) => ({
      id: t.id, owner_id: userId, slug: slugFor(t.id), is_public: true, state: t, updated_at: now,
    })));
    if (r.error) throw r.error;
  }
  for (const m of data.matches) {
    const a = access.get(m.id);
    const teams = data.teams.filter((t) => t.id === m.teamAId || t.id === m.teamBId);
    if (!a || a.owner) {
      const slug = a?.slug ?? slugFor(m.id);
      const r = await sb.from("wl_matches").upsert({
        id: m.id, owner_id: userId, tournament_id: m.tournamentId ?? null,
        slug, is_public: true, state: { match: m, teams }, updated_at: now,
      });
      if (r.error) throw r.error;
      access.set(m.id, { owner: true, role: null, slug });
    } else if (a.role === "scorer") {
      const r = await sb.from("wl_matches")
        .update({ state: { match: m, teams }, updated_at: now }).eq("id", m.id);
      if (r.error) throw r.error;
    }
  }
  // Delete own rows removed locally.
  const [tIds, tourIds, mIds] = await Promise.all([
    sb.from("wl_teams").select("id").eq("owner_id", userId),
    sb.from("wl_tournaments").select("id").eq("owner_id", userId),
    sb.from("wl_matches").select("id").eq("owner_id", userId),
  ]);
  const del = async (table: string, rows: { id: string }[] | null, keep: Set<string>) => {
    const gone = (rows ?? []).map((r) => r.id).filter((id) => !keep.has(id));
    if (gone.length) await sb.from(table).delete().in("id", gone);
  };
  await del("wl_matches", mIds.data, new Set(data.matches.map((m) => m.id)));
  await del("wl_tournaments", tourIds.data, new Set(data.tournaments.map((t) => t.id)));
  await del("wl_teams", tIds.data, new Set(ownTeams.map((t) => t.id)));
  lastSaved = key;
}

export async function claimScorer(matchId: string, name: string):
  Promise<{ claimed: boolean; holder: string }> {
  const sb = supabase(); if (!sb) return { claimed: true, holder: name };
  const { data, error } = await sb.rpc("wl_claim_scorer", { p_match: matchId, p_name: name });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  return { claimed: !!row?.claimed, holder: row?.holder ?? "Another scorer" };
}
export async function releaseScorer(matchId: string) {
  const sb = supabase(); if (!sb) return;
  await sb.rpc("wl_release_scorer", { p_match: matchId });
}

export async function createInvite(matchId: string, role: "scorer" | "viewer", userId: string) {
  const sb = supabase(); if (!sb) throw new Error("Cloud not configured");
  const code = Math.random().toString(36).slice(2, 8) + Math.random().toString(36).slice(2, 6);
  const { error } = await sb.from("wl_match_invites")
    .insert({ code, match_id: matchId, role, created_by: userId });
  if (error) throw error;
  return code;
}
export async function redeemInvite(code: string) {
  const sb = supabase(); if (!sb) throw new Error("Cloud not configured");
  const { data, error } = await sb.rpc("wl_redeem_invite", { p_code: code });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  return row ? { matchId: row.match_id as string, role: row.role as string } : null;
}

export interface PublicMatch { match: Match; teams: Team[]; scorerName: string | null }
export async function fetchPublicMatch(slug: string): Promise<PublicMatch | null> {
  const sb = supabase(); if (!sb) return null;
  const { data, error } = await sb.from("wl_matches")
    .select("state,scorer_name").eq("slug", slug).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const s = data.state as { match: Match; teams: Team[] };
  return { match: s.match, teams: s.teams ?? [], scorerName: data.scorer_name };
}
/** Realtime updates with polling fallback; returns unsubscribe. */
export function subscribePublicMatch(slug: string, onChange: () => void) {
  const sb = supabase(); if (!sb) return () => {};
  const channel = sb.channel(`live-${slug}`)
    .on("postgres_changes",
      { event: "UPDATE", schema: "public", table: "wl_matches", filter: `slug=eq.${slug}` },
      () => onChange())
    .subscribe();
  const poll = setInterval(onChange, 15000); // safety net if realtime drops
  return () => { clearInterval(poll); void sb.removeChannel(channel); };
}
