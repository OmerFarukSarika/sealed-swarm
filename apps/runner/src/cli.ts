import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { PublicKey } from '@solana/web3.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { buildTree, commitHash, fromHex, randomSalt, toHex } from '@sealed-swarm/core';
import { Chain, type Resolution } from './chain';
import { extractCitations } from './citations';
import { config } from './config';
import { MiroFishClient } from './mirofish';
import { INTERVIEW_TEMPLATE, interviewPrompt, probabilityFromInterviews, type InterviewAnswer } from './probability';
import { FEEDS, priceFeedAccount } from './pyth';
import { recipeHash, recipeJson, type RecipeSpec } from './recipe';
import { fetchSeed } from './seed';
import { loadState, nextRunIndex, saveState, type ForecastState } from './state';
import { ArtifactStore, paths } from './storage';

const log = (msg: string) => console.log(`[${new Date().toISOString().slice(11, 19)}] ${msg}`);
/** Leave this much time before the deadline when deciding whether another MiroFish run can still be committed. */
const MIN_RUN_WINDOW_SECS = 20 * 60;

const chain = () => new Chain(config.rpcUrl(), config.keypairPath());
const store = () => new ArtifactStore(config.supabaseUrl(), config.supabaseServiceKey(), config.bucket());

interface QuestionDoc {
  text: string;
  deadline: number;
  resolution: { kind: 'resolver'; resolver: string } | { kind: 'pyth'; feed: string; feedIdHex: string; above: number };
}

function recipe(maxRounds: number): RecipeSpec {
  return {
    engine: 'mirofish',
    image: config.mirofishImage(),
    llm: config.llmModel(),
    maxRounds,
    interviewTemplate: INTERVIEW_TEMPLATE,
    platform: 'parallel',
  };
}

async function questionCreate(args: string[]) {
  const { values } = parseArgs({
    args,
    options: { text: { type: 'string' }, deadline: { type: 'string' }, pyth: { type: 'string' }, above: { type: 'string' } },
  });
  if (!values.text || !values.deadline) throw new Error('--text and --deadline (ISO time) are required');
  const deadline = Math.floor(new Date(values.deadline).getTime() / 1000);
  if (!Number.isFinite(deadline)) throw new Error(`invalid --deadline ${values.deadline}`);
  const c = chain();
  const s = store();
  const id = BigInt(Date.now());
  const question = c.questionPda(c.wallet.publicKey, id);

  let resolution: Resolution;
  let docRes: QuestionDoc['resolution'];
  if (values.pyth) {
    const feedIdHex = FEEDS[values.pyth];
    if (!feedIdHex || !values.above) throw new Error(`--pyth must be one of ${Object.keys(FEEDS).join(', ')} with --above <price>`);
    const expo = -8;
    resolution = { kind: 'pyth', feedIdHex, expo, threshold: BigInt(Math.round(Number(values.above) * 1e8)) };
    docRes = { kind: 'pyth', feed: values.pyth, feedIdHex, above: Number(values.above) };
  } else {
    resolution = { kind: 'resolver', resolver: c.wallet.publicKey };
    docRes = { kind: 'resolver', resolver: c.wallet.publicKey.toBase58() };
  }
  const doc: QuestionDoc = { text: values.text, deadline, resolution: docRes };
  const json = JSON.stringify(doc, null, 2);
  await s.put(paths.question(question.toBase58()), json);
  const tx = await c.createQuestion(id, sha256(new TextEncoder().encode(json)), s.publicUrl(paths.question(question.toBase58())), deadline, resolution);
  log(`question ${question.toBase58()} created (tx ${tx})`);
}

