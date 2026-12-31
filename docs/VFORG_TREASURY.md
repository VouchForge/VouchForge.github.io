# VFORG treasury proposal

**Awaiting owner decisions.** No signers, vault, balance, funding, approval or control of existing VFORG have been established. This is a proposed 2-of-3 Squads v4 review process. The [owner tool](../devkit/treasury.mjs) reads public data only. It cannot create a multisig, connect a wallet, submit a proposal or move funds.

## Prepare a policy

After the normal project build, use Node 24 in the repository root. Save the blank template outside the repository. Share only public addresses and permissions. Never enter recovery words, private keys, access tokens or legal names.

```sh
node devkit/treasury.mjs > ../pact-public-plan.json
node devkit/treasury.mjs --review ../pact-public-plan.json
```

Before running the second command, three independent owners should each confirm their own public signing address over a separate trusted channel. Agree on a recovery and member replacement procedure, spending budget, payees, reporting cadence and who handles incidents.

- Fill each `members[].address` and `roles` array. All three must have `Vote`. Assign `Initiate` and `Execute` explicitly to at least one member each. The owners should check whether losing any one signer would prevent proposing or executing.
- Set `timeLockSeconds` to the agreed effective delay and `vaultIndex` to the chosen index, 0 through 255. The tool supplies no default for either. Two votes must be required. The verifier expects no external configuration authority or independent spending limits on the vault.
- Leave all three treasury addresses blank during planning. `MEMBERS_ONLY` means the proposed public member fields passed offline checks. It does not confirm independent control.

## Verify an existing governance account

Once the owners have established the arrangement independently, compare three distinct addresses from trusted sources. Keep the original VFORG mint. Do not use the single-signer devnet launch or vesting flow to operate this multisig.

| Field | What it identifies |
| --- | --- |
| `multisig` | Squads v4 governance account containing program settings. **Never use as a payment destination.** |
| `vault` | Vault authority derived for the agreed index. Confirm in Squads. |
| `pactTokenAccount` | Associated Token-2022 account for that vault and the exact VFORG mint. Confirm independently in a Solana explorer. |

Fill all three fields together. Run the offline review again. `OFFLINE_ONLY` means the addresses derive consistently. The following optional check queries the public Solana mainnet RPC and reveals queried addresses to the provider.

```sh
node devkit/treasury.mjs --check ../pact-public-plan.json
node --test devkit/treasury.test.mjs
```

`PUBLIC_FIELDS_MATCH` reports finalized public account data, the token balance in raw units (1 VFORG = 1,000,000 units), and a separate spending-limit query at the same or a later slot. Review both slots. `TOKEN_ACCOUNT_ABSENT` provides no balance and exits with code 2. Any invalid or unavailable check stops review. RPC providers may restrict filtered program queries.

A match cannot authenticate the team, detect common control of keys, review pending proposals, attest the program binary or authorize a transfer. Repeat the checks with independent sources, review all active proposals, verify the current program deployment and document signed owner approval. Publish verified public fields with dates, roles, threshold, policy, addresses and transaction evidence only after the owners approve disclosure.

## References

The verifier uses [Squads v4 deployment and vault guidance](https://github.com/Squads-Protocol/v4), the [governance layout](https://github.com/Squads-Protocol/v4/blob/main/programs/squads_multisig_program/src/state/multisig.rs), [Squads SDK 2.1.4](https://www.npmjs.com/package/@sqds/multisig/v/2.1.4) PDA, permission and account definitions, and [Solana associated token account derivation](https://solana.com/docs/tokens/basics/create-token-account). Upgrades require renewed review.
