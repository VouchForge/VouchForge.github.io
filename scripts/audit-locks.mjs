// Audit the committed dependency graphs with no install, lifecycle hooks or auto-fix.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const converter = '@layerzerolabs/bigint-buffer-shim'
const registry = 'https://registry.npmjs.org/'
let blocked = false
for (const cwd of ['.', 'devkit', 'contracts/pactlock']) {
  const { packages } = JSON.parse(readFileSync(join(cwd, 'package-lock.json'), 'utf8'))
  let converters = 0
  for (const [name, pkg] of Object.entries(packages)) {
    if (!name) continue
    assert(
      pkg.resolved?.startsWith(registry) && /^sha512-[a-zA-Z0-9+/]{86}==$/.test(pkg.integrity),
      'Check registry or integrity for ' + cwd + '/' + name,
    )
    // npm keeps the import name in the install path for aliases. Reject a
    // reintroduced native package regardless of its path or advisory status.
    assert(!pkg.resolved.startsWith(registry + 'bigint-buffer/'), 'Native bigint-buffer is disallowed')
    if (name.endsWith('/bigint-buffer')) {
      converters++
      assert.equal(pkg.name, converter)
      assert.equal(pkg.version, '4.0.28')
      assert.equal(pkg.resolved, registry + converter + '/-/bigint-buffer-shim-4.0.28.tgz')
      assert.equal(
        pkg.integrity,
        'sha512-gkd5lFpynBQ77txtfHDyFXaGtdPiZL644YwHutpk4v4yLTl0SmUfRbxVBS7p9Bilr0iO5O3yJkgnpDFePKUaNg==',
      )
    }
  }
  assert.equal(converters, cwd === 'devkit' ? 1 : 0, 'Unexpected token converter in ' + cwd)
  const result = spawnSync(
    'npm',
    ['audit', '--registry=' + registry, '--package-lock-only', '--ignore-scripts', '--json'],
    { cwd, timeout: 120000, encoding: 'utf8' },
  )
  assert([0, 1].includes(result.status), 'Could not complete npm audit for ' + cwd)
  const report = JSON.parse(result.stdout)
  const counts = report.metadata?.vulnerabilities
  assert(
    !report.error &&
      report.auditReportVersion === 2 &&
      report.vulnerabilities &&
      Number.isInteger(counts?.total),
    'Missing audit data for ' + cwd,
  )
  console.log(cwd, counts)
  for (const [name, item] of Object.entries(report.vulnerabilities)) {
    for (const issue of item.via) {
      if (typeof issue !== 'string') console.log(name, issue.severity, issue.url)
    }
  }
  if (result.status !== 0 || counts.total !== 0 || Object.keys(report.vulnerabilities).length)
    blocked = true
}
assert(!blocked, 'npm advisory found. Review dependencies before release.')
