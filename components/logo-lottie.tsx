"use client";
import { useEffect, useRef, useState } from "react";
import { LogoMark } from "./logo";

/** Animated Wicketline logo (Lottie) for the home hero / app splash feel.
 *  Plays once on load, holds the final frame. Static Logo A shows while
 *  loading, on error, and for prefers-reduced-motion. */
export function LogoLottie({ size = 240 }: { size?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let destroyed = false;
    let anim: { destroy: () => void } | null = null;
    (async () => {
      try {
        const [{ default: lottie }, res] = await Promise.all([
          import("lottie-web"),
          fetch("/lottie/wicketline-logo-icon.json"),
        ]);
        if (!res.ok || destroyed || !ref.current) return;
        const data = await res.json();
        if (destroyed || !ref.current) return;
        anim = lottie.loadAnimation({
          container: ref.current,
          renderer: "svg",
          loop: false,
          autoplay: true,
          animationData: data,
        });
        setPlaying(true);
      } catch {
        /* static logo stays */
      }
    })();
    return () => { destroyed = true; anim?.destroy(); };
  }, []);

  return (
    <div className="relative overflow-hidden shadow-[0_18px_40px_rgba(91,18,32,0.35)]"
      style={{ width: size, height: size, borderRadius: size * 0.14, background: "#5b1220" }}
      role="img" aria-label="Wicketline logo animation">
      {!playing && (
        <div className="absolute inset-0 flex items-center justify-center">
          <LogoMark size={size} rounded={false} />
        </div>
      )}
      <div ref={ref} className="absolute inset-0" aria-hidden />
    </div>
  );
}
