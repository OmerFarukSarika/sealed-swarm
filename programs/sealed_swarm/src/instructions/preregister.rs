use anchor_lang::prelude::*;

use crate::{
    constants::*,
    error::ErrorCode,
    state::{Forecast, Question, Recipe},
};

#[derive(Accounts)]
pub struct Preregister<'info> {
    #[account(mut)]
    pub forecaster: Signer<'info>,
    pub question: Account<'info, Question>,
    #[account(mut)]
    pub recipe: Account<'info, Recipe>,
    #[account(
        init,
        payer = forecaster,
        space = 8 + Forecast::INIT_SPACE,
        seeds = [FORECAST_SEED, question.key().as_ref(), forecaster.key().as_ref()],
        bump
    )]
    pub forecast: Account<'info, Forecast>,
    pub system_program: Program<'info, System>,
}

pub fn handle_preregister(ctx: Context<Preregister>, seed_hash: [u8; 32], n_runs: u8) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    require!(now < ctx.accounts.question.deadline, ErrorCode::DeadlinePassed);
    require!((1..=MAX_RUNS).contains(&n_runs), ErrorCode::InvalidRunCount);

    let forecast = &mut ctx.accounts.forecast;
    forecast.question = ctx.accounts.question.key();
    forecast.forecaster = ctx.accounts.forecaster.key();
    forecast.recipe = ctx.accounts.recipe.key();
    forecast.seed_hash = seed_hash;
    forecast.n_runs = n_runs;
    forecast.committed = 0;
    forecast.revealed = 0;
    forecast.prob_sum_bps = 0;
    forecast.min_bps = MAX_BPS;
    forecast.max_bps = 0;
    forecast.scored = false;
    forecast.brier_bps = 0;
    forecast.created_at = now;
    forecast.bump = ctx.bumps.forecast;

    ctx.accounts.recipe.forecasts = ctx.accounts.recipe.forecasts.saturating_add(1);
    Ok(())
}
