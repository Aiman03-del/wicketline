import type { AppData } from "./types";

/**
 * Two-mode storage model.
 *
 * 1. Guest (no login): everything works, but data lives ONLY in this
 *    browser's localStorage — private to this device, no public live link.
 * 2. Supervisor/admin login (phase 2, Supabase): data lives in the cloud,
 *    public live link works on every device, permanent record. Cloud is the
 *    source of truth when logged in.
 *
 * The two stores are kept strictly separate and never auto-merged. When a
 * guest later logs in, the app will offer an explicit "import my guest
 * tournaments" action that uploads guest data to the account.
 *
 * Phase-2 scorer lock: when both sides are logged in with scorer permission,
 * only ONE scorer controls a match at a time (server-side lock with heartbeat);
 * the other side views/confirms. This prevents double-ball conflicts. The
 * CloudAdapter interface below reserves acquireScorerLock/releaseScorerLock
 * for that.
 */
export type StorageMode = "guest" | "cloud";

export interface StorageAdapter {
  mode: StorageMode;
  load(): Promise<AppData | null>;
  save(data: AppData): Promise<void>;
  clear(): Promise<void>;
}

export interface CloudAdapter extends StorageAdapter {
  mode: "cloud";
  /** Phase 2: claim exclusive scoring control of a match. */
  acquireScorerLock(matchId: string): Promise<boolean>;
  releaseScorerLock(matchId: string): Promise<void>;
  /** Phase 2: explicit one-way import of guest data into the account. */
  importGuestData(data: AppData): Promise<void>;
}

/** Guest data key — deliberately separate from any future cloud cache key. */
export const GUEST_KEY = "wicketline:guest:v1";

export class LocalGuestAdapter implements StorageAdapter {
  mode = "guest" as const;
  async load(): Promise<AppData | null> {
    try {
      const raw = localStorage.getItem(GUEST_KEY);
      return raw ? (JSON.parse(raw) as AppData) : null;
    } catch { return null; }
  }
  async save(data: AppData): Promise<void> {
    try { localStorage.setItem(GUEST_KEY, JSON.stringify(data)); } catch { /* quota */ }
  }
  async clear(): Promise<void> {
    try { localStorage.removeItem(GUEST_KEY); } catch { /* noop */ }
  }
}

/** Placeholder until Supabase is connected in phase 2. Never fakes sync. */
export class SupabaseCloudAdapter implements CloudAdapter {
  mode = "cloud" as const;
  private notReady(): never {
    throw new Error("Cloud sync (Supabase) arrives in phase 2 — not available yet.");
  }
  async load(): Promise<AppData | null> { return this.notReady(); }
  async save(): Promise<void> { this.notReady(); }
  async clear(): Promise<void> { this.notReady(); }
  async acquireScorerLock(): Promise<boolean> { return this.notReady(); }
  async releaseScorerLock(): Promise<void> { this.notReady(); }
  async importGuestData(): Promise<void> { this.notReady(); }
}

export const guestAdapter = new LocalGuestAdapter();
