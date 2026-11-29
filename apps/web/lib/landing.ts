import type { ForecastView, QuestionView } from "./chain";

/** The question the home page leads with: the open one closing first, else the most recent. */
export function pickFeatured(questions: QuestionView[], now: number): QuestionView | null {
  const open = questions.filter((q) => q.deadline > now).sort((a, b) => a.deadline - b.deadline);
  if (open.length) return open[0]!;
  const past = [...questions].sort((a, b) => b.deadline - a.deadline);
  return past[0] ?? null;
}

/** An opened forecast to show as the worked example: scored before merely revealed, then the most runs, then the newest. */
export function pickShowcase(forecasts: ForecastView[]): ForecastView | null {
  const full = forecasts
    .filter((f) => f.nRuns > 0 && f.revealed === f.nRuns)
    .sort((a, b) => Number(b.scored) - Number(a.scored) || b.nRuns - a.nRuns || b.createdAt - a.createdAt);
  return full[0] ?? null;
}

export interface CheatPreview {
  hidden: number;
  meanBps: number | null;
  scoreIfYes: number | null;
  scoreIfNo: number | null;
  /** What the program writes: Brier of the mean, or 1 once any answer stays hidden. Null while the outcome is unknown. */
  recorded: number | null;
}

const brier = (bps: number, outcome: boolean) => (bps / 10000 - (outcome ? 1 : 0)) ** 2;

/** The program's rule, replayed for the "try to cheat" box. */
export function cheatPreview(probsBps: number[], hidden: boolean[], outcome: boolean | null): CheatPreview {
  const shown = probsBps.filter((_, i) => !hidden[i]);
  const nHidden = probsBps.length - shown.length;
  const meanBps = shown.length ? Math.round(shown.reduce((s, p) => s + p, 0) / shown.length) : null;
  if (nHidden > 0) return { hidden: nHidden, meanBps, scoreIfYes: 1, scoreIfNo: 1, recorded: 1 };
  return {
    hidden: 0,
    meanBps,
    scoreIfYes: meanBps === null ? null : brier(meanBps, true),
    scoreIfNo: meanBps === null ? null : brier(meanBps, false),
    recorded: meanBps === null || outcome === null ? null : brier(meanBps, outcome),
  };
}

export function formatCountdown(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h ? `${h} h ` : ""}${m} min ${s % 60} s`;
}

export function statusWord(q: QuestionView, now: number): "Locked" | "Opening" | "Resolved" {
  if (q.outcome !== null) return "Resolved";
  return now < q.deadline ? "Locked" : "Opening";
}

export function splitAddress(address: string): [string, string] {
  const half = Math.ceil(address.length / 2);
  return [address.slice(0, half), address.slice(half)];
}

/** "23:14" in Istanbul time. */
export function clock(unix: number): string {
  return new Date(unix * 1000).toLocaleTimeString("en-GB", { timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit" });
}

/** "03:30 UTC" for a deadline. */
export function utcClock(unix: number): string {
  return `${new Date(unix * 1000).toLocaleTimeString("en-GB", { timeZone: "UTC", hour: "2-digit", minute: "2-digit" })} UTC`;
}
