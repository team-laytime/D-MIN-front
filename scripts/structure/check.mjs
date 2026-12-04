import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, extname, join, resolve } from 'node:path'
const root = resolve(import.meta.dirname, '../..')
const src = join(root, 'src')
const walk = dir => readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)])
for (const folder of ['pages', 'components', 'api', 'stores', 'hooks', 'utils', 'styles']) assert.ok(existsSync(join(src, folder)), `Missing layer: ${folder}`)
for (const folder of ['screens', 'lib', 'state', 'ui']) assert.equal(existsSync(join(src, folder)), false, `Legacy layer remains: ${folder}`)
const source = walk(src).filter(p => /\.[jm]sx?$/.test(p))
let imports = 0
for (const file of [...source, ...walk(join(root, 'tools')).filter(p => p.endsWith('.mjs')), ...walk(join(root, 'scripts')).filter(p => p.endsWith('.mjs'))]) {
  const text = readFileSync(file, 'utf8')
  for (const match of text.matchAll(/(?:\bfrom\s*|\bimport\s*(?:\(\s*)?)["'](\.[^"']+)["']/g)) {
    const target = resolve(dirname(file), match[1])
    assert.ok(existsSync(target), `Broken import: ${file} -> ${match[1]}`)
    imports++
  }
  if (file.startsWith(join(src, 'pages')) && extname(file) === '.jsx') {
    assert.ok(text.split('\n').length < 30, `Page must compose feature components: ${file}`)
    assert.doesNotMatch(text, /(?:from|import)\s*['"][^'"]*(?:\/api\/|\/stores\/)/, `Page owns business state: ${file}`)
  }
  if (file.startsWith(join(src, 'components'))) {
    assert.doesNotMatch(text, /\bimport\s+['"][^'"]+\.css['"]/, `Feature CSS must be an explicitly imported module: ${file}`)
  }
}
assert.equal(walk(join(src, 'utils')).some(p => p.endsWith('.jsx')), false, 'Presentation belongs in components, not utils')
assert.equal(walk(join(src, 'hooks')).some(p => p.endsWith('.jsx')), false, 'Hooks expose state and handlers; dialogs belong in components')
console.log(JSON.stringify({ sourceFiles: source.length, relativeImports: imports, pages: walk(join(src, 'pages')).filter(p => p.endsWith('.jsx')).length, cssModules: walk(join(src, 'components')).filter(p => p.endsWith('.module.css')).length, result: 'passed' }))
