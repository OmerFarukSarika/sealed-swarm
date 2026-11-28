const BASE = process.env.NEXT_PUBLIC_SUPABASE_URL;
const BUCKET = process.env.NEXT_PUBLIC_SUPABASE_BUCKET || "artifacts";

export const artifactsConfigured = Boolean(BASE && !BASE.includes("REPLACE"));

export function artifactUrl(path: string): string {
  return `${BASE}/storage/v1/object/public/${BUCKET}/${path}`;
}

export const artifactPaths = {
  forecast: (f: string) => `forecasts/${f}/forecast.json`,
  seed: (f: string) => `forecasts/${f}/seed.md`,
  run: (f: string, i: number, file: "actions.jsonl" | "report.md" | "citations.json" | "manifest.json" | "interviews.json") =>
    `forecasts/${f}/run-${i}/${file}`,
};

export async function fetchText(urlOrPath: string): Promise<string | null> {
  if (!urlOrPath.startsWith("http") && !artifactsConfigured) return null;
  const url = urlOrPath.startsWith("http") ? urlOrPath : artifactUrl(urlOrPath);
  try {
    const res = await fetch(url, { cache: "no-store" });
    return res.ok ? await res.text() : null;
  } catch {
    return null;
  }
}

export async function fetchJson<T>(urlOrPath: string): Promise<T | null> {
  const text = await fetchText(urlOrPath);
  if (text === null) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export interface QuestionDoc {
  text: string;
  deadline: number;
  resolution: { kind: "resolver"; resolver: string } | { kind: "pyth"; feed: string; feedIdHex: string; above: number };
}

export interface ForecastDoc {
  questionText: string;
  recipe: Record<string, unknown>;
  recipeHash: string;
  seedHash: string;
  seedUrls: string[];
  preregisterTx: string;
}

export interface Citation {
  quote: string;
  lineIndex: number | null;
}

export interface RunManifest {
  index: number;
  simulationId: string;
  logRoot: string;
  leafCount: number;
  committedTx: string;
  probBps?: number;
  yes?: number;
  no?: number;
  abstain?: number;
  revealTx?: string;
}
