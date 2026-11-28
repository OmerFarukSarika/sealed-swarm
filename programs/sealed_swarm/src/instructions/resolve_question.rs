use anchor_lang::prelude::*;

use crate::{
    error::ErrorCode,
    state::{Question, Resolution},
};

#[derive(Accounts)]
pub struct ResolveQuestion<'info> {
    pub resolver: Signer<'info>,
    #[account(mut)]
    pub question: Account<'info, Question>,
}

pub fn handle_resolve_question(ctx: Context<ResolveQuestion>, outcome: bool) -> Result<()> {
    let question = &mut ctx.accounts.question;
    match question.resolution {
        Resolution::Resolver { resolver } => {
            require_keys_eq!(resolver, ctx.accounts.resolver.key(), ErrorCode::Unauthorized)
        }
        _ => return err!(ErrorCode::WrongResolutionKind),
    }
    let now = Clock::get()?.unix_timestamp;
    require!(now >= question.deadline, ErrorCode::TooEarly);
    require!(question.outcome.is_none(), ErrorCode::AlreadyResolved);
    question.outcome = Some(outcome);
    question.resolved_at = now;
    Ok(())
}
