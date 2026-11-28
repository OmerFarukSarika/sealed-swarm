import { PublicKey } from '@solana/web3.js';
import { fromHex } from '@sealed-swarm/core';

/** Pyth push oracle: sponsored price feed accounts (PriceUpdateV2) live at PDA(shard u16 LE, feed_id). */
export const PYTH_PUSH_ORACLE = new PublicKey('pythWSnswVUd12oZpeFP8e9CVaEqJg25g1Vtc2biRsT');

export const FEEDS: Record<string, string> = {
  'SOL/USD': 'ef0d8b6fda2ceba41da15d4095d1da392a0d2f8ed0c6c7bc0f4cfac8c280b56d',
  'BTC/USD': 'e62df6c8b4a85fe1a67db44dc12de5db330f7ac66b72dc658afedf0f4a415b43',
  'ETH/USD': 'ff61491a931112ddf1bd8147cd1b641375f79f5825126d665480874634fd0ace',
};

export function priceFeedAccount(feedIdHex: string, shard = 0): PublicKey {
  const shardBytes = Buffer.alloc(2);
  shardBytes.writeUInt16LE(shard);
  return PublicKey.findProgramAddressSync([shardBytes, Buffer.from(fromHex(feedIdHex))], PYTH_PUSH_ORACLE)[0];
}

export interface PriceUpdate {
  feedIdHex: string;
  price: bigint;
  expo: number;
  publishTime: number;
}

/** Same layout the program parses: disc[8] | write_authority[32] | verification(Full=1) | message... */
export function readPriceUpdate(data: Buffer): PriceUpdate {
  if (data[40] !== 1) throw new Error('Pyth price update is not fully verified');
  const m = data.subarray(41);
  return {
    feedIdHex: m.subarray(0, 32).toString('hex'),
    price: m.readBigInt64LE(32),
    expo: m.readInt32LE(48),
    publishTime: Number(m.readBigInt64LE(52)),
  };
}
