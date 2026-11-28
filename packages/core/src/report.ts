import { sha256 } from '@noble/hashes/sha2.js';
import { toHex } from './hex';

/**
 * The report is bound to the sealed log by appending this line as the last Merkle leaf,
 * so a report swapped after the commit no longer matches the on-chain root.
 */
export function reportLeaf(markdown: string): string {
  return JSON.stringify({ kind: 'report_sha256', sha256: toHex(sha256(new TextEncoder().encode(markdown))) });
}

export function reportHashFromLeaf(line: string): string | null {
  try {
    const v: unknown = JSON.parse(line);
    if (typeof v === 'object' && v !== null && 'kind' in v && v.kind === 'report_sha256' && 'sha256' in v && typeof v.sha256 === 'string') {
      return v.sha256;
    }
  } catch {
    return null;
  }
  return null;
}
