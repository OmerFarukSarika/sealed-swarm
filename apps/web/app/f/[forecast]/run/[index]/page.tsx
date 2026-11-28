import { SiteFooter } from "@/components/SiteFooter";
import Link from "next/link";
import { notFound } from "next/navigation";
import { explorer, getForecast, listRuns } from "@/lib/chain";
import { artifactPaths, artifactsConfigured, artifactUrl, fetchJson, fetchText, type Citation, type RunManifest } from "@/lib/artifacts";
import { QuoteChecker } from "@/components/QuoteChecker";
import { Hash, Label, NotConfigured, Panel, Pill, pct, when } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function RunPage({ params }: { params: Promise<{ forecast: string; index: string }> }) {
  const { forecast, index } = await params;
  const i = Number(index);
  const f = await getForecast(forecast).catch(() => null);
  if (!f || !Number.isInteger(i)) notFound();
  const run = (await listRuns(f.address)).find((r) => r.index === i);
  if (!run) notFound();
  const [report, citations, manifest] = await Promise.all([
    fetchText(artifactPaths.run(f.address, i, "report.md")),
    fetchJson<Citation[]>(artifactPaths.run(f.address, i, "citations.json")),
    fetchJson<RunManifest>(artifactPaths.run(f.address, i, "manifest.json")),
  ]);
  return (
    <>
    <main className="page space-y-8" data-bar="green">
      <div className="space-y-2">
        <Link href={`/f/${f.address}`} className="back">
          ← forecast
        </Link>
        <h1 className="title">Run #{i}</h1>
        <div className="flex flex-wrap gap-2">
          <Pill tone="locked">sealed {when(run.committedAt)}</Pill>
          <Pill tone={run.revealed ? "ok" : "muted"}>{run.revealed ? `answer ${pct(run.probBps)}` : "answer sealed"}</Pill>
          {manifest?.yes !== undefined && (
            <Pill tone="muted">
              {manifest.yes} yes · {manifest.no} no · {manifest.abstain} abstained
            </Pill>
          )}
        </div>
      </div>

      <Panel>
        <Label>On-chain record</Label>
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted">Log Merkle root</dt>
            <dd>
              <Hash value={run.logRoot} len={16} />
            </dd>
          </div>
          <div>
            <dt className="text-muted">Answer commitment</dt>
            <dd>
              <Hash value={run.commitment} len={16} />
            </dd>
          </div>
          <div>
            <dt className="text-muted">Run account</dt>
            <dd>
              <a className="underline" href={explorer("address", run.address)}>
                <Hash value={run.address} len={8} />
              </a>
            </dd>
          </div>
          {manifest?.committedTx && (
            <div>
              <dt className="text-muted">Commit transaction</dt>
              <dd>
                <a className="underline" href={explorer("tx", manifest.committedTx)}>
                  <Hash value={manifest.committedTx} len={8} />
                </a>
              </dd>
            </div>
          )}
        </dl>
      </Panel>

      <Panel>
        <Label>Quote verification</Label>
        {artifactsConfigured ? (
          <QuoteChecker
            actionsUrl={artifactUrl(artifactPaths.run(f.address, i, "actions.jsonl"))}
            logRootHex={run.logRoot}
            citations={citations ?? []}
            report={report}
          />
        ) : (
          <NotConfigured what="Artifact storage" />
        )}
      </Panel>

      <Panel>
        <Label>MiroFish report</Label>
        {report ? (
          <pre className="max-h-[32rem] overflow-auto whitespace-pre-wrap font-sans text-sm leading-relaxed">{report}</pre>
        ) : (
          <p className="text-sm text-muted">Report not available.</p>
        )}
      </Panel>
    </main>
    <SiteFooter />
    </>
  );
}
