import { buildTree, findLineForQuote, proofFor, toHex, verifyProof } from '@sealed-swarm/core';

export type CitationCheck = { status: 'verified'; lineIndex: number } | { status: 'not-found' } | { status: 'tampered' };

/**
 * The root always comes from the chain, never from the artifact store: if the served log
 * does not hash to it, nothing in that log can be trusted.
 */
export function verifyCitation(quote: string, lines: string[], onChainRoot: Uint8Array): CitationCheck {
  const tree = buildTree(lines);
  if (toHex(tree.root) !== toHex(onChainRoot)) return { status: 'tampered' };
  const q = quote.trim();
  if (!q) return { status: 'not-found' };
  const lineIndex = findLineForQuote(q, lines);
  if (lineIndex === null) return { status: 'not-found' };
  const ok = verifyProof(lines[lineIndex]!, lineIndex, proofFor(tree, lineIndex), onChainRoot, lines.length);
  return ok ? { status: 'verified', lineIndex } : { status: 'tampered' };
}
