"use client";
import { useEffect, useRef, useState } from "react";
import { LogoMark } from "./logo";

/** App-style splash: plays the Wicketline Lottie (1080x1920) once on the
 *  first home load of a session, holds the final frame briefly, then
 *  fades out. Tap skips. Reduced-motion / load failure: no overlay,
 *  static Logo A in the hero remains the fallback. */
export function SplashLottie() {
  const ref = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(false);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    try {
      if (sessionStorage.getItem("wicketline:splash")) return;
      sessionStorage.setItem("wicketline:splash", "1");
    } catch { /* private mode: still show once */ }
    let destroyed = false;
    let anim: import("lottie-web").AnimationItem | null = null;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const finish = () => {
      if (destroyed) return;
      setFading(true);
      timers.push(setTimeout(() => { if (!destroyed) setShow(false); }, 350));
    };
    (async () => {
      try {
        const [{ default: lottie }, res] = await Promise.all([
          import("lottie-web"),
          fetch("/lottie/wicketline-logo.json"),
        ]);
        if (!res.ok || destroyed) return;
        const data = await res.json();
        if (destroyed) return;
        setShow(true);
        // Wait a tick so the container exists before mounting the animation.
        timers.push(setTimeout(() => {
          if (destroyed || !ref.current) return;
          anim = lottie.loadAnimation({
            container: ref.current,
            renderer: "svg",
            loop: false,
            autoplay: true,
            animationData: data,
          });
          anim?.addEventListener("complete", () =>
            timers.push(setTimeout(finish, 250)));
        }, 30));
        timers.push(setTimeout(finish, 4000)); // failsafe
      } catch {
        /* no splash; hero static logo remains */
      }
    })();
    return () => { destroyed = true; timers.forEach(clearTimeout); anim?.destroy(); };
  }, []);

  if (!show) return null;
  return (
    <div role="presentation" aria-hidden onClick={() => { setFading(true); setTimeout(() => setShow(false), 200); }}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#5b1220] transition-opacity duration-300"
      style={{ opacity: fading ? 0 : 1 }}>
      <div ref={ref} className="h-full max-h-[100dvh] w-auto" style={{ aspectRatio: "1080 / 1920" }} />
      <noscript><LogoMark size={160} /></noscript>
    </div>
  );
}
