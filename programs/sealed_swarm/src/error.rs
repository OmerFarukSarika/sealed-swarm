use anchor_lang::prelude::*;

#[error_code]
pub enum ErrorCode {
    #[msg("Deadline must be in the future")]
    DeadlineInPast,
    #[msg("The question deadline has passed")]
    DeadlinePassed,
    #[msg("n_runs must be between 1 and 16")]
    InvalidRunCount,
    #[msg("Runs must be committed in order")]
    RunOutOfOrder,
    #[msg("Run index is out of range")]
    RunIndexOutOfRange,
    #[msg("Too early: the deadline has not passed yet")]
    TooEarly,
    #[msg("Probability must be between 0 and 10000 basis points")]
    InvalidProbability,
    #[msg("Revealed value does not match the commitment")]
    CommitmentMismatch,
    #[msg("Run already revealed")]
    AlreadyRevealed,
    #[msg("Signer is not allowed to do this")]
    Unauthorized,
    #[msg("Question already resolved")]
    AlreadyResolved,
    #[msg("Question is not resolved yet")]
    NotResolved,
    #[msg("Forecast already scored")]
    AlreadyScored,
    #[msg("Question uses a different resolution kind")]
    WrongResolutionKind,
    #[msg("Price feed does not match the question")]
    FeedMismatch,
    #[msg("Price was not published inside the resolution window")]
    StalePrice,
    #[msg("Price account is not a fully verified Pyth PriceUpdateV2")]
    InvalidPriceAccount,
    #[msg("Reveal window still open and not every run is revealed")]
    RevealWindowOpen,
    #[msg("Price exponent out of range")]
    InvalidExpo,
    #[msg("URI is too long")]
    UriTooLong,
}
