# Sealed Swarm

**AI swarm forecasts you can audit: pre-registered, sealed before the event, scored after it.**

[MiroFish](https://github.com/666ghj/MiroFish) (87k ⭐) simulates thousands of AI agents to "predict anything". Its own issue tracker shows why nobody can trust its output yet: no forecast has ever been verified, the same input produces different societies, and the report agent fabricates quotes. Anyone can run it 20 times and publish the run they like. Sealed Swarm is the trust layer: a Solana program that pre-registers every MiroFish experiment, seals every run before the deadline, lets anyone check report quotes against the sealed log, and scores the forecast in public. No middleman decides what counts.

| | |
| --- | --- |
| **Program (devnet)** | `5niLvxKGpe1UiWEeUyRBYCM4TgjJaSU4CBFUmt1ihvap` · [explorer](https://explorer.solana.com/address/5niLvxKGpe1UiWEeUyRBYCM4TgjJaSU4CBFUmt1ihvap?cluster=devnet) |
| **Live app** | _Vercel URL_ |
| **Demo video** | _link_ |
| **Example transactions** | _preregister / commit_run / reveal_run / resolve_with_pyth / score_forecast_ |

## The problem, in MiroFish's own words

| MiroFish gap | Evidence | What Sealed Swarm does |
| --- | --- | --- |
| No forecast has ever been checked against reality | [#158](https://github.com/666ghj/MiroFish/issues/158) — "Are there any predictions verified by subsequent events?" → "not yet" | Every forecast is settled (Pyth or a named resolver) and Brier-scored on-chain. Each recipe builds a public track record. |
| Same input, different result | [#751](https://github.com/666ghj/MiroFish/issues/751) — 9.5% vs 60% abstention on identical input; [#759](https://github.com/666ghj/MiroFish/issues/759) — still nondeterministic at temperature 0 | The number of runs N is pre-registered and every run is sealed. The spread between runs is shown as uncertainty. Hiding a run scores the maximum penalty. |
| Reports fabricate quotes | [#529](https://github.com/666ghj/MiroFish/issues/529) — invented users, likes and quotes presented as data | Each run's action log is Merkle-rooted on-chain; every quote is verified in the browser against that root. |
| Seed wording steers the result | [#838](https://github.com/666ghj/MiroFish/issues/838) — 2 agents vs 8 agents from rewording | Seed documents (captured with Firecrawl) are hashed and pre-registered before the first run. |
| No provenance layer | [#710](https://github.com/666ghj/MiroFish/issues/710) — maintainers: "a receipt cannot establish forecast accuracy" | Receipts (Merkle roots, commitments) **plus** scoring, so integrity and accuracy are both on-chain. |

**The key idea:** MiroFish's nondeterminism is a bug for a single report, but a feature for an ensemble. The distribution of N sealed runs *is* the probability, and their disagreement is an honest uncertainty measure that MiroFish never gives.

## How it works

1. `create_question` — question hash and URI, deadline, and how it settles: a Pyth feed and threshold, or a named resolver.
2. `preregister` — seed hash, recipe, and the number of runs N. Only before the deadline.
3. `commit_run` × N — for each MiroFish run: the Merkle root of its action log and `sha256(probability_bps u16 LE ‖ salt)`. Only before the deadline, strictly in order.
4. `reveal_run` × N — after the deadline; the program checks each answer against its commitment.
5. `resolve_with_pyth` — permissionless; reads a fully verified Pyth `PriceUpdateV2` published within 120 seconds after the deadline (short, so nobody can shop for a favourable price). Or `resolve_question` by the named resolver.
6. `score_forecast` — permissionless; Brier score of the mean, `(mean − outcome·10000)² / 10000`. A complete forecast can be scored at once. If fewer than N runs were revealed, scoring waits until the one-hour reveal window closes, then writes 10000 (worst) and increments the recipe's `incomplete` counter. No reveal is accepted after scoring.

Each run's sealed log ends with one extra leaf, `{"kind":"report_sha256","sha256":…}`, so the report cannot be swapped after the commit either.

The probability of one run comes from MiroFish's own interview feature: after the simulation every agent is asked the question and must start its answer with YES or NO. `p = yes / (yes + no)`; abstentions are excluded; no valid vote means 50%.

### Instructions

| Instruction | Signer | Purpose |
| --- | --- | --- |
| `register_recipe(recipe_hash)` | anyone | Creates a recipe track record |
| `create_question(id, question_hash, uri, deadline, resolution)` | creator | Opens a question |
| `preregister(seed_hash, n_runs)` | forecaster | Pre-registers an experiment (1–16 runs) |
| `commit_run(index, log_root, commitment)` | forecaster | Seals one run |
| `reveal_run(index, prob_bps, salt)` | forecaster | Opens one run after the deadline |
| `resolve_question(outcome)` | named resolver | Settles a resolver question |
| `resolve_with_pyth()` | anyone | Settles a Pyth question |
| `score_forecast()` | anyone | Writes the Brier score and updates the recipe |

### Accounts (PDAs)

| Account | Seeds | Holds |
| --- | --- | --- |
| `Recipe` | `["recipe", recipe_hash]` | forecasts, scored, incomplete, Brier sum |
| `Question` | `["question", creator, id_le]` | question hash, URI, deadline, resolution, outcome |
| `Forecast` | `["forecast", question, forecaster]` | recipe, seed hash, N, committed, revealed, sum/min/max, Brier |
| `Run` | `["run", forecast, index]` | log Merkle root, commitment, commit time, revealed probability |

Merkle tree: `leaf = sha256(0x00 ‖ line)`, `node = sha256(0x01 ‖ left ‖ right)`, an unpaired node is promoted. Lines are the canonical (sorted-key) JSON of each MiroFish action, in order.

## Cheating scenarios

| Attempt | Without Sealed Swarm | With Sealed Swarm |
| --- | --- | --- |
| Run 20 times, publish the best | Undetectable | N is public in advance; hidden runs score 1.0 |
| Forecast after the fact | Backdating is trivial | `commit_run` after the deadline is rejected |
| Delete a wrong forecast | Gone | Accounts cannot be deleted; the recipe record keeps it |
| Fabricated quote in the report | Invisible | Not in the sealed log → flagged ✗ |
| Swap the seed after seeing results | Invisible | Seed hash is pre-registered |
| Fake a whole simulation log | — | Possible, but it must be sealed before the deadline, so it cannot use the outcome and only hurts its own record |

## Architecture

```
apps/runner  (operator's machine)          programs/sealed_swarm (Solana devnet)
  Firecrawl → seed.md ─ hash ───────────────▶ preregister
  MiroFish (Docker) × N runs                  commit_run × N
    └ actions.jsonl → Merkle root ──────────▶ reveal_run × N
    └ interviews → probability → commitment   resolve_with_pyth ◀── Pyth PriceUpdateV2
  Supabase Storage ◀── logs, reports          score_forecast
                                │
apps/web (Vercel) ──────────────┴── reads accounts + logs, rebuilds Merkle roots in the browser
packages/core ── commitment, Merkle, Brier: one implementation shared by runner and web
```

- MiroFish runs **unmodified** in Docker (`infra/mirofish`); the runner only calls its HTTP API. MiroFish is AGPL-3.0; this repository does not include or modify its code.
- Only roots and hashes go on-chain; logs and reports live in public storage and are verified against the chain, never trusted.

## Tech stack

Rust + Anchor 1.2 · LiteSVM tests · TypeScript · `@anchor-lang/core` · Next.js 16 · Tailwind · Pyth (`PriceUpdateV2`, parsed without SDK) · Firecrawl · Supabase Storage · MiroFish + OASIS · Qwen-plus via OpenRouter · Zep Cloud

## Run it

```bash
npm install
cp apps/runner/.env.example apps/runner/.env          # fill in
cp apps/web/.env.example apps/web/.env.local           # fill in
cp infra/mirofish/.env.example infra/mirofish/.env     # fill in
docker compose -f infra/mirofish/docker-compose.yml up -d
anchor build && anchor deploy --provider.cluster devnet
npm run sync-idl
npm run runner -- question:create --text "Will SOL/USD be at or above \$70 at 06:30 TRT?" --deadline 2026-11-29T03:30:00Z --pyth SOL/USD --above 70
npm run runner -- forecast:run --question <QUESTION> --urls <url1,url2> --n 5
# after the deadline
npm run runner -- forecast:reveal --forecast <FORECAST>
npm run runner -- question:resolve --question <QUESTION>
npm run runner -- forecast:score --forecast <FORECAST>
npm run dev -w apps/web
```

| Variable | Where | Meaning |
| --- | --- | --- |
| `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL_NAME` | `infra/mirofish/.env` | OpenRouter key, `https://openrouter.ai/api/v1`, `qwen/qwen-plus` |
| `ZEP_API_KEY` | `infra/mirofish/.env` | Zep Cloud (MiroFish memory graph) |
| `SOLANA_RPC_URL`, `RUNNER_KEYPAIR_PATH`, `PROGRAM_ID` | `apps/runner/.env` | devnet RPC, wallet, program |
| `MIROFISH_URL` | `apps/runner/.env` | `http://localhost:5001` |
| `FIRECRAWL_API_KEY` | `apps/runner/.env` | seed capture |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_BUCKET` | `apps/runner/.env` | artifact upload (server-side only) |
| `NEXT_PUBLIC_SOLANA_RPC_URL`, `NEXT_PUBLIC_PROGRAM_ID`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_BUCKET` | `apps/web/.env.local` + Vercel | read-only |

## Tests

```bash
npm run test:program   # 24 LiteSVM tests: happy path, deadline edges, wrong salt, out-of-order, partial-reveal penalty, reveal window, Pyth (owner, verification level, feed, 120 s window, expo range and rescale)
npm test               # core (15), runner (21), web (8)
npm run e2e:local      # full flow on solana-test-validator: honest forecaster Brier 0.16; hidden-run forecaster cannot be scored until the reveal window closes
```

## Security notes and limits

- Sealed Swarm does not make MiroFish more accurate and does not make an LLM deterministic. It makes cherry-picking, backdating and fabricated quotes detectable, and measures accuracy in public.
- It does not prove that a log was produced by MiroFish (hardware attestation, as proposed in #710, could be added). The deadline makes faking pointless: a fabricated log cannot know the outcome.
- `resolve_with_pyth` accepts only fully verified `PriceUpdateV2` accounts owned by the Pyth Receiver, for the question's feed, published within 120 seconds after the deadline. The runner waits for the first sponsored-feed update after the deadline and settles immediately.
- The web app re-hashes the question text, the seed and each report against the hashes sealed on-chain and flags any change.
- Resolver questions trust the named resolver.

## Built at Dev3pack

Everything in this repository was built during the Dev3pack Global Hackathon (27–29 November 2026). Nothing was written before the hackathon. Team: Ömer Faruk Sarıkaya, Arif Esat Güngör (Çanakkale Build Station).
