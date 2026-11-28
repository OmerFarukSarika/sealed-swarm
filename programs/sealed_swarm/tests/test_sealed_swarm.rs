use {
    anchor_lang::{
        prelude::{Clock, Pubkey},
        solana_program::{instruction::Instruction, system_program},
        AccountDeserialize, InstructionData, ToAccountMetas,
    },
    litesvm::LiteSVM,
    solana_sha256_hasher::hashv,
    sealed_swarm::{
        error::ErrorCode,
        state::{Forecast, Question, Recipe, Resolution, Run},
    },
    solana_keypair::Keypair,
    solana_message::{Message, VersionedMessage},
    solana_signer::Signer,
    solana_transaction::versioned::VersionedTransaction,
};

const T0: i64 = 1_800_000_000;
const DEADLINE: i64 = T0 + 3600;

struct Env {
    svm: LiteSVM,
    payer: Keypair,
}

impl Env {
    fn new() -> Self {
        let mut svm = LiteSVM::new();
        let bytes = include_bytes!(concat!(env!("CARGO_TARGET_TMPDIR"), "/../deploy/sealed_swarm.so"));
        svm.add_program(sealed_swarm::id(), bytes).unwrap();
        let payer = Keypair::new();
        svm.airdrop(&payer.pubkey(), 10_000_000_000).unwrap();
        let mut env = Env { svm, payer };
        env.warp(T0);
        env
    }

    fn warp(&mut self, unix_timestamp: i64) {
        let mut clock = self.svm.get_sysvar::<Clock>();
        clock.unix_timestamp = unix_timestamp;
        self.svm.set_sysvar::<Clock>(&clock);
    }

    fn send(&mut self, ix: Instruction, signers: &[&Keypair]) -> Result<(), String> {
        self.svm.expire_blockhash();
        let blockhash = self.svm.latest_blockhash();
        let msg = Message::new_with_blockhash(&[ix], Some(&signers[0].pubkey()), &blockhash);
        let tx = VersionedTransaction::try_new(VersionedMessage::Legacy(msg), signers).unwrap();
        self.svm.send_transaction(tx).map(|_| ()).map_err(|e| format!("{:?}", e.err))
    }

    fn fetch<T: AccountDeserialize>(&self, address: &Pubkey) -> T {
        let account = self.svm.get_account(address).unwrap();
        let mut data: &[u8] = &account.data;
        T::try_deserialize(&mut data).unwrap()
    }
}

fn custom(code: ErrorCode) -> String {
    format!("Custom({})", u32::from(code))
}

fn recipe_pda(hash: [u8; 32]) -> Pubkey {
    Pubkey::find_program_address(&[b"recipe", &hash], &sealed_swarm::id()).0
}
fn question_pda(creator: &Pubkey, id: u64) -> Pubkey {
    Pubkey::find_program_address(&[b"question", creator.as_ref(), &id.to_le_bytes()], &sealed_swarm::id()).0
}
fn forecast_pda(question: &Pubkey, forecaster: &Pubkey) -> Pubkey {
    Pubkey::find_program_address(&[b"forecast", question.as_ref(), forecaster.as_ref()], &sealed_swarm::id()).0
}
fn run_pda(forecast: &Pubkey, index: u8) -> Pubkey {
    Pubkey::find_program_address(&[b"run", forecast.as_ref(), &[index]], &sealed_swarm::id()).0
}

fn commitment(prob: u16, salt: &[u8; 32]) -> [u8; 32] {
    hashv(&[&prob.to_le_bytes(), salt]).to_bytes()
}

fn salt(i: u8) -> [u8; 32] {
    [i + 1; 32]
}

const RECIPE: [u8; 32] = [9; 32];

fn register_recipe(env: &mut Env) {
    let payer = env.payer.insecure_clone();
    let ix = Instruction::new_with_bytes(
        sealed_swarm::id(),
        &sealed_swarm::instruction::RegisterRecipe { recipe_hash: RECIPE }.data(),
        sealed_swarm::accounts::RegisterRecipe {
            payer: payer.pubkey(),
            recipe: recipe_pda(RECIPE),
            system_program: system_program::ID,
        }
        .to_account_metas(None),
    );
    env.send(ix, &[&payer]).unwrap();
}

