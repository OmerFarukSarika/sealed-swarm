import { describe, expect, test } from 'vitest';
import { FEEDS, priceFeedAccount } from '../src/pyth';

test('SOL/USD sponsored feed account matches the published Pyth address', () => {
  expect(priceFeedAccount(FEEDS['SOL/USD']!).toBase58()).toBe('7UVimffxr9ow1uXYxsr4LHAcV58mLzhmwaeKvJ1pjLiE');
});

import { readPriceUpdate } from '../src/pyth';

test('readPriceUpdate reads feed, price, expo and publish time from a PriceUpdateV2 account', () => {
  const d = Buffer.alloc(134);
  d[40] = 1; // Full
  Buffer.from(FEEDS['SOL/USD']!, 'hex').copy(d, 41);
  d.writeBigInt64LE(7061765921n, 41 + 32);
  d.writeInt32LE(-8, 41 + 48);
  d.writeBigInt64LE(1795886000n, 41 + 52);
  expect(readPriceUpdate(d)).toEqual({ feedIdHex: FEEDS['SOL/USD'], price: 7061765921n, expo: -8, publishTime: 1795886000 });
});

import { waitForSettlingUpdate, type PriceUpdate } from '../src/pyth';

describe('waitForSettlingUpdate', () => {
  const update = (publishTime: number): PriceUpdate => ({ feedIdHex: 'ab', price: 7000000000n, expo: -8, publishTime });

  test('keeps waiting through RPC errors and returns the first update at or after the deadline', async () => {
    const reads: Array<PriceUpdate | Error> = [update(900), new Error('429 Too Many Requests'), update(990), update(1002)];
    const sleeps: number[] = [];
    const got = await waitForSettlingUpdate({
      read: async () => {
        const r = reads.shift()!;
        if (r instanceof Error) throw r;
        return r;
      },
      deadline: 1000,
      windowSecs: 120,
      sleep: async (ms) => void sleeps.push(ms),
      log: () => {},
    });
    expect(got.publishTime).toBe(1002);
    expect(sleeps.length).toBe(3);
  });

  test('sleeps long while the deadline is far away, short when it is close', async () => {
    const reads = [update(0), update(950), update(1000)];
    const sleeps: number[] = [];
    await waitForSettlingUpdate({ read: async () => reads.shift()!, deadline: 1000, windowSecs: 120, sleep: async (ms) => void sleeps.push(ms), log: () => {} });
    expect(sleeps[0]).toBeGreaterThanOrEqual(30_000);
    expect(sleeps[1]).toBeLessThanOrEqual(2_000);
  });

  test('fails clearly when the window was already missed', async () => {
    await expect(
      waitForSettlingUpdate({ read: async () => update(1200), deadline: 1000, windowSecs: 120, sleep: async () => {}, log: () => {} }),
    ).rejects.toThrow(/window was missed/);
  });
});
