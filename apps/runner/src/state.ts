import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export interface RunState {
  index: number;
  probBps: number;
  /** Secret until reveal. Never uploaded before the deadline. */
  saltHex: string;
  logRootHex: string;
  leafCount: number;
  committed: boolean;
  revealed: boolean;
}

export interface ForecastState {
  forecast: string;
  question: string;
  nRuns: number;
  runs: RunState[];
}

export function nextRunIndex(state: ForecastState): number {
  return state.runs.filter((r) => r.committed).length;
}

export function loadState(dir: string, forecast: string): ForecastState | null {
  const p = join(dir, `${forecast}.json`);
  return existsSync(p) ? (JSON.parse(readFileSync(p, 'utf8')) as ForecastState) : null;
}

/** Atomic: serialize first, write a temp file, then rename over the old one. */
export function saveState(dir: string, state: ForecastState): void {
  mkdirSync(dir, { recursive: true });
  const target = join(dir, `${state.forecast}.json`);
  const tmp = `${target}.tmp`;
  const json = JSON.stringify(state, null, 2);
  try {
    writeFileSync(tmp, json);
    renameSync(tmp, target);
  } finally {
    rmSync(tmp, { force: true });
  }
}