fn create_question(env: &mut Env, id: u64, resolver: Pubkey) -> Pubkey {
    let payer = env.payer.insecure_clone();
    let question = question_pda(&payer.pubkey(), id);
    let ix = Instruction::new_with_bytes(
        sealed_swarm::id(),
        &sealed_swarm::instruction::CreateQuestion {
            id,
            question_hash: [1; 32],
            uri: "https://example.com/q".to_string(),
            deadline: DEADLINE,
            resolution: Resolution::Resolver { resolver },
        }
        .data(),
        sealed_swarm::accounts::CreateQuestion {
            creator: payer.pubkey(),
            question,
            system_program: system_program::ID,
        }
        .to_account_metas(None),
    );
    env.send(ix, &[&payer]).unwrap();
    question
}

fn preregister(env: &mut Env, question: Pubkey, forecaster: &Keypair, n_runs: u8) -> Result<Pubkey, String> {
    let forecast = forecast_pda(&question, &forecaster.pubkey());
    let ix = Instruction::new_with_bytes(
        sealed_swarm::id(),
        &sealed_swarm::instruction::Preregister { seed_hash: [2; 32], n_runs }.data(),
        sealed_swarm::accounts::Preregister {
            forecaster: forecaster.pubkey(),
            question,
            recipe: recipe_pda(RECIPE),
            forecast,
            system_program: system_program::ID,
        }
        .to_account_metas(None),
    );
    env.send(ix, &[forecaster]).map(|_| forecast)
}

fn commit_run(env: &mut Env, question: Pubkey, forecast: Pubkey, forecaster: &Keypair, index: u8, prob: u16) -> Result<(), String> {
    let ix = Instruction::new_with_bytes(
        sealed_swarm::id(),
        &sealed_swarm::instruction::CommitRun {
            index,
            log_root: [index; 32],
            commitment: commitment(prob, &salt(index)),
        }
        .data(),
        sealed_swarm::accounts::CommitRun {
            forecaster: forecaster.pubkey(),
            question,
            forecast,
            run: run_pda(&forecast, index),
            system_program: system_program::ID,
        }
        .to_account_metas(None),
    );
    env.send(ix, &[forecaster])
}

fn reveal_run(env: &mut Env, question: Pubkey, forecast: Pubkey, forecaster: &Keypair, index: u8, prob: u16, salt_bytes: [u8; 32]) -> Result<(), String> {
    let ix = Instruction::new_with_bytes(
        sealed_swarm::id(),
        &sealed_swarm::instruction::RevealRun { index, prob_bps: prob, salt: salt_bytes }.data(),
        sealed_swarm::accounts::RevealRun {
            forecaster: forecaster.pubkey(),
            question,
            forecast,
            run: run_pda(&forecast, index),
        }
        .to_account_metas(None),
    );
    env.send(ix, &[forecaster])
}

fn resolve(env: &mut Env, question: Pubkey, resolver: &Keypair, outcome: bool) -> Result<(), String> {
    let ix = Instruction::new_with_bytes(
        sealed_swarm::id(),
        &sealed_swarm::instruction::ResolveQuestion { outcome }.data(),
        sealed_swarm::accounts::ResolveQuestion { resolver: resolver.pubkey(), question }.to_account_metas(None),
    );
    env.send(ix, &[resolver])
}

fn score(env: &mut Env, question: Pubkey, forecast: Pubkey) -> Result<(), String> {
    let payer = env.payer.insecure_clone();
    let ix = Instruction::new_with_bytes(
        sealed_swarm::id(),
        &sealed_swarm::instruction::ScoreForecast {}.data(),
        sealed_swarm::accounts::ScoreForecast { question, forecast, recipe: recipe_pda(RECIPE) }.to_account_metas(None),
    );
    env.send(ix, &[&payer])
}

fn setup(n_runs: u8) -> (Env, Pubkey, Pubkey, Keypair) {
    let mut env = Env::new();
    register_recipe(&mut env);
    let resolver = env.payer.pubkey();
    let question = create_question(&mut env, 1, resolver);
    let forecaster = Keypair::new();
    env.svm.airdrop(&forecaster.pubkey(), 5_000_000_000).unwrap();
    let forecast = preregister(&mut env, question, &forecaster, n_runs).unwrap();
    (env, question, forecast, forecaster)
}

