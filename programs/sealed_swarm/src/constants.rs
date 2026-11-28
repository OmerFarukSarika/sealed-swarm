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
/// Kept short so a resolver cannot shop for a favourable price inside the window.
pub const PYTH_MAX_DELAY_SECS: i64 = 120;
/// After the deadline, forecasters have this long to reveal before anyone may score an incomplete forecast.
pub const REVEAL_WINDOW_SECS: i64 = 3_600;
/// Allowed range for a Pyth question's price exponent.
pub const MIN_EXPO: i32 = -18;
pub const MAX_EXPO: i32 = 0;
/// Pyth Solana Receiver program (same address on devnet and mainnet).
pub const PYTH_RECEIVER_ID: Pubkey = pubkey!("rec5EKMGg6MxZYaMdyBfgwp4d5rB9T1VQH5pJv5LtFJ");
