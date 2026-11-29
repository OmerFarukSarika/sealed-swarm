import Link from "next/link";
import { explorer, listForecasts, listQuestions, listRuns, PROGRAM_ID, type ForecastView, type QuestionView } from "@/lib/chain";
import { artifactPaths, fetchJson, type Citation, type QuestionDoc, type RunManifest } from "@/lib/artifacts";
import { clock, pickFeatured, pickShowcase, splitAddress, statusWord, utcClock } from "@/lib/landing";
import { CREDITS, REPO_URL } from "@/lib/site";
import { Countdown } from "@/components/Countdown";
import { TryToCheat, type CheatRun } from "@/components/TryToCheat";

export const dynamic = "force-dynamic";

interface Featured {
  text: string;
  deadline: number;
  outcome: boolean | null;
  locked: number;
  meanBps: number | null;
  href: string | null;
}

interface Showcase {
  title: string;
  probs: number[];
  meanBps: number;
  outcome: boolean | null;
  threshold: string;
  runs: CheatRun[];
  quotes: { quote: string; where: string; bad: boolean }[];
  href: string | null;
  lockTx: string | null;
}

interface Row {
  status: string;
  text: string;
  value: string;
  href: string;
}

interface Landing {
  now: number;
  demo: boolean;
  featured: Featured | null;
  showcase: Showcase;
  rows: Row[];
  scored: number;
}

const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const pct = (bps: number) => `${Math.round(bps / 100)}%`;

/** Shown until the first forecast is on-chain, and labelled as an example on the page. */
const DEMO_SHOWCASE: Showcase = {
  title: "a rehearsal forecast",
  probs: [4800, 5500, 6200, 6600, 7900],
  meanBps: 6200,
  outcome: null,
  threshold: "SOL is at or above $70",
  runs: ["23:14", "23:39", "00:05", "00:31", "00:58"].map((t, i) => ({
    probBps: [4800, 5500, 6200, 6600, 7900][i]!,
    note: `locked ${t} Istanbul`,
  })),
  quotes: [
    { quote: "SOL looks strong, but I’m selling half tonight.", where: "in run 3, line 2 of the locked record.", bad: false },
    { quote: "This is the launch of the decade.", where: "It is in no locked record: the AI made this quote up.", bad: true },
  ],
  href: null,
  lockTx: null,
};

function thresholdText(q: QuestionView | undefined, doc: QuestionDoc | null): string {
  if (doc?.resolution.kind === "pyth") return `${doc.resolution.feed.split("/")[0]} is at or above $${doc.resolution.above}`;
  if (q?.resolution.kind === "pyth") return `the price is at or above ${(q.resolution.threshold * 10 ** q.resolution.expo).toLocaleString("en-US")}`;
  return "the answer is yes";
}

async function quotesFor(f: ForecastView, n: number): Promise<Showcase["quotes"]> {
  const all = await Promise.all(
    Array.from({ length: n }, (_, i) => fetchJson<Citation[]>(artifactPaths.run(f.address, i, "citations.json")).then((c) => ({ i, c: c ?? [] }))),
  );
  const found = all.flatMap(({ i, c }) => c.filter((x) => x.lineIndex !== null).map((x) => ({ i, x })))[0];
  const invented = all.flatMap(({ i, c }) => c.filter((x) => x.lineIndex === null).map((x) => ({ i, x })))[0];
  const out: Showcase["quotes"] = [];
  if (found) out.push({ quote: found.x.quote, where: `in run ${found.i + 1}, line ${(found.x.lineIndex ?? 0) + 1} of the locked record.`, bad: false });
  if (invented) out.push({ quote: invented.x.quote, where: `It is in no locked record of run ${invented.i + 1}: the AI made this quote up.`, bad: true });
  return out;
}

