use super::*;

fn actor(i: u8) -> Pubkey {
    Pubkey::new_from_array([i; 32])
}

fn lock(plan: Plan, amount: u64) -> Lock {
    Lock {
        depositor: actor(1),
        beneficiary: actor(2),
        mint: actor(3),
        nonce: 7,
        bump: 0,
        amount,
        claimed: 0,
        plan,
        proof: EMPTY,
        approved: false,
    }
}

fn bond() -> Lock {
    lock(
        Plan::Bond {
            submit_by: 100,
            review_by: 200,
            verifier: actor(4),
            statement: [42; 32],
        },
        700,
    )
}

#[test]
fn schedules_require_future_ordered_boundaries() {
    for (start, cliff, end) in [(1, 3, 4), (2, 1, 5), (4, 6, 5), (3, 3, 3)] {
        assert!(Plan::Vesting { start, cliff, end }
            .validate(2, actor(1), actor(2))
            .is_err());
    }
    assert!(Plan::Vesting {
        start: 2,
        cliff: 3,
        end: 3
    }
    .validate(2, actor(1), actor(2))
    .is_ok());
    assert!(Plan::Timelock { release: 4 }
        .validate(4, actor(1), actor(2))
        .is_err());
}

#[test]
fn distinct_verifier_and_parties_required() {
    let verifier = (4..=255).map(actor).find(Pubkey::is_on_curve).unwrap();
    let plan = Plan::Bond {
        submit_by: 10,
        review_by: 20,
        verifier,
        statement: [42; 32],
    };
    assert!(plan.validate(9, actor(1), actor(2)).is_ok());
    assert!(plan.validate(10, actor(1), actor(2)).is_err());
    assert!(plan.validate(9, actor(1), actor(1)).is_err());
    assert!(plan.validate(9, verifier, actor(2)).is_err());
    assert!(plan.validate(9, actor(1), verifier).is_err());
}

#[test]
fn vesting_is_cumulative_cliff_inclusive_and_keeps_dust() {
    let mut l = lock(
        Plan::Vesting {
            start: 10,
            cliff: 12,
            end: 16,
        },
        10,
    );
    assert!(l.payout(actor(2), 11, 10).is_err());
    assert!(l.payout(actor(1), 12, 10).is_err());
    assert_eq!(l.payout(actor(2), 12, 10).unwrap(), (3, 0));
    l.claimed = 3;
    assert!(l.payout(actor(2), 12, 7).is_err());
    assert!(l.payout(actor(2), 13, 6).is_err());
    assert_eq!(l.payout(actor(2), 13, 17).unwrap(), (2, 0));
    l.claimed = 5;
    assert_eq!(l.payout(actor(2), 16, 15).unwrap(), (5, 10));
    l.claimed = 10;
    assert!(l.payout(actor(2), 1000, 0).is_err());
    assert_eq!(l.payout(actor(2), 1000, 2).unwrap(), (0, 2));
}

#[test]
fn every_claim_path_preserves_principal_even_at_u64_max() {
    for amount in [1, 2, 3, 5, 17, 129, 1_000_000_000, u64::MAX] {
        for duration in 1..60 {
            for cadence in 1..10 {
                let mut l = lock(
                    Plan::Vesting {
                        start: 0,
                        cliff: duration / 3,
                        end: duration,
                    },
                    amount,
                );
                for t in (0..duration).step_by(cadence).chain([duration]) {
                    let expected = if t < duration / 3 {
                        0
                    } else {
                        ((amount as u128) * (t as u128) / duration as u128) as u64
                    };
                    let result = l.payout(actor(2), t, amount - l.claimed);
                    if expected == l.claimed {
                        assert!(result.is_err());
                    } else {
                        let (due, extra) = result.unwrap();
                        assert_eq!(extra, 0);
                        l.claimed += due;
                        assert_eq!(l.claimed, expected);
                    }
                }
                assert_eq!(l.claimed, amount);
            }
        }
    }
}

