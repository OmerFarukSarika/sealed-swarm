import { describe, expect, test } from 'vitest';
import { sha256 } from '@noble/hashes/sha2.js';
import {
  brierBps,
  buildTree,
  commitHash,
  leafHash,
  meanBps,
  proofFor,
  randomSalt,
  spreadBps,
  toHex,
  fromHex,
  verifyProof,
} from '../src/index';

function concat(a: Uint8Array, b: Uint8Array): Uint8Array {
  const out = new Uint8Array(a.length + b.length);
  out.set(a, 0);
  out.set(b, a.length);
  return out;
}

describe('commitment', () => {
  test('commitHash = sha256(prob u16 LE || salt)', () => {
    const salt = new Uint8Array(32).fill(7);
    expect(toHex(commitHash(6200, salt))).toBe(toHex(sha256(concat(Uint8Array.of(0x38, 0x18), salt))));
  });

  test('commitHash rejects probabilities above 10000', () => {
    expect(() => commitHash(10001, randomSalt())).toThrow();
  });

  test('commitHash rejects salts that are not 32 bytes', () => {
    expect(() => commitHash(5000, new Uint8Array(31))).toThrow();
  });

  test('randomSalt is 32 bytes and not constant', () => {
    const a = randomSalt();
    const b = randomSalt();
    expect(a.length).toBe(32);
    expect(toHex(a)).not.toBe(toHex(b));
  });

  test('hex roundtrip', () => {
    const bytes = Uint8Array.of(0, 1, 254, 255);
    expect(fromHex(toHex(bytes))).toEqual(bytes);
  });
});

describe('merkle', () => {
  test('roundtrip for every index with an odd leaf count and unicode lines', () => {
    const lines = Array.from({ length: 7 }, (_, i) => `{"i":${i},"t":"ğüş 测试 🐟"}`);
    const tree = buildTree(lines);
    lines.forEach((line, i) => {
      expect(verifyProof(line, i, proofFor(tree, i), tree.root, lines.length)).toBe(true);
    });
  });

  test('rejects an altered line', () => {
    const tree = buildTree(['a', 'b', 'c']);
    expect(verifyProof('b!', 1, proofFor(tree, 1), tree.root, 3)).toBe(false);
  });

  test('rejects the right line at the wrong index', () => {
    const tree = buildTree(['a', 'b', 'c', 'd']);
    expect(verifyProof('b', 2, proofFor(tree, 1), tree.root, 4)).toBe(false);
  });

  test('single line root equals its leaf hash', () => {
    expect(toHex(buildTree(['x']).root)).toBe(toHex(leafHash('x')));
  });

  test('leaf and node hashing are domain separated', () => {
    const tree = buildTree(['a', 'b']);
    const expected = sha256(concat(concat(Uint8Array.of(1), leafHash('a')), leafHash('b')));
    expect(toHex(tree.root)).toBe(toHex(expected));
    expect(toHex(leafHash('a'))).toBe(toHex(sha256(concat(Uint8Array.of(0), new TextEncoder().encode('a')))));
  });

  test('empty log is rejected', () => {
    expect(() => buildTree([])).toThrow();
  });
});

describe('brier', () => {
  test('brierBps', () => {
    expect(brierBps(6200, true)).toBe(1444);
    expect(brierBps(6200, false)).toBe(3844);
    expect(brierBps(10000, true)).toBe(0);
  });

  test('mean and spread', () => {
    expect(meanBps([5000, 6000, 7001])).toBe(6000);
    expect(spreadBps([5000, 7001])).toBe(2001);
  });
});
