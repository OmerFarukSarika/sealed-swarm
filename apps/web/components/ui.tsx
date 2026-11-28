import type { ReactNode } from "react";

export function Hash({ value, len = 10 }: { value: string; len?: number }) {
  return (
    <span title={value} className="font-mono text-sm text-muted">
      {value.length > len * 2 ? `${value.slice(0, len)}…${value.slice(-4)}` : value}
    </span>
  );
}

/** Same colour language as the home page: locked is pale, opened is gold, a broken seal is wax red. */
const tones = {
  locked: "bg-gold-pale text-green",
  ok: "bg-gold text-green",
  warn: "bg-warn-soft text-warn",
  bad: "bg-wax text-gold-pale",
  muted: "bg-line text-ink",
} as const;

export type Tone = keyof typeof tones;

export function Pill({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={`inline-flex items-center px-2.5 py-1 text-sm font-medium ${tones[tone]}`}>{children}</span>;
}

export function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`bg-panel p-6 ${className}`}>{children}</section>;
}

export function Label({ children }: { children: ReactNode }) {
  return <div className="mb-2 text-base font-medium text-muted">{children}</div>;
}

export function pct(bps: number | null): string {
  return bps === null ? "—" : `${(bps / 100).toFixed(1)}%`;
}

export function when(unix: number): string {
  return new Date(unix * 1000).toLocaleString("en-GB", { timeZone: "Europe/Istanbul", dateStyle: "medium", timeStyle: "short" }) + " Istanbul";
}

export function NotConfigured({ what }: { what: string }) {
  return (
    <Panel className="text-muted">
      {what} is not configured yet. Set the variables from <code className="font-mono">apps/web/.env.example</code>.
    </Panel>
  );
}
