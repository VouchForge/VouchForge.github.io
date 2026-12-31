// Verify the exact artifact that will be served below a repository subdirectory.
import assert from 'node:assert/strict'
import { lstatSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, posix } from 'node:path'
import { fileURLToPath } from 'node:url'

const dist = fileURLToPath(new URL('../dist/', import.meta.url))
const files = readdirSync(dist, { recursive: true, withFileTypes: true }).flatMap(entry => {
  assert(!entry.isSymbolicLink(), 'Symlinks are not allowed in the static build')
  return entry.isFile() ? [join(entry.parentPath, entry.name).slice(dist.length).replaceAll('\\', '/')] : []
})
for (const path of files) {
  assert(!/(^|\/)\.|\.(?:map|ts|tsx|mts|sql|rs|toml|env|pem|json)$/.test(path), 'Unexpected output ' + path)
  assert(/^(?:assets\/|type\/|(?:index\.html|devnet\.mjs|THIRD_PARTY_NOTICES\.txt)$|[^/]+\.(?:svg|png|webp|avif|ico|jpe?g)$)/.test(path),
    'Unrecognized public asset ' + path)
}
for (const required of ['index.html', 'devnet.mjs', 'THIRD_PARTY_NOTICES.txt', 'favicon.svg']) {
  assert(files.includes(required) && lstatSync(join(dist, required)).size > 0, 'Missing ' + required)
}
const read = path => readFileSync(join(dist, path), 'utf8')
const html = read('index.html')
assert.match(html, /<html[^>]*\bdata-portable="true"/)
assert.match(html, /<script[^>]+src="\.\/assets\//)
function localReference(path, ref) {
  if (/^(?:data:|https?:|#)/.test(ref)) return
  assert(!ref.startsWith('/'), 'Root-relative URL in ' + path + ' breaks Pages hosting: ' + ref)
  const resolved = posix.normalize(posix.join(dirname(path), ref.split(/[?#]/)[0]))
  assert(files.includes(resolved), 'Missing local asset ' + resolved)
}
for (const [, ref] of html.matchAll(/(?:src|href)="([^"]+)"/g)) localReference('index.html', ref)
for (const path of files.filter(path => path.endsWith('.css'))) {
  for (const [, ref] of read(path).matchAll(/url\(\s*["']?([^"')\s]+)["']?\s*\)/g)) localReference(path, ref)
}
console.log('Verified ' + files.length + ' public files and relative HTML/CSS asset paths')
