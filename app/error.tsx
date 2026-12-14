"use client";
import { useEffect } from "react";

/** Friendly crash screen instead of a blank client exception. */
export default function ErrorPage({ error, reset }: {
  error: Error & { digest?: string }; reset: () => void;
}) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <div className="mx-auto max-w-xl px-4 py-14 text-center">
      <h1 className="text-2xl font-extrabold">Something went wrong</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        This page hit a problem. Your saved matches and tournaments are safe —
        try again, or go back home.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={reset}
          className="inline-flex min-h-12 items-center justify-center rounded-xl bg-brand px-5 text-[15px] font-bold text-white">
          Try again
        </button>
        <a href="/"
          className="inline-flex min-h-12 items-center justify-center rounded-xl border border-line bg-surface px-4 text-sm font-semibold">
          Go home
        </a>
      </div>
    </div>
  );
}