async function load(): Promise<Landing> {
  const now = Date.now() / 1000;
  let questions: QuestionView[] = [];
  let forecasts: ForecastView[] = [];
  try {
    [questions, forecasts] = await Promise.all([listQuestions(), listForecasts()]);
  } catch {
    return { now, demo: true, featured: null, showcase: DEMO_SHOWCASE, rows: [], scored: 0 };
  }
  const docs = new Map(await Promise.all(questions.map(async (q) => [q.address, await fetchJson<QuestionDoc>(q.uri)] as const)));

  const fq = pickFeatured(questions, now);
  let featured: Featured | null = null;
  if (fq) {
    const ff = forecasts.filter((f) => f.question === fq.address).sort((a, b) => b.committed - a.committed)[0];
    featured = {
      text: docs.get(fq.address)?.text ?? "An open question",
      deadline: fq.deadline,
      outcome: fq.outcome,
      locked: ff?.committed ?? 0,
      meanBps: ff && ff.revealed === ff.nRuns ? ff.meanBps : null,
      href: `/q/${fq.address}`,
    };
  }

  let showcase = DEMO_SHOWCASE;
  let demo = true;
  const sf = pickShowcase(forecasts);
  if (sf && sf.meanBps !== null) {
    const q = questions.find((x) => x.address === sf.question);
    const doc = q ? (docs.get(q.address) ?? null) : null;
    const [runs, quotes, manifest] = await Promise.all([
      listRuns(sf.address),
      quotesFor(sf, sf.nRuns),
      fetchJson<RunManifest>(artifactPaths.run(sf.address, 0, "manifest.json")),
    ]);
    showcase = {
      title: doc ? `the forecast for “${doc.text}”` : "a forecast",
      probs: runs.map((r) => r.probBps),
      meanBps: sf.meanBps,
      outcome: q?.outcome ?? null,
      threshold: thresholdText(q, doc),
      runs: runs.map((r) => ({ probBps: r.probBps, note: `locked ${clock(r.committedAt)} Istanbul` })),
      quotes,
      href: `/f/${sf.address}`,
      lockTx: manifest?.committedTx ?? null,
    };
    demo = false;
  }

  const rows: Row[] = questions.map((q) => {
    const fs = forecasts.filter((f) => f.question === q.address);
    const scored = fs.filter((f) => f.scored).sort((a, b) => a.brierBps - b.brierBps)[0];
    const runs = fs.reduce((s, f) => s + f.committed, 0);
    return {
      status: statusWord(q, now),
      text: docs.get(q.address)?.text ?? q.address.slice(0, 8),
      value: scored ? (scored.brierBps / 10000).toFixed(3) : `${runs} ${runs === 1 ? "run" : "runs"}`,
      href: `/q/${q.address}`,
    };
  });

  return { now, demo, featured, showcase, rows, scored: forecasts.filter((f) => f.scored).length };
}

function FeaturedLine({ f, now }: { f: Featured; now: number }) {
  if (f.outcome !== null)
    return (
      <span className="c">
        Settled <b>{f.outcome ? "YES" : "NO"}</b>.{f.meanBps !== null && ` The AI’s answers said ${pct(f.meanBps)} chance of yes.`}
      </span>
    );
  if (now >= f.deadline) return <span className="c">The deadline has passed. The answers are being opened and checked.</span>;
  return (
    <span className="c">
      {f.locked > 0 ? `The AI’s ${f.locked} answers stay hidden until ${utcClock(f.deadline)}. They open in ` : `Answers are being locked now. The deadline is ${utcClock(f.deadline)}, in `}
      <Countdown deadline={f.deadline} after="moments" />.
    </span>
  );
}

function featuredPrefix(f: Featured, now: number): string {
  if (f.outcome !== null) return "Settled";
  if (now >= f.deadline) return "Just closed";
  return f.deadline - now < 18 * 3600 ? "Tonight" : "Open now";
}

