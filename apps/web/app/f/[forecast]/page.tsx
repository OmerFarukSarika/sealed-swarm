import Link from "next/link";
import { notFound } from "next/navigation";
import { explorer, getForecast, getQuestion, listRuns } from "@/lib/chain";
import { artifactPaths, artifactUrl, fetchJson, fetchText, type ForecastDoc } from "@/lib/artifacts";
import { hashStatus } from "@/lib/integrity";
import { Distribution } from "@/components/Distribution";
import { Hash, Label, Panel, Pill, pct, when } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function ForecastPage({ params }: { params: Promise<{ forecast: string }> }) {
  const { forecast } = await params;
  const f = await getForecast(forecast).catch(() => null);
  if (!f) notFound();
  const [q, runs, doc, seed] = await Promise.all([
    getQuestion(f.question),
    listRuns(f.address),
    fetchJson<ForecastDoc>(artifactPaths.forecast(f.address)),
    fetchText(artifactPaths.seed(f.address)),
  ]);
  const seedIntegrity = hashStatus(seed, f.seedHash);
  const revealed = runs.filter((r) => r.revealed).map((r) => r.probBps);
  const deadline = q?.deadline ?? 0;
  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <Link href={`/q/${f.question}`} className="text-sm text-muted hover:text-ink">
          ← question
        </Link>
        <h1 className="font-display text-3xl font-bold leading-tight">{doc?.questionText ?? "Forecast"}</h1>
        <div className="flex flex-wrap gap-2">
          <Pill tone="seal">
            {f.committed}/{f.nRuns} runs sealed
          </Pill>
          <Pill tone={f.revealed === f.nRuns ? "ok" : "warn"}>
            {f.revealed}/{f.nRuns} revealed
          </Pill>
          {f.scored && (
            <Pill tone={f.revealed < f.nRuns ? "seal" : "ok"}>
              Brier {(f.brierBps / 10000).toFixed(3)} {f.revealed < f.nRuns ? "(penalised: hidden runs)" : ""}
            </Pill>
          )}
        </div>
      </div>

      <Panel>
        <Label>Swarm probability across sealed runs</Label>
        {revealed.length ? (
          <>
            <Distribution probs={revealed} meanBps={f.meanBps} outcome={q?.outcome ?? null} />
            <p className="mt-2 text-sm text-muted">
              Mean {pct(f.meanBps)} · spread {pct(f.maxBps - f.minBps)} between the most and least confident run. MiroFish
              builds a different society on every run; here that disagreement is shown, not hidden.
            </p>
          </>
        ) : (
          <p className="text-sm text-muted">
            Answers stay sealed until the deadline ({when(deadline)}). Only their commitments are public.
          </p>
        )}
      </Panel>

      <Panel>
        <Label>Pre-registration (written before any run)</Label>
        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted">Seed hash</dt>
            <dd>
              <Hash value={f.seedHash} len={12} />{" "}
              <a className="text-xs underline" href={artifactUrl(artifactPaths.seed(f.address))}>
                seed.md
              </a>{" "}
              {seedIntegrity === "match" && <Pill tone="ok">✓ matches</Pill>}
              {seedIntegrity === "mismatch" && <Pill tone="seal">✗ seed changed</Pill>}
            </dd>
          </div>
          <div>
            <dt className="text-muted">Recipe</dt>
            <dd>
              <Link className="underline" href="/recipes">
                <Hash value={f.recipe} len={8} />
              </Link>
            </dd>
          </div>
          <div>
            <dt className="text-muted">Runs promised</dt>
            <dd className="tabular">{f.nRuns}</dd>
          </div>
          <div>
            <dt className="text-muted">Registered</dt>
            <dd className="tabular">{when(f.createdAt)}</dd>
          </div>
          {doc && (
            <div className="sm:col-span-2">
              <dt className="text-muted">Recipe settings</dt>
              <dd className="font-mono text-xs break-all">{JSON.stringify(doc.recipe)}</dd>
            </div>
          )}
        </dl>
      </Panel>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold">Sealed runs</h2>
        <div className="overflow-x-auto rounded-lg border border-line bg-panel">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wider text-muted">
              <tr className="border-b border-line">
                <th className="px-4 py-2">Run</th>
                <th className="px-4 py-2">Sealed at</th>
                <th className="px-4 py-2">Before deadline</th>
                <th className="px-4 py-2">Log root</th>
                <th className="px-4 py-2">Answer</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody className="tabular">
              {Array.from({ length: f.nRuns }, (_, i) => runs.find((r) => r.index === i)).map((r, i) => (
                <tr key={i} className="border-b border-line last:border-0">
                  <td className="px-4 py-2">#{i}</td>
                  <td className="px-4 py-2">{r ? when(r.committedAt) : "—"}</td>
                  <td className="px-4 py-2">{r ? (r.committedAt < deadline ? <Pill tone="ok">yes</Pill> : <Pill tone="seal">no</Pill>) : <Pill tone="muted">not sealed</Pill>}</td>
                  <td className="px-4 py-2">{r ? <Hash value={r.logRoot} len={8} /> : "—"}</td>
                  <td className="px-4 py-2">{r?.revealed ? pct(r.probBps) : r ? <span className="text-muted">sealed</span> : "—"}</td>
                  <td className="px-4 py-2 text-right">
                    {r && (
                      <span className="flex justify-end gap-3">
                        <Link className="underline" href={`/f/${f.address}/run/${i}`}>
                          report &amp; quotes
                        </Link>
                        <a className="text-muted underline" href={explorer("address", r.address)}>
                          account
                        </a>
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
