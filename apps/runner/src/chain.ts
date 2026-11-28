import { readFileSync } from 'node:fs';
import { AnchorProvider, Program, type Wallet } from '@anchor-lang/core';
import BN from 'bn.js';
import { Connection, Keypair, PublicKey, Transaction, VersionedTransaction } from '@solana/web3.js';
import { IDL, type SealedSwarm } from '@sealed-swarm/core';

export type Resolution =
  | { kind: 'resolver'; resolver: PublicKey }
  | { kind: 'pyth'; feedIdHex: string; threshold: bigint; expo: number };

const enc = (s: string) => Buffer.from(s);
const u64le = (n: bigint) => {
  const b = Buffer.alloc(8);
  b.writeBigUInt64LE(n);
  return b;
};
const bytes = (u: Uint8Array): number[] => Array.from(u);

/** Anchor's NodeWallet is a CJS default export that Node ESM cannot import by name, so we use our own. */
class KeypairWallet implements Wallet {
  constructor(readonly payer: Keypair) {}
  get publicKey(): PublicKey {
    return this.payer.publicKey;
  }
  async signTransaction<T extends Transaction | VersionedTransaction>(tx: T): Promise<T> {
    if (tx instanceof VersionedTransaction) tx.sign([this.payer]);
    else tx.partialSign(this.payer);
    return tx;
  }
  async signAllTransactions<T extends Transaction | VersionedTransaction>(txs: T[]): Promise<T[]> {
    return Promise.all(txs.map((t) => this.signTransaction(t)));
  }
}

export class Chain {
  readonly program: Program<SealedSwarm>;
  readonly wallet: Keypair;

  constructor(rpcUrl: string, keypairPath: string) {
    this.wallet = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(keypairPath, 'utf8')) as number[]));
    const provider = new AnchorProvider(new Connection(rpcUrl, 'confirmed'), new KeypairWallet(this.wallet), {
      commitment: 'confirmed',
    });
    this.program = new Program<SealedSwarm>(IDL, provider);
  }

  private pda(seeds: Buffer[]): PublicKey {
    return PublicKey.findProgramAddressSync(seeds, this.program.programId)[0];
  }
  recipePda(hash: Uint8Array) {
    return this.pda([enc('recipe'), Buffer.from(hash)]);
  }
  questionPda(creator: PublicKey, id: bigint) {
    return this.pda([enc('question'), creator.toBuffer(), u64le(id)]);
  }
  forecastPda(question: PublicKey, forecaster: PublicKey) {
    return this.pda([enc('forecast'), question.toBuffer(), forecaster.toBuffer()]);
  }
  runPda(forecast: PublicKey, index: number) {
    return this.pda([enc('run'), forecast.toBuffer(), Buffer.from([index])]);
  }

  async exists(address: PublicKey): Promise<boolean> {
    return (await this.program.provider.connection.getAccountInfo(address)) !== null;
  }

  async ensureRecipe(hash: Uint8Array): Promise<PublicKey> {
    const recipe = this.recipePda(hash);
    if (!(await this.exists(recipe))) {
      await this.program.methods
        .registerRecipe(bytes(hash))
        .accountsPartial({ payer: this.wallet.publicKey, recipe })
        .rpc();
    }
    return recipe;
  }

  async createQuestion(id: bigint, questionHash: Uint8Array, uri: string, deadline: number, r: Resolution): Promise<string> {
    const resolution =
      r.kind === 'resolver'
        ? { resolver: { resolver: r.resolver } }
        : { pythAbove: { feedId: bytes(Buffer.from(r.feedIdHex, 'hex')), threshold: new BN(r.threshold.toString()), expo: r.expo } };
    return this.program.methods
      .createQuestion(new BN(id.toString()), bytes(questionHash), uri, new BN(deadline), resolution)
      .accountsPartial({ creator: this.wallet.publicKey, question: this.questionPda(this.wallet.publicKey, id) })
      .rpc();
  }

  async preregister(question: PublicKey, recipe: PublicKey, seedHash: Uint8Array, nRuns: number): Promise<string> {
    return this.program.methods
      .preregister(bytes(seedHash), nRuns)
      .accountsPartial({
        forecaster: this.wallet.publicKey,
        question,
        recipe,
        forecast: this.forecastPda(question, this.wallet.publicKey),
      })
      .rpc();
  }

  async commitRun(question: PublicKey, forecast: PublicKey, index: number, logRoot: Uint8Array, commitment: Uint8Array) {
    return this.program.methods
      .commitRun(index, bytes(logRoot), bytes(commitment))
      .accountsPartial({ forecaster: this.wallet.publicKey, question, forecast, run: this.runPda(forecast, index) })
      .rpc();
  }

  async revealRun(question: PublicKey, forecast: PublicKey, index: number, probBps: number, salt: Uint8Array) {
    return this.program.methods
      .revealRun(index, probBps, bytes(salt))
      .accountsPartial({ forecaster: this.wallet.publicKey, question, forecast, run: this.runPda(forecast, index) })
      .rpc();
  }

  async resolve(question: PublicKey, outcome: boolean) {
    return this.program.methods
      .resolveQuestion(outcome)
      .accountsPartial({ resolver: this.wallet.publicKey, question })
      .rpc();
  }

  async resolveWithPyth(question: PublicKey, priceUpdate: PublicKey) {
    return this.program.methods.resolveWithPyth().accountsPartial({ question, priceUpdate }).rpc();
  }

  async score(question: PublicKey, forecast: PublicKey) {
    const f = await this.program.account.forecast.fetch(forecast);
    return this.program.methods.scoreForecast().accountsPartial({ question, forecast, recipe: f.recipe }).rpc();
  }
}
