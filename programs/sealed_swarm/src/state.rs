use anchor_lang::prelude::*;

use crate::constants::MAX_URI_LEN;

/// A simulation recipe (engine, model, settings). Accumulates a public track record.
#[account]
#[derive(InitSpace)]
pub struct Recipe {
    pub recipe_hash: [u8; 32],
    pub forecasts: u32,
    pub scored: u32,
    pub incomplete: u32,
    pub brier_sum_bps: u64,
    pub bump: u8,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug, InitSpace)]
pub enum Resolution {
    /// A named resolver signs the outcome.
    Resolver { resolver: Pubkey },
    /// outcome = Pyth price (at expo) >= threshold, read after the deadline.
    PythAbove { feed_id: [u8; 32], threshold: i64, expo: i32 },
}

#[account]
#[derive(InitSpace)]
pub struct Question {
    pub creator: Pubkey,
    pub id: u64,
    pub question_hash: [u8; 32],
    #[max_len(MAX_URI_LEN)]
    pub uri: String,
    pub deadline: i64,
    pub resolution: Resolution,
    pub outcome: Option<bool>,
    pub resolved_at: i64,
    pub bump: u8,
}

/// A pre-registered experiment: N sealed runs of one recipe on one seed.
#[account]
#[derive(InitSpace)]
pub struct Forecast {
    pub question: Pubkey,
    pub forecaster: Pubkey,
    pub recipe: Pubkey,
    pub seed_hash: [u8; 32],
    pub n_runs: u8,
    pub committed: u8,
    pub revealed: u8,
    pub prob_sum_bps: u32,
    pub min_bps: u16,
    pub max_bps: u16,
    pub scored: bool,
    pub brier_bps: u16,
    pub created_at: i64,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct Run {
    pub forecast: Pubkey,
    pub index: u8,
    /// Merkle root of the run's simulation log (actions.jsonl).
    pub log_root: [u8; 32],
    /// sha256(prob_bps u16 LE || salt)
    pub commitment: [u8; 32],
    pub committed_at: i64,
    pub revealed: bool,
    pub prob_bps: u16,
    pub bump: u8,
}

#[event]
pub struct RunCommitted {
    pub forecast: Pubkey,
    pub index: u8,
    pub log_root: [u8; 32],
}

#[event]
pub struct ForecastScored {
    pub forecast: Pubkey,
    pub brier_bps: u16,
    pub complete: bool,
}
