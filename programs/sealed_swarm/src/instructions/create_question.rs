use anchor_lang::prelude::*;

use crate::{
    constants::*,
    error::ErrorCode,
    state::{Question, Resolution},
};

#[derive(Accounts)]
#[instruction(id: u64)]
pub struct CreateQuestion<'info> {
    #[account(mut)]
    pub creator: Signer<'info>,
    #[account(
        init,
        payer = creator,
        space = 8 + Question::INIT_SPACE,
        seeds = [QUESTION_SEED, creator.key().as_ref(), id.to_le_bytes().as_ref()],
        bump
    )]
    pub question: Account<'info, Question>,
    pub system_program: Program<'info, System>,
}

pub fn handle_create_question(
    ctx: Context<CreateQuestion>,
    id: u64,
    question_hash: [u8; 32],
    uri: String,
    deadline: i64,
    resolution: Resolution,
) -> Result<()> {
    require!(uri.len() <= MAX_URI_LEN, ErrorCode::UriTooLong);
    require!(deadline > Clock::get()?.unix_timestamp, ErrorCode::DeadlineInPast);
    if let Resolution::PythAbove { expo, .. } = resolution {
        require!((MIN_EXPO..=MAX_EXPO).contains(&expo), ErrorCode::InvalidExpo);
    }
    let question = &mut ctx.accounts.question;
    question.creator = ctx.accounts.creator.key();
    question.id = id;
    question.question_hash = question_hash;
    question.uri = uri;
    question.deadline = deadline;
    question.resolution = resolution;
    question.outcome = None;
    question.resolved_at = 0;
    question.bump = ctx.bumps.question;
    Ok(())
}
