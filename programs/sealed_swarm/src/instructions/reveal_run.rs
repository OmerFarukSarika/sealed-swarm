use anchor_lang::prelude::*;
use solana_sha256_hasher::hashv;

use crate::{
    constants::*,
    error::ErrorCode,
    state::{Forecast, Question, Run},
};

#[derive(Accounts)]
#[instruction(index: u8)]
pub struct RevealRun<'info> {
    pub forecaster: Signer<'info>,
    pub question: Account<'info, Question>,
    #[account(mut, has_one = forecaster @ ErrorCode::Unauthorized, has_one = question)]
    pub forecast: Account<'info, Forecast>,
    #[account(mut, seeds = [RUN_SEED, forecast.key().as_ref(), &[index]], bump = run.bump)]
    pub run: Account<'info, Run>,
}

pub fn handle_reveal_run(ctx: Context<RevealRun>, _index: u8, prob_bps: u16, salt: [u8; 32]) -> Result<()> {
    require!(Clock::get()?.unix_timestamp >= ctx.accounts.question.deadline, ErrorCode::TooEarly);
    require!(prob_bps <= MAX_BPS, ErrorCode::InvalidProbability);
    require!(!ctx.accounts.forecast.scored, ErrorCode::AlreadyScored);
    let run = &mut ctx.accounts.run;
    require!(!run.revealed, ErrorCode::AlreadyRevealed);
    let digest = hashv(&[&prob_bps.to_le_bytes(), &salt]).to_bytes();
    require!(digest == run.commitment, ErrorCode::CommitmentMismatch);

    run.revealed = true;
    run.prob_bps = prob_bps;

    let forecast = &mut ctx.accounts.forecast;
    forecast.revealed += 1;
    forecast.prob_sum_bps += prob_bps as u32;
    forecast.min_bps = forecast.min_bps.min(prob_bps);
    forecast.max_bps = forecast.max_bps.max(prob_bps);
    Ok(())
}
