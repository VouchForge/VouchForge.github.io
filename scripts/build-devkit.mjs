// Isolate the Solana SDK's dependency tree so a plain root npm ci stays portable.
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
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
for (const file of ['devnet.mjs', 'THIRD_PARTY_NOTICES.txt']) {
  copyFileSync(join(kit, file), new URL('../public/' + file, import.meta.url))
}
