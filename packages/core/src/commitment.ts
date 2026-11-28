import { sha256 } from '@noble/hashes/sha2.js';
import { randomBytes } from '@noble/hashes/utils.js';
import { concatBytes } from './hex';

export const MAX_BPS = 10000;

/** sha256(prob_bps as u16 little-endian || 32-byte salt) — must match the on-chain check. */
export function commitHash(probBps: number, salt: Uint8Array): Uint8Array {
  if (!Number.isInteger(probBps) || probBps < 0 || probBps > MAX_BPS) {
    throw new Error(`probBps must be an integer in 0..${MAX_BPS}, got ${probBps}`);
  }
  if (salt.length !== 32) throw new Error(`salt must be 32 bytes, got ${salt.length}`);
  return sha256(concatBytes(Uint8Array.of(probBps & 0xff, probBps >> 8), salt));
}

export function randomSalt(): Uint8Array {
  return randomBytes(32);
}
