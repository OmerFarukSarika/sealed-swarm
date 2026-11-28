import { sha256 } from '@noble/hashes/sha2.js';
import Firecrawl from '@mendable/firecrawl-js';

export const SEED_SEPARATOR = '\n\n---\n\n';

export function seedHash(markdown: string): Uint8Array {
  return sha256(new TextEncoder().encode(markdown));
}

/** Scrapes each URL to markdown; the joined text is the simulation seed and its hash is pre-registered. */
export async function fetchSeed(urls: string[], apiKey: string): Promise<{ markdown: string; seedHash: Uint8Array }> {
  const client = new Firecrawl({ apiKey });
  const pages: string[] = [];
  for (const url of urls) {
    const doc = await client.scrape(url, { formats: ['markdown'] });
    if (!doc.markdown) throw new Error(`Firecrawl returned no markdown for ${url}`);
    pages.push(`<!-- source: ${url} -->\n${doc.markdown}`);
  }
  const markdown = pages.join(SEED_SEPARATOR);
  return { markdown, seedHash: seedHash(markdown) };
}
