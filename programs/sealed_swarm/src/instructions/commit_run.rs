use anchor_lang::prelude::*;

use crate::{
    constants::*,
    error::ErrorCode,
    state::{Forecast, Question, Run, RunCommitted},
};

#[derive(Accounts)]
#[instruction(index: u8)]
pub struct CommitRun<'info> {
    #[account(mut)]
    pub forecaster: Signer<'info>,
    pub question: Account<'info, Question>,
    #[account(mut, has_one = forecaster @ ErrorCode::Unauthorized, has_one = question)]
    pub forecast: Account<'info, Forecast>,
    #[account(
        init,
        payer = forecaster,
        space = 8 + Run::INIT_SPACE,
        seeds = [RUN_SEED, forecast.key().as_ref(), &[index]],
        bump
    )]
    pub run: Account<'info, Run>,
    pub system_program: Program<'info, System>,
}

pub fn handle_commit_run(ctx: Context<CommitRun>, index: u8, log_root: [u8; 32], commitment: [u8; 32]) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    require!(now < ctx.accounts.question.deadline, ErrorCode::DeadlinePassed);
    let forecast = &mut ctx.accounts.forecast;
    require!(index < forecast.n_runs, ErrorCode::RunIndexOutOfRange);
    require!(index == forecast.committed, ErrorCode::RunOutOfOrder);

    let run = &mut ctx.accounts.run;
    run.forecast = forecast.key();
    run.index = index;
    run.log_root = log_root;
    run.commitment = commitment;
    run.committed_at = now;
    run.revealed = false;
    run.prob_bps = 0;
    run.bump = ctx.bumps.run;

    forecast.committed += 1;
    emit!(RunCommitted { forecast: forecast.key(), index, log_root });
    Ok(())
}
