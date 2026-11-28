import { describe, expect, test } from 'vitest';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { extractCitations } from '../src/citations';
import { loadState, nextRunIndex, pendingRun, runsToPublish, runsToUpload, saveState, type ForecastState } from '../src/state';
import { recipeHash, type RecipeSpec } from '../src/recipe';
import { toHex } from '@sealed-swarm/core';

describe('extractCitations', () => {
  const lines = ['{"content":"Bitcoin will crash hard tomorrow","user":"anna"}', '{"content":"Buying more SOL today"}'];

  test('finds a quoted sentence in the log', () => {
    expect(extractCitations('He said "Bitcoin will crash hard tomorrow".', lines)).toEqual([
      { quote: 'Bitcoin will crash hard tomorrow', lineIndex: 0 },
    ]);
  });

  test('handles curly quotes and blockquotes', () => {
    const report = 'One user: “Buying more SOL today”\n\n> Buying more SOL today';
    expect(extractCitations(report, lines)).toEqual([
      { quote: 'Buying more SOL today', lineIndex: 1 },
      { quote: 'Buying more SOL today', lineIndex: 1 },
    ]);
  });

  test('marks a fabricated quote as not found', () => {
    expect(extractCitations('"@VibeCodeKing loves this launch"', lines)).toEqual([
      { quote: '@VibeCodeKing loves this launch', lineIndex: null },
    ]);
  });

  test('ignores short quotes', () => {
    expect(extractCitations('the "bull" case', lines)).toEqual([]);
  });

  test('matches quotes whose JSON-escaped form is in the log', () => {
    const escaped = [JSON.stringify({ content: 'He said "moon" soon, very soon' })];
    expect(extractCitations('> He said "moon" soon, very soon', escaped)[0]?.lineIndex).toBe(0);
  });
});

describe('state', () => {
  const sample = (): ForecastState => ({
    forecast: 'F',
    question: 'Q',
    nRuns: 5,
    runs: [
      { index: 0, probBps: 6000, saltHex: 'aa', logRootHex: 'bb', leafCount: 3, committed: true, revealed: false },
      { index: 1, probBps: 7000, saltHex: 'cc', logRootHex: 'dd', leafCount: 3, committed: true, revealed: false },
    ],
  });

  test('resume skips committed runs', () => {
    expect(nextRunIndex(sample())).toBe(2);
  });

  test('a run saved before its commit tx is pending and is retried, not re-simulated', () => {
    const s = sample();
    s.runs.push({ index: 2, probBps: 5000, saltHex: 'ee', logRootHex: 'ff', leafCount: 4, committed: false, revealed: false });
    expect(pendingRun(s)?.index).toBe(2);
    expect(nextRunIndex(s)).toBe(3);
  });

  test('committed but not uploaded runs are re-uploaded; revealed but unpublished runs are re-published', () => {
    const s = sample();
    s.runs[0]!.uploaded = true;
    s.runs[1]!.revealed = true;
    expect(runsToUpload(s).map((r) => r.index)).toEqual([1]);
    expect(runsToPublish(s).map((r) => r.index)).toEqual([1]);
  });

  test('roundtrips through disk', () => {
    const dir = mkdtempSync(join(tmpdir(), 'state-'));
    saveState(dir, sample());
    expect(loadState(dir, 'F')).toEqual(sample());
    expect(loadState(dir, 'missing')).toBeNull();
  });

  test('write is atomic: no temp file left, old file intact if serialization throws', () => {
    const dir = mkdtempSync(join(tmpdir(), 'state-'));
    saveState(dir, sample());
    const bad = sample() as ForecastState & { boom?: bigint };
    bad.boom = 1n; // JSON.stringify throws on BigInt
    expect(() => saveState(dir, bad)).toThrow();
    expect(JSON.parse(readFileSync(join(dir, 'F.json'), 'utf8'))).toEqual(sample());
    expect(existsSync(join(dir, 'F.json.tmp'))).toBe(false);
    writeFileSync(join(dir, 'noop'), '');
  });
});

describe('recipeHash', () => {
  const r: RecipeSpec = {
    engine: 'mirofish',
    image: 'ghcr.io/666ghj/mirofish:latest',
    llm: 'qwen/qwen-plus',
    maxRounds: 8,
    interviewTemplate: 't',
    platform: 'parallel',
  };

  test('is independent of key order and changes with settings', () => {
    const reordered = Object.fromEntries(Object.entries(r).reverse()) as unknown as RecipeSpec;
    expect(toHex(recipeHash(reordered))).toBe(toHex(recipeHash(r)));
    expect(toHex(recipeHash({ ...r, maxRounds: 9 }))).not.toBe(toHex(recipeHash(r)));
  });
});
