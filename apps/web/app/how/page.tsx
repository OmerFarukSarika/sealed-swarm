import { SiteFooter } from "@/components/SiteFooter";
import { Panel } from "@/components/ui";

const gaps = [
  {
    gap: "No forecast has ever been verified",
    issue: "https://github.com/666ghj/MiroFish/issues/158",
    fix: "Every forecast is settled (Pyth or a named resolver) and Brier-scored by the program. Recipes build a public track record.",
  },
  {
    gap: "Same input, different society (9.5% vs 60% abstention)",
    issue: "https://github.com/666ghj/MiroFish/issues/751",
    fix: "The run count N is pre-registered and every run is sealed. The spread between runs is reported as uncertainty; hiding a run scores 1.0.",
  },
  {
    gap: "Reports fabricate quotes and statistics",
    issue: "https://github.com/666ghj/MiroFish/issues/529",
    fix: "Each run's action log is Merkle-rooted on-chain. Any quote is checked against it in your browser.",
  },
  {
    gap: "Seed wording steers the result",
    issue: "https://github.com/666ghj/MiroFish/issues/838",
    fix: "The seed documents (captured with Firecrawl) are hashed and pre-registered before the first run.",
  },
];

export default function HowPage() {
  return (
    <>
    <main className="page space-y-8" data-bar="green">
      <h1 className="title">How it works</h1>
      <ol className="grid gap-3 sm:grid-cols-2">
        {[
          "create_question — question, deadline and how it will be settled.",
          "preregister — seed hash, recipe and number of runs, before any simulation.",
          "commit_run × N — log Merkle root + sha256(probability ‖ salt), only before the deadline.",
          "reveal_run × N — after the deadline; the program checks every answer against its commitment.",
          "resolve_with_pyth — anyone posts the outcome from a fully verified Pyth price update.",
          "score_forecast — Brier score on the mean; missing reveals score the maximum penalty.",
        ].map((s, i) => (
          <li key={i}>
            <Panel className="flex gap-3 p-4">
              <span className="font-display text-xl text-gold">{i + 1}</span>
              <span className="text-sm">{s}</span>
            </Panel>
          </li>
        ))}
      </ol>
      <h2 className="sub">MiroFish gaps it closes</h2>
      <div className="space-y-3">
        {gaps.map((g) => (
          <Panel key={g.gap}>
            <div className="font-medium">
              {g.gap}{" "}
              <a className="text-sm text-muted underline" href={g.issue}>
                (issue)
              </a>
            </div>
            <p className="mt-1 text-sm text-muted">{g.fix}</p>
          </Panel>
        ))}
      </div>
      <Panel className="text-sm text-muted">
        What this does not do: make MiroFish more accurate, or make an LLM deterministic. It makes cherry-picking, fabricated
        quotes and after-the-fact forecasts impossible, and measures accuracy in public.
      </Panel>
    </main>
    <SiteFooter />
    </>
  );
}
