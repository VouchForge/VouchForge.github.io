use anchor_lang::prelude::*;
use anchor_spl::{
    token::Mint as ClassicMint,
    token_2022::spl_token_2022::{
        extension::{BaseStateWithExtensions, ExtensionType, StateWithExtensions},
        state::Mint as ExtendedMint,
    },
    token_interface::{self, Mint, TokenAccount, TokenInterface, TransferChecked},
};

// Placeholder address only. No program or private key has been provisioned.
declare_id!("6QmkJtm23fQf14aFj6vVi6Pk8KC91wx58xa9mQ9kAa48");

const DEVNET_MARKER: Pubkey = pubkey!("4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU");
const EMPTY: [u8; 32] = [0; 32];

#[program]
pub mod pact_lock {
    use super::*;

    pub fn open(
        ctx: Context<Open>,
        nonce: u64,
        amount: u64,
        beneficiary: Pubkey,
        plan: Plan,
    ) -> Result<()> {
        let a = ctx.accounts;
        let now = Clock::get()?.unix_timestamp;
        let depositor = a.depositor.key();
        require!(amount > 0, LockError::Amount);
        require!(
            beneficiary.is_on_curve() && beneficiary != Pubkey::default(),
            LockError::Parties
        );
        plan.validate(now, depositor, beneficiary)?;
        check_mint(&a.mint)?;
        let lock = &mut a.lock;
        lock.set_inner(Lock {
            depositor,
            beneficiary,
            mint: a.mint.key(),
            nonce,
            bump: ctx.bumps.lock,
            amount,
            claimed: 0,
            plan,
            proof: EMPTY,
            approved: false,
        });
        token_interface::transfer_checked(
            CpiContext::new(
                a.token_program.to_account_info(),
                TransferChecked {
                    from: a.source.to_account_info(),
                    to: a.vault.to_account_info(),
                    mint: a.mint.to_account_info(),
                    authority: a.depositor.to_account_info(),
                },
            ),
            amount,
            a.mint.decimals,
        )?;
        a.vault.reload()?;
        require!(a.vault.amount == amount, LockError::Funding);
        emit!(Funded {
            lock: lock.key(),
            depositor,
            mint: a.mint.key(),
            amount,
            beneficiary
        });
        Ok(())
    }

    pub fn submit_evidence(ctx: Context<Review>, proof: [u8; 32]) -> Result<()> {
        let lock = &mut ctx.accounts.lock;
        lock.submit(
            ctx.accounts.actor.key(),
            proof,
            Clock::get()?.unix_timestamp,
        )?;
        emit!(Evidence {
            lock: lock.key(),
            proof,
            approved: false
        });
        Ok(())
    }

    pub fn approve(ctx: Context<Review>, statement: [u8; 32], proof: [u8; 32]) -> Result<()> {
        let lock = &mut ctx.accounts.lock;
        lock.verify(
            ctx.accounts.actor.key(),
            statement,
            proof,
            Clock::get()?.unix_timestamp,
        )?;
        emit!(Evidence {
            lock: lock.key(),
            proof,
            approved: true
        });
        Ok(())
    }

    pub fn claim(ctx: Context<Claim>) -> Result<()> {
        let a = ctx.accounts;
        let lock = &mut a.lock;
        let (due, surplus) = lock.payout(
            a.receiver.key(),
            Clock::get()?.unix_timestamp,
            a.vault.amount,
        )?;
        let transfer = due.checked_add(surplus).ok_or(LockError::Amount)?;
        lock.claimed = lock.claimed.checked_add(due).ok_or(LockError::Amount)?;
        let nonce = lock.nonce.to_le_bytes();
        let seeds: &[&[u8]] = &[
            b"lock",
            lock.depositor.as_ref(),
            lock.mint.as_ref(),
            &nonce,
            &[lock.bump],
        ];
        token_interface::transfer_checked(
            CpiContext::new_with_signer(
                a.token_program.to_account_info(),
                TransferChecked {
                    from: a.vault.to_account_info(),
                    to: a.destination.to_account_info(),
                    mint: a.mint.to_account_info(),
                    authority: lock.to_account_info(),
                },
                &[seeds],
            ),
            transfer,
            a.mint.decimals,
        )?;
        emit!(Paid {
            lock: lock.key(),
            receiver: a.receiver.key(),
            due,
            surplus
        });
        Ok(())
    }
}

