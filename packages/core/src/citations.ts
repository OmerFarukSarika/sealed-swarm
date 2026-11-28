/** Index of the first log line containing the quote (raw or JSON-escaped), or null. */
export function findLineForQuote(quote: string, lines: string[]): number | null {
  const escaped = JSON.stringify(quote).slice(1, -1);
  const i = lines.findIndex((l) => l.includes(quote) || l.includes(escaped));
  return i === -1 ? null : i;
}
