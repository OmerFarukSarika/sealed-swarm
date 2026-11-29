import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export interface RunState {
  index: number;
  probBps: number;
  /** Secret until reveal. Never uploaded before the deadline. */
  saltHex: string;
  logRootHex: string;
  leafCount: number;
  /** false while the commit tx is in flight: the run is retried with the same salt, never re-simulated. */
  committed: boolean;
  revealed: boolean;
  /** Artifacts (log, report, citations, manifest) uploaded to storage. */
  uploaded?: boolean;
  /** probBps, salt and interviews published after reveal. */
  published?: boolean;
  commitTx?: string;
  revealTx?: string;
}

export interface ForecastState {
  forecast: string;
  question: string;
  nRuns: number;
  runs: RunState[];
  /** seed.md and forecast.json uploaded. */
  forecastUploaded?: boolean;
  /** Interview template name the forecast was pre-registered with (absent = 'bet'). */
  interview?: string;
}

/** Index of the next run to simulate: every run already in state (committed or pending) is kept. */
export function nextRunIndex(state: ForecastState): number {
  return state.runs.length;
}

export function pendingRun(state: ForecastState): RunState | undefined {
  return state.runs.find((r) => !r.committed);
}

export function runsToUpload(state: ForecastState): RunState[] {
  return state.runs.filter((r) => r.committed && !r.uploaded);
}

export function runsToPublish(state: ForecastState): RunState[] {
  return state.runs.filter((r) => r.revealed && !r.published);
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
