import Link from "next/link";
import { listForecasts, listQuestions, PROGRAM_ID, explorer } from "@/lib/chain";
import { questionState } from "@/lib/questionState";
import { fetchJson, type QuestionDoc } from "@/lib/artifacts";
import { Hash, Label, Panel, Pill, when } from "@/components/ui";

export const dynamic = "force-dynamic";

async function loadQuestions() {
  try {
    const [questions, forecasts] = await Promise.all([listQuestions(), listForecasts()]);
    const docs = await Promise.all(questions.map((q) => fetchJson<QuestionDoc>(q.uri)));
    return { rows: questions.map((q, i) => ({ q, doc: docs[i], n: forecasts.filter((f) => f.question === q.address).length })), error: null };
  } catch (e) {
    return { rows: [], error: e instanceof Error ? e.message : String(e) };
  }
}

export default async function Home() {
  const { rows, error } = await loadQuestions();
  return (
    <div className="space-y-12">
      <section className="space-y-5">
        <h1 className="max-w-3xl font-display text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
          AI swarm forecasts you can audit: pre-registered, sealed before the event, scored after it.
        </h1>
        <p className="max-w-2xl text-lg text-muted">
          <a className="underline" href="https://github.com/666ghj/MiroFish">MiroFish</a> simulates thousands of AI agents to
          predict anything. But the same input gives different answers, reports can quote posts that never happened, and no
          forecast has ever been checked against reality. Sealed Swarm fixes the trust layer on Solana.
        </p>
        <div className="grid gap-3 sm:grid-cols-4">
          {[
            ["Pre-register", "Seed hash, recipe and run count are on-chain before any simulation."],
            ["Seal every run", "Each run's log Merkle root and hidden answer are committed before the deadline."],
            ["Prove every quote", "Report quotes are checked against the sealed log in your browser."],
            ["Score in public", "Pyth settles the outcome; the program writes a Brier score nobody can delete."],
          ].map(([t, d]) => (
            <Panel key={t} className="p-4">
              <div className="font-display text-lg font-semibold">{t}</div>
              <p className="mt-1 text-sm text-muted">{d}</p>
            </Panel>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 className="font-display text-2xl font-bold">Questions</h2>
          <a href={explorer("address", PROGRAM_ID)} className="text-xs text-muted hover:text-ink">
            program <Hash value={PROGRAM_ID} len={6} />
          </a>
        </div>
        {error && <Panel className="text-sm text-seal">Could not read the program: {error}</Panel>}
        {!error && rows.length === 0 && (
          <Panel className="border-dashed text-sm text-muted">No questions on-chain yet. Create one with the runner CLI.</Panel>
        )}
        <div className="space-y-3">
          {rows.map(({ q, doc, n }) => {
            const s = questionState(q);
            return (
              <Link key={q.address} href={`/q/${q.address}`} className="block">
                <Panel className="transition hover:border-ink/40">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="font-medium">{doc?.text ?? "Question text unavailable"}</div>
                      <div className="text-sm text-muted">
                        Deadline {when(q.deadline)} ·{" "}
                        {q.resolution.kind === "pyth" ? "settled by Pyth price feed" : "settled by named resolver"} · {n} forecast
                        {n === 1 ? "" : "s"}
                      </div>
                    </div>
                    <Pill tone={s.tone}>{s.label}</Pill>
                  </div>
                </Panel>
              </Link>
            );
          })}
        </div>
      </section>

      <section>
        <Label>Program</Label>
        <a className="font-mono text-sm underline" href={explorer("address", PROGRAM_ID)}>
          {PROGRAM_ID}
        </a>
      </section>
    </div>
  );
}
