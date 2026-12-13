"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { AppData } from "./types";
import { seedData } from "./seed";
import { guestAdapter, type StorageMode } from "./storage";

interface Store {
  data: AppData | null;           // null while loading from storage
  mode: StorageMode;              // v1 is always "guest"; cloud arrives in phase 2
  update: (fn: (d: AppData) => AppData) => void;
  resetDemo: () => void;
  clearAll: () => void;
  importData: (d: AppData) => void;
}
const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AppData | null>(null);
  const adapter = guestAdapter; // phase 2: swap to SupabaseCloudAdapter when logged in
  const loaded = useRef(false);

  useEffect(() => {
    (async () => {
      const existing = await adapter.load();
      setData(existing ?? seedData());
      loaded.current = true;
    })();
  }, [adapter]);

  useEffect(() => {
    if (data && loaded.current) void adapter.save(data);
  }, [data, adapter]);

  const update = useCallback((fn: (d: AppData) => AppData) => {
    setData((d) => (d ? fn(JSON.parse(JSON.stringify(d)) as AppData) : d));
  }, []);
  const resetDemo = useCallback(() => setData(seedData()), []);
  const clearAll = useCallback(() => setData({ teams: [], tournaments: [], matches: [] }), []);
  const importData = useCallback((d: AppData) => setData(d), []);

  return (
    <Ctx.Provider value={{ data, mode: adapter.mode, update, resetDemo, clearAll, importData }}>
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
