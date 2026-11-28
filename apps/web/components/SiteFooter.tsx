import Link from "next/link";
import { explorer, PROGRAM_ID } from "@/lib/chain";
import { REPO_URL } from "@/lib/site";

/** The short footer of the inner pages; the home page closes with its own large one. */
export function SiteFooter() {
  return (
    <footer className="site-foot" data-bar="gold">
      <Link href="/">Sealed Swarm</Link>
      <a href={explorer("address", PROGRAM_ID)}>Program on Solana devnet</a>
      <a href={REPO_URL}>GitHub</a>
      <Link href="/recipes">Track records</Link>
      <span>Forecasts by MiroFish, run unmodified. Prices by Pyth. Built by Ömer and Arif at Dev3pack, Çanakkale, 2026.</span>
    </footer>
  );
}
