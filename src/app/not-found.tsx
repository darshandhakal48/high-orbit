import Link from "next/link";
import type { JSX } from "react";

export default function NotFound(): JSX.Element {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#05060d] px-6 text-center text-amber-50">
      <p className="mb-3 font-mono text-xs tracking-[0.35em] text-amber-300/80 uppercase">
        SOL-420 // OFF-ECLIPTIC SIGNAL
      </p>
      <h1 className="mb-3 text-4xl font-light tracking-tight text-white sm:text-5xl">
        Orbit Not Found
      </h1>
      <p className="mb-8 max-w-md text-sm leading-relaxed text-slate-300">
        The trajectory you requested drifted beyond the visible solar plane.
      </p>
      <Link
        href="/"
        className="rounded-full border border-amber-300/40 bg-amber-400/15 px-6 py-2.5 font-mono text-xs tracking-[0.25em] text-amber-200 uppercase transition hover:border-amber-200 hover:bg-amber-400/25"
      >
        Return to High Orbit
      </Link>
    </main>
  );
}