async function forecastRun(args: string[]) {
  const { values } = parseArgs({
    args,
    options: {
      question: { type: 'string' },
      urls: { type: 'string' },
      n: { type: 'string', default: '5' },
      rounds: { type: 'string', default: '8' },
    },
  });
  if (!values.question || !values.urls) throw new Error('--question and --urls are required');
  const c = chain();
  const s = store();
  const question = new PublicKey(values.question);
  const q = await c.program.account.question.fetch(question);
  const doc = JSON.parse(await (await fetch(q.uri)).text()) as QuestionDoc;
  const forecast = c.forecastPda(question, c.wallet.publicKey);
  const dir = config.stateDir();
  const runDir = join(dir, forecast.toBase58());
  mkdirSync(runDir, { recursive: true });
  const seedPath = join(runDir, 'seed.md');
  const nRuns = Number(values.n);
  const spec = recipe(Number(values.rounds));

  let state = loadState(dir, forecast.toBase58());
  if (!state) {
    log('fetching seed with Firecrawl');
    const seed = await fetchSeed(values.urls.split(','), config.firecrawlKey());
    writeFileSync(seedPath, seed.markdown);
    const recipePda = await c.ensureRecipe(recipeHash(spec));
    const tx = await c.preregister(question, recipePda, seed.seedHash, nRuns);
    log(`preregistered forecast ${forecast.toBase58()} (N=${nRuns}, tx ${tx})`);
    await s.put(paths.seed(forecast.toBase58()), seed.markdown, 'text/markdown');
    await s.put(
      paths.forecast(forecast.toBase58()),
      JSON.stringify(
        {
          question: question.toBase58(),
          questionText: doc.text,
          recipe: JSON.parse(recipeJson(spec)) as unknown,
          recipeHash: toHex(recipeHash(spec)),
          seedHash: toHex(seed.seedHash),
          seedUrls: values.urls.split(','),
          preregisterTx: tx,
        },
        null,
        2,
      ),
    );
    state = { forecast: forecast.toBase58(), question: question.toBase58(), nRuns, runs: [] };
    saveState(dir, state);
  }

  const mf = new MiroFishClient(config.mirofishUrl());
  for (let i = nextRunIndex(state); i < state.nRuns; i++) {
    const secondsLeft = Number(q.deadline) - Math.floor(Date.now() / 1000);
    if (secondsLeft < MIN_RUN_WINDOW_SECS) {
      log(`only ${secondsLeft}s to deadline — stopping; runs ${i}..${state.nRuns - 1} will count as unrevealed`);
      break;
    }
    log(`run ${i + 1}/${state.nRuns}`);
    const art = await mf.runOnce({
      seedPath,
      requirement: doc.text,
      maxRounds: spec.maxRounds,
      interviewPrompt: interviewPrompt(doc.text),
      log: (m) => log(`  mirofish: ${m}`),
    });
    const prob = probabilityFromInterviews(art.interviews);
    const tree = buildTree(art.actionsJsonl);
    const salt = randomSalt();
    writeFileSync(join(runDir, `run-${i}.interviews.json`), JSON.stringify(art.interviews, null, 2));
    const tx = await c.commitRun(question, forecast, i, tree.root, commitHash(prob.probBps, salt));
    state.runs.push({
      index: i,
      probBps: prob.probBps,
      saltHex: toHex(salt),
      logRootHex: toHex(tree.root),
      leafCount: art.actionsJsonl.length,
      committed: true,
      revealed: false,
    });
    saveState(dir, state);
    log(`  committed run ${i}: ${art.actionsJsonl.length} actions, root ${toHex(tree.root).slice(0, 12)}… (tx ${tx})`);

    const f = forecast.toBase58();
    await s.put(paths.run(f, i, 'actions.jsonl'), art.actionsJsonl.join('\n'), 'application/x-ndjson');
    await s.put(paths.run(f, i, 'report.md'), art.reportMarkdown, 'text/markdown');
    await s.put(paths.run(f, i, 'citations.json'), JSON.stringify(extractCitations(art.reportMarkdown, art.actionsJsonl), null, 2));
    await s.put(
      paths.run(f, i, 'manifest.json'),
      JSON.stringify({ index: i, simulationId: art.simulationId, logRoot: toHex(tree.root), leafCount: art.actionsJsonl.length, committedTx: tx }, null, 2),
    );
  }
}

