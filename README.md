# PactLaunch

PactLaunch is a static launchpad prototype exploring transparent, inspectable token-launch disclosures. It demonstrates how a buyer-facing project page could present allocations, creator commitments, vesting, liquidity terms, public wallet disclosures, and admin controls.

The interface uses an obsidian, silver, and amber-gold visual identity based on the supplied PactLaunch branding. `pactlaunch-mark.svg` is the shared logo artwork; `favicon.svg` adapts it for browser tabs.

## What works in this prototype

- Explore and filter fictional sample launches.
- Inspect a project's creator-entered launch rules and their verification status.
- See a per-project disclosure checklist that distinguishes entered information from missing fields without claiming verification.
- Create a project draft in memory, including allocation breakdowns, wallet disclosures, bond terms, and admin controls.
- Enforce that the four token allocation categories total 100%, and that the initial per-address cap does not exceed the sale allocation.
- Preview and edit a profile in the current browser tab.
- Use the responsive dashboard and project pages on mobile-sized screens.

## What is not implemented

- This is plain HTML, CSS, and browser JavaScript. There is no frontend framework, backend/API, database, real authentication, or persistent storage.
- Project drafts and profile edits are held in memory and disappear on refresh.
- The wallet button is a notice only. No wallet, RPC, indexer, blockchain, transaction, token, smart contract, escrow, vesting, or liquidity lock is connected.
- The PactLaunch X link is a social profile link only; it does not authenticate an account or connect a wallet.
- Selecting a chain is descriptive metadata only. A project's disclosures are not independently verified or enforced.
- All sample projects and example bond amounts are fictional. No token sale, fundraising, investment, or financial benefit is offered or guaranteed.
- Do not enter private keys, seed phrases, or other secrets. Wallet fields are for public addresses only.

## Run locally

Serve this directory with any static web server, for example:

```sh
python3 -m http.server 4173
```

Then open `http://localhost:4173`.

## Suggested next steps

1. Choose one initial chain and define the exact rules and evidence required for each launch disclosure.
2. Add a backend, durable storage, and real authentication before treating drafts or profiles as accounts.
3. Threat-model and security-review the architecture before wallet integration.
4. Build and test a minimal testnet launch flow only after the application and disclosure model are stable. Do not treat a UI disclosure as contract enforcement.
