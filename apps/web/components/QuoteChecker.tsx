"use client";

import { useEffect, useMemo, useState } from "react";
import { buildTree, findLineForQuote, fromHex, proofFor, toHex, verifyProof } from "@sealed-swarm/core";
import type { CitationCheck } from "@/lib/verify";
import { reportStatus } from "@/lib/integrity";
import type { Citation } from "@/lib/artifacts";

const MIN_QUOTE = 12;

type Load = { state: "loading" } | { state: "error"; message: string } | { state: "ready"; lines: string[] };

function Badge({ check }: { check: CitationCheck }) {
  if (check.status === "verified")
    return <span className="shrink-0 bg-gold px-2.5 py-1 text-base font-medium text-green">Found in the locked record, line {check.lineIndex + 1}</span>;
  if (check.status === "tampered")
    return <span className="shrink-0 bg-wax px-2.5 py-1 text-base font-medium text-gold-pale">The record does not match its lock on Solana</span>;
  return <span className="shrink-0 bg-wax px-2.5 py-1 text-base font-medium text-gold-pale">Invented: no simulated person said this</span>;
}

/** Downloads the run log, rebuilds its Merkle root in the browser and checks it against the root read from Solana. */
export function QuoteChecker({
  actionsUrl,
  logRootHex,
  citations,
  report,
}: {
  actionsUrl: string;
  logRootHex: string;
  citations: Citation[];
  report: string | null;
}) {
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [input, setInput] = useState("");

  useEffect(() => {
    let alive = true;
    fetch(actionsUrl)
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(`log not available (${r.status})`))))
      .then((t) => alive && setLoad({ state: "ready", lines: t.split("\n").filter((l) => l.length > 0) }))
      .catch((e: unknown) => alive && setLoad({ state: "error", message: e instanceof Error ? e.message : String(e) }));
    return () => {
      alive = false;
    };
  }, [actionsUrl]);

  // Build the tree once; every quote check reuses it.
  const tree = useMemo(() => (load.state === "ready" && load.lines.length ? buildTree(load.lines) : null), [load]);
  const logOk = tree !== null && toHex(tree.root) === logRootHex;

  const check = (quote: string): CitationCheck => {
    if (!tree || load.state !== "ready") return { status: "not-found" };
    if (!logOk) return { status: "tampered" };
    const i = findLineForQuote(quote.trim(), load.lines);
    if (i === null) return { status: "not-found" };
    return verifyProof(load.lines[i]!, i, proofFor(tree, i), fromHex(logRootHex), load.lines.length)
      ? { status: "verified", lineIndex: i }
      : { status: "tampered" };
  };

  if (load.state === "loading") return <p className="text-base text-muted">Downloading the sealed log and rebuilding its Merkle root…</p>;
  if (load.state === "error") return <p className="text-base text-seal">{load.message}</p>;

  const rStatus = report !== null ? reportStatus(report, load.lines) : null;
  const trimmed = input.trim();

  return (
    <div className="space-y-5">
      <ul className="space-y-1 text-base">
        <li className={logOk ? "text-ok" : "text-seal"}>
          {logOk
            ? `The ${load.lines.length.toLocaleString("en-US")}-line record served here matches the fingerprint locked on Solana.`
            : "The served record does not match the fingerprint locked on Solana. Nothing in it can be trusted."}
        </li>
        {rStatus === "match" && <li className="text-ok">The report below is the one locked with this run.</li>}
        {rStatus === "mismatch" && <li className="text-seal">The report was changed after the run was locked.</li>}
        {rStatus === "unsealed" && <li className="text-warn">The report hash is not part of this log.</li>}
      </ul>

      <div className="space-y-2">
        <label htmlFor="quote" className="text-base font-medium">
          Check any quote
        </label>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <input
            id="quote"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Paste a sentence the report attributes to an agent"
            className="flex-1 border border-line bg-paper px-3 py-2 text-base outline-none focus:border-ink"
          />
          {trimmed.length >= MIN_QUOTE && <Badge check={check(trimmed)} />}
          {trimmed.length > 0 && trimmed.length < MIN_QUOTE && (
            <span className="text-xs text-muted">Use at least {MIN_QUOTE} characters.</span>
          )}
        </div>
      </div>

      <div className="space-y-2">
        <div className="text-base font-medium">Quotes found in the report ({citations.length})</div>
        {citations.length === 0 && <p className="text-base text-muted">The report quotes nothing directly.</p>}
        <ul className="space-y-2">
          {citations.map((c, i) => (
            <li key={i} className="flex flex-col gap-2 bg-paper p-3 sm:flex-row sm:items-start sm:justify-between">
              <q className="text-base">{c.quote}</q>
              <Badge check={check(c.quote)} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
