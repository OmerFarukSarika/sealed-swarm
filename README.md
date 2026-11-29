<p align="center">
  <a href="https://sealed-swarm.vercel.app"><img src="assets/readme/hero.jpg" alt="Sealed Swarm: answers are sealed above the line before the deadline, opened and scored below it" width="100%"></a>
</p>

<h1 align="center">Sealed Swarm</h1>

<p align="center">
  <b>Sealed Swarm lets people who publish AI crowd forecasts prove on Solana that they did not cherry-pick or backdate them, and let anyone check every quote against a sealed log.</b>
</p>

<p align="center">
  <a href="https://sealed-swarm.vercel.app"><img alt="Live demo" src="https://img.shields.io/badge/live%20demo-sealed--swarm.vercel.app-f4d96c?style=for-the-badge&labelColor=133621"></a>
  <a href="https://explorer.solana.com/address/5niLvxKGpe1UiWEeUyRBYCM4TgjJaSU4CBFUmt1ihvap?cluster=devnet"><img alt="Program on Solana devnet" src="https://img.shields.io/badge/solana-devnet-f4d96c?style=for-the-badge&labelColor=133621&logo=solana&logoColor=f4d96c"></a>
  <img alt="86 tests" src="https://img.shields.io/badge/tests-86%20passing-c7e6a2?style=for-the-badge&labelColor=133621">
  <img alt="Built at Dev3pack" src="https://img.shields.io/badge/built%20at-Dev3pack%202026-ff9f8a?style=for-the-badge&labelColor=133621">
</p>

<p align="center">
  <a href="#-tonight-we-ran-it-for-real">The live experiment</a> ·
  <a href="#-how-it-works">How it works</a> ·
  <a href="#-what-it-catches">What it catches</a> ·
  <a href="#-why-solana">Why Solana</a> ·
  <a href="#-run-it-yourself">Run it yourself</a> ·
  <a href="#-honest-limits">Honest limits</a>
</p>

