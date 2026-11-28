import type { Metadata } from "next";
import localFont from "next/font/local";
import { Hanken_Grotesk, IBM_Plex_Mono } from "next/font/google";
import { SiteBar } from "@/components/SiteBar";
import { REPO_URL } from "@/lib/site";
import "./globals.css";

const hanken = Hanken_Grotesk({ variable: "--font-hanken", subsets: ["latin", "latin-ext"], weight: ["400", "500"] });
const mono = IBM_Plex_Mono({ variable: "--font-plex-mono", subsets: ["latin"], weight: ["400"] });
const zodiak = localFont({
  variable: "--font-zodiak",
  src: [
    { path: "./fonts/Zodiak-Thin.woff2", weight: "100", style: "normal" },
    { path: "./fonts/Zodiak-Light.woff2", weight: "300", style: "normal" },
  ],
});

export const metadata: Metadata = {
  title: "Sealed Swarm",
  description:
    "An AI that simulates a crowd answers the same question five times. Its answers are locked on Solana before the deadline, opened after it, and scored in public. No money, no bets.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${hanken.variable} ${mono.variable} ${zodiak.variable}`}>
      <body>
        <SiteBar repoUrl={REPO_URL} />
        {children}
      </body>
    </html>
  );
}
