"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CircleUserRound, Home, Menu, Moon, PlusCircle, Sun, Trophy, X } from "lucide-react";
import { useStore } from "@/lib/store";

export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden>
        <g stroke="#d4af5f" strokeWidth="2.8" strokeLinecap="round">
          <line x1="11" y1="10" x2="11" y2="22" /><line x1="16" y1="10" x2="16" y2="22" />
          <line x1="21" y1="10" x2="21" y2="22" />
        </g>
        <g stroke="#fffaf0" strokeWidth="2.4" strokeLinecap="round">
          <line x1="11" y1="8.5" x2="16" y2="8.5" /><line x1="16" y1="8.5" x2="21" y2="8.5" />
        </g>
        <line x1="6" y1="25.5" x2="26" y2="25.5" stroke="#b08d3c" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
      <span className="text-[19px] font-extrabold tracking-tight text-[#fffaf0]">Wicket<span className="text-[#d4af5f]">line</span></span>
    </span>
  );
}

const NAV = [
  { href: "/", label: "Home", icon: Home },
  { href: "/tournaments", label: "Tournaments", icon: Trophy },
  { href: "/create", label: "New match", icon: PlusCircle },
];

const MORE_LINKS = [
  { href: "/create?tab=team", label: "Teams" },
  { href: "/create?tab=player", label: "Players" },
  { href: "/create?tab=settings", label: "Settings & data" },
  { href: "/rules", label: "Rules" },
];

