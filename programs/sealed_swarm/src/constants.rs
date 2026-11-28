use anchor_lang::prelude::*;

pub const RECIPE_SEED: &[u8] = b"recipe";
pub const QUESTION_SEED: &[u8] = b"question";
pub const FORECAST_SEED: &[u8] = b"forecast";
pub const RUN_SEED: &[u8] = b"run";

/// Probabilities are basis points: 0..=10000.
pub const MAX_BPS: u16 = 10_000;
pub const MAX_RUNS: u8 = 16;
pub const MAX_URI_LEN: usize = 200;
/// A Pyth price used for resolution must be published within this window after the deadline.
pub const PYTH_MAX_DELAY_SECS: i64 = 3_600;
/// Pyth Solana Receiver program (same address on devnet and mainnet).
pub const PYTH_RECEIVER_ID: Pubkey = pubkey!("rec5EKMGg6MxZYaMdyBfgwp4d5rB9T1VQH5pJv5LtFJ");
