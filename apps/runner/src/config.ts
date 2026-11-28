import 'dotenv/config';
import { homedir } from 'node:os';

function need(name: string): string {
  const v = process.env[name];
  if (!v || v.includes('REPLACE')) throw new Error(`Missing ${name} in apps/runner/.env (see .env.example)`);
  return v;
}

export const config = {
  rpcUrl: () => process.env.SOLANA_RPC_URL ?? 'https://api.devnet.solana.com',
  keypairPath: () => (process.env.RUNNER_KEYPAIR_PATH ?? '~/.config/solana/id.json').replace(/^~/, homedir()),
  mirofishUrl: () => process.env.MIROFISH_URL ?? 'http://localhost:5001',
  mirofishImage: () => process.env.MIROFISH_IMAGE ?? 'ghcr.io/666ghj/mirofish:latest',
  llmModel: () => process.env.LLM_MODEL_NAME ?? 'qwen/qwen-plus',
  firecrawlKey: () => need('FIRECRAWL_API_KEY'),
  supabaseUrl: () => need('SUPABASE_URL'),
  supabaseServiceKey: () => need('SUPABASE_SERVICE_ROLE_KEY'),
  bucket: () => process.env.SUPABASE_BUCKET ?? 'artifacts',
  stateDir: () => new URL('../state', import.meta.url).pathname,
};