fn check_mint(mint: &InterfaceAccount<Mint>) -> Result<()> {
    require!(mint.freeze_authority.is_none(), LockError::Mint);
    require_keys_neq!(
        mint.key(),
        anchor_spl::token::spl_token::native_mint::ID,
        LockError::Mint
    );
    if mint.to_account_info().owner == &anchor_spl::token_2022::ID {
        require_keys_neq!(
            mint.key(),
            anchor_spl::token_2022::spl_token_2022::native_mint::ID,
            LockError::Mint
        );
        let info = mint.to_account_info();
        let bytes = info.try_borrow_data()?;
        let data = StateWithExtensions::<ExtendedMint>::unpack(&bytes)?;
        for ext in data.get_extension_types()? {
            require!(
                matches!(
                    ext,
                    ExtensionType::MetadataPointer | ExtensionType::TokenMetadata
                ),
                LockError::Mint
            );
        }
    }
    Ok(())
}

#[derive(Accounts)]
#[instruction(nonce: u64)]
pub struct Open<'info> {
    #[account(mut)]
    pub depositor: Signer<'info>,
    // Circle's devnet USDC mint. A cluster-specific guard, never a source of funds.
    #[account(address = DEVNET_MARKER, constraint = marker.decimals == 6)]
    pub marker: Box<Account<'info, ClassicMint>>,
    #[account(mint::token_program = token_program)]
    pub mint: Box<InterfaceAccount<'info, Mint>>,
    #[account(mut, token::mint = mint, token::authority = depositor, token::token_program = token_program)]
    pub source: Box<InterfaceAccount<'info, TokenAccount>>,
    #[account(init, payer = depositor, space = 8 + Lock::INIT_SPACE,
        seeds = [b"lock", depositor.key().as_ref(), mint.key().as_ref(), &nonce.to_le_bytes()], bump)]
    pub lock: Box<Account<'info, Lock>>,
    #[account(init, payer = depositor, seeds = [b"vault", lock.key().as_ref()], bump,
        token::mint = mint, token::authority = lock, token::token_program = token_program)]
    pub vault: Box<InterfaceAccount<'info, TokenAccount>>,
    pub token_program: Interface<'info, TokenInterface>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Review<'info> {
    pub actor: Signer<'info>,
    #[account(mut, seeds = [b"lock", lock.depositor.as_ref(), lock.mint.as_ref(), &lock.nonce.to_le_bytes()], bump = lock.bump)]
    pub lock: Account<'info, Lock>,
}

#[derive(Accounts)]
pub struct Claim<'info> {
    pub receiver: Signer<'info>,
    #[account(mut, has_one = mint, seeds = [b"lock", lock.depositor.as_ref(), mint.key().as_ref(), &lock.nonce.to_le_bytes()], bump = lock.bump)]
    pub lock: Box<Account<'info, Lock>>,
    #[account(mint::token_program = token_program)]
    pub mint: Box<InterfaceAccount<'info, Mint>>,
    #[account(mut, seeds = [b"vault", lock.key().as_ref()], bump,
        token::mint = mint, token::authority = lock, token::token_program = token_program)]
    pub vault: Box<InterfaceAccount<'info, TokenAccount>>,
    #[account(mut, token::mint = mint, token::authority = receiver, token::token_program = token_program,
        constraint = destination.key() != vault.key() @ LockError::Parties)]
    pub destination: Box<InterfaceAccount<'info, TokenAccount>>,
    pub token_program: Interface<'info, TokenInterface>,
}

#[derive(AnchorSerialize, AnchorDeserialize, InitSpace, Clone, Copy)]
pub enum Plan {
    Vesting {
        start: i64,
        cliff: i64,
        end: i64,
    },
    Timelock {
        release: i64,
    },
    Bond {
        submit_by: i64,
        review_by: i64,
        verifier: Pubkey,
        statement: [u8; 32],
    },
}

impl Plan {
    fn validate(&self, now: i64, depositor: Pubkey, beneficiary: Pubkey) -> Result<()> {
        match *self {
            Self::Vesting { start, cliff, end } => {
                require!(
                    now <= start && start <= cliff && cliff <= end && start < end,
                    LockError::Time
                );
            }
            Self::Timelock { release } => require!(now < release, LockError::Time),
            Self::Bond {
                submit_by,
                review_by,
                verifier,
                statement,
            } => {
                require!(now < submit_by && submit_by < review_by, LockError::Time);
                require!(statement != EMPTY, LockError::Proof);
                require!(
                    verifier.is_on_curve()
                        && verifier != Pubkey::default()
                        && depositor != beneficiary
                        && verifier != depositor
                        && verifier != beneficiary,
                    LockError::Parties
                );
            }
        }
        Ok(())
    }
}

