// Use the normal npm registry and the committed locks. No installation, lifecycle hooks or auto-fix.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

let blocked = false
for (const cwd of ['.', 'devkit', 'contracts/pactlock']) {
  const { packages } = JSON.parse(readFileSync(join(cwd, 'package-lock.json'), 'utf8'))
  for (const [name, pkg] of Object.entries(packages)) {
    if (!name) continue
    assert(
      pkg.resolved?.startsWith('https://registry.npmjs.org/') &&
        /^sha512-[a-zA-Z0-9+/]{86}==$/.test(pkg.integrity),
      'Check registry or integrity for ' + cwd + '/' + name,
    )
  }
  const result = spawnSync('npm', ['audit', '--package-lock-only', '--ignore-scripts', '--json'], {
    cwd,
    timeout: 120000,
    encoding: 'utf8',
  })
  assert([0, 1].includes(result.status), 'Could not complete npm audit for ' + cwd)
  const report = JSON.parse(result.stdout)
  assert(
    !report.error && report.auditReportVersion === 2 && report.vulnerabilities,
    'Missing audit data for ' + cwd,
  )
  console.log(cwd, report.metadata.vulnerabilities)
  for (const [name, item] of Object.entries(report.vulnerabilities)) {
    for (const issue of item.via) {
      if (typeof issue === 'string') continue // Transitive summary. Check the underlying advisory once.
      const browserOnly =
        cwd === 'devkit' &&
        name === 'bigint-buffer' &&
        issue.severity === 'high' &&
        issue.url === 'https://github.com/advisories/GHSA-3gc7-fjrx-p6mg' &&
        item.nodes.length === 1 &&
        item.nodes[0] === 'node_modules/bigint-buffer' &&
        packages[item.nodes[0]]?.integrity ===
          'sha512-trfYco6AoZ+rKhKnxA0hgX0HAbVP/s808/EuDSe2JDzUnCp/xAsli35Orvk67UrTEcwuxZqYZDmfA2RXJgxVvA=='
      console.log(name, issue.severity, issue.url, browserOnly ? '(devnet browser-only exception)' : '')
      if (['high', 'critical'].includes(issue.severity) && !browserOnly) blocked = true
    }
  }
}
assert(!blocked, 'High or critical npm advisory needs review')