async function forecastReveal(args: string[]) {
  const { values } = parseArgs({ args, options: { forecast: { type: 'string' }, only: { type: 'string' } } });
  if (!values.forecast) throw new Error('--forecast is required');
  const c = chain();
  const s = store();
  const dir = config.stateDir();
  const state = loadState(dir, values.forecast);
  if (!state) throw new Error(`no local state for ${values.forecast} in ${dir}`);
  /** --only 0,1,2 reveals a subset (used to demonstrate the incomplete-reveal penalty). */
  const only = values.only ? new Set(values.only.split(',').map(Number)) : null;
  for (const run of state.runs) {
    if (run.revealed || (only && !only.has(run.index))) continue;
    const tx = await c.revealRun(new PublicKey(state.question), new PublicKey(state.forecast), run.index, run.probBps, fromHex(run.saltHex));
    run.revealed = true;
    saveState(dir, state);
    const interviews = JSON.parse(
      readFileSync(join(dir, state.forecast, `run-${run.index}.interviews.json`), 'utf8'),
    ) as InterviewAnswer[];
    const prob = probabilityFromInterviews(interviews);
    await s.put(paths.run(state.forecast, run.index, 'interviews.json'), JSON.stringify(interviews, null, 2));
    const manifestUrl = s.publicUrl(paths.run(state.forecast, run.index, 'manifest.json'));
    const manifest = (await (await fetch(manifestUrl)).json()) as Record<string, unknown>;
    await s.put(
      paths.run(state.forecast, run.index, 'manifest.json'),
      JSON.stringify(
        { ...manifest, probBps: run.probBps, salt: run.saltHex, yes: prob.yes, no: prob.no, abstain: prob.abstain, revealTx: tx },
        null,
        2,
      ),
    );
    log(`revealed run ${run.index}: ${run.probBps} bps (tx ${tx})`);
  }
}

async function questionResolve(args: string[]) {
  const { values } = parseArgs({ args, options: { question: { type: 'string' }, outcome: { type: 'string' } } });
  if (!values.question) throw new Error('--question is required');
  const c = chain();
  const question = new PublicKey(values.question);
  const q = await c.program.account.question.fetch(question);
  if ('pythAbove' in q.resolution && q.resolution.pythAbove) {
    const feedIdHex = Buffer.from(q.resolution.pythAbove.feedId).toString('hex');
    const tx = await c.resolveWithPyth(question, priceFeedAccount(feedIdHex));
    log(`resolved from Pyth (tx ${tx})`);
  } else {
    if (values.outcome !== 'yes' && values.outcome !== 'no') throw new Error('--outcome yes|no is required for resolver questions');
    const tx = await c.resolve(question, values.outcome === 'yes');
    log(`resolved ${values.outcome} (tx ${tx})`);
  }
}

async function forecastScore(args: string[]) {
  const { values } = parseArgs({ args, options: { forecast: { type: 'string' } } });
  if (!values.forecast) throw new Error('--forecast is required');
  const c = chain();
  const forecast = new PublicKey(values.forecast);
  const f = await c.program.account.forecast.fetch(forecast);
  const tx = await c.score(f.question, forecast);
  const after = await c.program.account.forecast.fetch(forecast);
  log(`scored: brier ${after.brierBps} bps, revealed ${after.revealed}/${after.nRuns} (tx ${tx})`);
}

async function status(args: string[]) {
  const { values } = parseArgs({ args, options: { forecast: { type: 'string' } } });
  if (!values.forecast) throw new Error('--forecast is required');
  const state: ForecastState | null = loadState(config.stateDir(), values.forecast);
  console.log(JSON.stringify(state ? { ...state, runs: state.runs.map(({ saltHex: _s, ...r }) => r) } : null, null, 2));
}

const commands: Record<string, (args: string[]) => Promise<void>> = {
  'question:create': questionCreate,
  'forecast:run': forecastRun,
  'forecast:reveal': forecastReveal,
  'question:resolve': questionResolve,
  'forecast:score': forecastScore,
  status,
};

const [cmd, ...rest] = process.argv.slice(2);
const handler = cmd ? commands[cmd] : undefined;
if (!handler) {
  console.log(`usage: npm run runner -- <${Object.keys(commands).join('|')}> [options]`);
  process.exit(cmd ? 1 : 0);
}
handler(rest).catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
