use anchor_lang::prelude::*;

use crate::{constants::*, state::Recipe};

#[derive(Accounts)]
#[instruction(recipe_hash: [u8; 32])]
pub struct RegisterRecipe<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(init, payer = payer, space = 8 + Recipe::INIT_SPACE, seeds = [RECIPE_SEED, recipe_hash.as_ref()], bump)]
    pub recipe: Account<'info, Recipe>,
    pub system_program: Program<'info, System>,
}

pub fn handle_register_recipe(ctx: Context<RegisterRecipe>, recipe_hash: [u8; 32]) -> Result<()> {
    let recipe = &mut ctx.accounts.recipe;
    recipe.recipe_hash = recipe_hash;
    recipe.bump = ctx.bumps.recipe;
    Ok(())
}
