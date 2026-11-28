import { expect, test } from 'vitest';
import { sha256 } from '@noble/hashes/sha2.js';
import { reportLeaf, reportHashFromLeaf, toHex } from '../src/index';

test('report leaf binds the report hash as a canonical JSON line', () => {
  const md = '# Rapor\n"alıntı" 🐟';
  const leaf = reportLeaf(md);
  expect(leaf).toBe(`{"kind":"report_sha256","sha256":"${toHex(sha256(new TextEncoder().encode(md)))}"}`);
  expect(reportHashFromLeaf(leaf)).toBe(toHex(sha256(new TextEncoder().encode(md))));
});

test('reportHashFromLeaf returns null for ordinary action lines', () => {
  expect(reportHashFromLeaf('{"action":"LIKE_POST"}')).toBeNull();
  expect(reportHashFromLeaf('not json')).toBeNull();
});