#[test]
fn happy_path_scores_mean_probability() {
    let (mut env, question, forecast, f) = setup(3);
    for (i, p) in [6000u16, 7000, 5000].iter().enumerate() {
        commit_run(&mut env, question, forecast, &f, i as u8, *p).unwrap();
    }
    env.warp(DEADLINE);
    for (i, p) in [6000u16, 7000, 5000].iter().enumerate() {
        reveal_run(&mut env, question, forecast, &f, i as u8, *p, salt(i as u8)).unwrap();
    }
    let payer = env.payer.insecure_clone();
    resolve(&mut env, question, &payer, true).unwrap();
    score(&mut env, question, forecast).unwrap();

    let fc: Forecast = env.fetch(&forecast);
    assert_eq!(fc.brier_bps, 1600);
    assert_eq!(fc.min_bps, 5000);
    assert_eq!(fc.max_bps, 7000);
    assert!(fc.scored);
    let recipe: Recipe = env.fetch(&recipe_pda(RECIPE));
    assert_eq!(recipe.forecasts, 1);
    assert_eq!(recipe.scored, 1);
    assert_eq!(recipe.brier_sum_bps, 1600);
    assert_eq!(recipe.incomplete, 0);
    let q: Question = env.fetch(&question);
    assert_eq!(q.outcome, Some(true));
    let run: Run = env.fetch(&run_pda(&forecast, 1));
    assert!(run.revealed);
    assert_eq!(run.prob_bps, 7000);
    assert_eq!(run.log_root, [1; 32]);
}

#[test]
fn commit_after_deadline_rejected() {
    let (mut env, question, forecast, f) = setup(1);
    env.warp(DEADLINE);
    let err = commit_run(&mut env, question, forecast, &f, 0, 5000).unwrap_err();
    assert!(err.contains(&custom(ErrorCode::DeadlinePassed)), "{err}");
}

#[test]
fn preregister_after_deadline_rejected() {
    let mut env = Env::new();
    register_recipe(&mut env);
    let resolver = env.payer.pubkey();
    let question = create_question(&mut env, 7, resolver);
    env.warp(DEADLINE + 1);
    let f = Keypair::new();
    env.svm.airdrop(&f.pubkey(), 1_000_000_000).unwrap();
    let err = preregister(&mut env, question, &f, 3).unwrap_err();
    assert!(err.contains(&custom(ErrorCode::DeadlinePassed)), "{err}");
}

#[test]
fn invalid_run_count_rejected() {
    let mut env = Env::new();
    register_recipe(&mut env);
    let resolver = env.payer.pubkey();
    let question = create_question(&mut env, 8, resolver);
    let f = Keypair::new();
    env.svm.airdrop(&f.pubkey(), 1_000_000_000).unwrap();
    let err = preregister(&mut env, question, &f, 17).unwrap_err();
    assert!(err.contains(&custom(ErrorCode::InvalidRunCount)), "{err}");
}

#[test]
fn reveal_before_deadline_rejected() {
    let (mut env, question, forecast, f) = setup(1);
    commit_run(&mut env, question, forecast, &f, 0, 5000).unwrap();
    env.warp(DEADLINE - 1);
    let err = reveal_run(&mut env, question, forecast, &f, 0, 5000, salt(0)).unwrap_err();
    assert!(err.contains(&custom(ErrorCode::TooEarly)), "{err}");
}

#[test]
fn wrong_salt_rejected() {
    let (mut env, question, forecast, f) = setup(1);
    commit_run(&mut env, question, forecast, &f, 0, 5000).unwrap();
    env.warp(DEADLINE);
    let err = reveal_run(&mut env, question, forecast, &f, 0, 5000, [42; 32]).unwrap_err();
    assert!(err.contains(&custom(ErrorCode::CommitmentMismatch)), "{err}");
}

#[test]
fn double_reveal_rejected() {
    let (mut env, question, forecast, f) = setup(1);
    commit_run(&mut env, question, forecast, &f, 0, 5000).unwrap();
    env.warp(DEADLINE);
    reveal_run(&mut env, question, forecast, &f, 0, 5000, salt(0)).unwrap();
    let err = reveal_run(&mut env, question, forecast, &f, 0, 5000, salt(0)).unwrap_err();
    assert!(err.contains(&custom(ErrorCode::AlreadyRevealed)), "{err}");
}

