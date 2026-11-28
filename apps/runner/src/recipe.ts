import { sha256 } from '@noble/hashes/sha2.js';
import { canonicalLine } from './mirofish';

export interface RecipeSpec {
  engine: 'mirofish';
  image: string;
  llm: string;
  maxRounds: number;
  interviewTemplate: string;
  platform: 'parallel';
}

export function recipeJson(r: RecipeSpec): string {
  return canonicalLine(r);
}

export function recipeHash(r: RecipeSpec): Uint8Array {
  return sha256(new TextEncoder().encode(recipeJson(r)));
}
