# Phantom acceptance test

**Open before approval.** This test requires two new, disposable devnet wallets under the testers’ control. A browser preflight, a mock provider and signed LiteSVM tests cannot replace wallet prompts. Never import a treasury or personal wallet to run it. Keep recovery material out of chat, screenshots, issue reports, terminals and repository files.

## Set up

1. Record the exact Git revision, OS, browser and extension versions and the SHA-256 digest of `dist/SHA256SUMS`. Use Node 24, run `npm ci --ignore-scripts`, `npm run build`, then `npm run preview`. Open the root URL on localhost in a top-level tab. Check the served manifest against the reviewed local manifest.
2. Use [Phantom's official distribution](https://phantom.com/download). Use a clean profile for the issuer and another for the beneficiary. In each wallet open [Developer Settings → Testnet Mode → Solana Devnet](https://help.phantom.com/articles/view-testnets-in-phantom-5997313271699). Confirm the test banner and that the two public addresses differ. Request only free test SOL through [Solana's faucet](https://faucet.solana.com/). No one needs to fund these wallets with real SOL.
3. In PactLock open **Check Phantom and browser support → Run browser checks**. Save the results. All five checks should pass. The network check confirms the app RPC only. Verify the wallet banner and destination yourself. Stop if Phantom, browser locks, durable storage, devnet or the release policy is unavailable.

## Exercise both token standards

Use the same reviewed build and separate disposable wallets. Repeat the following once with Token-2022 and once with classic SPL. No production mint or existing VFORG is part of this test.

| Step | Action | Required observation |
| --- | --- | --- |
| 1 | Open the bare URL. Enter a test name and unique ticker on Launchpad. Continue to Launch studio. | Both values carry into the draft. No report opens, no mint is scanned and no wallet prompt appears. |
| 2 | Set the token standard, 100.000001 tokens, 6 decimals, the issuer address in Disclosures and no external URI. Save, review, connect and simulate. | Check the program, signer, token amount and SOL debit. The full initial supply goes to the signer. |
| 3 | Reject the first signature in Phantom. Repeat the preview and change accounts before approval. | No broadcast or funded account. Changing accounts clears signer and review. The old preview cannot be reused. |
| 4 | Reconnect the original account, simulate and approve once. Open the devnet explorer and reload the studio. | One finalized signature, correct mint, exact initial owner credit and absent mint/freeze authorities. Token-2022 also has no metadata update authority. Check that the journal and explorer agree. |
| 5 | Repeat the same economic draft with a changed note and try submitting. Try two tabs on the same profile. | A completed duplicate stops before a new wallet signature. An unresolved receipt blocks replacement. Do not assume the same protection in a second profile. |
| 6 | In PactLock enter that mint, the other wallet, 6 tokens, 6 decimals, UTC start at least five minutes ahead, cliff at start and end ten minutes after start. | At the reviewed fee, full token debit is 6.03. Confirm start, first release, last release, signer and addresses. Refuse a changed destination or unexplained fee. |
| 7 | Approve the deposit only once. Save the stream ID and receipt. On the separate profile look up that ID before the first release. | No early credit. The recipient identity, initial principal and unlocks match the signed preview. |
| 8 | When more than 1 token has unlocked, use the beneficiary to withdraw 1. Attempt the wrong signer first. | Wrong signer refused. On success, recipient gains 1, principal remaining is 5. Protocol fees come out of prepaid escrow. |
| 9 | Recheck after the end. If the worker paid the rest, record the worker transaction. Otherwise sign only for the verified available remainder. | The beneficiary received 6 in total. Verify zero remaining, final fee, closed custody and no further withdrawal. Distinguish worker settlement from a wallet-signed final withdrawal. |
| 10 | Keep public IDs outside the app, reload after submission, interrupt the status connection and then restore it. Use a public signature lookup in a clean profile. | Reconcile the original ID without another broadcast. Without the original approval, only chain status and signer are available. Never erase a pending receipt to retry. |
| 11 | Serve the same source with `PACT_DEVNET_SIGNING=paused npm run build`. Test an existing tab and a fresh one, including when a prompt was already open. | No new signing or submission. Read-only reports and receipt checks work. Check an independent recipient route separately before relying on it. |

## Record the result

For each step save pass, fail or blocked, exact timestamp, address, signature, slot, balance change and observed prompt where applicable. Export public receipts separately from personal workspace data. Record any differences between wallet preview, simulation and finalized transaction. Stop on discrepancies and preserve the original evidence. A second person should reproduce the recipient path without the issuer’s profile. No result in this checklist authorizes mainnet.
