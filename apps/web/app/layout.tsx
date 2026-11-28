import type { Metadata } from "next";
import Link from "next/link";
import { Fraunces, IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import "./globals.css";

const sans = IBM_Plex_Sans({ variable: "--font-plex-sans", subsets: ["latin", "latin-ext"], weight: ["400", "500", "600"] });
const mono = IBM_Plex_Mono({ variable: "--font-plex-mono", subsets: ["latin"], weight: ["400", "500"] });
const display = Fraunces({ variable: "--font-fraunces", subsets: ["latin", "latin-ext"], weight: ["600", "700"] });

export const metadata: Metadata = {
  title: "Sealed Swarm",
  description: "Pre-registered, sealed and scored MiroFish swarm forecasts on Solana.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} ${display.variable}`}>
      <body className="min-h-screen font-sans antialiased">
        <header className="border-b border-line bg-panel/80 backdrop-blur">
          <nav className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-4">
            <Link href="/" className="flex items-center gap-2">
              <span aria-hidden className="grid h-7 w-7 place-items-center rounded-full bg-seal text-[11px] font-bold text-panel">
                SS
              </span>
              <span className="font-display text-xl font-bold tracking-tight">Sealed Swarm</span>
            </Link>
            <div className="flex gap-5 text-sm text-muted">
              <Link href="/" className="hover:text-ink">Forecasts</Link>
              <Link href="/recipes" className="hover:text-ink">Recipe track records</Link>
              <Link href="/how" className="hover:text-ink">How it works</Link>
            </div>
            <span className="ml-auto rounded-full border border-line px-2.5 py-0.5 font-mono text-xs text-muted">devnet</span>
          </nav>
        </header>
        <main className="mx-auto max-w-5xl px-4 py-10">{children}</main>
        <footer className="mx-auto max-w-5xl px-4 pb-10 text-xs text-muted">
          Forecast engine: <a className="underline" href="https://github.com/666ghj/MiroFish">MiroFish</a> (AGPL-3.0), run unmodified.
          Built at Dev3pack Global Hackathon, November 2026.
        </footer>
      </body>
    </html>
  );
}
