# VouchForge release security review

**Decision on December 30, 2026 (US Eastern) — Keep real-money signing disabled.** The launchpad can proceed to controlled devnet testing. Keep public wallet actions paused until the owners accept the reviewed build and complete the Phantom exercise. Mainnet token reports and the treasury inspection tool remain read-only.

This is an internal defensive review by a second AI reviewer. It covers the [PR #3 baseline](https://github.com/mugsy101/VouchForge/commit/bb77ddfd5b78681c45ccd132df61d6a4a387f9c6) and the changes accompanying this document. No external audit, production infrastructure inspection or real-money authorization has occurred. Recheck the final commit, dependencies, build manifest and deployed policy before making any release decision.

## Launchpad controls and remaining limits

| Area | Evidence in this revision | Remaining limit |
| --- | --- | --- |
| Token creation | The devnet client checks the cluster, approved instructions, wallet, mint, recipient, supply, metadata and revoked authorities. It simulates costs and verifies the signed message and finalized credit. | The issuer receives the full supply. Allocations, sale limits, liquidity and bonds shown in disclosures are unenforced. |
| Wallet approvals | Account and disconnect events clear the review. Signer and provider identity checks surround approval. A new readiness panel checks provider presence, storage, Web Locks, signing policy and devnet RPC. | The panel cannot verify the selected wallet network or exercise an actual extension prompt. |
| Recovery | A public receipt precedes broadcast. Uncertain outcomes block replacement. The new receipt export is separate from private workspace drafts. | Browser locks and local storage cover one intact profile. Signature lookup alone cannot recover the reviewed intent. Missing memo or claim history can remain unresolved. |
| Streamflow | The client now compares the full devnet executable digest before requesting a signature and again before broadcast. It checks the deployment, beneficiary, schedule, restrictions, rent, escrow, prepaid fees, treasury and exact recipient credit. | This third-party program is upgradeable. The client relies on a single RPC. Simulation cannot guarantee settlement. The devnet pin provides no evidence about a mainnet deployment. |
| Publishing | Pages CI defaults to paused when the signing variable is absent. A manual pause build is available. Deployment checks upstream main and the latest applicable run. The build verifies CSP, asset integrity and checksums. | The pause takes effect after publication. Repository settings, deployment reviewers and the live artifact need owner verification. Local builds can enable devnet for testing. |
| VFORG disclosures | [Dated evidence](VFORG_EVIDENCE.md) and current provider fields are separate. The [review request](RUGCHECK_REVIEW.md) is a draft. The [2-of-3 treasury tool](VFORG_TREASURY.md) checks public data only. | No owner-approved multisig, team allocation or funded VFORG vesting schedule was supplied. A single-signer launch workflow cannot operate a multisig vault. |

## Test evidence

Local integration logs for this revision recorded 45 application tests, 34 devnet-kit tests, seven PactLock client tests and four separate signed LiteSVM tests against the pinned Streamflow executable, all passing. The compiled artifact passed the 15-file release verifier. These results do not replace checks on the final GitHub commit.

The [14 public devnet transactions](DEVNET_EVIDENCE.md) document the earlier two-wallet rehearsal. They used a test adapter. The beneficiary signed partial withdrawals for both mint standards. The Streamflow worker settled all four final balances. Beneficiary-signed final withdrawals were exercised locally in LiteSVM.

**Actual Phantom acceptance remains open.** Two tester-controlled disposable Phantom wallets were unavailable for this review. Run the [wallet acceptance checklist](PHANTOM_TEST.md) on the exact candidate. Record the prompt, rejection, account change, recovery, payout and pause outcomes for each token standard. Keep only public evidence. Never share wallet recovery material.

## Dependency review

A fresh run of `node scripts/audit-locks.mjs` returned **zero npm advisories** for each of the root application, devnet kit and PactLock client lockfiles. CI now blocks on any npm finding or an incomplete audit. The native bigint exception was removed. The kit pins a JavaScript conversion shim and both Solana clients pin Jayson 5.1.2. Tests cover full-width integer encoding and RPC responses. Recheck overrides with each SDK update and plan migration from deprecated `rpc-websockets` 9.3.10.

The separate [PactLock Rust dependency graph](../contracts/pactlock/Cargo.lock) is outside npm coverage. The custom contract remains undeployed. The following records need disposition before any custom contract release.

| Locked crate | Published guidance and required follow-up |
| --- | --- |
| `rand` 0.7.3 | [RUSTSEC-2026-0097](https://rustsec.org/advisories/RUSTSEC-2026-0097.html) is conditional on enabled features and specific custom logger behavior. This version enters through `libsecp256k1`. Confirm the target feature graph and logging configuration. Reachability remains unconfirmed. |
| `bincode` 1.3.3 | [RUSTSEC-2025-0141](https://rustsec.org/advisories/RUSTSEC-2025-0141.html) reports maintenance has ended. Review upstream migration and serialization compatibility. |
| `libsecp256k1` 0.6.0 | [RUSTSEC-2025-0161](https://rustsec.org/advisories/RUSTSEC-2025-0161.html) reports an unmaintained dependency. Review supported Solana SDK updates and retest the target build. |
| `borsh` 0.10.4 | [RustSec](https://rustsec.org/advisories/RUSTSEC-2023-0033.html) and [OSV’s RustSec record](https://osv.dev/vulnerability/RUSTSEC-2023-0033) list 0.10.4 as fixed. [OSV’s GitHub alias](https://osv.dev/vulnerability/GHSA-fjx5-qpf4-xjf2) lists only the later 1.0.0-alpha.1 fix. Retain the discrepancy for review of the exact locked build. |

## Conditions for reconsidering real funds

1. Have an independent security firm review the final wallet client, transaction design, target programs and deployment. Resolve findings and record separate owner decisions for minting and vesting.
2. Verify dedicated hosting, response headers, branch protection, deployment approvals and release provenance. Test a rapid pause independent of the static publishing pipeline, monitoring, escalation and rollback.
3. Establish durable cross-device duplicate prevention and independent finalized RPC reconciliation. Rehearse recovery from missing history, service failure and a stopped signing client.
4. Verify the target network, executable, upgrade controls, economics and alternate recipient claim path. For custom PactLock, additionally require a reproducible SBF build, reviewed dependency decisions and validator coverage of every payout path.

Follow the [release controls](RELEASE_CONTROLS.md) and [owner checklist](../RELEASE.md). No checklist item, token rating or successful devnet transaction enables real-money operations.
