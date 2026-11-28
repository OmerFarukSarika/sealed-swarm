import type { QuestionView } from "./chain";

export function questionState(q: QuestionView, now = Date.now() / 1000) {
  if (q.outcome !== null) return { tone: "ok" as const, label: `resolved: ${q.outcome ? "YES" : "NO"}` };
  if (now >= q.deadline) return { tone: "warn" as const, label: "deadline passed — revealing" };
  return { tone: "seal" as const, label: "open — runs being sealed" };
}
