import { describe, expect, test } from 'vitest';
import type { ForecastView, QuestionView } from '../lib/chain';
import { cheatPreview, formatCountdown, pickFeatured, pickShowcase, splitAddress, statusWord } from '../lib/landing';

const q = (address: string, deadline: number, outcome: boolean | null = null): QuestionView => ({
  address,
  creator: 'C',
  uri: '',
  questionHash: '',
  deadline,
  outcome,
  resolvedAt: 0,
  resolution: { kind: 'resolver', resolver: 'R' },
});

const f = (address: string, over: Partial<ForecastView> = {}): ForecastView => ({
  address,
  question: 'Q',
  forecaster: 'F',
  recipe: 'R',
  seedHash: '',
  nRuns: 5,
  committed: 5,
  revealed: 5,
  meanBps: 6200,
  minBps: 4800,
  maxBps: 7900,
  scored: false,
  brierBps: 0,
  createdAt: 100,
  ...over,
});

describe('pickFeatured', () => {
  test('prefers the open question whose deadline comes first', () => {
    const now = 1000;
    expect(pickFeatured([q('late', 3000), q('past', 500), q('soon', 2000)], now)?.address).toBe('soon');
  });

  test('falls back to the most recent question when none is open', () => {
    expect(pickFeatured([q('old', 100), q('newer', 400)], 1000)?.address).toBe('newer');
  });

  test('returns null when there are no questions', () => {
    expect(pickFeatured([], 1000)).toBeNull();
  });
});

describe('pickShowcase', () => {
  test('prefers the newest fully revealed and scored forecast', () => {
    const list = [
      f('open', { revealed: 0, meanBps: null, createdAt: 900 }),
      f('scored-old', { scored: true, createdAt: 100 }),
      f('scored-new', { scored: true, createdAt: 200 }),
      f('revealed-only', { createdAt: 300 }),
    ];
    expect(pickShowcase(list)?.address).toBe('scored-new');
  });

  test('among scored forecasts, prefers the one with more runs', () => {
    const list = [f('five-runs', { scored: true, nRuns: 5, revealed: 5, createdAt: 100 }), f('two-runs', { scored: true, nRuns: 2, revealed: 2, createdAt: 200 })];
    expect(pickShowcase(list)?.address).toBe('five-runs');
  });

  test('takes a fully revealed forecast when none is scored, never a partly hidden one', () => {
    expect(pickShowcase([f('partial', { revealed: 2 }), f('full')])?.address).toBe('full');
    expect(pickShowcase([f('partial', { revealed: 2 })])).toBeNull();
  });
});

describe('cheatPreview', () => {
  const probs = [4800, 5500, 6200, 6600, 7900];

  test('all answers open: mean and both possible Brier scores', () => {
    const p = cheatPreview(probs, [false, false, false, false, false], null);
    expect(p.hidden).toBe(0);
    expect(p.meanBps).toBe(6200);
    expect(p.scoreIfYes).toBeCloseTo(0.1444, 4);
    expect(p.scoreIfNo).toBeCloseTo(0.3844, 4);
    expect(p.recorded).toBeNull();
  });

  test('known outcome: the recorded score is the Brier score of the mean', () => {
    expect(cheatPreview(probs, [false, false, false, false, false], true).recorded).toBeCloseTo(0.1444, 4);
  });

  test('hiding answers moves the published mean but the record is the worst score, 1', () => {
    const p = cheatPreview(probs, [true, true, false, false, false], true);
    expect(p.hidden).toBe(2);
    expect(p.meanBps).toBe(6900);
    expect(p.recorded).toBe(1);
  });

  test('hiding everything leaves no mean', () => {
    expect(cheatPreview([5000], [true], null).meanBps).toBeNull();
  });
});

describe('formatCountdown', () => {
  test('hours, minutes and seconds', () => {
    expect(formatCountdown(7 * 3600 + 25 * 60 + 3)).toBe('7 h 25 min 3 s');
  });

  test('drops hours under an hour and never goes negative', () => {
    expect(formatCountdown(65)).toBe('1 min 5 s');
    expect(formatCountdown(-10)).toBe('0 min 0 s');
  });
});

describe('statusWord', () => {
  test('locked before the deadline, opening after it, scored once resolved', () => {
    expect(statusWord(q('a', 2000), 1000)).toBe('Locked');
    expect(statusWord(q('a', 500), 1000)).toBe('Opening');
    expect(statusWord(q('a', 500, true), 1000)).toBe('Resolved');
  });
});

describe('splitAddress', () => {
  test('splits a base58 address into two halves that join back', () => {
    const a = '5niLvxKGpe1UiWEeUyRBYCM4TgjJaSU4CBFUmt1ihvap';
    const [x, y] = splitAddress(a);
    expect(x + y).toBe(a);
    expect(Math.abs(x.length - y.length)).toBeLessThanOrEqual(1);
  });
});
