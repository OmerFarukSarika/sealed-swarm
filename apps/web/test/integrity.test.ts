import { describe, expect, test } from 'vitest';
import { buildTree, reportLeaf, toHex } from '@sealed-swarm/core';
import { sha256 } from '@noble/hashes/sha2.js';
import { hashStatus, reportStatus } from '../lib/integrity';

const hex = (s: string) => toHex(sha256(new TextEncoder().encode(s)));

describe('hashStatus', () => {
  test('match, mismatch and missing', () => {
    expect(hashStatus('{"text":"q"}', hex('{"text":"q"}'))).toBe('match');
    expect(hashStatus('{"text":"edited"}', hex('{"text":"q"}'))).toBe('mismatch');
    expect(hashStatus(null, hex('x'))).toBe('missing');
  });
});

describe('reportStatus', () => {
  const report = '# Report\n"a quote that is long enough"';
  const lines = ['{"action":"CREATE_POST"}', reportLeaf(report)];

  test('match when the served report hashes to the sealed last leaf', () => {
    expect(reportStatus(report, lines)).toBe('match');
  });

  test('mismatch when the report was swapped after sealing', () => {
    expect(reportStatus(report + ' edited', lines)).toBe('mismatch');
  });

  test('unsealed when the log has no report leaf', () => {
    expect(reportStatus(report, ['{"action":"CREATE_POST"}'])).toBe('unsealed');
    expect(buildTree(lines).root.length).toBe(32);
  });
});
