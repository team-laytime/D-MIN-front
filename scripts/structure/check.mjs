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
    assert.doesNotMatch(text, /\bimport\s+(?:[^'"\n]+\s+from\s+)?['"][^'"]+\.css['"]/, `Component styles must live with Emotion components: ${file}`)
  }
  if (file.startsWith(src)) assert.doesNotMatch(text, /StyleScope\.jsx|useCssClassNames|withStyles\(|scopeMarkup\(/, `Legacy style bridge remains: ${file}`)
}
const componentFiles = walk(join(src, 'components'))
assert.equal(componentFiles.some(p => p.endsWith('.css')), false, 'Component CSS must be colocated Emotion styled definitions')
assert.equal(walk(src).some(p => /\.tsx?$/.test(p)), false, 'This project uses JavaScript and JSX')
assert.equal(existsSync(join(src, 'styles/StyleScope.jsx')), false, 'Remove the CSS Modules context bridge')
for (const name of ['Panel', 'Screen', 'Stats', 'DataTable', 'Chip', 'StatusIndicator']) {
  assert.match(readFileSync(join(src, `components/common/${name}.jsx`), 'utf8'), /@emotion\/styled/, `Common component must own its styles: ${name}`)
}
const dependencies = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).dependencies
assert.ok(dependencies['@emotion/react'] && dependencies['@emotion/styled'], 'Emotion dependencies are required')
assert.equal(walk(join(src, 'utils')).some(p => p.endsWith('.jsx')), false, 'Presentation belongs in components, not utils')
assert.equal(walk(join(src, 'hooks')).some(p => p.endsWith('.jsx')), false, 'Hooks expose state and handlers; dialogs belong in components')
console.log(JSON.stringify({ sourceFiles: source.length, relativeImports: imports, pages: walk(join(src, 'pages')).filter(p => p.endsWith('.jsx')).length, cssModules: 0, emotionFiles: source.filter(p => readFileSync(p, 'utf8').includes('@emotion/styled')).length, language: 'JS/JSX', result: 'passed' }))
