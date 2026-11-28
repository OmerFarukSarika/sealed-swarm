import "server-only";
import { Program } from "@anchor-lang/core";
import { Connection, PublicKey } from "@solana/web3.js";
import { IDL, type SealedSwarm, toHex } from "@sealed-swarm/core";

export const RPC_URL = process.env.NEXT_PUBLIC_SOLANA_RPC_URL || "https://api.devnet.solana.com";
export const PROGRAM_ID = process.env.NEXT_PUBLIC_PROGRAM_ID || IDL.address;

function program(): Program<SealedSwarm> {
  const idl = { ...IDL, address: PROGRAM_ID } as SealedSwarm;
  return new Program<SealedSwarm>(idl, { connection: new Connection(RPC_URL, "confirmed") });
}

export type ResolutionView =
  | { kind: "resolver"; resolver: string }
  | { kind: "pyth"; feedIdHex: string; threshold: number; expo: number };

export interface QuestionView {
  address: string;
  creator: string;
  uri: string;
  questionHash: string;
  deadline: number;
  outcome: boolean | null;
  resolvedAt: number;
  resolution: ResolutionView;
}

export interface ForecastView {
  address: string;
  question: string;
  forecaster: string;
  recipe: string;
  seedHash: string;
  nRuns: number;
  committed: number;
  revealed: number;
  meanBps: number | null;
  minBps: number;
  maxBps: number;
  scored: boolean;
  brierBps: number;
  createdAt: number;
}

export interface RunView {
  address: string;
  forecast: string;
  index: number;
  logRoot: string;
  commitment: string;
  committedAt: number;
  revealed: boolean;
  probBps: number;
}

export interface RecipeView {
  address: string;
  recipeHash: string;
  forecasts: number;
  scored: number;
  incomplete: number;
  meanBrierBps: number | null;
}

type Raw<T extends keyof Program<SealedSwarm>["account"]> = Awaited<
  ReturnType<Program<SealedSwarm>["account"][T]["fetch"]>
>;

function toQuestion(address: PublicKey, q: Raw<"question">): QuestionView {
  const r = q.resolution;
  const resolution: ResolutionView =
    "pythAbove" in r && r.pythAbove
      ? {
          kind: "pyth",
          feedIdHex: toHex(Uint8Array.from(r.pythAbove.feedId)),
          threshold: Number(r.pythAbove.threshold.toString()),
          expo: r.pythAbove.expo,
        }
      : { kind: "resolver", resolver: "resolver" in r && r.resolver ? r.resolver.resolver.toBase58() : "" };
  return {
    address: address.toBase58(),
    creator: q.creator.toBase58(),
    uri: q.uri,
    questionHash: toHex(Uint8Array.from(q.questionHash)),
    deadline: Number(q.deadline.toString()),
    outcome: q.outcome ?? null,
    resolvedAt: Number(q.resolvedAt.toString()),
    resolution,
  };
}

function toForecast(address: PublicKey, f: Raw<"forecast">): ForecastView {
  return {
    address: address.toBase58(),
    question: f.question.toBase58(),
    forecaster: f.forecaster.toBase58(),
    recipe: f.recipe.toBase58(),
    seedHash: toHex(Uint8Array.from(f.seedHash)),
    nRuns: f.nRuns,
    committed: f.committed,
    revealed: f.revealed,
    meanBps: f.revealed > 0 ? Math.floor(f.probSumBps / f.revealed) : null,
    minBps: f.minBps,
    maxBps: f.maxBps,
    scored: f.scored,
    brierBps: f.brierBps,
    createdAt: Number(f.createdAt.toString()),
  };
}

function toRun(address: PublicKey, r: Raw<"run">): RunView {
  return {
    address: address.toBase58(),
    forecast: r.forecast.toBase58(),
    index: r.index,
    logRoot: toHex(Uint8Array.from(r.logRoot)),
    commitment: toHex(Uint8Array.from(r.commitment)),
    committedAt: Number(r.committedAt.toString()),
    revealed: r.revealed,
    probBps: r.probBps,
  };
}

/** Account data starts with an 8-byte discriminator; the first field of Forecast/Run is the parent key. */
const byParent = (key: string) => [{ memcmp: { offset: 8, bytes: key } }];

export async function listQuestions(): Promise<QuestionView[]> {
  const all = await program().account.question.all();
  return all.map((a) => toQuestion(a.publicKey, a.account)).sort((a, b) => b.deadline - a.deadline);
}

export async function getQuestion(address: string): Promise<QuestionView | null> {
  const q = await program().account.question.fetchNullable(new PublicKey(address));
  return q ? toQuestion(new PublicKey(address), q) : null;
}

export async function listForecasts(question?: string): Promise<ForecastView[]> {
  const all = await program().account.forecast.all(question ? byParent(question) : []);
  return all.map((a) => toForecast(a.publicKey, a.account));
}

export async function getForecast(address: string): Promise<ForecastView | null> {
  const f = await program().account.forecast.fetchNullable(new PublicKey(address));
  return f ? toForecast(new PublicKey(address), f) : null;
}

export async function listRuns(forecast: string): Promise<RunView[]> {
  const all = await program().account.run.all(byParent(forecast));
  return all.map((a) => toRun(a.publicKey, a.account)).sort((a, b) => a.index - b.index);
}

export async function listRecipes(): Promise<RecipeView[]> {
  const all = await program().account.recipe.all();
  return all.map((a) => ({
    address: a.publicKey.toBase58(),
    recipeHash: toHex(Uint8Array.from(a.account.recipeHash)),
    forecasts: a.account.forecasts,
    scored: a.account.scored,
    incomplete: a.account.incomplete,
    meanBrierBps: a.account.scored > 0 ? Math.floor(Number(a.account.brierSumBps.toString()) / a.account.scored) : null,
  }));
}

export function explorer(kind: "address" | "tx", value: string): string {
  return `https://explorer.solana.com/${kind}/${value}?cluster=devnet`;
}
