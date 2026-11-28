"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

const INKS: Record<string, [string, string]> = {
  green: ["#133621", "#f4d96c"],
  surface: ["#1a4429", "#f4d96c"],
  gold: ["#f4d96c", "#133621"],
  wax: ["#a3261a", "#f4d96c"],
};

/** Fixed header that takes the colours of the chapter beneath it, plus the section entrances. */
export function SiteBar({ repoUrl }: { repoUrl: string }) {
  const bar = useRef<HTMLElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    const el = bar.current;
    if (!el) return;
    const chapters = [...document.querySelectorAll<HTMLElement>("[data-bar]")];
    const paint = () => {
      const y = el.offsetHeight / 2;
      const under = chapters.find((c) => {
        const r = c.getBoundingClientRect();
        return r.top <= y && r.bottom > y;
      });
      const [bg, ink] = INKS[under?.dataset.bar ?? "green"] ?? INKS.green!;
      el.style.setProperty("--bar-bg", bg);
      el.style.setProperty("--bar-ink", ink);
    };
    paint();
    addEventListener("scroll", paint, { passive: true });

    // Entrances: anything already on screen is shown at once, the rest rises as it arrives.
    const rising = [...document.querySelectorAll<HTMLElement>(".rise:not(.in)")];
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("in");
            io.unobserve(e.target);
          }
        }),
      { threshold: 0.15 },
    );
    rising.forEach((r) => {
      if (r.getBoundingClientRect().top < innerHeight) r.classList.add("in");
      else io.observe(r);
    });
    document.documentElement.classList.add("js");

    return () => {
      removeEventListener("scroll", paint);
      io.disconnect();
    };
  }, [pathname]);

  return (
    <header className="bar" ref={bar}>
      <Link className="mark" href="/">
        Sealed Swarm
      </Link>
      <nav aria-label="Main">
        <Link href="/#how">How it works</Link>
        <Link className="opt" href="/#cheats">
          What it catches
        </Link>
        <Link href="/#check">Check it yourself</Link>
        <Link className="opt" href="/#register">
          All forecasts
        </Link>
        <a href={repoUrl}>GitHub</a>
      </nav>
      <Link className="btn" href="/#hide">
        Try to cheat it
      </Link>
    </header>
  );
}
