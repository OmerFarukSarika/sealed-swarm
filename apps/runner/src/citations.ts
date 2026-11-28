import { findLineForQuote } from '@sealed-swarm/core';

export interface Citation {
  quote: string;
  lineIndex: number | null;
}

const MIN_QUOTE = 12;
const PATTERNS = [/"([^"\n]+)"/g, /“([^”\n]+)”/g, /^>\s?(.+)$/gm];

/** Pulls quoted passages out of a report and points each at the log line that contains it. */
export function extractCitations(report: string, lines: string[]): Citation[] {
  const found: { at: number; quote: string }[] = [];
  for (const re of PATTERNS) {
    for (const m of report.matchAll(re)) {
      const quote = (m[1] ?? '').trim();
      if (quote.length >= MIN_QUOTE) found.push({ at: m.index ?? 0, quote });
    }
  }
  return found
    .sort((a, b) => a.at - b.at)
    .map(({ quote }) => ({ quote, lineIndex: findLineForQuote(quote, lines) }));
}
