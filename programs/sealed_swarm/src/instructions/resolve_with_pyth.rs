use anchor_lang::prelude::*;
use solana_sha256_hasher::hash;

use crate::{
    constants::*,
    error::ErrorCode,
    state::{Question, Resolution},
};

/// Permissionless: the outcome comes from a Pyth price update posted after the deadline.
#[derive(Accounts)]
pub struct ResolveWithPyth<'info> {
    #[account(mut)]
    pub question: Account<'info, Question>,
    /// CHECK: owner, discriminator and verification level are validated in `parse_price_update`.
    pub price_update: UncheckedAccount<'info>,
}

pub struct PythPrice {
    pub feed_id: [u8; 32],
    pub price: i64,
    pub exponent: i32,
    pub publish_time: i64,
}

/// Reads a Pyth `PriceUpdateV2` account without depending on the Pyth SDK.
/// Layout: disc[8] | write_authority[32] | verification_level (Partial{u8}=0,n / Full=1)
///         | feed_id[32] | price i64 | conf u64 | exponent i32 | publish_time i64 | ...
pub fn parse_price_update(owner: &Pubkey, data: &[u8]) -> Result<PythPrice> {
    require_keys_eq!(*owner, PYTH_RECEIVER_ID, ErrorCode::InvalidPriceAccount);
    let disc = &hash(b"account:PriceUpdateV2").to_bytes()[..8];
    require!(data.len() >= 8 + 32 + 1 && &data[..8] == disc, ErrorCode::InvalidPriceAccount);
    // Only fully verified updates (all guardian signatures) are accepted.
    require!(data[40] == 1, ErrorCode::InvalidPriceAccount);
    let m = &data[41..];
    require!(m.len() >= 32 + 8 + 8 + 4 + 8, ErrorCode::InvalidPriceAccount);
    let read_i64 = |o: usize| i64::from_le_bytes(m[o..o + 8].try_into().unwrap());
    Ok(PythPrice {
        feed_id: m[..32].try_into().unwrap(),
        price: read_i64(32),
        exponent: i32::from_le_bytes(m[48..52].try_into().unwrap()),
        publish_time: read_i64(52),
    })
}

/// Expresses `price * 10^from` in units of 10^to.
fn rescale(price: i64, from: i32, to: i32) -> i128 {
    let p = price as i128;
    if from >= to {
        p * 10i128.pow((from - to) as u32)
    } else {
        p / 10i128.pow((to - from) as u32)
    }
}

pub fn handle_resolve_with_pyth(ctx: Context<ResolveWithPyth>) -> Result<()> {
    let question = &mut ctx.accounts.question;
    let (feed_id, threshold, expo) = match question.resolution {
        Resolution::PythAbove { feed_id, threshold, expo } => (feed_id, threshold, expo),
        _ => return err!(ErrorCode::WrongResolutionKind),
    };
    require!(question.outcome.is_none(), ErrorCode::AlreadyResolved);

    let info = ctx.accounts.price_update.to_account_info();
    let data = info.try_borrow_data()?;
    let price = parse_price_update(info.owner, &data)?;
    require!(price.feed_id == feed_id, ErrorCode::FeedMismatch);
    require!(
        price.publish_time >= question.deadline && price.publish_time <= question.deadline + PYTH_MAX_DELAY_SECS,
        ErrorCode::StalePrice
    );

    question.outcome = Some(rescale(price.price, price.exponent, expo) >= threshold as i128);
    question.resolved_at = Clock::get()?.unix_timestamp;
    Ok(())
}