export default async function Home() {
  const { now, demo, featured, showcase, rows, scored } = await load();
  const s = showcase;
  const spread = Math.round((Math.max(...s.probs) - Math.min(...s.probs)) / 100);
  const [addrA, addrB] = splitAddress(PROGRAM_ID);

  return (
    <div className="landing">
      <main id="top">
        <section className="hero" data-bar="green" aria-labelledby="h1">
          <div className="top" />
          <div className="low" />
          <p className="what">
            <span className="lead">
              An AI that simulates a crowd answers the same question five times. Its answers are locked before the deadline, opened after it,
              and scored in public.
            </span>
            <span className="nomoney">No money, no bets. An open experiment anyone can check.</span>
          </p>
          <div className="headline">
            <div className="half up">
              <h1 className="copy" id="h1">
                <span>
                  Sealed
                  <span className="slot">
                    {/* eslint-disable-next-line @next/next/no-img-element -- decorative crop animated in CSS */}
                    <img src="/assets/wax-seal-a.jpg" alt="a red wax seal" width={1400} height={1050} />
                  </span>
                </span>
                <span>Scored</span>
              </h1>
            </div>
            <div className="half dn" aria-hidden>
              <div className="copy">
                <span>Scored</span>
              </div>
            </div>
          </div>
          <p className="side above">
            <b>Above this line:</b> before the deadline,
            <br />
            every answer is locked.
          </p>
          <p className="side below">
            <b>Below it:</b> after the deadline,
            <br />
            answers are opened and scored.
          </p>
          <p className="tonight">
            {featured ? (
              <>
                <span className="q">
                  {featured.href ? (
                    <Link href={featured.href}>
                      {featuredPrefix(featured, now)}: {lowerFirst(featured.text)}
                    </Link>
                  ) : (
                    `${featuredPrefix(featured, now)}: ${lowerFirst(featured.text)}`
                  )}
                </span>
                <FeaturedLine f={featured} now={now} />
                {featured.href && (
                  <Link className="go" href={featured.href}>
                    See the question and every sealed answer →
                  </Link>
                )}
              </>
            ) : (
              <>
                <span className="q">No question is open right now.</span>
                <span className="c">The next one will appear here with a live countdown to its deadline.</span>
              </>
            )}
          </p>
        </section>

        <section className="chapter ch-gold plain" id="words" data-bar="gold" aria-labelledby="words-h">
          <div className="words">
            <h2 className="big rise" id="words-h">
              In plain words
            </h2>
            <dl className="rise" style={{ "--i": 1 } as React.CSSProperties}>
              <dt>MiroFish</dt>
              <dd>Free, open-source software that simulates a crowd of AI people talking to each other (about 35 in each of our runs), to guess what happens next.</dd>
              <dt>Locked</dt>
              <dd>
                Before the deadline we publish a fingerprint of each answer, mixed with a secret random number so nobody can guess the answer from
                it. After the deadline we reveal both, and anyone can check they match.
              </dd>
              <dt>Solana</dt>
              <dd>A public blockchain: a shared record that nobody, including us, can edit or delete. It is where the locks live.</dd>
              <dt>Pyth</dt>
              <dd>A public price service. At the deadline it supplies the real SOL price, so no person decides who was right.</dd>
              <dt>Score</dt>
              <dd>
                The Brier score: 0 is a perfect forecast, 1 is the worst. Saying 50% every time earns 0.25, so anything lower than that beats a coin
                toss.
              </dd>
            </dl>
          </div>
        </section>

        <section className="intro ch-green" data-bar="green" aria-label="The problem">
          <div className="wrap">
            <div className="pin">
              <p className="rise">
                Run an AI crowd on the same question twenty times and you get twenty answers. Until now, you only saw the one someone chose to show.
              </p>
            </div>
            <div className="photos">
              <figure className="p1 rise">
                <div className="tint" style={{ aspectRatio: "16/10" }}>
                  <video
                    src="/assets/sardines.webm"
                    poster="/assets/sardines-poster.jpg"
                    autoPlay
                    muted
                    loop
                    playsInline
                    aria-label="A school of sardines turning away from a tuna"
                  />
                </div>
                <figcaption>
                  A swarm never moves the same way twice. MiroFish, the AI we test, simulates a crowd of AI people talking, and each run ends
                  differently too.
                </figcaption>
              </figure>
              <figure className="p2 tint rise">
                {/* eslint-disable-next-line @next/next/no-img-element -- tinted with a CSS blend mode */}
                <img src="/assets/fish-reef.jpg" alt="A school of yellow-striped fish over a reef" width={1400} height={1050} loading="lazy" style={{ aspectRatio: "4/5" }} />
              </figure>
            </div>
          </div>
        </section>

        <section className="chapter ch-surface how" id="how" data-bar="surface" aria-labelledby="how-h">
          <h2 id="how-h" className="big rise">
            One forecast, start to finish
          </h2>
          <p className="rise" style={{ marginTop: 24 }}>
            Each bar is as long as its step really takes.
          </p>
          <div className="timeline">
            {[
              [1, "A minute", "The question and the plan are locked in, before anything runs.", "var(--gold-pale)"],
              [120, "About two hours", "The AI runs five times. Each answer is locked the moment it finishes, so nobody, us included, can change it or quietly drop it.", "var(--gold)"],
              [60, "One hour", "After the deadline, every answer is unlocked and checked against its lock.", "var(--gold-deep)"],
              [2, "Two minutes", "The real SOL price settles the question.", "var(--gold-pale)"],
              [1, "Seconds", "The score is written down for good.", "var(--gold)"],
            ].map(([g, h, p, bg], i) => (
              <div key={String(h)} className="col rise" style={{ "--g": g, "--i": i + 1 } as React.CSSProperties}>
                <div className="seg" style={{ background: String(bg) }}>
                  <h3>{h}</h3>
                </div>
                <p>{p}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="chapter ch-gold show" id="forecast" data-bar="gold" aria-labelledby="show-h">
          <div className="stack">
            <h2 id="show-h" className="rise">
              <span>Opened: {pct(s.meanBps)}</span>
              <span>chance of yes</span>
            </h2>
            <figure className="object rise" style={{ "--i": 1 } as React.CSSProperties}>
              <div className="pic">
                {/* eslint-disable-next-line @next/next/no-img-element -- blended with multiply */}
                <img src="/assets/seal-matrix.jpg" alt="A bronze seal matrix from the 14th century" width={1400} height={1134} />
              </div>
              <figcaption>A seal matrix, 14th century. Pressed into wax, it proved a letter was never opened. Sealed Swarm does the same job on Solana.</figcaption>
            </figure>
          </div>
          <div className="facts">
            <div className="text rise">
              <p>
                {demo ? "Example data until the first forecast opens on-chain. " : ""}This is {s.title} after its locks opened. Its {s.probs.length} runs
                answered {s.probs.map((p) => Math.round(p / 100)).join(", ")} percent. Together they say {pct(s.meanBps)} chance of yes. The gap between
                them, {spread} points, shows how unsure the AI crowd really was.
              </p>
              {s.quotes.length > 0 && (
                <>
                  <p>The AI also writes a report with quotes from its simulated people. Every quote is checked, in your browser, against the locked record of what they actually said:</p>
                  <ul className="quotes" data-ui>
                    {s.quotes.map((q) => (
                      <li key={q.quote} className={q.bad ? "bad" : undefined}>
                        <span className="said">“{q.quote}”</span>
                        <span className="where">
                          <b>{q.bad ? "Invented." : "Found"}</b> {q.where}
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {s.href && (
                <p>
                  <Link href={s.href}>Open this forecast and check every answer yourself →</Link>
                </p>
              )}
            </div>
            <div className="live rise" style={{ "--i": 1 } as React.CSSProperties}>
              <TryToCheat runs={s.runs} outcome={s.outcome} threshold={s.threshold} />
            </div>
          </div>
        </section>

        <section className="chapter ch-wax" id="cheats" data-bar="wax" aria-labelledby="cheat-h">
          <h2 id="cheat-h" className="big rise">
            Every way to cheat, caught
          </h2>
          <ul className="cheats">
            {[
              ["Run it twenty times, show the best one.", "The number of runs is locked before the first one starts."],
              ["Make the forecast after it happened.", "Nothing is accepted after the deadline."],
              ["Delete the forecast that turned out wrong.", "The record cannot be deleted, by anyone."],
              ["Quote an AI person who never said it.", "Every quote is checked against the locked record."],
              ["Swap the news it read, after seeing the result.", "The news it read is locked before the first run."],
              ["Hide the answers that missed.", "A hidden answer earns the worst score, 1."],
            ].map(([t, c], i) => (
              <li key={t} className="rise" style={{ "--i": i % 2 } as React.CSSProperties}>
                <span className="try">{t}</span>
                <span className="caught">
                  <b>Caught.</b> {c}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="chapter ch-surface check" id="check" data-bar="surface" aria-labelledby="check-h">
          <h2 id="check-h" className="big rise">
            Don’t trust us. Check it.
          </h2>
          <div className="pair">
            <ol className="steps">
              <li className="rise">
                <span className="t">Every lock is a public Solana record.</span>
                <span>
                  Open any of them on the Solana Explorer and see the time it was written, before the deadline.{" "}
                  {s.lockTx ? (
                    <a href={explorer("tx", s.lockTx)}>See one lock on Solana Explorer</a>
                  ) : (
                    <a href={explorer("address", PROGRAM_ID)}>See the program on Solana Explorer</a>
                  )}
                </span>
              </li>
              <li className="rise" style={{ "--i": 1 } as React.CSSProperties}>
                <span className="t">Your browser does the checking.</span>
                <span>
                  When you open a forecast, this page fetches the AI’s record and report and re-computes their fingerprints itself. If one word
                  changed, it turns red.
                </span>
              </li>
              <li className="rise" style={{ "--i": 2 } as React.CSSProperties}>
                <span className="t">The code is open.</span>
                <span>
                  The Solana program, the runner and this website are on GitHub, with tests anyone can run. <a href={REPO_URL}>Read the code on GitHub</a>
                </span>
              </li>
              <li className="rise" style={{ "--i": 3 } as React.CSSProperties}>
                <span className="t">Run your own question.</span>
                <span>
                  Start MiroFish with Docker, then one command locks your question, runs the AI and seals every answer:{" "}
                  <code>npm run runner -- forecast:run</code>. The setup guide is in the repository.
                </span>
              </li>
            </ol>
            <div className="who rise" style={{ "--i": 3 } as React.CSSProperties}>
              <p>Built in 48 hours by Ömer and Arif at the Dev3pack hackathon, Çanakkale, November 2026.</p>
              <p>It runs on Solana devnet, the public test network, so nothing here costs or pays real money.</p>
              <p>
                One honest limit: we run the AI ourselves. The chain proves when every answer was locked and that none was changed or hidden; it
                cannot prove how the AI produced them.
              </p>
            </div>
          </div>
        </section>

        <section className="chapter ch-green register" id="register" data-bar="green" aria-labelledby="reg-h">
          <h2 id="reg-h" className="big rise">
            <span className="l1">Every forecast,</span>locked or scored
          </h2>
          <p className="sofar rise" style={{ "--i": 1 } as React.CSSProperties}>
            {rows.length === 0
              ? "Nothing is on-chain yet. The first question will appear here the moment it is locked."
              : `So far: ${rows.length} ${rows.length === 1 ? "question" : "questions"}, ${scored} ${scored === 1 ? "forecast" : "forecasts"} scored. Every new forecast is added to this record, and none can be removed.`}
          </p>
          <div className="reg">
            <figure className="tint rise">
              {/* eslint-disable-next-line @next/next/no-img-element -- tinted with a CSS blend mode */}
              <img src="/assets/wax-seal-elizabeth.jpg" alt="A wax seal of Elizabeth I hanging from a parchment charter" width={1050} height={1400} loading="lazy" />
            </figure>
            <span className="name">Forecasts</span>
            <ol>
              {rows.map((r, i) => (
                <li key={r.href} className="rise" style={{ "--i": i } as React.CSSProperties}>
                  <Link href={r.href}>
                    <span className="st">{r.status}</span>
                    <span className="q">{r.text}</span>
                    <span className="val">{r.value} →</span>
                  </Link>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </main>

      <footer className="ch-gold foot" data-bar="gold">
        <div className="top">
          <p>Sealed Swarm locks AI forecasts on Solana and scores them in public.</p>
          <p>Forecasts by MiroFish, run unmodified. Prices by Pyth. Built by Ömer and Arif.</p>
          <a className="up" href="#top">
            Back to top
          </a>
        </div>
        <a className="addr" href={explorer("address", PROGRAM_ID)}>
          {addrA}
          <br />
          {addrB}
        </a>
        <p className="addr-note">The program’s address on Solana devnet, the test network. Every lock on this page lives there, and anyone can check it.</p>
        <div className="meta">
          <span>
            <a href="#how">How it works</a> · <a href="#check">Check it yourself</a> · <Link href="/recipes">Track records</Link> · <a href={REPO_URL}>GitHub</a> ·{" "}
            <a href="https://github.com/666ghj/MiroFish">MiroFish</a>
          </span>
          <span>{CREDITS}</span>
          <span className="r">Dev3pack, Çanakkale, 2026</span>
        </div>
      </footer>
    </div>
  );
}
