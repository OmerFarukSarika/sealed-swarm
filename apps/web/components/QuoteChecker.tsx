"use client";

import { useEffect, useMemo, useState } from "react";
import { fromHex } from "@sealed-swarm/core";
import { verifyCitation, type CitationCheck } from "@/lib/verify";
import type { Citation } from "@/lib/artifacts";

type Load = { state: "loading" } | { state: "error"; message: string } | { state: "ready"; lines: string[] };

function Badge({ check }: { check: CitationCheck }) {
  if (check.status === "verified")
    return <span className="rounded-full bg-ok-soft px-2 py-0.5 text-xs font-medium text-ok">✓ in sealed log, line {check.lineIndex + 1}</span>;
  if (check.status === "tampered")
    return <span className="rounded-full bg-seal-soft px-2 py-0.5 text-xs font-medium text-seal">✗ log does not match on-chain root</span>;
  return <span className="rounded-full bg-seal-soft px-2 py-0.5 text-xs font-medium text-seal">✗ not in the simulation — fabricated</span>;
}

/** Downloads the run log, rebuilds its Merkle root in the browser and checks it against the root read from Solana. */
export function QuoteChecker({ actionsUrl, logRootHex, citations }: { actionsUrl: string; logRootHex: string; citations: Citation[] }) {
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [input, setInput] = useState("");
  const root = useMemo(() => fromHex(logRootHex), [logRootHex]);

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

  if (load.state === "loading") return <p className="text-sm text-muted">Downloading the sealed log and rebuilding its Merkle root…</p>;
  if (load.state === "error") return <p className="text-sm text-seal">{load.message}</p>;

  const logOk = verifyCitation("", load.lines, root).status !== "tampered";
  const custom = input.trim() ? verifyCitation(input, load.lines, root) : null;

  return (
    <div className="space-y-5">
      <p className="text-sm">
        {logOk ? (
          <span className="text-ok">
            ✓ The {load.lines.length.toLocaleString("en-US")}-line log served here hashes to the root sealed on-chain.
          </span>
        ) : (
          <span className="text-seal">✗ The served log does not hash to the on-chain root. Nothing in it can be trusted.</span>
        )}
      </p>

      <div className="space-y-2">
        <label htmlFor="quote" className="text-sm font-medium">
          Check any quote
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            id="quote"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Paste a sentence the report attributes to an agent"
            className="flex-1 rounded-md border border-line bg-paper px-3 py-2 text-sm outline-none focus:border-ink"
          />
          {custom && <Badge check={custom} />}
        </div>
      </div>

      <div className="space-y-2">
        <div className="text-sm font-medium">Quotes found in the report ({citations.length})</div>
        {citations.length === 0 && <p className="text-sm text-muted">The report quotes nothing directly.</p>}
        <ul className="space-y-2">
          {citations.map((c, i) => (
            <li key={i} className="flex flex-col gap-1 border-l-2 border-line pl-3 sm:flex-row sm:items-start sm:justify-between">
              <q className="text-sm">{c.quote}</q>
              <Badge check={verifyCitation(c.quote, load.lines, root)} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
