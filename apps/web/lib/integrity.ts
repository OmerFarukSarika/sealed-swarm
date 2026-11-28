import { sha256 } from "@noble/hashes/sha2.js";
import { reportHashFromLeaf, toHex } from "@sealed-swarm/core";

export type HashStatus = "match" | "mismatch" | "missing";

/** Compares served text with a hash that was written on-chain before the event. */
export function hashStatus(text: string | null, expectedHex: string): HashStatus {
  if (text === null) return "missing";
  return toHex(sha256(new TextEncoder().encode(text))) === expectedHex ? "match" : "mismatch";
}

/** The report hash is the last leaf of the sealed log. */
export function reportStatus(report: string, lines: string[]): "match" | "mismatch" | "unsealed" {
  const sealed = lines.length ? reportHashFromLeaf(lines[lines.length - 1]!) : null;
  if (sealed === null) return "unsealed";
  return hashStatus(report, sealed) === "match" ? "match" : "mismatch";
}
