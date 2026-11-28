import { expect, test } from 'vitest';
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
