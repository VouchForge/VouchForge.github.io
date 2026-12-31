# RugCheck review request for $VFORG

**Unsent draft for project review.** No sender identity or ownership is asserted. Recheck the public report before using this text. Share the public [transaction table](VFORG_EVIDENCE.md#earlier-mints) with the request. Keep any response and its date alongside the original finding.

## Request for clarification of the creator-history finding

Hello RugCheck team,

Could you clarify the creator-history finding for VouchForge on Solana mainnet?

- Mint — [C1UFdNPCQwecqTwkDacrSWXzrwBipf6qEJL4Hxznpump](https://solscan.io/token/C1UFdNPCQwecqTwkDacrSWXzrwBipf6qEJL4Hxznpump)
- Creator address reported by RugCheck — [AN98TMzUAaBZMPfT4cb4B8n4gpD8xpKkRHTERJRS8KPK](https://solscan.io/account/AN98TMzUAaBZMPfT4cb4B8n4gpD8xpKkRHTERJRS8KPK)
- [RugCheck report](https://api.rugcheck.xyz/v1/tokens/C1UFdNPCQwecqTwkDacrSWXzrwBipf6qEJL4Hxznpump/report) and [Jupiter entry](https://api.jup.ag/tokens/v2/search?query=C1UFdNPCQwecqTwkDacrSWXzrwBipf6qEJL4Hxznpump)

On December 31, 2026 at 03:27:18 UTC, the report showed **“Creator history of rugged tokens”** at the **danger** level. The current mint's separate `rugged` field was `false`. Those fields address different questions.

The report listed 31 earlier mints. The creator address signed [VFORG’s launch transaction](https://solscan.io/tx/3hYwAXj3NQ4zdUL667CncHg8FpYrUwJ4rD9e2hU3Y7DDxTffiHpKFQKsVQdgHysfvTiW53ezPc1xLTWfwasAgM1G) and a finalized initialization transaction for each of those earlier mints. The report did not identify which of them contributed to the finding. Jupiter's developer mint count was 39, and the scope of that count may differ from RugCheck's list.

For example, [one December 25 transaction](https://solscan.io/tx/5A8eFtSkUpqksY5FcoKe4rmxHRr8tTxEzTYvDEYHTYjschMqJvm17a3Vrq2iCWbVP7s37P5xTJqweAmcyStRUW1M) debited 5.063292 USDC and 0.00302745 SOL, while [one December 26 transaction](https://solscan.io/tx/54Wi8DeryjCg2ojV7WGCCqg6fmGaYdCpWhTkmjHhC2MxAzWXEhip1hHPsukvt5xNhVFHqkEE1Gu2nHpPak1fFuuV) debited 12.151899 USDC and 0.0030326 SOL. These are net changes in the signing address's balances. They cannot establish the purpose of a launch, any subsequent asset movements or the reason for a classification.

1. Which specific mints, transactions or events triggered the creator-history finding, and what criteria applied?
2. Does the 31-mint list include all relevant launches for this finding? If there are other relevant addresses, could you identify them?
3. What supporting evidence would you need to review an inaccurate attribution or event classification?

Please retain supported findings. If a data error is identified, please specify the affected record, the correction and the effective date so the public history can be updated accurately.

Thank you for reviewing the records.
