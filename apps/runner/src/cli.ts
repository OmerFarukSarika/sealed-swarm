import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { PublicKey } from '@solana/web3.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { buildTree, commitHash, fromHex, randomSalt, reportLeaf, toHex } from '@sealed-swarm/core';
import { Chain, type Resolution } from './chain';
import { extractCitations } from './citations';
import { config } from './config';
import { MiroFishClient } from './mirofish';
import { INTERVIEW_TEMPLATES, interviewPrompt, probabilityFromInterviews, type InterviewAnswer } from './probability';
import { FEEDS, priceFeedAccount, readPriceUpdate, waitForSettlingUpdate } from './pyth';
import { recipeHash, recipeJson, type RecipeSpec } from './recipe';
import { fetchSeed } from './seed';
import { loadState, nextRunIndex, pendingRun, runsToPublish, runsToUpload, saveState, type ForecastState, type RunState } from './state';
import { ArtifactStore, paths } from './storage';

const log = (msg: string) => console.log(`[${new Date().toISOString().slice(11, 19)}] ${msg}`);
/** Leave this much time before the deadline when deciding whether another MiroFish run can still be committed. */
const MIN_RUN_WINDOW_SECS = 20 * 60;
/** Must match PYTH_MAX_DELAY_SECS in the program. */
const PYTH_WINDOW_SECS = 120;

const chain = () => new Chain(config.rpcUrl(), config.keypairPath());
const store = () => new ArtifactStore(config.supabaseUrl(), config.supabaseServiceKey(), config.bucket());

interface QuestionDoc {
  text: string;
  deadline: number;
  resolution: { kind: 'resolver'; resolver: string } | { kind: 'pyth'; feed: string; feedIdHex: string; above: number };
}