#[test]
fn out_of_order_commit_rejected() {
    let (mut env, question, forecast, f) = setup(3);
    let err = commit_run(&mut env, question, forecast, &f, 1, 5000).unwrap_err();
    assert!(err.contains(&custom(ErrorCode::RunOutOfOrder)), "{err}");
}

#[test]
fn partial_reveal_punished_and_not_rescored() {
    let (mut env, question, forecast, f) = setup(5);
    for i in 0..5u8 {
        commit_run(&mut env, question, forecast, &f, i, 9000).unwrap();
    }
    env.warp(DEADLINE + 3600);
    for i in 0..3u8 {
        reveal_run(&mut env, question, forecast, &f, i, 9000, salt(i)).unwrap();
    }
    let payer = env.payer.insecure_clone();
    resolve(&mut env, question, &payer, true).unwrap();
    score(&mut env, question, forecast).unwrap();
    let fc: Forecast = env.fetch(&forecast);
    assert_eq!(fc.brier_bps, 10000);
    let recipe: Recipe = env.fetch(&recipe_pda(RECIPE));
    assert_eq!(recipe.incomplete, 1);
    let err = score(&mut env, question, forecast).unwrap_err();
    assert!(err.contains(&custom(ErrorCode::AlreadyScored)), "{err}");
}

#[test]
fn score_before_resolution_rejected() {
    let (mut env, question, forecast, _f) = setup(1);
    env.warp(DEADLINE);
    let err = score(&mut env, question, forecast).unwrap_err();
    assert!(err.contains(&custom(ErrorCode::NotResolved)), "{err}");
}

#[test]
fn non_resolver_cannot_resolve() {
    let (mut env, question, _forecast, f) = setup(1);
    env.warp(DEADLINE);
    let err = resolve(&mut env, question, &f, true).unwrap_err();
    assert!(err.contains(&custom(ErrorCode::Unauthorized)), "{err}");
}

#[test]
fn resolve_before_deadline_rejected() {
    let (mut env, question, _forecast, _f) = setup(1);
    let payer = env.payer.insecure_clone();
    let err = resolve(&mut env, question, &payer, true).unwrap_err();
    assert!(err.contains(&custom(ErrorCode::TooEarly)), "{err}");
}

// ---------- Pyth resolution ----------

const PYTH_RECEIVER: &str = "rec5EKMGg6MxZYaMdyBfgwp4d5rB9T1VQH5pJv5LtFJ";
const SOL_FEED: [u8; 32] = [0xef; 32];

fn price_update_data(feed_id: [u8; 32], price: i64, expo: i32, publish_time: i64, full: bool) -> Vec<u8> {
    let disc = &solana_sha256_hasher::hash(b"account:PriceUpdateV2").to_bytes()[..8];
    let mut d = Vec::new();
    d.extend_from_slice(disc);
    d.extend_from_slice(&[7u8; 32]); // write_authority
    if full {
        d.push(1); // VerificationLevel::Full
    } else {
        d.push(0); // VerificationLevel::Partial
        d.push(3); // num_signatures
    }
    d.extend_from_slice(&feed_id);
    d.extend_from_slice(&price.to_le_bytes());
    d.extend_from_slice(&1_000u64.to_le_bytes()); // conf
    d.extend_from_slice(&expo.to_le_bytes());
    d.extend_from_slice(&publish_time.to_le_bytes());
    d.extend_from_slice(&(publish_time - 1).to_le_bytes()); // prev_publish_time
    d.extend_from_slice(&price.to_le_bytes()); // ema_price
    d.extend_from_slice(&1_000u64.to_le_bytes()); // ema_conf
    d.extend_from_slice(&42u64.to_le_bytes()); // posted_slot
    d
}

fn set_price_account(env: &mut Env, data: Vec<u8>, owner: Pubkey) -> Pubkey {
    let address = Pubkey::new_unique();
    env.svm
        .set_account(
            address,
            solana_account::Account { lamports: 10_000_000, data, owner, executable: false, rent_epoch: 0 },
        )
        .unwrap();
    address
}