#[test]
fn extreme_timestamps_still_fit_exact_integer_math() {
    let l = lock(
        Plan::Vesting {
            start: i64::MIN,
            cliff: 0,
            end: i64::MAX,
        },
        u64::MAX,
    );
    assert_eq!(l.payout(actor(2), 0, u64::MAX).unwrap(), (1 << 63, 0));
    assert_eq!(
        l.payout(actor(2), i64::MAX, u64::MAX).unwrap(),
        (u64::MAX, 0)
    );
}

#[test]
fn timelock_forbids_early_withdrawal_or_bond_operations() {
    let mut l = lock(Plan::Timelock { release: 400 }, 5);
    assert!(l.submit(actor(1), [3; 32], 1).is_err());
    assert!(l.verify(actor(4), [42; 32], [3; 32], 399).is_err());
    assert!(l.payout(actor(2), 399, 5).is_err());
    assert!(l.payout(actor(1), 400, 5).is_err());
    assert_eq!(l.payout(actor(2), 400, 5).unwrap(), (5, 0));
}

#[test]
fn bond_binds_signers_commitments_and_proof_exactly_once() {
    let mut l = bond();
    assert!(l.submit(actor(2), [3; 32], 99).is_err());
    assert!(l.submit(actor(1), EMPTY, 99).is_err());
    assert!(l.submit(actor(1), [3; 32], 100).is_err());
    assert!(l.verify(actor(4), [42; 32], EMPTY, 99).is_err());
    l.submit(actor(1), [3; 32], 99).unwrap();
    assert!(l.submit(actor(1), [7; 32], 99).is_err());
    assert!(l.verify(actor(2), [42; 32], [3; 32], 199).is_err());
    assert!(l.verify(actor(4), [41; 32], [3; 32], 199).is_err());
    assert!(l.verify(actor(4), [42; 32], [2; 32], 199).is_err());
    l.verify(actor(4), [42; 32], [3; 32], 199).unwrap();
    assert!(l.verify(actor(4), [42; 32], [3; 32], 199).is_err());
    assert_eq!(l.payout(actor(1), 199, 700).unwrap(), (700, 0));
    assert!(l.payout(actor(2), 200, 700).is_err());
    assert_eq!(l.payout(actor(1), 200, 700).unwrap(), (700, 0));
}

#[test]
fn timeout_defaults_to_beneficiary_even_with_evidence() {
    for submitted in [true, false] {
        let mut l = bond();
        if submitted {
            l.submit(actor(1), [3; 32], 99).unwrap();
        }
        assert!(l.payout(actor(2), 199, 700).is_err());
        assert!(l.verify(actor(4), [42; 32], [3; 32], 200).is_err());
        assert!(l.payout(actor(1), 200, 700).is_err());
        assert_eq!(l.payout(actor(2), 200, 700).unwrap(), (700, 0));
        l.claimed = 700;
        assert!(l.verify(actor(4), [42; 32], [3; 32], 199).is_err());
        assert!(l.payout(actor(2), 201, 0).is_err());
    }
}

#[test]
fn allocation_space_handles_largest_variant() {
    let mut bytes = Vec::new();
    bond().try_serialize(&mut bytes).unwrap();
    assert_eq!(bytes.len(), 8 + Lock::INIT_SPACE);
}