| | |
| --- | --- |
| **Program (devnet)** | [`5niLvxKGpe1UiWEeUyRBYCM4TgjJaSU4CBFUmt1ihvap`](https://explorer.solana.com/address/5niLvxKGpe1UiWEeUyRBYCM4TgjJaSU4CBFUmt1ihvap?cluster=devnet) |
| **Live app** | [sealed-swarm.vercel.app](https://sealed-swarm.vercel.app) (reads everything straight from the chain) |
| **Demo video** | [youtu.be/8rPfe9kL_5Q](https://youtu.be/8rPfe9kL_5Q) (2:46) |
| **Tonight's question** | [`ByyDFf…cH3B`](https://sealed-swarm.vercel.app/q/ByyDFfGzcorxuSEfiy8dwWzypU7gMLrMLjMhuzvncH3B) · 7 runs, 2 recipes, all sealed before the deadline, settled by Pyth |
| **Real transactions** | [`create_question`](https://explorer.solana.com/tx/TVdTAs24JFxZg1wgh4m8vL57KNAieaWXhtoY4LUKyTGuJAFDSi8j1F2VQHiJJwuEUYYRFzzWcSuZNpov9AxkH3B?cluster=devnet) · [`preregister`](https://explorer.solana.com/tx/2ffwRPgkd3n6UokKcBBgSFErxS5Vjb1PY8ZjZpdCXU4YbjxZMEwaRTqFn6diN9kRxkauXfMz9MN3JuEkU4Ya3dgb?cluster=devnet) · [`commit_run`](https://explorer.solana.com/tx/q1SrJGNau1JwgfZC9rHeEBoYZoWmXix5in2JaTan2rg8S4XLWTpapJusWP1jxbbjo8cBNHTnNFPceTQjwzDhZQn?cluster=devnet) · [`reveal_run`](https://explorer.solana.com/tx/HSq4mKhgecf38csYchNcPkdtJn3bu4tJRYjVw7nFqjh8Wb21YtpAPHi1Spwwg1EBBSdMEKxdRPdvX37d6p3Cedv?cluster=devnet) · [`resolve_with_pyth`](https://explorer.solana.com/tx/5GoTtrVtSYdrn54iyUhzJRyY9n6VwxpyVDZjQmT5ZjZG71LccAyQaoPCmoFHUWBfVSse47kr7NeHZ1upkiS4oHv8?cluster=devnet) · [`score_forecast`](https://explorer.solana.com/tx/5mPguP7AVGPpDxLQ5WayhRNoJcq7K7WsrgDw5psccmz7MZN4731QekUw73znjNkTb56FhowvRiNMdS2fDfiWzYNL?cluster=devnet) |

---

## 🎯 The problem, for one person

You run an AI forecasting newsletter. You use [MiroFish](https://github.com/666ghj/MiroFish), the open-source swarm simulator with 87k GitHub stars, to predict next week's events, and you publish the result.

Your readers have no way to know:

- whether you ran it **twenty times and showed the one run that agreed with you**,
- whether the forecast was **written before or after the event**,
- whether the quotes in the report are **things the simulated agents actually said**,
- or whether any of your past forecasts **were ever right**.

This is not hypothetical. MiroFish's own issue tracker says so:

| What goes wrong | Evidence from MiroFish's issues | What Sealed Swarm does |
| --- | --- | --- |
| No forecast has ever been checked | [#158](https://github.com/666ghj/MiroFish/issues/158) "Are there any predictions that have been verified by subsequent events?" | Every forecast is settled (by Pyth or a named resolver) and Brier-scored on-chain |
| Same input, different crowd | [#751](https://github.com/666ghj/MiroFish/issues/751), [#759](https://github.com/666ghj/MiroFish/issues/759) nondeterministic even at temperature 0 | The number of runs is fixed in advance and every run is sealed; their spread is shown as uncertainty |
| Reports invent things | [#529](https://github.com/666ghj/MiroFish/issues/529) the report agent hallucinates entities | Every run's action log is Merkle-rooted on-chain; quotes are checked against it in your browser |
| Wording of the input steers the result | [#838](https://github.com/666ghj/MiroFish/issues/838) 2 vs 8 agents from rewording | The input documents are hashed and pre-registered before the first run |
| No provenance at all | [#710](https://github.com/666ghj/MiroFish/issues/710) proposal for a receipt layer | Receipts **plus** public scoring, on Solana |

> **The idea in one line.** MiroFish never gives the same answer twice. For a single report that is a bug. For a sealed ensemble it is a feature: the spread of N pre-registered runs *is* the forecast's uncertainty, and nobody can hide the runs they did not like.

---

## 🌙 Tonight we ran it for real

During the hackathon we asked one question with a real, unknown answer and let the chain hold us to it.

> **"Will SOL/USD be at or above $70 at 06:30 TRT on 29 Nov?"**
> Settled by Pyth's SOL/USD price feed, with no human in the loop. When we asked, SOL was at $70.53.

We ran MiroFish **seven times with two different recipes**. A recipe is one exact way of running it: Docker image, model, number of rounds and the interview question. Both recipes used the same two news articles (captured with Firecrawl), the same model (Qwen-plus) and 8 rounds. The only difference was how the simulated agents were asked:

- **Recipe A:** *"Imagine you must bet $10 of your own money on this, and refusing or citing policy is not allowed."*
- **Recipe B:** *"Step out of your public role for a moment. You are answering as a private individual with your own money and your own view…"*

<p align="center"><img src="assets/readme/runs.svg" alt="Bar chart of seven sealed runs: Recipe A runs 3.0%, 3.0%, 0.0%, 3.3%, 0.0%; Recipe B runs 7.7%, 8.1%" width="100%"></p>

```mermaid
gantt
    title The night of 28 to 29 November (Istanbul time)
    dateFormat HH:mm
    axisFormat %H:%M
    todayMarker off
    section Question
    Question created, Pyth threshold $70        :milestone, 02:31, 0m
    Deadline, every answer locked               :milestone, crit, 06:30, 0m
    section Recipe A (5 runs)
    Pre-registered, then 5 runs sealed one by one :a1, 02:31, 131m
    section Recipe B (2 runs)
    Pre-registered, then 2 runs sealed            :b1, 04:43, 40m
    section After the deadline
    Pyth settles YES at $70.43                    :milestone, 06:30, 0m
    7 runs revealed, both forecasts scored        :c1, 06:30, 2m
```

| | Recipe A · "bet $10" | Recipe B · "as a private individual" |
| --- | --- | --- |
| Forecast account | [`73dEMh…1ctm`](https://sealed-swarm.vercel.app/f/73dEMhZgKP3fU8LEDa2c54ZoepCuGNB2tD1U3efu1ctm) | [`AJpsLQ…a4La`](https://sealed-swarm.vercel.app/f/AJpsLQ88HXbnjWfDv3tjX7DXH5a1yp91fcUk1EhXa4La) |
| Runs promised / sealed before deadline | 5 / 5 | 2 / 2 |
| Chance of YES per run | 3.0% · 3.0% · 0.0% · 3.3% · 0.0% | 7.7% · 8.1% |
| Mean forecast | **1.9%** | **7.9%** |
| Outcome | **YES**: Pyth SOL/USD $70.43 at 06:30:20 TRT ([`resolve_with_pyth`](https://explorer.solana.com/tx/5GoTtrVtSYdrn54iyUhzJRyY9n6VwxpyVDZjQmT5ZjZG71LccAyQaoPCmoFHUWBfVSse47kr7NeHZ1upkiS4oHv8?cluster=devnet)) | same question |
| Brier score (0 is perfect, 0.25 is a coin flip, 1 is the worst) | **0.963** ([`score_forecast`](https://explorer.solana.com/tx/5mPguP7AVGPpDxLQ5WayhRNoJcq7K7WsrgDw5psccmz7MZN4731QekUw73znjNkTb56FhowvRiNMdS2fDfiWzYNL?cluster=devnet)) | **0.848** ([`score_forecast`](https://explorer.solana.com/tx/cVjhbbSqBoEd3a2D8mMf7n49cPq9LbAcah2U5pYSYRZiQVbfrkn1qwRP6WHBh9EMRFZ1iuDhwbuvNDsQwbv6G85?cluster=devnet)) |

### The result: the AI crowd was wrong, and that is now permanent

At 06:30 Pyth reported **SOL/USD at $70.43**, just above the $70 line. The answer was **YES**. Both recipes had said NO with high confidence, so both scored badly: **0.963** for Recipe A and **0.848** for Recipe B, far worse than a coin flip (0.25). Recipe B, the one that asked agents to think as individuals, was less wrong.

Nobody had to trust us for any of this. The runs were sealed between about one and three and a half hours before the deadline, all seven were revealed and checked against their seals, Pyth settled the question, and the program wrote both scores. We could not have hidden this result even if we wanted to, and that is the point of the project.

### What the sealed logs showed us

These are findings you can only make when every run is kept. They are all checkable from the logs linked on each run's page.

1. **The prompt changed the crowd's behaviour.** Under Recipe A, **89 of 160 agent answers (56%)** were refusals: the agents stayed in character as the institutions they were built from (exchanges, newsrooms, research firms) and said they do not predict prices, which counts as NO. Under Recipe B that fell to **17 of 76 (22%)**; most agents gave a reason instead, such as the 200-day average, RSI or ETF outflows. *(Counted with a keyword match on phrases like "does not engage in" or "policy"; the answers are in each run's files.)*
2. **The reports were right, the votes were wrong.** In **5 of the 7 runs**, MiroFish's own written report predicted SOL would close at or above $70 (for example "~$73.06" and "$71.2–$71.8"). The agents in those same simulations voted between 0% and 8% YES. The outcome was YES. Which number you publish changes the answer completely, which is exactly why the method has to be fixed before the event.
3. **Almost no quote in the reports can be traced.** Across the seven reports, only **1 of 290** quoted passages appears in the sealed action logs; the web app flags the rest in your browser. With only a few agent actions per run, the report agent is writing far more than the simulation produced.
4. **Runs are consistent within a recipe.** Five runs of Recipe A stayed between 0% and 3.3%. That spread is the honest uncertainty MiroFish never prints.

<table>
  <tr>
    <td width="50%"><img src="assets/readme/mirofish-graph.jpg" alt="MiroFish knowledge graph built from the two news articles"><br><sub><b>Inside one run.</b> The entity graph MiroFish built from the two news articles, before simulating the crowd.</sub></td>
    <td width="50%"><img src="assets/readme/sealed-runs.jpg" alt="Forecast page showing five runs sealed before the deadline"><br><sub><b>On the live app, after the deadline.</b> Recipe A: five runs sealed before 06:30, all revealed, outcome YES, Brier 0.963 written on-chain.</sub></td>
  </tr>
</table>

---

## ⚙ How it works

```mermaid
sequenceDiagram
    autonumber
    actor F as Forecaster (runner CLI)
    participant M as MiroFish (Docker, unmodified)
    participant S as Solana program
    participant P as Pyth
    actor A as Anyone (web app)
    F->>S: create_question: text hash, deadline, Pyth feed and threshold
    F->>S: preregister: seed hash, recipe, N runs
    loop N times, before the deadline
        F->>M: run the simulation, interview every agent
        M-->>F: action log, report, YES/NO votes
        F->>S: commit_run: Merkle root of the log, hash(probability + salt)
    end
    Note over S: deadline: no more commits accepted
    F->>S: reveal_run x N: probability + salt, checked against the commitment
    A->>S: resolve_with_pyth (anyone can call it)
    P-->>S: verified price published within 120 s after the deadline
    A->>S: score_forecast (anyone can call it): Brier score on-chain
    A->>A: rebuild Merkle roots and check report quotes in the browser
```

1. **`create_question`** fixes the question text (by hash), the deadline and how it settles: a Pyth feed and threshold, or a named resolver.
2. **`preregister`** fixes the input documents (by hash), the recipe and the number of runs N (1 to 16). Only before the deadline.
3. **`commit_run` × N** seals each run: the Merkle root of its action log and `sha256(probability_bps as u16 little-endian ‖ salt)`. Only before the deadline, strictly in order. The run's report is the log's last leaf, so it cannot be swapped later either.
4. **`reveal_run` × N** after the deadline. The program checks each probability against its commitment.
5. **`resolve_with_pyth`** is permissionless. It accepts only a fully verified Pyth `PriceUpdateV2` for the question's feed, published within 120 seconds after the deadline, which limits price shopping to that two-minute window. Resolver questions use `resolve_question` instead.
6. **`score_forecast`** is permissionless. It writes the Brier score of the mean, `(mean − outcome·10000)² / 10000`. If fewer than N runs were revealed, scoring waits until the one-hour reveal window closes and then writes the worst possible score.

**Where the probability comes from.** After each simulation, MiroFish's own interview feature asks every agent the question and requires the answer to start with YES or NO. `p = yes / (yes + no)`; other answers are excluded; no valid vote means 50%.

<details>
<summary><b>Instructions and accounts</b></summary>

| Instruction | Signer | Purpose |
| --- | --- | --- |
| `register_recipe(recipe_hash)` | anyone | Creates a recipe's public track record |
| `create_question(id, question_hash, uri, deadline, resolution)` | creator | Opens a question |
| `preregister(seed_hash, n_runs)` | forecaster | Pre-registers an experiment (1 to 16 runs) |
| `commit_run(index, log_root, commitment)` | forecaster | Seals one run |
| `reveal_run(index, prob_bps, salt)` | forecaster | Opens one run after the deadline |
| `resolve_question(outcome)` | named resolver | Settles a resolver question |
| `resolve_with_pyth()` | anyone | Settles a Pyth question |
| `score_forecast()` | anyone | Writes the Brier score and updates the recipe |

| Account (PDA) | Seeds | Holds |
| --- | --- | --- |
| `Recipe` | `["recipe", recipe_hash]` | forecasts, scored, incomplete, Brier sum |
| `Question` | `["question", creator, id_le]` | question hash, URI, deadline, resolution, outcome |
| `Forecast` | `["forecast", question, forecaster]` | recipe, seed hash, N, committed, revealed, sum/min/max, Brier |
| `Run` | `["run", forecast, index]` | log Merkle root, commitment, commit time, revealed probability |

Merkle tree: `leaf = sha256(0x00 ‖ line)`, `node = sha256(0x01 ‖ left ‖ right)`, an unpaired node is promoted. Lines are the canonical (sorted-key) JSON of each MiroFish action, in order. The same code (`packages/core`) builds the tree in the runner and verifies it in the browser.

</details>

---

## 🕵 What it catches

| If someone tries to… | Without Sealed Swarm | With Sealed Swarm |
| --- | --- | --- |
| Run 20 times and publish the best | Invisible | N is public in advance; a forecast with hidden runs scores 1.0, the worst |
| Write the forecast after the fact | Backdating is trivial | `commit_run` after the deadline is rejected by the program |
| Delete a forecast that went wrong | Gone | Accounts cannot be deleted; the recipe's record keeps it |
| Put an invented quote in the report | Nobody notices | Not in the sealed log, so the browser flags it ✗ |
| Swap the input articles after seeing results | Invisible | The seed hash was pre-registered |
| Edit the report after the deadline | Invisible | The report is the log's last sealed leaf; the page shows a broken seal |
| Fake a whole simulation log | Possible | Still possible, but it must be sealed before the deadline, so it cannot know the outcome and only hurts its own record |

The live app has a **"Try to cheat it"** box: hide some runs and it replays the program's scoring rule in your browser to show what that costs.

---

## ◎ Why Solana

A seal is only worth something if nobody, **including us**, can edit or delete it after the deadline. Solana gives us that, and the rest of the design depends on what it makes cheap:

- **Timestamps from the chain, not from us.** "Sealed before the deadline" is enforced by the program against the cluster clock.
- **Pennies per seal.** One forecast of five runs is a handful of small transactions and a few accounts of rent (a question account holds about 0.0024 SOL). Sealing every run, not just the good one, is affordable.
- **Prices on-chain.** Pyth `PriceUpdateV2` accounts let the program settle the question itself, so no person decides who was right.
- **Anyone can finish the job.** `resolve_with_pyth` and `score_forecast` are permissionless. If a forecaster disappears after a bad night, anyone can still score them.

### Isn't this already on Solana?

Prediction markets score **people** who bet money. Sealed Swarm scores **AI forecasters** and their exact settings (the recipe), and it makes the runs they would rather hide count against them. No money changes hands and there is no market: only a public, permanent record of what an AI said before it knew the answer.

---

## 🧩 Partner integrations

- **Firecrawl** captures the input articles. `apps/runner/src/seed.ts` scrapes each URL to markdown; the combined seed is hashed and that hash is pre-registered on-chain with `preregister`, so the input cannot be swapped after the runs.
- **Supabase Storage** keeps every run's files: `forecasts/<forecast>/run-<i>/actions.jsonl`, `report.md`, `interviews.json`, `citations.json` (`apps/runner/src/storage.ts`). The website downloads them and checks them against the Merkle roots sealed on Solana, so storage does not need to be trusted.
- **Agents.** Each run is a MiroFish multi-agent simulation followed by an interview of every agent. Sealed Swarm is the accountability layer for those agent outputs: verifiable, on-chain records of what the agents said before the answer was known. The runner also works on its own through the night: it resumes after crashes, waits for the first Pyth update after the deadline, then reveals and scores.

---

## 🏗 Architecture

```mermaid
flowchart LR
    subgraph OP["Operator's machine · apps/runner"]
        FC["Firecrawl<br/>captures the news"] --> SEED["seed.md<br/>hashed"]
        SEED --> MF["MiroFish in Docker<br/>N runs"]
        MF --> LOG["action log + report<br/>Merkle root"]
        MF --> VOTE["agent interviews<br/>probability + salt"]
    end
    subgraph SOL["Solana devnet · programs/sealed_swarm"]
        PRE["preregister"] --> COM["commit_run × N"] --> REV["reveal_run × N"] --> RES["resolve_with_pyth"] --> SC["score_forecast"]
    end
    PYTH["Pyth<br/>PriceUpdateV2"] --> RES
    SEED -. hash .-> PRE
    LOG -. root .-> COM
    VOTE -. commitment .-> COM
    LOG --> SB[("Supabase Storage<br/>logs, reports, seeds")]
    subgraph WEB["Vercel · apps/web"]
        UI["Next.js app<br/>re-hashes everything in the browser"]
    end
    SOL --> UI
    SB --> UI
```

- **MiroFish runs unmodified** in Docker (`infra/mirofish`); the runner only calls its HTTP API. MiroFish is AGPL-3.0 and this repository does not include or modify its code.
- **Only hashes and roots go on-chain.** Logs and reports live in public storage and are always checked against the chain, never trusted.
- **One implementation of the crypto.** `packages/core` (commitments, Merkle trees, Brier) is shared by the runner and the web app.

```
programs/sealed_swarm   Anchor program: 8 instructions, LiteSVM tests
packages/core           commitment, Merkle tree, Brier score, program IDL
apps/runner             CLI: Firecrawl seed, MiroFish client, sealing pipeline, Pyth wait, Supabase upload
apps/web                Next.js app that reads the chain and verifies artifacts in the browser
infra/mirofish          docker compose for the unmodified MiroFish image
```

**Stack:** Rust · Anchor 1.2 · LiteSVM · TypeScript · `@anchor-lang/core` · Next.js 16 · Tailwind · Pyth (`PriceUpdateV2`, parsed without the SDK) · Firecrawl · Supabase Storage · MiroFish + OASIS · Qwen-plus via OpenRouter · Zep Cloud

---

## 🚀 Run it yourself

**Prerequisites:** Node 22.18 (`.nvmrc`), Rust 1.89 (`rust-toolchain.toml`), Anchor CLI 1.2, Solana CLI with a wallet at `~/.config/solana/id.json`, Docker (for MiroFish).

### 1. Just look (no setup)

Open [sealed-swarm.vercel.app](https://sealed-swarm.vercel.app), pick a run, and press **report & quotes**. Your browser downloads the log from storage, rebuilds the Merkle root and compares it with the root sealed on Solana.

### 2. Local rehearsal (no API keys, no MiroFish)

Runs the whole on-chain flow against a local validator with generated runs: an honest forecaster who seals and reveals 3 runs, and a cheater who hides 2 of 4.

```bash
npm install
anchor build
solana-test-validator --reset --bpf-program 5niLvxKGpe1UiWEeUyRBYCM4TgjJaSU4CBFUmt1ihvap target/deploy/sealed_swarm.so
# in another terminal
npm run e2e:local -- /tmp/ss-artifacts
```

Result: the honest forecaster scores Brier 0.16; the program refuses to score the cheater while the one-hour reveal window is open (after it closes, the score is the worst possible, as the program tests show).

### 3. The real thing (MiroFish + devnet)

```bash
npm install
cp apps/runner/.env.example apps/runner/.env          # fill in
cp apps/web/.env.example apps/web/.env.local           # fill in
cp infra/mirofish/.env.example infra/mirofish/.env     # fill in
docker compose -f infra/mirofish/docker-compose.yml up -d
# skip the next two lines to use the deployed program; to deploy your own, run `anchor keys sync` first
anchor build && anchor deploy --provider.cluster devnet
npm run sync-idl

npm run runner -- question:create --text "Will SOL/USD be at or above \$70 at 06:30 TRT?" \
  --deadline 2026-11-29T03:30:00Z --pyth SOL/USD --above 70
npm run runner -- forecast:run --question <QUESTION> --urls <url1,url2> --n 5 --interview bet
# a second recipe on the same question, from another wallet
RUNNER_KEYPAIR_PATH=~/.config/solana/second.json \
  npm run runner -- forecast:run --question <QUESTION> --urls <url1,url2> --n 2 --interview individual

# after the deadline
npm run runner -- question:resolve --question <QUESTION>   # waits for the first Pyth update after the deadline
npm run runner -- forecast:reveal --forecast <FORECAST>
npm run runner -- forecast:score --forecast <FORECAST>
npm run dev -w apps/web
```

`forecast:run` can be re-run after a crash: it skips sealed runs and will not start a new run less than 20 minutes before the deadline.

<details>
<summary><b>Environment variables</b></summary>

| Variable | Where | Meaning |
| --- | --- | --- |
| `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL_NAME` | `infra/mirofish/.env` | OpenRouter key, `https://openrouter.ai/api/v1`, `qwen/qwen-plus` |
| `ZEP_API_KEY` | `infra/mirofish/.env` | Zep Cloud (MiroFish memory graph) |
| `SOLANA_RPC_URL`, `RUNNER_KEYPAIR_PATH`, `PROGRAM_ID` | `apps/runner/.env` | devnet RPC, wallet, program |
| `MIROFISH_URL` | `apps/runner/.env` | `http://localhost:5001` |
| `FIRECRAWL_API_KEY` | `apps/runner/.env` | captures the input articles |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_BUCKET` | `apps/runner/.env` | artifact upload (server-side only) |
| `NEXT_PUBLIC_SOLANA_RPC_URL`, `NEXT_PUBLIC_PROGRAM_ID`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_BUCKET`, `NEXT_PUBLIC_REPO_URL` | `apps/web/.env.local` and Vercel | read-only |

</details>

### Tests

```bash
npm run test:program   # 24 LiteSVM tests: happy path, deadline edges, wrong salt, out-of-order commits,
                       # partial-reveal penalty, reveal window, Pyth owner / verification level / feed / 120 s window / exponent
npm test               # core 15 · runner 25 · web 22
```

---

## ✅ Works today

- Anchor program deployed on devnet with 8 instructions and 24 tests
- Runner CLI: Firecrawl capture, MiroFish runs, sealing, crash-safe resume, Pyth wait, reveal, score, two interview recipes
- Live web app that reads the chain directly, re-hashes the question, the input documents and every report, and checks quotes against sealed logs in the browser
- Public track record per recipe
- A real overnight experiment: 7 runs, 2 recipes, 1 question settled by Pyth

## 🗺 Next three months

- More question types: sports results, elections, weather, each settled by an oracle or a named resolver
- A recipe leaderboard across many questions, so a recipe's Brier record actually means something
- Other simulation engines next to MiroFish, compared on the same questions
- Proof that a log really came from MiroFish (attestation, as proposed in MiroFish [#710](https://github.com/666ghj/MiroFish/issues/710))
- Mainnet deployment

We have no users or waitlist yet, and we are not claiming any.

---

## ⚖ Honest limits

- **It does not make MiroFish more accurate.** It makes cherry-picking, backdating and invented quotes visible, and measures accuracy in public.
- **It does not prove a log came from MiroFish.** A forecaster could fake a log, but it must be sealed before the deadline, so it cannot use the outcome.
- **Interview answers are not sealed one by one.** Only the probability computed from them is committed on-chain; the answers themselves are in the run's files in storage.
- **The simulations were quiet.** With 8 rounds the agents posted only a few actions per run; the probability comes from the interviews, not the posts.
- **Refusals count as NO.** In Recipe A many agents declined to predict and answered NO. We report this as a finding rather than filtering it out after the fact.
- **The recipe names the image by its `:latest` tag**, not a pinned digest.
- **Resolver questions trust the named resolver.** Pyth questions trust only the program's checks.
- **The program is still upgradable** by the deployer wallet. The last deploy (slot 527380119, 28 Nov 22:39 UTC) happened before tonight's question was created (slot 527393109, 23:31 UTC) and the program has not been upgraded since; check with `solana program show 5niLvxKGpe1UiWEeUyRBYCM4TgjJaSU4CBFUmt1ihvap -u devnet`. After the hackathon we will make it immutable.
- **The settlement price is not logged by the program.** `resolve_with_pyth` stores only the outcome; the $70.43 figure comes from the Pyth update the runner submitted. Logging price and publish time is a next step.
- **Many wallets, many forecasts.** Someone could open many single-run forecasts from different wallets and only point to the one that was right. Track records are per recipe today; per forecaster is a next step.
- **Small sample.** One question and seven runs say nothing about MiroFish's accuracy in general.
- **A rehearsal forecast is also on-chain.** Earlier in the night we ran one 3-round test run on a resolver question ("TRIAL: SOL above $130?") to check the pipeline. It is resolved and scored like everything else, so the track-record page shows three recipes. Its 0.000 Brier score means nothing: we resolved that test question ourselves.

---

## 📜 Built during the hackathon, and license

All code in this repository was written during the Dev3pack Global Hackathon (27–29 November 2026). Third-party pieces: MiroFish and OASIS run unmodified in Docker and are not included here; the site's photos come from Wikimedia Commons under CC BY / CC BY-SA (credits in `apps/web/lib/site.ts`, including the wax seal in the header image: Contrafool, CC BY-SA 3.0).

Sealed Swarm is released under the [MIT License](LICENSE).

---

<p align="center">
  <b>Built during the Dev3pack Global Hackathon, 27 to 29 November 2026, at the Çanakkale Build Station.</b><br>
  Nothing in this repository was written before the hackathon.<br><br>
  Ömer Faruk Sarıkaya · Arif Esat Güngör
</p>