#[account]
#[derive(InitSpace)]
pub struct Lock {
    pub depositor: Pubkey,
    pub mint: Pubkey,
    pub beneficiary: Pubkey,
    pub nonce: u64,
    pub bump: u8,
    pub amount: u64,
    pub claimed: u64,
    pub plan: Plan,
    pub proof: [u8; 32],
    pub approved: bool,
}

impl Lock {
    fn submit(&mut self, actor: Pubkey, proof: [u8; 32], now: i64) -> Result<()> {
        let Plan::Bond { submit_by, .. } = self.plan else {
            return err!(LockError::NotBond);
        };
        require_keys_eq!(actor, self.depositor, LockError::Parties);
        require!(now < submit_by, LockError::Time);
        require!(self.proof == EMPTY && proof != EMPTY, LockError::Proof);
        self.proof = proof;
        Ok(())
    }

    fn verify(
        &mut self,
        actor: Pubkey,
        statement: [u8; 32],
        proof: [u8; 32],
        now: i64,
    ) -> Result<()> {
        let Plan::Bond {
            review_by,
            verifier,
            statement: expected,
            ..
        } = self.plan
        else {
            return err!(LockError::NotBond);
        };
        require_keys_eq!(actor, verifier, LockError::Parties);
        require!(now < review_by && self.claimed == 0, LockError::Time);
        require!(
            !self.approved && proof != EMPTY && self.proof == proof && statement == expected,
            LockError::Proof
        );
        self.approved = true;
        Ok(())
    }

    fn payout(&self, actor: Pubkey, now: i64, balance: u64) -> Result<(u64, u64)> {
        let (receiver, vested) = match self.plan {
            Plan::Vesting { start, cliff, end } => {
                require!(now >= cliff, LockError::Time);
                // Difference of signed timestamps fits u64. Multiply before integer division.
                let elapsed = (i128::from(now.min(end)) - i128::from(start)) as u128;
                let duration = (i128::from(end) - i128::from(start)) as u128;
                let total = u128::from(self.amount) * elapsed / duration;
                (self.beneficiary, total as u64)
            }
            Plan::Timelock { release } => {
                require!(now >= release, LockError::Time);
                (self.beneficiary, self.amount)
            }
            Plan::Bond { review_by, .. } => {
                if self.approved {
                    (self.depositor, self.amount)
                } else {
                    require!(now >= review_by, LockError::Time);
                    (self.beneficiary, self.amount)
                }
            }
        };
        require_keys_eq!(actor, receiver, LockError::Parties);
        let due = vested.checked_sub(self.claimed).ok_or(LockError::Amount)?;
        let outstanding = self
            .amount
            .checked_sub(self.claimed)
            .ok_or(LockError::Amount)?;
        let extra = balance.checked_sub(outstanding).ok_or(LockError::Funding)?;
        let surplus = if vested == self.amount { extra } else { 0 };
        require!(due != 0 || surplus != 0, LockError::Nothing);
        Ok((due, surplus))
    }
}

#[event]
pub struct Funded {
    pub lock: Pubkey,
    pub depositor: Pubkey,
    pub mint: Pubkey,
    pub amount: u64,
    pub beneficiary: Pubkey,
}

#[event]
pub struct Evidence {
    pub lock: Pubkey,
    pub proof: [u8; 32],
    pub approved: bool,
}

#[event]
pub struct Paid {
    pub lock: Pubkey,
    pub receiver: Pubkey,
    pub due: u64,
    pub surplus: u64,
}

#[error_code]
pub enum LockError {
    #[msg("Amount is invalid or exceeds the allocation")]
    Amount,
    #[msg("Invalid participant or signer")]
    Parties,
    #[msg("Invalid schedule or operation outside its time window")]
    Time,
    #[msg("Empty, duplicate or mismatched evidence or milestone")]
    Proof,
    #[msg("This operation requires a performance bond")]
    NotBond,
    #[msg("Native, freezable or unsupported extended mint")]
    Mint,
    #[msg("Vault does not cover the allocation")]
    Funding,
    #[msg("Nothing claimable")]
    Nothing,
}

#[cfg(test)]
mod tests;
