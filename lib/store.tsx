"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { AppData } from "./types";
import { guestAdapter, type StorageMode } from "./storage";
import { cloudConfigured, supabase } from "./supabase";
import { cloudLoad, cloudSave, fetchMatchById, fetchTournamentPublic } from "./cloud";

export interface CloudUser { id: string; email: string; name: string }

interface Store {
  data: AppData | null;
  /** True once auth session + the right store (guest/cloud) finished loading.
   *  Pages must not show empty/not-found before this. */
  ready: boolean;
  flushSave: () => Promise<void>;
  ensureMatch: (id: string) => Promise<boolean>;
  ensureTournament: (id: string) => Promise<boolean>;
  mode: StorageMode;
  user: CloudUser | null;
  cloudReady: boolean;
  cloudError: string | null;
  importPrompt: boolean;
  resolveImport: (yes: boolean) => void;
  signIn: (email: string, password: string) => Promise<string | null>;
  signUp: (email: string, password: string) => Promise<string | null>;
  signInGoogle: () => Promise<string | null>;
  signOut: () => Promise<void>;
  reloadCloud: () => Promise<void>;
  update: (fn: (d: AppData) => AppData) => void;
  clearAll: () => void;
  importData: (d: AppData) => void;
}
const Ctx = createContext<Store | null>(null);
const EMPTY: AppData = { teams: [], tournaments: [], matches: [] };
const DEMO_TEAM_IDS = new Set([
  "t-harbor", "t-agrabad", "t-pahartali", "t-halishahar", "t-patenga", "t-khulshi",
]);
export function stripDemoData(d: AppData): AppData {
  const tournaments = d.tournaments.filter((t) => !(t as { demo?: boolean }).demo);
  const matches = d.matches.filter((m) => !(m as { demo?: boolean }).demo);
  const used = new Set<string>();
  tournaments.forEach((t) => t.teamIds.forEach((id) => used.add(id)));
  matches.forEach((m) => { used.add(m.teamAId); used.add(m.teamBId); });
  const teams = d.teams.filter((t) => !DEMO_TEAM_IDS.has(t.id) || used.has(t.id));
  return { teams, tournaments, matches };
}
const hasData = (d: AppData | null) =>
  !!d && (d.teams.length > 0 || d.tournaments.length > 0 || d.matches.length > 0);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AppData | null>(null);
  const [user, setUser] = useState<CloudUser | null>(null);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [importPrompt, setImportPrompt] = useState(false);
  const guestData = useRef<AppData>(EMPTY);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [ready, setReady] = useState(false);
  const dataRef = useRef<AppData | null>(null);
  const userRef = useRef<CloudUser | null>(null);
  const loadedFor = useRef<string | null>(null); // user id whose cloud data is loaded
  const authResolved = useRef(false);
  const setDataBoth = useCallback((d: AppData | null) => { dataRef.current = d; setData(d); }, []);
  const mode: StorageMode = user ? "cloud" : "guest";

  const loadGuest = useCallback(async () => {
    const existing = await guestAdapter.load();
    const clean = existing ? stripDemoData(existing) : EMPTY;
    guestData.current = clean;
    setDataBoth(clean);
  }, [setDataBoth]);

  const loadCloud = useCallback(async (u: CloudUser) => {
    // Instant local cache (also holds unsaved winning-ball state).
    let cached: AppData | null = null; let pending = false;
    try {
      const raw = localStorage.getItem(`wicketline:cloud-cache:${u.id}`);
      if (raw) cached = stripDemoData(JSON.parse(raw) as AppData);
      pending = localStorage.getItem(`wicketline:cloud-pending:${u.id}`) === "1";
    } catch { /* private mode */ }
    if (cached) setDataBoth(cached);
    try {
      if (pending && cached) {
        // Local state is newer than cloud (reload/leave before save landed):
        // keep it and push it up instead of overwriting with stale cloud.
        loadedFor.current = u.id;
        await cloudSave(u.id, cached);
        try { localStorage.removeItem(`wicketline:cloud-pending:${u.id}`); } catch {}
      } else {
        const cloud = await cloudLoad(u.id);
        loadedFor.current = u.id;
        setDataBoth(stripDemoData(cloud));
        try { localStorage.setItem(`wicketline:cloud-cache:${u.id}`, JSON.stringify(cloud)); } catch {}
      }
      setCloudError(null);
      const decided = localStorage.getItem(`wicketline:import-decided:${u.id}`);
      if (!decided && hasData(guestData.current)) setImportPrompt(true);
    } catch (e) {
      setCloudError(e instanceof Error ? e.message : "Cloud load failed");
      if (!cached) setDataBoth(EMPTY);
      loadedFor.current = u.id;
    } finally { setReady(true); }
  }, [setDataBoth]);

  useEffect(() => {
    let sub: { unsubscribe: () => void } | undefined;
    void (async () => {
      // Guest data is read into a ref only — never rendered (and never
      // cloud-saved) until we know whether a session exists. Rendering
      // guest data first caused empty/not-found flashes and, worse, the
      // persist effect cloud-saving guest data over the account (deleting
      // cloud rows, regenerating join codes).
      const existing = await guestAdapter.load();
      guestData.current = existing ? stripDemoData(existing) : EMPTY;
      const sb = supabase();
      if (!sb) { authResolved.current = true; setDataBoth(guestData.current); setReady(true); return; }
      const { data: session } = await sb.auth.getSession();
      authResolved.current = true;
      const su = session.session?.user;
      if (su) {
        const u = { id: su.id, email: su.email ?? "",
          name: (su.user_metadata?.full_name as string) || su.email?.split("@")[0] || "Supervisor" };
        userRef.current = u; setUser(u); await loadCloud(u);
      } else { setDataBoth(guestData.current); setReady(true); }
      const { data: listener } = sb.auth.onAuthStateChange((_event, sess) => {
        const nu = sess?.user;
        if (nu) {
          const u = { id: nu.id, email: nu.email ?? "",
            name: (nu.user_metadata?.full_name as string) || nu.email?.split("@")[0] || "Supervisor" };
          if (userRef.current?.id !== u.id) {
            userRef.current = u; setUser(u); setReady(false); void loadCloud(u);
          }
        } else if (userRef.current) {
          userRef.current = null; loadedFor.current = null;
          setUser(null); setImportPrompt(false);
          setDataBoth(guestData.current); setReady(true);
        }
      });
      sub = listener.subscription;
    })();
    return () => sub?.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist: guest -> localStorage only; cloud -> Supabase (debounced).
  // Cloud saves ONLY after that user's cloud data finished loading.
  const flushSave = useCallback(async () => {
    const u = userRef.current; const d = dataRef.current;
    if (!u || !d || loadedFor.current !== u.id) return;
    if (saveTimer.current) { clearTimeout(saveTimer.current); saveTimer.current = null; }
    try {
      await cloudSave(u.id, d);
      try { localStorage.removeItem(`wicketline:cloud-pending:${u.id}`); } catch {}
      setCloudError(null);
    } catch (e) {
      setCloudError(e instanceof Error ? e.message : "Cloud save failed");
    }
  }, []);
  useEffect(() => {
    if (!data || !authResolved.current) return;
    if (!user) { guestData.current = data; void guestAdapter.save(data); return; }
    if (loadedFor.current !== user.id) return; // never save pre-load data
    try {
      localStorage.setItem(`wicketline:cloud-cache:${user.id}`, JSON.stringify(data));
      localStorage.setItem(`wicketline:cloud-pending:${user.id}`, "1");
    } catch { /* quota */ }
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => { void flushSave(); }, 250);
  }, [data, user, flushSave]);
  // Flush on leave/hide so a winning ball is never lost.
  useEffect(() => {
    const flush = () => { void flushSave(); };
    const onVis = () => { if (document.visibilityState === "hidden") flush(); };
    window.addEventListener("beforeunload", flush);
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("beforeunload", flush);
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [flushSave]);

  const resolveImport = useCallback((yes: boolean) => {
    setImportPrompt(false);
    if (!user) return;
    try { localStorage.setItem(`wicketline:import-decided:${user.id}`, yes ? "yes" : "no"); } catch {}
    if (yes) {
      setData((d) => {
        const base = d ?? EMPTY; const g = guestData.current;
        const merge = <T extends { id: string }>(a: T[], b: T[]) =>
          [...a, ...b.filter((x) => !a.some((y) => y.id === x.id))];
        const next = { teams: merge(base.teams, g.teams),
          tournaments: merge(base.tournaments, g.tournaments),
          matches: merge(base.matches, g.matches) };
        dataRef.current = next; return next;
      });
    }
  }, [user]);

  const auth = async (fn: () => Promise<{ error: { message: string } | null }>) => {
    if (!cloudConfigured) return "Cloud login is not configured yet. Guest mode still works.";
    try { const { error } = await fn(); return error ? error.message : null; }
    catch (e) { return e instanceof Error ? e.message : "Login failed"; }
  };

  const value: Store = {
    data, ready, flushSave, mode, user, cloudReady: cloudConfigured, cloudError,
    importPrompt, resolveImport,
    signIn: (email, password) => auth(() => supabase()!.auth.signInWithPassword({ email, password })),
    signUp: async (email, password) => {
      const err = await auth(() => supabase()!.auth.signUp({ email, password }));
      return err;
    },
    signInGoogle: () => auth(() => supabase()!.auth.signInWithOAuth({
      provider: "google", options: { redirectTo: window.location.origin } })),
    signOut: async () => { await supabase()?.auth.signOut(); },
    reloadCloud: async () => { if (user) await loadCloud(user); },
    update: useCallback((fn: (d: AppData) => AppData) => {
      const d = dataRef.current;
      if (!d) return;
      const next = fn(JSON.parse(JSON.stringify(d)) as AppData);
      dataRef.current = next; setData(next);
    }, []),
    clearAll: useCallback(() => { dataRef.current = EMPTY; setData(EMPTY); }, []),
    importData: useCallback((d: AppData) => {
      const clean = stripDemoData(d); dataRef.current = clean; setData(clean);
    }, []),
    ensureMatch: useCallback(async (id: string) => {
      if (dataRef.current?.matches.some((m) => m.id === id)) return true;
      try {
        const found = await fetchMatchById(id);
        if (!found) return false;
        const d = dataRef.current ?? EMPTY;
        const next: AppData = {
          teams: [...d.teams, ...found.teams.filter((t) => !d.teams.some((x) => x.id === t.id))],
          tournaments: d.tournaments,
          matches: [...d.matches, found.match],
        };
        dataRef.current = next; setData(next);
        return true;
      } catch { return false; }
    }, []),
    ensureTournament: useCallback(async (id: string) => {
      if (dataRef.current?.tournaments.some((t) => t.id === id)) return true;
      try {
        const found = await fetchTournamentPublic(id);
        if (!found) return false;
        const d = dataRef.current ?? EMPTY;
        const next: AppData = {
          teams: [...d.teams, ...found.teams.filter((t) => !d.teams.some((x) => x.id === t.id))],
          tournaments: [...d.tournaments, found.tournament],
          matches: [...d.matches, ...found.matches.filter((m) => !d.matches.some((x) => x.id === m.id))],
        };
        dataRef.current = next; setData(next);
        return true;
      } catch { return false; }
    }, []),
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore outside StoreProvider");
  return s;
}
export const teamById = (d: AppData, id?: string) => d.teams.find((t) => t.id === id);
