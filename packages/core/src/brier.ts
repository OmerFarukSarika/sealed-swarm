import { MAX_BPS } from './commitment';

/** (mean − outcome·10000)² / 10000, integer division — same formula as the program. */
export function brierBps(meanBps: number, outcome: boolean): number {
  const diff = meanBps - (outcome ? MAX_BPS : 0);
  return Math.floor((diff * diff) / MAX_BPS);
}

export function meanBps(probs: number[]): number {
  if (probs.length === 0) throw new Error('meanBps of empty list');
  return Math.floor(probs.reduce((a, b) => a + b, 0) / probs.length);
}

export function spreadBps(probs: number[]): number {
  if (probs.length === 0) return 0;
  return Math.max(...probs) - Math.min(...probs);
}
