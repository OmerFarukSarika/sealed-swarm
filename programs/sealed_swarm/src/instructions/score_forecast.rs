use anchor_lang::prelude::*;

use crate::{
    constants::*,
    error::ErrorCode,
    state::{Forecast, ForecastScored, Question, Recipe},
};

/// Permissionless: anyone can score a forecast once its question is resolved.
#[derive(Accounts)]
pub struct ScoreForecast<'info> {
    pub question: Account<'info, Question>,
    #[account(mut, has_one = question, has_one = recipe)]
    pub forecast: Account<'info, Forecast>,
    #[account(mut)]
    pub recipe: Account<'info, Recipe>,
}

/// (mean − outcome·10000)² / 10000; an incomplete reveal scores the worst possible 10000.
pub fn brier_bps(forecast: &Forecast, outcome: bool) -> (u16, bool) {
    if forecast.revealed < forecast.n_runs {
        return (MAX_BPS, false);
    }
    let mean = (forecast.prob_sum_bps / forecast.n_runs as u32) as i64;
    let target = if outcome { MAX_BPS as i64 } else { 0 };
    let diff = mean - target;
    (((diff * diff) / MAX_BPS as i64) as u16, true)
}

pub fn handle_score_forecast(ctx: Context<ScoreForecast>) -> Result<()> {
    let outcome = ctx.accounts.question.outcome.ok_or(ErrorCode::NotResolved)?;
    let forecast = &mut ctx.accounts.forecast;
    require!(!forecast.scored, ErrorCode::AlreadyScored);
    // Nobody can lock in the incomplete-reveal penalty before the forecaster had time to reveal.
    let window_closed = Clock::get()?.unix_timestamp >= ctx.accounts.question.deadline + REVEAL_WINDOW_SECS;
    require!(forecast.revealed == forecast.n_runs || window_closed, ErrorCode::RevealWindowOpen);

    let (brier, complete) = brier_bps(forecast, outcome);
    forecast.scored = true;
    forecast.brier_bps = brier;

    let recipe = &mut ctx.accounts.recipe;
    recipe.scored = recipe.scored.saturating_add(1);
    recipe.brier_sum_bps = recipe.brier_sum_bps.saturating_add(brier as u64);
    if !complete {
        recipe.incomplete = recipe.incomplete.saturating_add(1);
    }
    emit!(ForecastScored { forecast: forecast.key(), brier_bps: brier, complete });
    Ok(())
}
