// Isolate the Solana SDK's dependency tree so a plain root npm ci stays portable.
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

const kit = fileURLToPath(new URL('../devkit/', import.meta.url))
function npm(...args) {
  execFileSync(process.execPath, [process.env.npm_execpath, ...args], { cwd: kit, stdio: 'inherit' })
}
const marker = join(kit, 'node_modules', '.pactlaunch-install')
const version = createHash('sha256')
  .update(readFileSync(join(kit, 'package.json')))
  .update(readFileSync(join(kit, 'package-lock.json')))
  .update([process.platform, process.arch, process.versions.node].join('/'))
  .digest('hex')
if (!existsSync(marker) || readFileSync(marker, 'utf8') !== version) {
  npm('ci', '--ignore-scripts', '--no-audit', '--no-fund')
  writeFileSync(marker, version)
}
npm('run', 'build')
// Fail early when the public UI types drift from the signed code.
const declarations = readFileSync(join(kit, 'devnet.d.mts'), 'utf8')
if (declarations !== readFileSync(new URL('../lib/devnet.d.mts', import.meta.url), 'utf8')) {
  throw Error('Review the changed devnet interface and update lib/devnet.d.mts before release.')
}
// An older build copied a standalone executable here. It is now part of the SRI-bound entry.
rmSync(new URL('../public/devnet.mjs', import.meta.url), { force: true })
copyFileSync(join(kit, 'THIRD_PARTY_NOTICES.txt'), new URL('../public/THIRD_PARTY_NOTICES.txt', import.meta.url))