export function Header() {
  const pathname = usePathname();
  const { mode } = useStore();
  const [dark, setDark] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  useEffect(() => {
    if (!loginOpen && !moreOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setLoginOpen(false); setMoreOpen(false); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [loginOpen, moreOpen]);
  useEffect(() => { setDark(document.documentElement.classList.contains("dark")); }, []);
  const toggleTheme = () => {
    const next = !dark; setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try { localStorage.setItem("wicketline:theme", next ? "dark" : "light"); } catch { /* noop */ }
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-[#5b1220] shadow-[0_2px_12px_rgba(91,18,32,0.35)] dark:bg-[#3d0c16]">
        <div className="mx-auto flex h-16 max-w-5xl items-center gap-3 px-4">
          <Link href="/" aria-label="Wicketline home"><Logo /></Link>
          <nav className="ml-6 hidden items-center gap-1 md:flex">
            {NAV.map(({ href, label }) => (
              <Link key={href} href={href}
                className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${pathname === href ? "bg-white/10 text-[#d4af5f]" : "text-[#f3e9d7]/75 hover:text-[#fffaf0]"}`}>
                {label}
              </Link>
            ))}
            <span className="relative">
              <button type="button" aria-expanded={moreOpen} onClick={() => setMoreOpen(!moreOpen)}
                className="rounded-lg px-3 py-2 text-sm font-semibold text-[#f3e9d7]/75 transition hover:text-[#fffaf0]">
                More
              </button>
              {moreOpen && (
                <span className="absolute left-0 top-full z-50 mt-1 block w-48 overflow-hidden rounded-2xl border border-line bg-surface py-1.5 shadow-xl">
                  {MORE_LINKS.map(({ href, label }) => (
                    <Link key={href} href={href} onClick={() => setMoreOpen(false)}
                      className="block px-4 py-2.5 text-sm font-bold text-ink transition hover:bg-surface2">
                      {label}
                    </Link>
                  ))}
                </span>
              )}
            </span>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <span title="Guest mode: data stays in this browser only"
              className="rounded-full border border-[#f3e9d7]/30 px-2 py-1 text-[10px] font-bold text-[#f3e9d7]/85 sm:px-2.5 sm:text-[11px]">
              {mode === "guest" ? <><span className="sm:hidden">Guest mode</span><span className="hidden sm:inline">Guest mode · this device only</span></> : "Cloud"}
            </span>
            <button onClick={() => setLoginOpen(true)} aria-label="Login"
              className="flex min-h-10 items-center gap-1.5 rounded-xl border border-[#f3e9d7]/30 px-2.5 text-sm font-bold text-[#fffaf0] transition hover:bg-white/10 sm:px-3">
              <CircleUserRound size={18} /> <span className="hidden sm:inline">Login</span>
            </button>
            <button onClick={toggleTheme} aria-label="Dark / light mode"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#f3e9d7]/30 text-[#fffaf0] transition hover:bg-white/10">
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile bottom nav — one-thumb reachable */}
      {moreOpen && (
        <div className="fixed inset-0 z-40 bg-black/40 md:hidden" onClick={() => setMoreOpen(false)}>
          <div className="absolute inset-x-3 bottom-20 overflow-hidden rounded-3xl border border-line bg-surface py-2 shadow-xl"
            onClick={(e) => e.stopPropagation()}>
            {MORE_LINKS.map(({ href, label }) => (
              <Link key={href} href={href} onClick={() => setMoreOpen(false)}
                className="flex min-h-12 items-center px-5 text-[15px] font-extrabold text-ink transition hover:bg-surface2">
                {label}
              </Link>
            ))}
          </div>
        </div>
      )}
      <nav className="fixed inset-x-0 bottom-0 z-40 bg-[#5b1220] shadow-[0_-2px_12px_rgba(91,18,32,0.35)] dark:bg-[#3d0c16] md:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
        <div className="grid grid-cols-4">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href}
              className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-bold ${pathname === href ? "text-[#d4af5f]" : "text-[#f3e9d7]/70"}`}>
              <Icon size={21} />{label}
            </Link>
          ))}
          <button type="button" aria-expanded={moreOpen} onClick={() => setMoreOpen(!moreOpen)}
            className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-bold ${moreOpen ? "text-[#d4af5f]" : "text-[#f3e9d7]/70"}`}>
            <Menu size={21} />More
          </button>
        </div>
      </nav>

      <AnimatePresence>
        {loginOpen && (
          <motion.div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
            onClick={() => setLoginOpen(false)}>
            <motion.div role="dialog" aria-label="About login"
              initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0, transition: { duration: 0.12 } }}
              transition={{ type: "spring", stiffness: 320, damping: 30 }}
              className="max-h-[88vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-surface p-6 sm:rounded-3xl"
              onClick={(e) => e.stopPropagation()}>
              <div className="mb-1 flex items-start justify-between">
                <h2 className="text-xl font-extrabold">Login is coming soon</h2>
                <button onClick={() => setLoginOpen(false)} aria-label="Close"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-surface2"><X size={18} /></button>
              </div>
              <p className="text-sm leading-relaxed text-muted">
                You are in <b className="text-ink">guest mode</b> — everything works, but data stays only in
                this browser. Nobody else can see the live score.
              </p>
              <div className="mt-4 space-y-3 text-sm leading-relaxed">
                <p>With <b>supervisor login (phase 2)</b>, whoever creates a tournament becomes its owner, with full control
                  and appoints the scorer. Data goes to the cloud, everyone can follow the public live link,
                  and records are permanent.</p>
                <ul className="space-y-1.5 rounded-2xl bg-surface2 p-4">
                  <li><b>Owner / Supervisor</b> — full control</li>
                  <li><b>Appointed Scorer</b> — enters balls (one at a time)</li>
                  <li><b>Opponent team</b> — watches live via link + login, cannot change the score</li>
                  <li><b>Public viewer</b> — watches live with the link, no login needed</li>
                </ul>
                <p className="text-muted">Tournaments created as a guest can later be imported into your account
                  after you log in — the two sets of data never merge on their own.</p>
              </div>
              <button onClick={() => setLoginOpen(false)}
                className="mt-5 flex min-h-12 w-full items-center justify-center rounded-xl bg-brand font-bold text-white">
                Got it, continue as guest
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
