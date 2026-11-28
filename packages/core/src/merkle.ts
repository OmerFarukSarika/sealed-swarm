import { sha256 } from '@noble/hashes/sha2.js';
import { concatBytes } from './hex';

const LEAF = Uint8Array.of(0x00);
const NODE = Uint8Array.of(0x01);
const encoder = new TextEncoder();

export interface MerkleTree {
  root: Uint8Array;
  /** layers[0] = leaves, last layer = [root] */
  layers: Uint8Array[][];
}

export function leafHash(line: string): Uint8Array {
  return sha256(concatBytes(LEAF, encoder.encode(line)));
}

function nodeHash(left: Uint8Array, right: Uint8Array): Uint8Array {
  return sha256(concatBytes(NODE, left, right));
}

/** Pairs nodes left to right; an unpaired last node is promoted unchanged. */
function nextLayer(layer: Uint8Array[]): Uint8Array[] {
  const out: Uint8Array[] = [];
  for (let i = 0; i < layer.length; i += 2) {
    const left = layer[i]!;
    const right = layer[i + 1];
    out.push(right ? nodeHash(left, right) : left);
  }
  return out;
}

export function buildTree(lines: string[]): MerkleTree {
  if (lines.length === 0) throw new Error('cannot build a merkle tree from an empty log');
  const layers: Uint8Array[][] = [lines.map(leafHash)];
  while (layers[layers.length - 1]!.length > 1) layers.push(nextLayer(layers[layers.length - 1]!));
  return { root: layers[layers.length - 1]![0]!, layers };
}

/** Sibling hashes bottom-up; levels where the node has no sibling are skipped. */
export function proofFor(tree: MerkleTree, index: number): Uint8Array[] {
  const proof: Uint8Array[] = [];
  let i = index;
  for (let level = 0; level < tree.layers.length - 1; level++) {
    const layer = tree.layers[level]!;
    const sibling = layer[i % 2 === 0 ? i + 1 : i - 1];
    if (sibling) proof.push(sibling);
    i = Math.floor(i / 2);
  }
  return proof;
}

export function verifyProof(
  line: string,
  index: number,
  proof: Uint8Array[],
  root: Uint8Array,
  leafCount: number,
): boolean {
  if (index < 0 || index >= leafCount) return false;
  let hash = leafHash(line);
  let i = index;
  let width = leafCount;
  let p = 0;
  while (width > 1) {
    const isRight = i % 2 === 1;
    const hasSibling = isRight || i + 1 < width;
    if (hasSibling) {
      const sibling = proof[p++];
      if (!sibling) return false;
      hash = isRight ? nodeHash(sibling, hash) : nodeHash(hash, sibling);
    }
    i = Math.floor(i / 2);
    width = Math.ceil(width / 2);
  }
  return p === proof.length && hash.length === root.length && hash.every((b, k) => b === root[k]);
}
