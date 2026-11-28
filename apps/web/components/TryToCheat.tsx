"use client";

import { useState } from "react";
import { cheatPreview } from "@/lib/landing";

export interface CheatRun {
  probBps: number;
  /** e.g. "locked 23:14 Istanbul" */
  note: string;
}

const fmt = (n: number) => n.toFixed(3);
const pctText = (bps: number) => `${(bps / 100).toFixed(1)}%`;

/** Replays the program's scoring rule: hide any answer and the record becomes the worst score, 1. */
export function TryToCheat({ runs, outcome, threshold }: { runs: CheatRun[]; outcome: boolean | null; threshold: string }) {
  const [hidden, setHidden] = useState<boolean[]>(() => runs.map(() => false));
  const p = cheatPreview(
    runs.map((r) => r.probBps),
    hidden,
    outcome,
  );
  const toggle = (i: number) => setHidden((h) => h.map((v, j) => (j === i ? !v : v)));

  let verdict: string;
  if (p.hidden > 0) {
    verdict = `You hid ${p.hidden} ${p.hidden === 1 ? "answer" : "answers"}, so the forecast now looks like ${p.meanBps === null ? "nothing" : pctText(p.meanBps)}. But the locks were public: after one hour the program records 1, the worst score there is.`;
  } else if (outcome !== null && p.recorded !== null) {
    verdict = `All answers opened and the question settled ${outcome ? "YES" : "NO"}: the score on the record is ${fmt(p.recorded)}${p.recorded < 0.25 ? ", better than the 0.25 a coin toss gets" : ""}.`;
  } else {
    verdict = `All answers opened. If ${threshold}, the score is ${fmt(p.scoreIfYes ?? 0)}; if not, ${fmt(p.scoreIfNo ?? 0)}. A coin toss gets 0.25.`;
  }
  const scoreShown = p.hidden > 0 ? 1 : (p.recorded ?? p.scoreIfYes);

  return (
    <div className="ui" data-ui id="hide">
      <h3>Try to cheat</h3>
      <p className="hint">Tap the answers you would rather nobody saw.</p>
      <ul className="runs">
        {runs.map((r, i) => (
          <li key={i}>
            <button type="button" aria-pressed={hidden[i]} onClick={() => toggle(i)}>
              <span>Run {i + 1}</span>
              <span className="state">{hidden[i] ? "hidden" : r.note}</span>
              <span className="p tab">{Math.round(r.probBps / 100)}%</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="track" aria-hidden>
        {runs.map((r, i) => (
          <span key={i} className={`dot${hidden[i] ? " off" : ""}`} style={{ left: `${r.probBps / 100}%` }} />
        ))}
        {p.meanBps !== null && <span className={`mean${p.hidden ? " bad" : ""}`} style={{ left: `${p.meanBps / 100}%` }} />}
      </div>
      <div className="readout">
        <div>
          <span className="k">Forecast people would see</span>
          <span className="v tab">{p.meanBps === null ? "—" : pctText(p.meanBps)}</span>
        </div>
        <div className={p.hidden ? "bad" : undefined}>
          <span className="k">{outcome === null && !p.hidden ? "Score if yes (0 best, 1 worst)" : "Score on the record (0 best, 1 worst)"}</span>
          <span className="v tab">{scoreShown === null ? "—" : fmt(scoreShown)}</span>
        </div>
      </div>
      <p className="verdict" aria-live="polite">
        {verdict}
      </p>
    </div>
  );
}