fn create_pyth_question(env: &mut Env, id: u64, threshold: i64) -> Pubkey {
    let payer = env.payer.insecure_clone();
    let question = question_pda(&payer.pubkey(), id);
    let ix = Instruction::new_with_bytes(
        sealed_swarm::id(),
        &sealed_swarm::instruction::CreateQuestion {
            id,
            question_hash: [1; 32],
            uri: "https://example.com/sol".to_string(),
            deadline: DEADLINE,
            resolution: Resolution::PythAbove { feed_id: SOL_FEED, threshold, expo: -8 },
        }
        .data(),
        sealed_swarm::accounts::CreateQuestion { creator: payer.pubkey(), question, system_program: system_program::ID }
            .to_account_metas(None),
    );
    env.send(ix, &[&payer]).unwrap();
    question
}

fn resolve_pyth(env: &mut Env, question: Pubkey, price_update: Pubkey) -> Result<(), String> {
    let payer = env.payer.insecure_clone();
    let ix = Instruction::new_with_bytes(
        sealed_swarm::id(),
        &sealed_swarm::instruction::ResolveWithPyth {}.data(),
        sealed_swarm::accounts::ResolveWithPyth { question, price_update }.to_account_metas(None),
    );
    env.send(ix, &[&payer])
}

fn receiver() -> Pubkey {
    PYTH_RECEIVER.parse().unwrap()
}

#[test]
fn pyth_resolves_yes_when_price_at_or_above_threshold() {
    let mut env = Env::new();
    let q = create_pyth_question(&mut env, 50, 200_00000000);
    env.warp(DEADLINE + 30);
    let acc = set_price_account(&mut env, price_update_data(SOL_FEED, 201_50000000, -8, DEADLINE + 5, true), receiver());
    resolve_pyth(&mut env, q, acc).unwrap();
    let question: Question = env.fetch(&q);
    assert_eq!(question.outcome, Some(true));
}

#[test]
fn pyth_resolves_no_below_threshold_and_rescales_expo() {
    let mut env = Env::new();
    let q = create_pyth_question(&mut env, 51, 200_00000000);
    env.warp(DEADLINE + 30);
    // price published with expo -6: 199.99 USD
    let acc = set_price_account(&mut env, price_update_data(SOL_FEED, 199_990000, -6, DEADLINE + 5, true), receiver());
    resolve_pyth(&mut env, q, acc).unwrap();
    let question: Question = env.fetch(&q);
    assert_eq!(question.outcome, Some(false));
}

#[test]
fn pyth_rejects_price_published_before_deadline() {
    let mut env = Env::new();
    let q = create_pyth_question(&mut env, 52, 1);
    env.warp(DEADLINE + 30);
    let acc = set_price_account(&mut env, price_update_data(SOL_FEED, 5, -8, DEADLINE - 1, true), receiver());
    let err = resolve_pyth(&mut env, q, acc).unwrap_err();
    assert!(err.contains(&custom(ErrorCode::StalePrice)), "{err}");
}

#[test]
fn pyth_rejects_price_published_too_late() {
    let mut env = Env::new();
    let q = create_pyth_question(&mut env, 53, 1);
    env.warp(DEADLINE + 7200);
    let acc = set_price_account(&mut env, price_update_data(SOL_FEED, 5, -8, DEADLINE + 121, true), receiver());
    let err = resolve_pyth(&mut env, q, acc).unwrap_err();
    assert!(err.contains(&custom(ErrorCode::StalePrice)), "{err}");
}

#[test]
fn pyth_rejects_wrong_feed() {
    let mut env = Env::new();
    let q = create_pyth_question(&mut env, 54, 1);
    env.warp(DEADLINE + 30);
    let acc = set_price_account(&mut env, price_update_data([1; 32], 5, -8, DEADLINE + 5, true), receiver());
    let err = resolve_pyth(&mut env, q, acc).unwrap_err();
    assert!(err.contains(&custom(ErrorCode::FeedMismatch)), "{err}");
}

#[test]
fn pyth_rejects_account_not_owned_by_receiver() {
    let mut env = Env::new();
    let q = create_pyth_question(&mut env, 55, 1);
    env.warp(DEADLINE + 30);
    let acc = set_price_account(&mut env, price_update_data(SOL_FEED, 5, -8, DEADLINE + 5, true), Pubkey::new_unique());
    let err = resolve_pyth(&mut env, q, acc).unwrap_err();
    assert!(err.contains(&custom(ErrorCode::InvalidPriceAccount)), "{err}");
}

