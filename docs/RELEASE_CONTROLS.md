# PactLaunch release controls

This release permits **devnet wallet actions only**. The token scanner reads mainnet data. Neither a successful build nor a complete holder report approves mainnet signing.

## What runs on each release

The portable and PactLock jobs run with read-only repository permissions. Upload and deployment remain limited to pushes to `pcmmns/PactLaunch` on `main`. The deployment job requires both validation jobs and uses the `github-pages` environment.

The release bundles the wallet client with the UI. The production HTML contains SHA-384 integrity attributes for the entry script and stylesheet. A Content Security Policy allows just the approved script digest, local styles and fonts, local or embedded images, and the required API connections. The policy disables base tags, form submissions and embedded frames. Development mode uses Vite's normal module loader on loopback. Test the compiled build separately.

The build writes `dist/signing-policy.txt` and `dist/SHA256SUMS`. The first binds the control state to the exact JS digest. The second lists every other deployed file. After the tests, CI rechecks the artifact, verifies that modified copies fail, and records the manifest digest and signing state in the Actions summary. Keep that summary as an independent reference. An attacker who could replace the HTML, script and manifest together could also replace their digests.

## Verify before approval

Use Node 24. Run these checks from the repository root in a clean checkout. The advisory check contacts the npm registry. No wallet or private key is required.

```sh
npm ci --ignore-scripts --no-audit --no-fund
node scripts/audit-locks.mjs
npm test
npm run build
node --test devkit/test.mjs devkit/*.test.mjs
node --test scripts/verify-release.test.mjs
node scripts/verify-site.mjs
(cd dist && sha256sum --check --strict SHA256SUMS && sha256sum SHA256SUMS)
npm run preview
```

1. Open the preview as a top-level page on loopback. Check all six feeds, charts, fonts, export, launch and vesting. Review browser console messages for blocked resources. A wallet running in an iframe must be refused. Try the paused build below with a separate disposable test wallet. Do not connect a real asset wallet.
2. Check the reviewed commit, advisory output and both CI jobs. Compare the manifest digest from the upstream push with the public `SHA256SUMS` file after deployment. Verify each deployed asset against that trusted list. Recheck the official URL, release policy and wallet restrictions in a fresh tab. Preview and branch builds cannot publish Pages through this workflow.
3. Reconcile any pending devnet receipts before authorizing replacement requests. Test recipient recovery separately. Keep an independent, documented claim route available during a signing pause.

All three npm lockfiles must reference the official registry with SHA-512 integrity. New high and critical advisories block the build. A narrow exception covers [GHSA-3gc7-fjrx-p6mg](https://github.com/advisories/GHSA-3gc7-fjrx-p6mg) for the exact locked `bigint-buffer` 1.1.5 archive in the devnet browser build. This relies on disabling install scripts and using the JavaScript browser implementation. Keep the advisory visible, review the emitted bundle on every dependency change, and remove the exception before moving the wallet client to another runtime or approving real funds. Resolve or document moderate notices separately. Review the Rust dependency graph and executable before considering the separate custom contract.

## Pause new wallet operations

The optional repository Actions variable `PACT_DEVNET_SIGNING` accepts `enabled` (default) or `paused`. An unknown value fails the build. The signing guard requires a fresh, matching policy from the official HTTPS Pages path or a loopback preview. It rejects frames, a controlling service worker, redirects, missing or mismatched integrity, stale responses and excessive clock skew. A failed fetch leaves signing unavailable. Reading reports remains possible.

1. Set the variable to `paused`. Publish a reviewed release from upstream main. **Changing the variable alone does not update a static site.** Allow for Pages propagation. If publication is unavailable, use the repository owner's incident procedure to take the affected site offline.
2. Verify the public policy reads `PactLaunch devnet paused` followed by the reviewed script digest. Check in both a new and a previously opened tab that the next wallet operation is refused. Preserve public transaction references, the deployment revision and the last known-good artifact. A pause cannot reverse an action already sent.
3. Restore `enabled` only after reconciling receipts, reviewing the cause and approving a fresh deployment. Retest the live policy and both transaction types.

For a local pause exercise, run `PACT_DEVNET_SIGNING=paused npm run build` and then `npm run preview`. Restore the regular local build with `npm run build`.

## Controls the repository owner must verify

- Protect `main` with required review, successful status checks on the exact commit and restricted bypass access. Require independent review of changes to wallet handling, dependency pins and deployment workflows. Limit administrator access, require strong authentication and document recovery.
- Restrict the [deployment environment](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments) to the main branch. Configure a required reviewer and prevent self-approval where supported. Verify Pages HTTPS enforcement. Review access to the signing variable and deployment logs. These account settings are outside this patch.
- Before any real funds, use a dedicated origin with response headers including `Content-Security-Policy: frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, restricted browser permissions and transport security. [The framing directive requires an HTTP header](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/frame-ancestors). The in-app top-level check protects wallet actions on Pages but cannot prevent the entire page from being embedded. Shared-origin projects, untrusted extensions and compromised hosting remain outside this browser guard.
- Move real-money policy enforcement to independently controlled infrastructure. Require production network and program attestation, dedicated RPC providers, independent confirmation, incident monitoring and a tested emergency pause. Never place provider secrets, seed phrases, signing material or reusable signed payloads in Pages assets or release logs.
