import type { ReactNode } from "react";

export function Hash({ value, len = 10 }: { value: string; len?: number }) {
  return (
    <span title={value} className="font-mono text-xs text-muted">
      {value.length > len * 2 ? `${value.slice(0, len)}…${value.slice(-4)}` : value}
    </span>
  );
}

const tones = {
  seal: "bg-seal-soft text-seal",
  ok: "bg-ok-soft text-ok",
  warn: "bg-warn-soft text-warn",
  muted: "bg-line/60 text-muted",
} as const;

export function Pill({ tone, children }: { tone: keyof typeof tones; children: ReactNode }) {
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${tones[tone]}`}>{children}</span>;
}

export function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-lg border border-line bg-panel p-5 ${className}`}>{children}</section>;
}

export function Label({ children }: { children: ReactNode }) {
  return <div className="mb-1 text-[11px] font-medium uppercase tracking-[0.12em] text-muted">{children}</div>;
}

export function pct(bps: number | null): string {
  return bps === null ? "—" : `${(bps / 100).toFixed(1)}%`;
}

export function when(unix: number): string {
  return new Date(unix * 1000).toLocaleString("en-GB", { timeZone: "Europe/Istanbul", dateStyle: "medium", timeStyle: "short" }) + " TRT";
}

export function NotConfigured({ what }: { what: string }) {
  return (
    <Panel className="border-dashed text-sm text-muted">
      {what} is not configured yet. Set the variables from <code className="font-mono">apps/web/.env.example</code>.
    </Panel>
  );
}
