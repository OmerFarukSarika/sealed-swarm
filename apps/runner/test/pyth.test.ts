import { expect, test } from 'vitest';
import { FEEDS, priceFeedAccount } from '../src/pyth';

test('SOL/USD sponsored feed account matches the published Pyth address', () => {
  expect(priceFeedAccount(FEEDS['SOL/USD']!).toBase58()).toBe('7UVimffxr9ow1uXYxsr4LHAcV58mLzhmwaeKvJ1pjLiE');
});