#[test]
fn pyth_rejects_partially_verified_update() {
    let mut env = Env::new();
    let q = create_pyth_question(&mut env, 56, 1);
    env.warp(DEADLINE + 30);
    let acc = set_price_account(&mut env, price_update_data(SOL_FEED, 5, -8, DEADLINE + 5, false), receiver());
    let err = resolve_pyth(&mut env, q, acc).unwrap_err();
    assert!(err.contains(&custom(ErrorCode::InvalidPriceAccount)), "{err}");
}

#[test]
fn pyth_cannot_resolve_resolver_question() {
    let mut env = Env::new();
    let resolver = env.payer.pubkey();
    let q = create_question(&mut env, 57, resolver);
    env.warp(DEADLINE + 30);
    let acc = set_price_account(&mut env, price_update_data(SOL_FEED, 5, -8, DEADLINE + 5, true), receiver());
    let err = resolve_pyth(&mut env, q, acc).unwrap_err();
    assert!(err.contains(&custom(ErrorCode::WrongResolutionKind)), "{err}");
}

// ---------- review fixes ----------

#[test]
fn score_rejected_while_reveal_window_open_and_runs_missing() {
    let (mut env, question, forecast, f) = setup(3);
    for i in 0..3u8 {
        commit_run(&mut env, question, forecast, &f, i, 5000).unwrap();
    }
    env.warp(DEADLINE + 5);
    reveal_run(&mut env, question, forecast, &f, 0, 5000, salt(0)).unwrap();
    let payer = env.payer.insecure_clone();
    resolve(&mut env, question, &payer, true).unwrap();
    let err = score(&mut env, question, forecast).unwrap_err();
    assert!(err.contains(&custom(ErrorCode::RevealWindowOpen)), "{err}");
    env.warp(DEADLINE + 3599);
    let err = score(&mut env, question, forecast).unwrap_err();
    assert!(err.contains(&custom(ErrorCode::RevealWindowOpen)), "{err}");
}

#[test]
fn reveal_after_scoring_rejected() {
    let (mut env, question, forecast, f) = setup(2);
    for i in 0..2u8 {
        commit_run(&mut env, question, forecast, &f, i, 5000).unwrap();
    }
    env.warp(DEADLINE + 3600);
    reveal_run(&mut env, question, forecast, &f, 0, 5000, salt(0)).unwrap();
    let payer = env.payer.insecure_clone();
    resolve(&mut env, question, &payer, false).unwrap();
    score(&mut env, question, forecast).unwrap();
    let err = reveal_run(&mut env, question, forecast, &f, 1, 5000, salt(1)).unwrap_err();
    assert!(err.contains(&custom(ErrorCode::AlreadyScored)), "{err}");
}

#[test]
fn pyth_accepts_price_at_end_of_window() {
    let mut env = Env::new();
    let q = create_pyth_question(&mut env, 60, 1);
    env.warp(DEADLINE + 200);
    let acc = set_price_account(&mut env, price_update_data(SOL_FEED, 5, -8, DEADLINE + 120, true), receiver());
    resolve_pyth(&mut env, q, acc).unwrap();
}

#[test]
fn pyth_question_with_absurd_expo_rejected() {
    let mut env = Env::new();
    let payer = env.payer.insecure_clone();
    let question = question_pda(&payer.pubkey(), 61);
    let ix = Instruction::new_with_bytes(
        sealed_swarm::id(),
        &sealed_swarm::instruction::CreateQuestion {
            id: 61,
            question_hash: [1; 32],
            uri: "u".to_string(),
            deadline: DEADLINE,
            resolution: Resolution::PythAbove { feed_id: SOL_FEED, threshold: 1, expo: -40 },
        }
        .data(),
        sealed_swarm::accounts::CreateQuestion { creator: payer.pubkey(), question, system_program: system_program::ID }
            .to_account_metas(None),
    );
    let err = env.send(ix, &[&payer]).unwrap_err();
    assert!(err.contains(&custom(ErrorCode::InvalidExpo)), "{err}");
}
