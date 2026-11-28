import type { QuestionView } from "./chain";

export function questionState(q: QuestionView, now = Date.now() / 1000) {
  if (q.outcome !== null) return { tone: "ok" as const, label: `Resolved: ${q.outcome ? "YES" : "NO"}` };
  if (now >= q.deadline) return { tone: "warn" as const, label: "Deadline passed: answers opening" };
  return { tone: "locked" as const, label: "Locked: answers are being sealed" };
}

export function deadlinePassed(q: QuestionView, now = Date.now() / 1000): boolean {
  return now >= q.deadline;
}