function recipe(maxRounds: number, interviewTemplate: string): RecipeSpec {
  return {
    engine: 'mirofish',
    image: config.mirofishImage(),
    llm: config.llmModel(),
    maxRounds,
    interviewTemplate,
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

async function uploadForecast(s: ArtifactStore, f: string, state: ForecastState, doc: QuestionDoc, spec: RecipeSpec, seed: string, urls: string[]) {
  await s.put(paths.seed(f), seed, 'text/markdown');
  await s.put(
    paths.forecast(f),
    JSON.stringify(
      {
        question: state.question,
        questionText: doc.text,
        recipe: JSON.parse(recipeJson(spec)) as unknown,
        recipeHash: toHex(recipeHash(spec)),
        seedHash: toHex(sha256(new TextEncoder().encode(seed))),
        seedUrls: urls,
      },
      null,
      2,
    ),
  );
}

async function uploadRun(s: ArtifactStore, f: string, runDir: string, i: number, logRootHex: string, committedTx: string | undefined) {
  const lines = readFileSync(join(runDir, `run-${i}.actions.jsonl`), 'utf8').split('\n');
  const report = readFileSync(join(runDir, `run-${i}.report.md`), 'utf8');
  await s.put(paths.run(f, i, 'actions.jsonl'), lines.join('\n'), 'application/x-ndjson');
  await s.put(paths.run(f, i, 'report.md'), report, 'text/markdown');
  await s.put(paths.run(f, i, 'citations.json'), JSON.stringify(extractCitations(report, lines.slice(0, -1)), null, 2));
  await s.put(
    paths.run(f, i, 'manifest.json'),
    JSON.stringify({ index: i, logRoot: logRootHex, leafCount: lines.length, committedTx: committedTx ?? null }, null, 2),
  );
}

async function forecastRun(args: string[]) {
  const { values } = parseArgs({
    args,
    options: {
      question: { type: 'string' },
      urls: { type: 'string' },
      n: { type: 'string', default: '5' },
      rounds: { type: 'string', default: '8' },
      interview: { type: 'string', default: 'bet' },
    },
  });
  if (!values.question || !values.urls) throw new Error('--question and --urls are required');
  const template = INTERVIEW_TEMPLATES[values.interview];
  if (!template) throw new Error(`--interview must be one of ${Object.keys(INTERVIEW_TEMPLATES).join(', ')}`);
  const c = chain();
  const s = store();
  const question = new PublicKey(values.question);
  const q = await c.program.account.question.fetch(question);
  const doc = JSON.parse(await (await fetch(q.uri)).text()) as QuestionDoc;
  const forecast = c.forecastPda(question, c.wallet.publicKey);
  const f = forecast.toBase58();
  const dir = config.stateDir();
  const runDir = join(dir, f);
  mkdirSync(runDir, { recursive: true });
  const seedPath = join(runDir, 'seed.md');
  const urls = values.urls.split(',');
  const spec = recipe(Number(values.rounds), template);
  const deadline = Number(q.deadline);
  const now = () => Math.floor(Date.now() / 1000);

  let state = loadState(dir, f);
  if (!state) {
    if (await c.exists(forecast)) {
      throw new Error(`forecast ${f} is already pre-registered on-chain but local state is missing in ${dir}`);
    }
    log('fetching seed with Firecrawl');
    const seed = await fetchSeed(urls, config.firecrawlKey());
    writeFileSync(seedPath, seed.markdown);
    const recipePda = await c.ensureRecipe(recipeHash(spec));
    const tx = await c.preregister(question, recipePda, seed.seedHash, Number(values.n));
    state = { forecast: f, question: question.toBase58(), nRuns: Number(values.n), runs: [], forecastUploaded: false, interview: values.interview };
    saveState(dir, state);
    log(`preregistered forecast ${f} (N=${state.nRuns}, tx ${tx})`);
  }
  if ((state.interview ?? 'bet') !== values.interview) {
    throw new Error(`forecast ${f} was pre-registered with --interview ${state.interview ?? 'bet'}; rerun with the same value`);
  }
  if (!state.forecastUploaded) {
    await uploadForecast(s, f, state, doc, spec, readFileSync(seedPath, 'utf8'), urls);
    state.forecastUploaded = true;
    saveState(dir, state);
  }

  // A run whose commit tx may or may not have landed: check the chain, retry with the same salt if needed.
  const pending = pendingRun(state);
  if (pending) {
    const onChain = await c.program.account.run.fetchNullable(c.runPda(forecast, pending.index));
    if (onChain && toHex(Uint8Array.from(onChain.logRoot)) === pending.logRootHex) {
      log(`run ${pending.index} was already committed on-chain`);
    } else if (onChain) {
      throw new Error(`run ${pending.index} on-chain root differs from local state; refusing to continue`);
    } else {
      if (now() >= deadline) throw new Error(`deadline passed before run ${pending.index} could be committed`);
      await c.commitRun(question, forecast, pending.index, fromHex(pending.logRootHex), commitHash(pending.probBps, fromHex(pending.saltHex)));
      log(`committed pending run ${pending.index}`);
    }
    pending.committed = true;
    saveState(dir, state);
  }

  const mf = new MiroFishClient(config.mirofishUrl());
  for (let i = nextRunIndex(state); i < state.nRuns; i++) {
    const secondsLeft = deadline - now();
    if (secondsLeft < MIN_RUN_WINDOW_SECS) {
      log(`only ${secondsLeft}s to deadline — stopping; runs ${i}..${state.nRuns - 1} will count as unrevealed`);
      break;
    }
    log(`run ${i + 1}/${state.nRuns}`);
    const art = await mf.runOnce({
      seedPath,
      requirement: doc.text,
      maxRounds: spec.maxRounds,
      interviewPrompt: interviewPrompt(doc.text, template),
      log: (m) => log(`  mirofish: ${m}`),
    });
    const prob = probabilityFromInterviews(art.interviews);
    // The report is bound to the seal as the last leaf, so it cannot be swapped after the commit.
    const lines = [...art.actionsJsonl, reportLeaf(art.reportMarkdown)];
    const tree = buildTree(lines);
    const salt = randomSalt();
    writeFileSync(join(runDir, `run-${i}.actions.jsonl`), lines.join('\n'));
    writeFileSync(join(runDir, `run-${i}.report.md`), art.reportMarkdown);
    writeFileSync(join(runDir, `run-${i}.interviews.json`), JSON.stringify(art.interviews, null, 2));
    const run: RunState = {
      index: i,
      probBps: prob.probBps,
      saltHex: toHex(salt),
      logRootHex: toHex(tree.root),
      leafCount: lines.length,
      committed: false,
      revealed: false,
    };
    state.runs.push(run);
    saveState(dir, state); // salt is on disk before the transaction is sent
    const tx = await c.commitRun(question, forecast, i, tree.root, commitHash(prob.probBps, salt));
    run.committed = true;
    run.commitTx = tx;
    saveState(dir, state);
    log(`  committed run ${i}: ${lines.length} leaves, root ${run.logRootHex.slice(0, 12)}… (tx ${tx})`);
  }

  for (const run of runsToUpload(state)) {
    await uploadRun(s, f, runDir, run.index, run.logRootHex, run.commitTx);
    run.uploaded = true;
    saveState(dir, state);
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
    if (!run.committed || run.revealed || (only && !only.has(run.index))) continue;
    const onChain = await c.program.account.run.fetch(c.runPda(new PublicKey(state.forecast), run.index));
    if (!onChain.revealed) {
      run.revealTx = await c.revealRun(new PublicKey(state.question), new PublicKey(state.forecast), run.index, run.probBps, fromHex(run.saltHex));
    }
    run.revealed = true;
    saveState(dir, state);
    log(`revealed run ${run.index}: ${run.probBps} bps`);
  }
  for (const run of runsToPublish(state)) {
    const interviews = JSON.parse(
      readFileSync(join(dir, state.forecast, `run-${run.index}.interviews.json`), 'utf8'),
    ) as InterviewAnswer[];
    const prob = probabilityFromInterviews(interviews);
    await s.put(paths.run(state.forecast, run.index, 'interviews.json'), JSON.stringify(interviews, null, 2));
    await s.put(
      paths.run(state.forecast, run.index, 'manifest.json'),
      JSON.stringify(
        {
          index: run.index,
          logRoot: run.logRootHex,
          leafCount: run.leafCount,
          committedTx: run.commitTx ?? null,
          probBps: run.probBps,
          salt: run.saltHex,
          yes: prob.yes,
          no: prob.no,
          abstain: prob.abstain,
          revealTx: run.revealTx ?? null,
        },
        null,
        2,
      ),
    );
    run.published = true;
    saveState(dir, state);
  }
}

async function questionResolve(args: string[]) {
  const { values } = parseArgs({ args, options: { question: { type: 'string' }, outcome: { type: 'string' } } });
  if (!values.question) throw new Error('--question is required');
  const c = chain();
  const question = new PublicKey(values.question);
  const q = await c.program.account.question.fetch(question);
  const deadline = Number(q.deadline);
  if ('pythAbove' in q.resolution && q.resolution.pythAbove) {
    // The program only accepts a price published within PYTH_WINDOW_SECS after the deadline:
    // wait for the first sponsored-feed update at or after the deadline, then settle immediately.
    const account = priceFeedAccount(Buffer.from(q.resolution.pythAbove.feedId).toString('hex'));
    const conn = c.program.provider.connection;
    const update = await waitForSettlingUpdate({
      read: async () => {
        const info = await conn.getAccountInfo(account, 'confirmed');
        if (!info) throw new Error(`Pyth feed account ${account.toBase58()} not found on this cluster`);
        return readPriceUpdate(info.data);
      },
      deadline,
      windowSecs: PYTH_WINDOW_SECS,
      sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
      log,
    });
    // A failed send must not lose the 120 s window: retry a few times right away.
    let tx = '';
    for (let attempt = 1; ; attempt++) {
      try {
        tx = await c.resolveWithPyth(question, account);
        break;
      } catch (e) {
        if (attempt >= 5) throw e;
        log(`resolve attempt ${attempt} failed (${e instanceof Error ? e.message : String(e)}); retrying`);
        await new Promise((r) => setTimeout(r, 3000));
      }
    }
    log(`resolved from Pyth: price ${Number(update.price) * 10 ** update.expo} at ${update.publishTime} (tx ${tx})`);
    return;
  }
  if (values.outcome !== 'yes' && values.outcome !== 'no') throw new Error('--outcome yes|no is required for resolver questions');
  const tx = await c.resolve(question, values.outcome === 'yes');
  log(`resolved ${values.outcome} (tx ${tx})`);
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
// Exit explicitly: web3.js keeps its websocket open after confirmations, which would hang the process.
handler(rest).then(() => process.exit(0)).catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
