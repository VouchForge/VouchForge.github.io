# PactLock · devnet engineering preview

This standalone Anchor program is an **undeployed, unaudited** prototype. No key, executable deployment, source of funds, or real lock is included. The program ID is a placeholder. The separate Streamflow path uses its own contract and different vesting terms. No existing token, including VFORG, gains any protection by installing this code.

## What it enforces

Each `open` creates a permanent receipt and a dedicated token vault with the receipt PDA as its authority. The depositor signs, pays rent and transfers the entire allocation in raw token units in one atomic instruction. An underfunded transfer fails. There is no edit, early exit, admin withdrawal, delegation, role change or receipt reuse instruction.

| Plan | Who can claim | When |
| --- | --- | --- |
| Vesting | Named beneficiary | Accrual starts at `start`. Claims begin at `cliff` inclusive. At `end`, every remaining unit is vested. |
| Timelock | Named beneficiary | The full allocation at or after `release`. Useful for transferable fungible pool shares. |
| Performance bond | Depositor if approved, otherwise beneficiary | A matching approval releases principal back to the depositor immediately. Without approval, only the beneficiary can claim starting at `reviewBy`. |

Times are Unix seconds from the Solana clock. Start must be at or after funding, so allow time for confirmation. Vesting rounds cumulative vested principal down using a 128-bit product and subtracts previously claimed units. For example, 10 units over six seconds with a cliff at second two yields 3 claimable then, 2 more at second three and all 5 remaining at the end.

A bond requires three distinct addresses. The opening transaction commits to SHA-256 of an exact public milestone document. The depositor can submit one evidence digest strictly before `submitBy`. The verifier must sign both matching digests strictly before the later `reviewBy` deadline. Approval cannot be reversed. Verifier silence or missing evidence follows the same timeout path. There is no automatic transfer, dispute court or objective verification of facts. Publish the exact document and evidence bytes separately, including objective completion criteria, dates and a durable retrieval location. Anyone can recompute the digests. Different addresses do not establish personal independence.

## How to inspect a future deployment

A lock address derives from the byte string `lock`, depositor, mint and little-endian u64 nonce under the particular program. The vault derives from `vault` and that lock address. Inspect the executable and its upgrade authority independently before trusting a deployment. A retained upgrade authority can replace the entire program.

The SDK requires Node 24 and builds unsigned instructions only. Its `inspect` call reads the receipt, vault and mint together at one confirmed slot, checks the expected PDAs, receipt owner and fields, vault owner and controls, and compares outstanding principal against vault balance. It reports active mint authority separately. It does not establish that the supplied executable is trustworthy. Use a verified deployment ID, never one copied from a token's marketing material.

~~~ts
import { PublicKey } from '@solana/web3.js'
import { pactLock } from './client/index.ts'

const sdk = await pactLock(new PublicKey(verifiedDevnetProgram))
const allocation = { owner, mint, nonce: 7n } // owner and mint are PublicKey objects
const { lock, vault, ix } = await sdk.open({
  ...allocation, source, beneficiary, amount: 1000000n,
  plan: { kind: 'timelock', release: BigInt(Math.floor(Date.now() / 1000)) + 86400n }
})
// ix contains an unsigned instruction. Inspect only after separate confirmed funding.
const report = await sdk.inspect(allocation)
~~~

`submitEvidence(lock, owner, digest(bytes))`, `approve(lock, verifier, statementDigest, evidenceDigest)` and `claim({ ...allocation, receiver, destination })` also return unsigned instructions. Claim requires a signer and an existing receiving token account of the same mint owned by that signer. There is no private key handling, submission or wallet integration here.

## Scope and limits

- The SDK checks the official devnet endpoint, full genesis hash, executable status and devnet marker. On-chain initialization additionally requires the classic SPL [Circle devnet USDC mint](https://developers.circle.com/stablecoins/usdc-contract-addresses) with six decimals as a read-only marker. A marker cannot authenticate a cluster that deliberately clones accounts. Never use this build on another network.
- Classic SPL and Token-2022 mints with only optional metadata pointer and token metadata extensions are supported. Native SOL wrappers, active freeze authorities and all other mint extensions are rejected. An active mint authority may dilute a holder. Custody does not restrict issuance.
- A timelock records only the supplied units of that mint. Independently verify the pool, LP mint, redemption controls and locked share of circulating LP supply before making any liquidity claim. It does not manage concentrated-liquidity positions or prove that all liquidity is locked.
- An incorrect beneficiary, lost key or unreachable signer can strand tokens. Beneficiaries and verifiers must use on-curve addresses. Distinct valid addresses alone do not prove control. Test access and verify all terms first.
- Unsolicited vault deposits never inflate principal. Only the final entitled receiver can sweep extras on or after full vesting. Rent stays with the permanent accounts. There is no keeper.
- A report should identify the mint, verified program, lock PDA, vault, slot, remaining principal, maturity, and actual upgrade controls. Never count a draft, memo, unconfirmed transaction, or completed allocation as an active lock. Missing evidence should stay unknown.

## Validation

~~~sh
cargo test --locked -p pact-lock --lib
cargo fmt --all -- --check
npm ci --ignore-scripts
npm run typecheck
npm test
~~~

Rust host tests cover schedules, arithmetic, authorization, evidence matching, PDA and ABI fixtures. The TypeScript suite uses mock RPC responses. Host tests do not run Solana's SBF runtime or SPL transfer CPIs.

Before any devnet trial, provision a separate devnet program identity outside this repository. Replace the placeholder in Anchor.toml and the Rust declaration, leaving the SDK's placeholder rejection intact. Build with Anchor 0.32.1 and compatible [SBF tools](https://github.com/anza-xyz/cargo-build-sbf) whose bundled Rust supports the locked dependencies (1.87 or newer). The SDK and source fixture use the original placeholder only for reproducible tests.

Run validator integration tests before a deployment. Clone the devnet marker into an isolated validator. Check exact token debits and credits, rollback after failed transfer, duplicate nonce rejection, wrong signer/mint/vault/destination failures, malicious token extensions, insufficient funds, boundary times, premature claims, approvals, silence, replay and donated surplus on both supported token programs. Confirm stack limits, generated IDL, upgrade controls and an independently reviewed binary. No SBF build, validator test, devnet deployment or audit is claimed here.
