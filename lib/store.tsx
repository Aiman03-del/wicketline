"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { AppData } from "./types";
import { guestAdapter, type StorageMode } from "./storage";

interface Store {
  data: AppData | null;           // null while loading from storage
  mode: StorageMode;              // v1 is always "guest"; cloud arrives in phase 2
  update: (fn: (d: AppData) => AppData) => void;
  clearAll: () => void;
  importData: (d: AppData) => void;
}
const Ctx = createContext<Store | null>(null);

const EMPTY: AppData = { teams: [], tournaments: [], matches: [] };

/** Team ids that only ever existed in the removed demo seed. */
const DEMO_TEAM_IDS = new Set([
  "t-harbor", "t-agrabad", "t-pahartali", "t-halishahar", "t-patenga", "t-khulshi",
]);

/**
 * Strip any demo records saved by earlier versions so the site shows only
 * real user data. Demo tournaments/matches carried a `demo: true` flag;
 * demo teams are dropped unless a remaining user record still uses them.
 */
export function stripDemoData(d: AppData): AppData {
  const tournaments = d.tournaments.filter(
    (t) => !(t as { demo?: boolean }).demo);
  const matches = d.matches.filter(
    (m) => !(m as { demo?: boolean }).demo);
  const usedTeamIds = new Set<string>();
  tournaments.forEach((t) => t.teamIds.forEach((id) => usedTeamIds.add(id)));
  matches.forEach((m) => { usedTeamIds.add(m.teamAId); usedTeamIds.add(m.teamBId); });
  const teams = d.teams.filter(
    (t) => !DEMO_TEAM_IDS.has(t.id) || usedTeamIds.has(t.id));
  return { teams, tournaments, matches };
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AppData | null>(null);
  const adapter = guestAdapter; // phase 2: swap to SupabaseCloudAdapter when logged in
  const loaded = useRef(false);

  useEffect(() => {
    (async () => {
      const existing = await adapter.load();
      setData(existing ? stripDemoData(existing) : EMPTY);
      loaded.current = true;
    })();
  }, [adapter]);

  useEffect(() => {
    if (data && loaded.current) void adapter.save(data);
  }, [data, adapter]);

  const update = useCallback((fn: (d: AppData) => AppData) => {
    setData((d) => (d ? fn(JSON.parse(JSON.stringify(d)) as AppData) : d));
  }, []);
  const clearAll = useCallback(() => setData(EMPTY), []);
  const importData = useCallback((d: AppData) => setData(stripDemoData(d)), []);

  return (
    <Ctx.Provider value={{ data, mode: adapter.mode, update, clearAll, importData }}>
      {children}
    </Ctx.Provider>
  );
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore outside StoreProvider");
  return s;
}
export const teamById = (d: AppData, id?: string) => d.teams.find((t) => t.id === id);
