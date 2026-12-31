# $VFORG public evidence

[Mainnet mint](https://solscan.io/token/C1UFdNPCQwecqTwkDacrSWXzrwBipf6qEJL4Hxznpump) · `C1UFdNPCQwecqTwkDacrSWXzrwBipf6qEJL4Hxznpump`

**The wallet history finding remains open.** [RugCheck](https://api.rugcheck.xyz/v1/tokens/C1UFdNPCQwecqTwkDacrSWXzrwBipf6qEJL4Hxznpump/report) reported **“Creator history of rugged tokens”** at its **danger** level and separately returned `rugged: false` for this mint. The response did not identify which launches triggered the warning. It gives no basis for concluding that $VFORG is safe, that funds were misused or that a particular person controlled a wallet.

The first [Jupiter](https://api.jup.ag/tokens/v2/search?query=C1UFdNPCQwecqTwkDacrSWXzrwBipf6qEJL4Hxznpump) and RugCheck reads were taken on December 31, 2026 at 03:27:18 UTC. This was December 30 in US Eastern time. Figures below are a historical snapshot. Public endpoints and balances can change.

## Supply and wallet balances

Solana returned the mint and eight distinct candidate token accounts in a single finalized read at slot **488043639**, obtained at 03:27:48 UTC. The five positive balances sum to the full supply of **1,000,000,000 VFORG**. Three accounts held zero. For each row, the address links to the owner and the balance links to the token account.

| Public role | Owner address | VFORG |
| --- | --- | ---: |
| Pump.fun curve | [`JAoYJT8oyEvLbDZhLMHxM5NAS5x1m6xPftL2338jmQ74`](https://solscan.io/account/JAoYJT8oyEvLbDZhLMHxM5NAS5x1m6xPftL2338jmQ74) | [976,485,306.023547](https://solscan.io/account/C7qvzfKcvEULPgqGaNTW28HoaqnzqisNDkRGx6NmA87P) |
| Creator | [`AN98TMzUAaBZMPfT4cb4B8n4gpD8xpKkRHTERJRS8KPK`](https://solscan.io/account/AN98TMzUAaBZMPfT4cb4B8n4gpD8xpKkRHTERJRS8KPK) | [13,718,672.979906](https://solscan.io/account/Brayfid4xiRfviwkP4ZPcZkG83e5rmV1HCSMSPj7RZtP) |
| Unattributed | [`DDcQoXuVB8KUCNPG1zMzGmQmea24Aq7bbimQvCvugUMb`](https://solscan.io/account/DDcQoXuVB8KUCNPG1zMzGmQmea24Aq7bbimQvCvugUMb) | [6,649,535.37992](https://solscan.io/account/EdTJvPSK4fozP2BseiF8d8uUeptRNpytafVa6J3TovD2) |
| Transfer recipient | [`9z332Pxs4xaz7CdE4sYPEHu9a9qrxcUTkbvMXVo1q1Q8`](https://solscan.io/account/9z332Pxs4xaz7CdE4sYPEHu9a9qrxcUTkbvMXVo1q1Q8) | [2,500,000](https://solscan.io/account/2TcdqrNk8VPgESiyma9PQFuo3hmHazwFyF4JfgQkcb4g) |
| Unattributed | [`C6xVmWFeRoPxAYWAA2odqoE4LohtcvZnS3uoPFjzLyR3`](https://solscan.io/account/C6xVmWFeRoPxAYWAA2odqoE4LohtcvZnS3uoPFjzLyR3) | [646,485.616627](https://solscan.io/account/AihJEoxbQ5M4KQXj592SbsGFkeHquKgXKcDCpDQGzPf2) |
| Total | | 1,000,000,000 |

The mint used Token-2022 with six decimals. Mint, freeze, metadata pointer and metadata update authorities were all absent. Only metadata and its pointer appeared in the extension list. Exchange fees, launch costs and network fees are separate from any mint-level transfer fee.

The Pump.fun curve held 976,485,306.023547 VFORG. Outside the curve there were 23,514,693.976453 VFORG. The creator address held 1.3718673% of total supply. Shared control, a team allocation, a multisig treasury and a funded vesting schedule have **not been verified**. The table shows public balances only.

## Creator account activity

The [creator address](https://solscan.io/account/AN98TMzUAaBZMPfT4cb4B8n4gpD8xpKkRHTERJRS8KPK) signed the mint initialization. The nine finalized transactions returned for its [VFORG token account](https://solscan.io/account/Brayfid4xiRfviwkP4ZPcZkG83e5rmV1HCSMSPj7RZtP) reconcile to the snapshot balance. The initial transaction debited a net 5.569621 USDC and 0.003027450 SOL from the creator address. The network fee was 15,000 lamports, included in the SOL change. The transaction included account funding, a swap and a purchase.

| Time in UTC | Transaction by slot | Action | VFORG change |
| --- | ---: | --- | ---: |
| 2026-12-30 21:09:47 | [487938857](https://solscan.io/tx/3hYwAXj3NQ4zdUL667CncHg8FpYrUwJ4rD9e2hU3Y7DDxTffiHpKFQKsVQdgHysfvTiW53ezPc1xLTWfwasAgM1G) | Create and buy | 3,320,631.052082 |
| 2026-12-30 21:10:29 | [487939048](https://solscan.io/tx/232YpbQkuVJtYKwrNYqjgHoE3rbUa13t2DUQx97dX2yy1sfvPf68xHnzor9VoKUSWfZeo2Qe7hkvSgp8Zp5c8QFU) | Buy | 1,234,028.775926 |
| 2026-12-30 21:14:59 | [487940303](https://solscan.io/tx/4La38ZZLhfGUTx2qCS6hNHyNUGoGrhGJX1x4gaq1LiFfL85jn4syohi2oQr6hErU1riqBEqg1HtPM7sRYKjwGgRX) | Buy | 626,968.186965 |
| 2026-12-30 22:01:12 | [487953086](https://solscan.io/tx/3JkTqzvtVbqLgzuoi3mYuKe9YJKNpBKGEzPZJJY3Di6BxvzHXwGR6UmmN6zL3HQEL4YSWTWyjH2gskVvg73BH1H6) | Buy | 2,791,657.761104 |
| 2026-12-30 22:11:56 | [487956064](https://solscan.io/tx/2ahM7jAqQMS6ASsv5VAcx1ZEr4dABLYimHyMTP9MHForMfQ6Fjkfbf6e2MhEtqCF66118TEJdisQKsbq5EVEkYQg) | Buy | 2,717,214.202516 |
| 2026-12-30 23:07:33 | [487971481](https://solscan.io/tx/2kF5vhy83PZX6QPzovSQuVqi7tZeNLZG3B3bDBG8MTXaMQBsyRZRqzy1VBviTaeVV3QLsCb62wAQiENyhYty13WL) | Buy | 297,995.511607 |
| 2026-12-30 23:10:17 | [487972244](https://solscan.io/tx/5Q68tpPDc4tcm5JpAm9wdV2AJ1z9Y4Vs6fT5UsYQ2Nfhs7fdAk5iJE1kX9LDMFemdG5qBeXicEVzkeMp32DYiqhb) | Buy | 2,617,405.098417 |
| 2026-12-30 23:26:39 | [487976754](https://solscan.io/tx/U1jJTthoVz1TCGRiMC7yr4WKu3ufgDJv1eNWcZqVAobW6e7zKiiFH84CFGBY4D8DvsZGB4Xzbfj6Ytv1VtBjA8R) | Buy | 2,612,772.391289 |
| 2026-12-31 00:46:17 | [487998845](https://solscan.io/tx/2Zu8DPp79XUjQ6JJ7nwyq1Dx7LF3X2H4f1A9rMYFHtUmKsoPmmY7wDjFTakuKtSvD8km2ucmxZazebZC29GGPs8q) | Transfer | −2,500,000 |

The [2,500,000 VFORG transfer](https://solscan.io/tx/2Zu8DPp79XUjQ6JJ7nwyq1Dx7LF3X2H4f1A9rMYFHtUmKsoPmmY7wDjFTakuKtSvD8km2ucmxZazebZC29GGPs8q) reduced the creator balance from 16,218,672.979906 to 13,718,672.979906. The destination owner appears as the transfer recipient above. The transaction shows a checked token transfer. Its business purpose and any affiliation are unknown.

## Earlier mints

At 03:27:18 UTC, RugCheck returned **31 distinct earlier mints**. Jupiter reported a developer mint count of **39**. These sources can have different coverage. The count alone cannot identify any additional mints or establish how many came before VFORG. A separate Jupiter lookup at 03:29:52 UTC returned the same creator address for all 31 listed mints. The [mint list](../lib/pact-history.json) pairs RugCheck creation times with the name and symbol from each matching on-chain mint at finalized slot 488043639. Names and tickers can repeat. The mint address identifies each row.

All 31 have a linked finalized transaction in which the creator address signed and the exact mint was initialized. Each amount below is the creator's net debit in that transaction alone. The SOL column includes the effects of fees, account funding, swaps and any purchases. A zero indicates no net change in that asset. The columns cover SOL and USDC only. No conversion to US dollars was made. [Slot 487230583](https://solscan.io/tx/3ampRufo3rPN3KvfoWqYAbBxGdNLg9NrnLScFaHDNukpjn2Q32HhTzhzSfD6gP12PZiEsqewe8nDQ6GZr2jQojoF) also shows a net debit of 0.00019972 units of [another token](https://solscan.io/token/3NZ9JMVBmGAqocybic2c7LQCJScmgsAZ6vQqTDzcqmJh).

**The reported $5 experiments remain unverified.** The [December 25 launch](https://solscan.io/tx/5A8eFtSkUpqksY5FcoKe4rmxHRr8tTxEzTYvDEYHTYjschMqJvm17a3Vrq2iCWbVP7s37P5xTJqweAmcyStRUW1M) debited 5.063292 USDC plus 0.00302745 SOL. A [December 26 launch](https://solscan.io/tx/54Wi8DeryjCg2ojV7WGCCqg6fmGaYdCpWhTkmjHhC2MxAzWXEhip1hHPsukvt5xNhVFHqkEE1Gu2nHpPak1fFuuV) debited 12.151899 USDC plus 0.0030326 SOL. These records support small purchases in some cases. Amounts alone cannot establish experimental intent, eventual sales or losses, or why RugCheck issued its warning. Later dispositions and any disputes remain unverified for each mint.

| Report date in UTC | Earlier mint | Creation slot | SOL debit | USDC debit |
| --- | --- | ---: | ---: | ---: |
| 2026-12-29 | [`B5mqyiSsYYfbXYyMJAuSewzZxK8Hs3ca3HZooabupump`](https://solscan.io/token/B5mqyiSsYYfbXYyMJAuSewzZxK8Hs3ca3HZooabupump) | [487442917](https://solscan.io/tx/3uUHQUc6KkF3NXPzZpcN2umPBZewAPM3vppMK5ZMV9Gpgw7FW55EZWwZ2ANb3SuaGV46ySCGX7VRUHYDZ1CVeikU) | 0.0853735 | 0 |
| 2026-12-29 | [`Dje4hfa1CAU1b7dGNQ7ZjZvSvvu2NhboXaJk6Su9pump`](https://solscan.io/token/Dje4hfa1CAU1b7dGNQ7ZjZvSvvu2NhboXaJk6Su9pump) | [487262033](https://solscan.io/tx/4m9vTbnenung6UaM6NKorEvyMX6xBR2nhARkVjsUSLn9gtKjpnhVoMAHwkKAYAkgPZgNyfybeLk4wt66UiDAibJq) | 0.004410225 | 6 |
| 2026-12-29 | [`upex4HRrrCg44qpEzuT6MhPRW1RR1tUXxYjNeWkpump`](https://solscan.io/token/upex4HRrrCg44qpEzuT6MhPRW1RR1tUXxYjNeWkpump) | [487256203](https://solscan.io/tx/4WswYxkNziLnq9qVy9UBkGPjDVcqyMHsDBVR41gLsqAGk1eWb99qvWuoGAWEuwwkicqR71LLUdvyE6K89w3Q46f9) | 0.125466008 | 0 |
| 2026-12-29 | [`4cUGXUuGPP5YeZMtL1vsSSXZVLBE4iK4H2k4tcy1pump`](https://solscan.io/token/4cUGXUuGPP5YeZMtL1vsSSXZVLBE4iK4H2k4tcy1pump) | [487251864](https://solscan.io/tx/qvqipMZ5WAM172L2Rz3He9W64KkdGzfhf3b92kauXRujnTKXojg9F6ujw2DkhN92qJobwSiYkbrkFTUULcu3V7C) | 0.18561952 | 0 |
| 2026-12-29 | [`6Y3MzQzPnSy7RwuvFcX8qcHiQTi32JTy6EcnUkkTpump`](https://solscan.io/token/6Y3MzQzPnSy7RwuvFcX8qcHiQTi32JTy6EcnUkkTpump) | [487251328](https://solscan.io/tx/62XbBhgAsXWHzeSQWbgU7dCij81kSvcWoSQeG3ZX5hr4QwCXLHyrhX7bKS6v1CJ14ww9bGxnhynYZhT18YB6h6nD) | 0.153666 | 0 |
| 2026-12-29 | [`81iLikGkNWtGKJLe2LxXSdFa7QMZM5Jvfv3veAaUpump`](https://solscan.io/token/81iLikGkNWtGKJLe2LxXSdFa7QMZM5Jvfv3veAaUpump) | [487245106](https://solscan.io/tx/Dqbkt68nXJUbzMztN13anYEJFCZNi7iCg3YMhejCDrnafVN5LVajRGfbX8hMRn17SHHWyF3KB9NaTGB6G4rCKt3) | 0.155558513 | 0 |
| 2026-12-29 | [`3xZteM5BZTsjCPfXwpj6XxNomayM1Sw7VKbB49M2pump`](https://solscan.io/token/3xZteM5BZTsjCPfXwpj6XxNomayM1Sw7VKbB49M2pump) | [487243689](https://solscan.io/tx/45sWrCRP3oK7EM46k6WWkXU5qAANAf6DzJCXeDDSnujfncZeaKVYAvTAVNeCMCg6jb2hgAQMmCBGezoTiAYmhmy8) | 0.255789592 | 0 |
| 2026-12-29 | [`EZ4XekLJrb7B6QxME9SSR5Bo6CyHVmz3KgAL41bepump`](https://solscan.io/token/EZ4XekLJrb7B6QxME9SSR5Bo6CyHVmz3KgAL41bepump) | [487243334](https://solscan.io/tx/4vKSnxMAB9tBusC5aWDS8E3qjuT9s7di3N1PRipHgjMPDwAF8UHepoc57SayAXJ6WhjaYbyojZdtgjTJDgyd44AW) | 0.205668444 | 0 |
| 2026-12-29 | [`BHcyufxEdENE5atMFZhf7izmBRVm4thE5kct9ZZipump`](https://solscan.io/token/BHcyufxEdENE5atMFZhf7izmBRVm4thE5kct9ZZipump) | [487242299](https://solscan.io/tx/3WLLYVzkJR17cC5ivjgiMWcbLVf1MsdmCvwEA6ypZ4wGCiQaQLYqJZvYEwB64b6ro8U3SVYJD2qwsgB6CFatev5L) | 0.185616945 | 0 |
| 2026-12-29 | [`CsgG9TueJvtPtzGoSzhJ7mWrboit6Cd53QbkRHrppump`](https://solscan.io/token/CsgG9TueJvtPtzGoSzhJ7mWrboit6Cd53QbkRHrppump) | [487241309](https://solscan.io/tx/4QDn4wMKFK6ojFiNEvCueH2idk5Vn89w3PavT2DmAtS1UUMHnsgRLw4D992GQcfWLztrvTaqMtU9ZJSwMCB4tFbo) | 0.308964744 | 0 |
| 2026-12-29 | [`GmTeDr3r3ReXhPTa3HQRquDvZSUfC6zy7CHq7opPpump`](https://solscan.io/token/GmTeDr3r3ReXhPTa3HQRquDvZSUfC6zy7CHq7opPpump) | [487241122](https://solscan.io/tx/45tYiZezVQpsHWKpBX6ZyY68SbgU4fPKjbiUfJ6rvLUoPzZ1Pq6t7joCdUsUeiGYEmxpn7cJoEcwBA2Gya61qF1s) | 0.207698921 | 0 |
| 2026-12-29 | [`HnbU89mDFpSG5g2hUVD1LLkeR47x46YH2qAw6fmWpump`](https://solscan.io/token/HnbU89mDFpSG5g2hUVD1LLkeR47x46YH2qAw6fmWpump) | [487240943](https://solscan.io/tx/5NrrKVZGgfFVmwmsVp9cjgQtahxBRfE9HEBXUeWHEFHgfBnAKEZvDiKAYpiXj4nBCZLdEqMimrJKa7AcGJ6P5yFX) | 0.15706601 | 0 |
| 2026-12-29 | [`Ae8ArUYYqvVpYkJTpiA1iA4K8wxYseR8oguriLUppump`](https://solscan.io/token/Ae8ArUYYqvVpYkJTpiA1iA4K8wxYseR8oguriLUppump) | [487240592](https://solscan.io/tx/57jsQjaErjNfHjecqYufniNE4wXwyAjsCEwYRMd6yXW4K6Mpgaj5pN57P12jYk5XKq8XKJY1h9PBNZ3vJvkX46Qa) | 0.106433098 | 0 |
| 2026-12-29 | [`Csr69Y1p3nUJgWASJQkeAGQ3qnJwbjj1wMyWSsKHpump`](https://solscan.io/token/Csr69Y1p3nUJgWASJQkeAGQ3qnJwbjj1wMyWSsKHpump) | [487239769](https://solscan.io/tx/5c2knERYbvosUqKSjy71qvLctvsvf3giWipVapfbPq8ZnfvPFchFFUvRpRJCyKvn2RcQWNzjJksjBLcR7QpjWNDT) | 0.005924325 | 7.293032 |
| 2026-12-29 | [`CsC3XsjW9dvBjezRAhCzYuMbFkSNFpiprjVs7VLypump`](https://solscan.io/token/CsC3XsjW9dvBjezRAhCzYuMbFkSNFpiprjVs7VLypump) | [487230583](https://solscan.io/tx/3ampRufo3rPN3KvfoWqYAbBxGdNLg9NrnLScFaHDNukpjn2Q32HhTzhzSfD6gP12PZiEsqewe8nDQ6GZr2jQojoF) | 0.006049225 | 0 |
| 2026-12-27 | [`Cq7ZJ95n6xZcU6j4QrgDpgoZp6sUTk9U8sN7yx1tpump`](https://solscan.io/token/Cq7ZJ95n6xZcU6j4QrgDpgoZp6sUTk9U8sN7yx1tpump) | [486412763](https://solscan.io/tx/4KmA3DdA9yjaNH8ihXxtVdoLcbKNmdVSH5NsmwmtDj3yV6BnEVahrnb4wfqJRmxU2UKnbjGzi6RtmvifC6UyBmhY) | 0.0059269 | 4.558461 |
| 2026-12-26 | [`CfrcZjQoeVaw1VvXDkaeectoDutVKupmK8J6TLZEpump`](https://solscan.io/token/CfrcZjQoeVaw1VvXDkaeectoDutVKupmK8J6TLZEpump) | [486367995](https://solscan.io/tx/5pfX5aRVMqTjF152z4AStbAcSq5gCGPqK6r4qxstaR1eDCYc5yxpZT9wuSyyFyfrUe2fdwmSTS5mXoYkiuPvb34j) | 0.005903725 | 5.470027 |
| 2026-12-26 | [`ECVUAvP5mD6beeZhSrx7ZVbW8HCbPijakMdKMtwipump`](https://solscan.io/token/ECVUAvP5mD6beeZhSrx7ZVbW8HCbPijakMdKMtwipump) | [486318024](https://solscan.io/tx/4AkefFdTY3VuJhHB5kmvYDVGfUwDWL7WssPSfMaz3EyyESr2i4RQMQCAGLNwEzJRTsBUGxeDvkwPKMTCu3Whtjqp) | 0.004410225 | 5.063292 |
| 2026-12-26 | [`8Ah2w5HJpYEK6dM5J1jH8GUEaL84d1VA1tBJkQFLpump`](https://solscan.io/token/8Ah2w5HJpYEK6dM5J1jH8GUEaL84d1VA1tBJkQFLpump) | [486303185](https://solscan.io/tx/5UvoM4VYbzB6PMUCSPasdFmiiJcp3pfPHptCpyzT1cVEc3GtvUqnmFkf616QAGD44E2VuwSnVGsxWvJM5KfFULzN) | 0.004415375 | 6.214684 |
| 2026-12-26 | [`HgEWtX7GYrkW2XMr2gC5h8h5FSrtuU2FQWpqengapump`](https://solscan.io/token/HgEWtX7GYrkW2XMr2gC5h8h5FSrtuU2FQWpqengapump) | [486288619](https://solscan.io/tx/cNqvYYCiYd47RhQ6FfL3q9Km5iUjfszYmnyrJ3WpnV71tVcHZ2kLhHuXjdP5kj1MWeCwznabLYtXPRzdzjcBoiE) | 0.0044231 | 7.068355 |
| 2026-12-26 | [`2viZuqeV4f2ejS3wa6K6PnRMuYJNYqh5wBuWRtJWpump`](https://solscan.io/token/2viZuqeV4f2ejS3wa6K6PnRMuYJNYqh5wBuWRtJWpump) | [486283840](https://solscan.io/tx/5Xq9LZPGBy8tj8B4oQYPDAo3S9Qx2L8PmAPzpXVH6qcHcCGJ6x3HNCuAv4SLk4zxYZtBWFD5ePpFtmnL4dDdUdxE) | 0.105408369 | 0 |
| 2026-12-26 | [`2xXurYVRY7UC1GoSJaujG4X5yGent459vzP4noZ1pump`](https://solscan.io/token/2xXurYVRY7UC1GoSJaujG4X5yGent459vzP4noZ1pump) | [486244639](https://solscan.io/tx/5p51BaMv6PGYQSAHwfaa4NfNaT7YEnVYbxgRngzMbTqYJMfck3jf5VHpvhTXcQ5Vrk1hLEoK5519xhyhL3axsS87) | 0.105421175 | 0 |
| 2026-12-26 | [`8uQSn6cNzWWMJCQo3Rtj9AeuXHw6GEx9Q59rLDYhpump`](https://solscan.io/token/8uQSn6cNzWWMJCQo3Rtj9AeuXHw6GEx9Q59rLDYhpump) | [486224845](https://solscan.io/tx/3ckRScPGrbxhSpKCcKdaMvkEbNDEDHMaVscqHsvotRJxyM2o93AgsZacHA78YjmWwK9MHLLy75HjuJPmYfvXdyxF) | 0.155525038 | 0 |
| 2026-12-26 | [`2AP4sh4PLBD1TioN3XfciB3FHzzeU1pLvPffjjsopump`](https://solscan.io/token/2AP4sh4PLBD1TioN3XfciB3FHzzeU1pLvPffjjsopump) | [486071234](https://solscan.io/tx/5nCaynRW6joZPkfGVwb9w8cZLz8R53WS1PZJfdy7gXsUyNUX9KzThTjcGGoAtntBup4nLdMRYU4mHqed9GmG3mBM) | 0.254409392 | 0 |
| 2026-12-26 | [`HJgYYmHai3S9KpVXnP3Ai4nNb3QNJwnbvGGQWsyWpump`](https://solscan.io/token/HJgYYmHai3S9KpVXnP3Ai4nNb3QNJwnbvGGQWsyWpump) | [486065740](https://solscan.io/tx/54Wi8DeryjCg2ojV7WGCCqg6fmGaYdCpWhTkmjHhC2MxAzWXEhip1hHPsukvt5xNhVFHqkEE1Gu2nHpPak1fFuuV) | 0.0030326 | 12.151899 |
| 2026-12-26 | [`ANyvFNDenomA6WGJoWewhMbT13qgn8kZZCMxCZLCpump`](https://solscan.io/token/ANyvFNDenomA6WGJoWewhMbT13qgn8kZZCMxCZLCpump) | [486046432](https://solscan.io/tx/254Y25FZpEdNHqAYbM6SDdKwCpp4s5FkVN2xwLFbqr5LvA8Rw7wRYBwuynJg4X8MAVtMpxkNpmscGbFWSEDoF6Xr) | 0.02382036 | 0 |
| 2026-12-26 | [`Cum78MCmwnshE4ooDSY9QiTUmUBbauvetsvwxwYLpump`](https://solscan.io/token/Cum78MCmwnshE4ooDSY9QiTUmUBbauvetsvwxwYLpump) | [486037101](https://solscan.io/tx/4bYvadY8Kjyhhp8f55cdQauuvc4Li97iKBTrJSUjmCuYKR8XqhV7SE1um2iT7iGyewyVozmxdRpjjQYqWY4X7bL3) | 0.0030429 | 6.07595 |
| 2026-12-25 | [`EfuYP5jq2v57FNNM23rp8VcrvffNKdJPA6sctcy3pump`](https://solscan.io/token/EfuYP5jq2v57FNNM23rp8VcrvffNKdJPA6sctcy3pump) | [485918579](https://solscan.io/tx/5C3hzpwHRzsJ5XmsT59XbDZq7vYrTZniwbympDpAZiS2YS9BaDUSHWeHdNdQM5pnbapxfG2NmRc6ZT9dTi7DYBY6) | 0.003035175 | 6.776709 |
| 2026-12-25 | [`3wJKRVYtTC4Nm9nXfeGvheyp5TLNNr5u9aniKehgpump`](https://solscan.io/token/3wJKRVYtTC4Nm9nXfeGvheyp5TLNNr5u9aniKehgpump) | [485650262](https://solscan.io/tx/5A8eFtSkUpqksY5FcoKe4rmxHRr8tTxEzTYvDEYHTYjschMqJvm17a3Vrq2iCWbVP7s37P5xTJqweAmcyStRUW1M) | 0.00302745 | 5.063292 |
| 2026-12-23 | [`HBiAPEeTa6owowJAwi2Cg6AtuVV3UeGHTqt3e9Lppump`](https://solscan.io/token/HBiAPEeTa6owowJAwi2Cg6AtuVV3UeGHTqt3e9Lppump) | [485188763](https://solscan.io/tx/91PMaV4wWpHgKwZJuW4ZTqKKJf1afEGDcj9Jw7x6RGVDbsWrUcaQbPxaLt7a3RKaKMN2SzTzp6MYiJn7et5VWPx) | 0.004405075 | 7.594937 |
| 2026-12-22 | [`ECUFteC7Jy1n8t4gNJjGt3yiUErqiM8sakr8N6erpump`](https://solscan.io/token/ECUFteC7Jy1n8t4gNJjGt3yiUErqiM8sakr8N6erpump) | [484508532](https://solscan.io/tx/LiVPcgBLFxmPqJSeJwdPkuzn5rbimpgLPrW6Kcj8cdkwj67tNWnRY8Z5UGEQ3bzY7ZwLpzphrsGodAJnGfEb4ip) | 0.00699295 | 4.558461 |

## What the project still needs to substantiate

- **Treasury.** Review the [treasury proposal](VFORG_TREASURY.md). Publish the approved multisig account and vault, threshold, signers' public roles, spending limits, funding receipts, fee destinations and recovery process. Establish authority through public records and signed disclosures.
- **Prior launches.** For each mint, document purpose, wallet roles, related funds, subsequent sales or transfers, liquidity changes, final disposition and unresolved disputes. Reconcile any additional addresses with evidence.
- **Provider review.** Read the [draft review request](RUGCHECK_REVIEW.md) for questions on the mints and criteria behind the warning. Supply only verifiable corrections, preserve the original finding and publish the dated response. This record does not claim a correction was submitted or accepted.
- **Team holdings and vesting.** Publish an approved address register and explain the 2,500,000 transfer. Link every claimed lock to its mainnet program, funding transaction, stream or escrow, beneficiary, schedule, release terms and current balance. [Devnet tests](DEVNET_EVIDENCE.md) involved separate test mints.
- **Case study.** Have the project and a separate reviewer sign and date their respective statements. Keep the same scoring rules and disclose later changes alongside this snapshot.

## Rechecking the records

1. Open the provider links above. Compare exact mint and creator addresses, the warning, mint status and list coverage. Look up earlier addresses using [Jupiter token search](https://api.jup.ag/tokens/v2/search?query=B5mqyiSsYYfbXYyMJAuSewzZxK8Hs3ca3HZooabupump).
2. Use [getMultipleAccounts](https://solana.com/docs/rpc/http/getmultipleaccounts) with finalized commitment and parsed JSON for the mint and distinct token accounts. Verify program, mint, decimals and owners. Add raw integer amounts before converting to display units. A new read is a new snapshot.
3. Use [getSignaturesForAddress](https://solana.com/docs/rpc/http/getsignaturesforaddress) and [getTransaction](https://solana.com/docs/rpc/http/gettransaction) with finalized commitment. Verify the transaction succeeded, its signature, signers, slot, mint initialization, instruction details and before/after token balances. These reads supported transaction version 1. Inspect transfers separately from swaps. A provider timestamp can differ from a block time.
