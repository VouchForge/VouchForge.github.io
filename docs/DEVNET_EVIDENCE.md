# VouchForge public devnet checks

Run on December 30, 2026, US Eastern time (December 31 UTC), during development of the devnet safeguards. The issuer and beneficiary were disposable test wallets. The mints are six-decimal QA assets with no monetary value. No VFORG, mainnet SOL, user wallet, existing holder balance or production signing permission was used.

## How to check the result

From a clean checkout using Node 24, run the following commands. The last step is optional, uses public devnet reads only and requires no wallet or local receipt history.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run build
node devkit/verify-devnet.mjs
```

The [public fixture](../devkit/devnet-evidence.json) identifies the exact finalized transactions. The verifier checks the cluster, slots, signatures, payers, test wallet debits, Streamflow instructions, token changes and recovered stream state. History pruning, devnet resets, an RPC rate limit or a protocol upgrade can prevent later verification. The offline tests and pinned program tests are separate.

- [Issuer](https://explorer.solana.com/address/4UwGvChzTs14ydMmtDePTDFtZaDUbwvEEoYpvYyEhDUS?cluster=devnet) `4UwGvChzTs14ydMmtDePTDFtZaDUbwvEEoYpvYyEhDUS`
- [Beneficiary](https://explorer.solana.com/address/ELjZoC2DMV42L5eoRp43szmcE69Gyvt6MyNGUAwofh8G?cluster=devnet) `ELjZoC2DMV42L5eoRp43szmcE69Gyvt6MyNGUAwofh8G`
- [SPL test mint](https://explorer.solana.com/address/Cn5hNNXRsfmzoT1PHv2UwnZdBNNGK8nXycS1rmjVu5ZR?cluster=devnet) `Cn5hNNXRsfmzoT1PHv2UwnZdBNNGK8nXycS1rmjVu5ZR`
  - [10-token stream](https://explorer.solana.com/address/8oaUXx9AdUaLSJXDSukYREsqcPVQjP8rajgQZLGyrESY?cluster=devnet) `8oaUXx9AdUaLSJXDSukYREsqcPVQjP8rajgQZLGyrESY`
  - [6-token stream](https://explorer.solana.com/address/GEac4sWpZbi1riFrgccXb8KQUoQweJX5XgAtMQPKfnsi?cluster=devnet) `GEac4sWpZbi1riFrgccXb8KQUoQweJX5XgAtMQPKfnsi`
- [Token-2022 test mint](https://explorer.solana.com/address/4fTUyVFTx8JVYcGmNaiGerpviPsMAzWjQvBKeXSYxZVS?cluster=devnet) `4fTUyVFTx8JVYcGmNaiGerpviPsMAzWjQvBKeXSYxZVS`
  - [10-token stream](https://explorer.solana.com/address/GLJjn4pGRDkMRPdrLQZASpkKCY926B4djt5JQsB9Lp6?cluster=devnet) `GLJjn4pGRDkMRPdrLQZASpkKCY926B4djt5JQsB9Lp6`
  - [6-token stream](https://explorer.solana.com/address/Gt3346ptGj1xdaz39s9JrS1YysbBkBE5ier4vvGoLBPB?cluster=devnet) `Gt3346ptGj1xdaz39s9JrS1YysbBkBE5ier4vvGoLBPB`

## Finalized transactions

Each slot links to a transaction. Debits include rent, network and protocol costs where applicable. The worker paid for its own settlements.

| Finalized slot | Mint | Action in test tokens | Wallet debit in lamports |
| --- | --- | --- | ---: |
| [538965862](https://explorer.solana.com/tx/CQUEgFegVUzfZgFBuwyrhtZfZkvu6qnnxK4T6hz4LLoVGMAC5fHnnJknRjJJwF2kknxW5irF9xKTWy5daHCU8JH?cluster=devnet) | SPL | Minted 100.000001 | 1300225 |
| [538965976](https://explorer.solana.com/tx/ZsfQiLpdzpVGsmX1Xibp7rmvAGqWpM3TFGHqsLQfRiYpuqm8fin9qdjKpZh3jWVe8EhXoR7yzqh1VAQGC38Ca4N?cluster=devnet) | Token-2022 | Minted 100.000001 | 1998050 |
| [538966386](https://explorer.solana.com/tx/5fEHnsPsvwekZZbthtMEbwqdpB2tgP3sQ3XnkMUu9ro8v7MbSCVRYwmBbzKEUeb51JWY1VKfJkDsBpookCPBeL5J?cluster=devnet) | SPL | Funded 10 + 0.05 | 15440825 |
| [538966465](https://explorer.solana.com/tx/49eGKTr3B3xhqtvqDZX1Gw37K1buoP1A3Z8bPydfQgGje91QNVCehmRT4RDjfMJqUEXPTuNon6UYuJgFbN6UrpHU?cluster=devnet) | Token-2022 | Funded 10 + 0.05 | 15466575 |
| [538967397](https://explorer.solana.com/tx/5JD3nFRcRsnZ1XSpi1nfMernJB51arbL7jjnpoxNahYg8cC2xdAwkJAYaetFUguFDCoC1J4vwFtsnb4vPSrXU4jT?cluster=devnet) | Token-2022 | Beneficiary claimed 1 | 5000 |
| [538967697](https://explorer.solana.com/tx/2RkwTsCew3mQ9uNJL4Nvpm8RMhk5q3tDXPmZXAthnPW5jfsafXzTZtmwwWneMVL3XaAYymcPVHrLEtVisvAwPxMR?cluster=devnet) | SPL | Worker paid 10 | Worker |
| [538967823](https://explorer.solana.com/tx/5DZ6CzawZxc6Bv1nAx3XE4biaPf3ZfiyWrYa8EgkbpShtCfcWJQTc1sULVmUGcHHxFyMAv9ojXGqm83Uh9vMR1TB?cluster=devnet) | Token-2022 | Worker paid 9 | Worker |
| [538967890](https://explorer.solana.com/tx/26PA58Umj6fSXkwxK2hsbfpAuXnP3dsjb929g9ByLU18mwSnLy4Fbba3vZ8MBDeszi8U6UhHrweFZgrSycLPYvpG?cluster=devnet) | SPL | Funded 6 + 0.03 | 13931875 |
| [538968808](https://explorer.solana.com/tx/5mB2jDQQTxVtGARrQuL2a7t9DaJY5YLjf267KNUffbf7eXxUBLf1FtUe23GCVrKAwPLrZGRzXBcM9pmPTgWcQTyA?cluster=devnet) | SPL | Beneficiary claimed 1 | 5000 |
| [538969096](https://explorer.solana.com/tx/4osNKkvRHB8TJMUA5DvJwkdU18uMPupSBjY34H6P4mGpq5r7kuQnNeB8ocUzfyMsroxPoKqD87XQhxymqLFi3sMQ?cluster=devnet) | Token-2022 | Funded 6 + 0.03 | 13931875 |
| [538969204](https://explorer.solana.com/tx/FqKuJvFsjdcP7ERxppHz415Hb22MC1suwVGnwjdkuHv5wDsb7gn76CYtsvGPdgNvEyhatv9sCY1ihGk3BL6mZ9h?cluster=devnet) | SPL | Worker paid 5 | Worker |
| [538969256](https://explorer.solana.com/tx/51qc1ae9vyypsNQfTDGNGbYYe5aAd31nYSahyUjku6isRVgPi4aAAguc8dBJPe53e6eKC2DmvyQH4d3LduZwL9Gn?cluster=devnet) | SPL | Signed public QA memo | 5000 |
| [538969926](https://explorer.solana.com/tx/3Gp4ufXpF36v7G5yi89bHUA3FHHi2T8UBNzKNecq1LZnJGGkUFbD4P9nnzWhMGAVN5dtSHVoQTqXUtLNvnJPMnXB?cluster=devnet) | Token-2022 | Beneficiary claimed 1 | 5000 |
| [538970251](https://explorer.solana.com/tx/4R2JoJ4riMgPHZnUbUXhRYK5A6nxREMkKRaJBuAH9mLvqbMsqdECdENe3h5mcuAHuASVkJBMmNk9MMd4NbZHHCEJ?cluster=devnet) | Token-2022 | Worker paid 5 | Worker |

Both mints credited the issuer 100.000001 tokens at creation. The mint and freeze authorities were absent. The Token-2022 metadata update authority was removed. After all four streams settled, each mint reconciled to **83.920001 issuer + 16 beneficiary + 0.08 protocol = 100.000001**. Each stream showed all principal withdrawn and zero remaining. The Streamflow worker paid all four final balances, even with periodic auto-withdrawals disabled. The beneficiary signed the partial withdrawals on both standards.

## What was exercised

- A Node test adapter used two isolated signers, the app's transaction builders, simulation, receipt storage adapter, signed-message checks and devnet RPC. A fresh process reloaded the public receipts. A rate limit interrupted a deposit confirmation. Rechecking the original signature found the finalized deposit without a replacement. A repeat mint with a changed note was stopped before the signer ran.
- Both early withdrawals were refused. The first classic SPL partial preview was stopped by an overly strict fee check. In the first Token-2022 partial, the simulated prepaid fee was 0.016 and the ledger showed 0.017. That development receipt predates the remaining-fee field. Its public signature and ledger were checked independently. The revised path binds the remaining prepaid amount, exact recipient credit, treasury change and signer debit. The two six-token runs exercised that revised fee policy. A further claim on a closed stream was refused.
- The compiled Pages preview loaded all six VFORG feeds at the time checked. Without wallet access or the test journal it recovered the SPL mint signature at slot 538965862, showed 6 of 6 claimed for SPL and 1 of 6 claimed for Token-2022 before completion. It showed no content-security-policy violations during these checks.
- The separate pinned Streamflow executable ran in LiteSVM with two local signers for both standards. Tests covered a partial and a beneficiary-signed final withdrawal, a one-installment schedule with a zero token fee, early and excess claims, and closure. The public worker performed the final transfers on devnet.

## Limits before approval

The live adapter substituted for the Phantom extension, browser locks, storage and release check. The tests cover these controls separately. A reviewer should use two fresh test wallets in actual Phantom, reject a prompt, change accounts, reopen after interrupted confirmation, inspect fees and reproduce a claim from a different browser. Verify an alternate client during a pause. Do not use any of the disposed test keys.

The [release controls](RELEASE_CONTROLS.md) list owner configuration, dependency exceptions, incident response and remaining mainnet work. A devnet pass grants no permission to sign on mainnet. Review minting and vesting separately before any production transaction.
