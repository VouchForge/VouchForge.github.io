# VouchForge review checklist

## Before merging this branch

Read [the control review](docs/SECURITY_REVIEW.md). Public Pages builds default to paused devnet signing. Confirm the current repository variable and ensure any real wallet rehearsal uses a disposable devnet-only wallet. No step here approves custody of real funds.

- Review the [test receipts](docs/DEVNET_EVIDENCE.md), [signing policy and deployment controls](docs/RELEASE_CONTROLS.md) and the remaining owner actions. Test both signing states and validate the manifest on a clean build.
- Review the Pages workflow diff. Check that Pages uses GitHub Actions and only the compiled dist directory is published. Confirm both job results on the actual repository. A merge into main can replace the public site.
- Confirm the project owner approves the name, artwork, creator attribution, social links, source licenses and any user-facing domains.
- Open the bare site URL in a fresh browser profile. Confirm Launchpad opens without a token report, automatic mint scan or wallet request. Enter a test name and ticker, continue to Launch studio and check that both carry over. Repeat with an existing saved draft and verify its contents remain intact.
- Open Research and the $VFORG report explicitly. Verify that the full provider warning, severity, sources and disclosures remain accessible. Follow a valid mint link, try a malformed one and return to Launchpad. Reload the bare URL and confirm it stays on Launchpad.
- Compare VFORG launch slots, mint, owner addresses, supply and swap values with explorer records. Check current providers separately. Test partial provider failures, a wallet passed instead of a mint, an unrelated Solana token and an illiquid token. Check that no unavailable report earns a score.
- Review the UI on a phone and desktop, including a narrow screen with long names, the keyboard search shortcut and saved-data behavior after a refresh. Ensure users can read full public addresses before signing.
- Check the static deployment with provider rate limits, private browsing and blocked browser storage. Reconcile a representative mainnet wallet against its Solscan token-account history. Alerts are sampled and only run while the page is visible.
- For hosted use, test authentication, account segregation with two separate accounts, version conflicts and recovery from a database outage. Confirm real deployment migrations, logs, retention, quotas, backup and deletion controls.
- With a disposable test wallet, check the transaction preview, reject a prompt, check expiry, simulate insufficient test balances, then independently verify receipts for mint creation, signing a commitment and creating and claiming a Streamflow vest. Confirm each mint authority and freeze authority in the devnet explorer.

## What would improve VFORG disclosure

The first project milestone should be an evidence record with a responsible wallet, deadline and independent verification method. Avoid asking users to rely on a self-rating.

| Open question | Evidence to publish | How to review |
| --- | --- | --- |
| What did the creator wallet do? | Complete address list and links to applicable purchases, transfers, swaps and destinations | Reconcile balance deltas with finalized instructions and token-account owners |
| Which past launches are associated? | Mint-by-mint list with roles, dates, outcomes, links and any disputes | Compare issuer data and explorer records. Retain unresolved findings and submit corrections to each provider with supporting evidence. |
| Who controls funding? | Treasury address, signing threshold, budget, liabilities, fee recipients and dated payments | Cross-check addresses, approvals and payments. Distinguish financing commitments from received funds. |
| What tokens are available for sale? | Circulating balance definition, curve inventory, liquidity pools, unlock dates and beneficiary wallets | Confirm lock program and custody using matching network, mint, principal and claim conditions |
| What has shipped? | Source revision, release artifact, live URL and original milestone digest | Build the pinned source, compare the original record and confirm the release independently |

Keep ratings independent of payments, promotion, disclosure volume or use of this platform. A documented, signed and funded commitment has different evidence from an approved outcome. A devnet action does not settle a mainnet commitment.

## Before any real asset custody

No mainnet release is included. The Anchor source is an independent prototype. It still needs an approved program ID, a reproducible SBF build, end-to-end validator tests covering deposits and all payout paths, independent smart-contract and client review, a controlled upgrade policy, recovery procedures and monitoring. The Streamflow integration depends on a third-party upgradeable program. Rehearse recovery using the built-in recipient flow and a separate compatible client before relying on it. Confirm the actual deployment, fees and permissions on the target network independently.

Before describing a bond as protection, define evidence standards, verifier independence, challenge rights, remedies and deadlines. The current prototype has a designated beneficiary and a verifier. It has no pro rata investor claims or appeal tribunal. Review jurisdictional, privacy and consumer obligations before offering any public service involving funds.

## Recovery

Keep the pre-merge main revision and previous Pages artifact. To restore the earlier interface, revert the reviewed merge through a new, tested change and redeploy through the approved workflow. Preserve disclosures and public receipts independently. Rolling back a UI cannot reverse a signed blockchain transaction.
