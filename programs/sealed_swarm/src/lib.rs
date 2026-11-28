pub mod constants;
pub mod error;
pub mod instructions;
pub mod state;

use anchor_lang::prelude::*;

pub use constants::*;
pub use instructions::*;
pub use state::*;

declare_id!("5niLvxKGpe1UiWEeUyRBYCM4TgjJaSU4CBFUmt1ihvap");

#[program]
pub mod sealed_swarm {
    use super::*;

    pub fn register_recipe(ctx: Context<RegisterRecipe>, recipe_hash: [u8; 32]) -> Result<()> {
        instructions::register_recipe::handle_register_recipe(ctx, recipe_hash)
    }

    pub fn create_question(
        ctx: Context<CreateQuestion>,
        id: u64,
        question_hash: [u8; 32],
        uri: String,
        deadline: i64,
        resolution: Resolution,
    ) -> Result<()> {
        instructions::create_question::handle_create_question(ctx, id, question_hash, uri, deadline, resolution)
    }

    pub fn preregister(ctx: Context<Preregister>, seed_hash: [u8; 32], n_runs: u8) -> Result<()> {
        instructions::preregister::handle_preregister(ctx, seed_hash, n_runs)
    }

    pub fn commit_run(ctx: Context<CommitRun>, index: u8, log_root: [u8; 32], commitment: [u8; 32]) -> Result<()> {
        instructions::commit_run::handle_commit_run(ctx, index, log_root, commitment)
    }

    pub fn reveal_run(ctx: Context<RevealRun>, index: u8, prob_bps: u16, salt: [u8; 32]) -> Result<()> {
        instructions::reveal_run::handle_reveal_run(ctx, index, prob_bps, salt)
    }

    pub fn resolve_question(ctx: Context<ResolveQuestion>, outcome: bool) -> Result<()> {
        instructions::resolve_question::handle_resolve_question(ctx, outcome)
    }

    pub fn resolve_with_pyth(ctx: Context<ResolveWithPyth>) -> Result<()> {
        instructions::resolve_with_pyth::handle_resolve_with_pyth(ctx)
    }

    pub fn score_forecast(ctx: Context<ScoreForecast>) -> Result<()> {
        instructions::score_forecast::handle_score_forecast(ctx)
    }
}
