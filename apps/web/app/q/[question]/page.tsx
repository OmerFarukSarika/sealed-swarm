import { SiteFooter } from "@/components/SiteFooter";
import Link from "next/link";
import { notFound } from "next/navigation";
import { explorer, getQuestion, listForecasts } from "@/lib/chain";
import { fetchText, type QuestionDoc } from "@/lib/artifacts";
import { hashStatus } from "@/lib/integrity";
import { Hash, Label, Panel, Pill, pct, when } from "@/components/ui";
import { deadlinePassed, questionState } from "@/lib/questionState";

export const dynamic = "force-dynamic";

export default async function QuestionPage({ params }: { params: Promise<{ question: string }> }) {
  const { question } = await params;
  const q = await getQuestion(question).catch(() => null);
  if (!q) notFound();
  const [raw, forecasts] = await Promise.all([fetchText(q.uri), listForecasts(q.address)]);
  const doc = raw ? (JSON.parse(raw) as QuestionDoc) : null;
  const integrity = hashStatus(raw, q.questionHash);
  const s = questionState(q);
  return (
    <>
    <main className="page space-y-8" data-bar="green">
      <div className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <Pill tone={s.tone}>{s.label}</Pill>
          {integrity === "match" && <Pill tone="ok">Text matches the hash sealed at creation</Pill>}
          {integrity === "mismatch" && <Pill tone="bad">Text was changed after creation</Pill>}
        </div>
        <h1 className="title">{doc?.text ?? "Question"}</h1>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <Label>Deadline</Label>
            <div className="tabular">{when(q.deadline)}</div>
          </div>
          <div>
            <Label>Settlement</Label>
            {q.resolution.kind === "pyth" ? (
              <div>
                Pyth {doc?.resolution.kind === "pyth" ? doc.resolution.feed : "feed"} ≥{" "}
                {(q.resolution.threshold * 10 ** q.resolution.expo).toLocaleString("en-US")}
              </div>
            ) : (
              <div>
                Resolver <Hash value={q.resolution.resolver} len={6} />
              </div>
            )}
          </div>
          <div>
            <Label>Account</Label>
            <a href={explorer("address", q.address)} className="underline">
              <Hash value={q.address} len={6} />
            </a>
          </div>
        </div>
      </div>

      <section className="space-y-3">
        <h2 className="sub">Forecasts</h2>
        {forecasts.length === 0 && <Panel className="text-sm text-muted">No forecast pre-registered yet.</Panel>}
        {forecasts.map((f) => (
          <Link key={f.address} href={`/f/${f.address}`} className="block">
            <Panel className="flex flex-wrap items-center justify-between gap-3 transition hover:border-ink/40">
              <div className="space-y-1">
                <div className="text-sm text-muted">
                  forecaster <Hash value={f.forecaster} len={6} />
                </div>
                <div className="tabular">
                  {f.committed}/{f.nRuns} runs sealed · {f.revealed}/{f.nRuns} revealed · mean {pct(f.meanBps)}
                </div>
              </div>
              {f.scored ? (
                <Pill tone={f.revealed < f.nRuns ? "bad" : "ok"}>
                  Brier {(f.brierBps / 10000).toFixed(3)}
                  {f.revealed < f.nRuns ? " · runs hidden" : ""}
                </Pill>
              ) : (
                <Pill tone={deadlinePassed(q) && f.revealed < f.committed ? "bad" : "muted"}>
                  {deadlinePassed(q) && f.revealed < f.committed
                    ? `${f.committed - f.revealed} answers still hidden`
                    : "not scored yet"}
                </Pill>
              )}
            </Panel>
          </Link>
        ))}
      </section>
    </main>
    <SiteFooter />
    </>
  );
}
