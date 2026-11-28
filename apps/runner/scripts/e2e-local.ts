/**
 * End-to-end rehearsal against a local validator, without MiroFish, Firecrawl or Supabase:
 * an honest forecaster seals and reveals 3 runs, a cheating one hides 2 of 4. Artifacts are
 * written to a local folder in the same layout the web app reads from Supabase.
 *
 *   solana-test-validator --reset --bpf-program <PROGRAM_ID> target/deploy/sealed_swarm.so
 *   npx tsx apps/runner/scripts/e2e-local.ts /tmp/ss-artifacts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { homedir, tmpdir } from 'node:os';
import { Keypair, LAMPORTS_PER_SOL } from '@solana/web3.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { buildTree, commitHash, randomSalt, reportLeaf } from '@sealed-swarm/core';
import { Chain } from '../src/chain';
import { extractCitations } from '../src/citations';
import { recipeHash, recipeJson, type RecipeSpec } from '../src/recipe';
import { paths } from '../src/storage';

const RPC = 'http://127.0.0.1:8899';
const out = process.argv[2] ?? join(tmpdir(), 'ss-artifacts');
const publicBase = process.env.ARTIFACT_BASE ?? 'http://localhost:54321/storage/v1/object/public/artifacts';
const put = (p: string, content: string) => {
  const file = join(out, p);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content);
};
const log = (m: string) => console.log(`[e2e] ${m}`);

const recipe: RecipeSpec = {
  engine: 'mirofish',
  image: 'ghcr.io/666ghj/mirofish:latest',
  llm: 'qwen/qwen-plus',
  maxRounds: 8,
  interviewTemplate: 'Answer with exactly one word, YES or NO, then one sentence of reasoning. Question: {question}',
  platform: 'parallel',
};

function fakeRun(i: number): { lines: string[]; report: string } {
  const lines = [
    JSON.stringify({ action: 'CREATE_POST', agent: `trader_${i}`, content: `SOL holds above seventy dollars, run ${i}`, round: 1 }),
    JSON.stringify({ action: 'CREATE_COMMENT', agent: 'macro_ayse', content: 'Funding is negative, careful with longs', round: 2 }),
    JSON.stringify({ action: 'LIKE_POST', agent: 'kerem', post_id: 1, round: 2 }),
  ];
  const report = [
    `# Run ${i} report`,
    '',
    `Traders were split. One wrote "SOL holds above seventy dollars, run ${i}".`,
    '',
    '> Funding is negative, careful with longs',
    '',
    'Another influential account, @VibeCodeKing, said "this is the launch of the decade" (fabricated by the report agent).',
  ].join('\n');
  return { lines, report };
}

async function airdrop(chain: Chain, kp: Keypair) {
  const c = chain.program.provider.connection;
  const sig = await c.requestAirdrop(kp.publicKey, 10 * LAMPORTS_PER_SOL);
  const bh = await c.getLatestBlockhash();
  await c.confirmTransaction({ signature: sig, ...bh }, "confirmed");
}

async function seal(keypairFile: string, question: Chain['program']['programId'], probs: number[], revealOnly: number[] | null, deadline: number) {
  const chain = new Chain(RPC, keypairFile);
  const recipePda = await chain.ensureRecipe(recipeHash(recipe));
  const seed = `# Seed\nSOL/USD news snapshot for ${chain.wallet.publicKey.toBase58()}`;
  const seedHash = sha256(new TextEncoder().encode(seed));
  const forecast = chain.forecastPda(question, chain.wallet.publicKey);
  const preTx = await chain.preregister(question, recipePda, seedHash, probs.length);
  const f = forecast.toBase58();
  put(paths.seed(f), seed);
  put(
    paths.forecast(f),
    JSON.stringify({
      question: question.toBase58(),
      questionText: 'Will SOL/USD be at or above $70 at the deadline?',
      recipe: JSON.parse(recipeJson(recipe)) as unknown,
      recipeHash: Buffer.from(recipeHash(recipe)).toString('hex'),
      seedHash: Buffer.from(seedHash).toString('hex'),
      seedUrls: ['https://example.com/sol-news'],
      preregisterTx: preTx,
    }),
  );
  const salts: Uint8Array[] = [];
  for (let i = 0; i < probs.length; i++) {
    const { lines: actions, report } = fakeRun(i);
    const lines = [...actions, reportLeaf(report)];
    const salt = randomSalt();
    salts.push(salt);
    const tx = await chain.commitRun(question, forecast, i, buildTree(lines).root, commitHash(probs[i]!, salt));
    put(paths.run(f, i, 'actions.jsonl'), lines.join('\n'));
    put(paths.run(f, i, 'report.md'), report);
    put(paths.run(f, i, 'citations.json'), JSON.stringify(extractCitations(report, actions)));
    put(paths.run(f, i, 'manifest.json'), JSON.stringify({ index: i, simulationId: `sim_${i}`, logRoot: '', leafCount: lines.length, committedTx: tx }));
  }
  log(`${f}: sealed ${probs.length} runs`);
  return {
    async reveal() {
      for (let i = 0; i < probs.length; i++) {
        if (revealOnly && !revealOnly.includes(i)) continue;
        await chain.revealRun(question, forecast, i, probs[i]!, salts[i]!);
      }
      log(`${f}: revealed ${revealOnly ? revealOnly.length : probs.length}/${probs.length}`);
    },
    async score() {
      await chain.score(question, forecast);
      const acc = await chain.program.account.forecast.fetch(forecast);
      log(`${f}: brier ${acc.brierBps} (revealed ${acc.revealed}/${acc.nRuns})`);
      return acc.brierBps;
    },
    forecast: f,
    deadline,
  };
}

async function main() {
  const owner = `${homedir()}/.config/solana/id.json`;
  const admin = new Chain(RPC, owner);
  const cheaterKp = Keypair.generate();
  const cheaterFile = join(tmpdir(), `cheater-${Date.now()}.json`);
  writeFileSync(cheaterFile, JSON.stringify(Array.from(cheaterKp.secretKey)));
  await airdrop(admin, cheaterKp);

  const id = BigInt(Date.now());
  const question = admin.questionPda(admin.wallet.publicKey, id);
  const deadline = Math.floor(Date.now() / 1000) + 25;
  const doc = {
    text: 'Will SOL/USD be at or above $70 at the deadline?',
    deadline,
    resolution: { kind: 'resolver', resolver: admin.wallet.publicKey.toBase58() },
  };
  const json = JSON.stringify(doc);
  put(`questions/${question.toBase58()}.json`, json);
  await admin.createQuestion(id, sha256(new TextEncoder().encode(json)), `${publicBase}/questions/${question.toBase58()}.json`, deadline, {
    kind: 'resolver',
    resolver: admin.wallet.publicKey,
  });
  log(`question ${question.toBase58()}`);

  const honest = await seal(owner, question, [6000, 7000, 5000], null, deadline);
  const cheater = await seal(cheaterFile, question, [9000, 1000, 9500, 2000], [0, 2], deadline);

  const wait = deadline - Math.floor(Date.now() / 1000) + 2;
  log(`waiting ${wait}s for the deadline`);
  await new Promise((r) => setTimeout(r, Math.max(0, wait) * 1000));

  await honest.reveal();
  await cheater.reveal();
  await admin.resolve(question, true);
  const hb = await honest.score();
  if (hb !== 1600) throw new Error(`honest brier expected 1600, got ${hb}`);
  // The cheater hid runs: scoring is refused until the 1-hour reveal window closes, then it scores 10000.
  const early = await cheater.score().then(
    () => 'scored',
    (e: unknown) => String(e),
  );
  if (!early.includes('RevealWindowOpen')) throw new Error(`cheater should not be scorable yet, got: ${early}`);
  log('cheater: scoring refused while the reveal window is open (as designed)');
  log(`OK — artifacts in ${out}; question ${question.toBase58()}; honest ${honest.forecast}`);
}

main().catch((e: unknown) => {
  console.error(e);
  process.exit(1);
});