#[test]
fn anchor_and_sdk_agree_on_seeds_signers_and_borsh_layout() {
    use anchor_lang::{InstructionData, ToAccountMetas};
    let depositor = actor(1);
    let mint = actor(3);
    let placeholder = pubkey!("6QmkJtm23fQf14aFj6vVi6Pk8KC91wx58xa9mQ9kAa48");
    let (lock, bump) = Pubkey::find_program_address(
        &[
            b"lock",
            depositor.as_ref(),
            mint.as_ref(),
            &7u64.to_le_bytes(),
        ],
        &placeholder,
    );
    let (vault, _) = Pubkey::find_program_address(&[b"vault", lock.as_ref()], &placeholder);
    assert_eq!(
        lock,
        pubkey!("F9uqAvEDp3oP6zW8JXdns22edyZPKJ5ucZbkRpChG9ZR")
    );
    assert_eq!(
        vault,
        pubkey!("6hApGC8yYddj1k64a5bb2vJ44BButJdH2LwxrD5BxGnr")
    );
    assert_eq!(bump, 253);
    let metas = crate::accounts::Open {
        depositor,
        marker: DEVNET_MARKER,
        mint,
        source: actor(7),
        lock,
        vault,
        token_program: anchor_spl::token::ID,
        system_program: anchor_lang::system_program::ID,
    }
    .to_account_metas(None);
    assert_eq!(metas[4].pubkey, lock);
    assert_eq!(metas[5].pubkey, vault);
    assert_eq!(
        metas.iter().map(|m| m.is_writable).collect::<Vec<_>>(),
        [true, false, false, true, true, true, false, false]
    );
    assert_eq!(
        metas.iter().map(|m| m.is_signer).collect::<Vec<_>>(),
        [true, false, false, false, false, false, false, false]
    );
    let data = crate::instruction::Open {
        nonce: 7,
        amount: u64::MAX,
        beneficiary: actor(6),
        plan: Plan::Bond {
            submit_by: 100,
            review_by: 200,
            verifier: actor(9),
            statement: [42; 32],
        },
    }
    .data();
    assert_eq!(&data[0..8], &[228, 220, 155, 71, 199, 189, 60, 45]);
    assert_eq!(&data[8..16], &7u64.to_le_bytes());
    assert_eq!(&data[16..24], &u64::MAX.to_le_bytes());
    assert_eq!(&data[24..56], actor(6).as_ref());
    assert_eq!(data[56], 2);
    assert_eq!(&data[57..65], &100i64.to_le_bytes());
    assert_eq!(&data[65..73], &200i64.to_le_bytes());
    assert_eq!(&data[73..105], actor(9).as_ref());
    assert_eq!(&data[105..], &[42; 32]);
    assert_eq!(
        crate::instruction::SubmitEvidence::DISCRIMINATOR,
        &[12, 169, 228, 194, 229, 31, 44, 39]
    );
    assert_eq!(
        crate::instruction::Approve::DISCRIMINATOR,
        &[69, 74, 217, 36, 115, 117, 97, 76]
    );
    assert_eq!(
        crate::instruction::Claim::DISCRIMINATOR,
        &[62, 198, 214, 193, 213, 159, 108, 210]
    );
}

fn accepts_mint(key: Pubkey, owner: Pubkey, mut data: Vec<u8>) -> bool {
    let mut lamports = 1;
    let info = AccountInfo::new(
        &key,
        false,
        false,
        &mut lamports,
        &mut data,
        &owner,
        false,
        0,
    );
    let mint = InterfaceAccount::<Mint>::try_from(&info).unwrap();
    check_mint(&mint).is_ok()
}

#[test]
fn mint_gate_checks_freeze_native_and_extension_controls() {
    let mut data = vec![0; 82];
    data[44] = 6;
    data[45] = 1;
    let classic = anchor_spl::token::ID;
    let extended = anchor_spl::token_2022::ID;
    assert!(accepts_mint(actor(3), classic, data.clone()));
    assert!(accepts_mint(actor(3), extended, data.clone()));
    assert!(!accepts_mint(
        anchor_spl::token::spl_token::native_mint::ID,
        classic,
        data.clone()
    ));
    assert!(!accepts_mint(
        anchor_spl::token_2022::spl_token_2022::native_mint::ID,
        extended,
        data.clone()
    ));
    data[46] = 1;
    assert!(!accepts_mint(actor(3), classic, data.clone()));
    assert!(!accepts_mint(actor(3), extended, data.clone()));
    data[46] = 0;
    data.resize(166, 0);
    data[165] = 1;
    for (extension, size, allowed) in [
        (ExtensionType::MetadataPointer, 64u16, true),
        (ExtensionType::PermanentDelegate, 32, false),
        (ExtensionType::TransferHook, 64, false),
        (ExtensionType::TransferFeeConfig, 108, false),
        (ExtensionType::MintCloseAuthority, 32, false),
    ] {
        let mut fixture = data.clone();
        fixture.extend_from_slice(&u16::from(extension).to_le_bytes());
        fixture.extend_from_slice(&size.to_le_bytes());
        fixture.resize(170 + usize::from(size), 0);
        assert_eq!(accepts_mint(actor(3), extended, fixture), allowed);
    }
}
