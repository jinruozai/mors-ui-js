// Exercise only what a consumer gets. No workspace resolver, bundler or DOM globals.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'

const read = (file) => readFileSync(file, 'utf8')
const temp = mkdtempSync(join(tmpdir(), 'mors-ui-'))
try {
  const [archive] = JSON.parse(
    execFileSync(
      process.execPath,
      [process.env.npm_execpath, 'pack', '--ignore-scripts', '--json', '--pack-destination', temp],
      { encoding: 'utf8' },
    ),
  )
  const pkg = join(temp, 'node_modules', archive.name)
  mkdirSync(pkg, { recursive: true })
  execFileSync('tar', ['-xzf', join(temp, archive.filename), '-C', pkg, '--strip-components=1'])
  const manifest = JSON.parse(read(join(pkg, 'package.json')))
  assert.deepEqual(Object.keys(manifest.dependencies ?? {}), [], 'Runtime dependencies must be reviewed')
  const src = join(pkg, 'src')
  const visited = new Set()
  const visiting = new Set()
  const layer = (file) => relative(src, file).split(/[\\/]/)[0]
  function check(file) {
    if (visited.has(file)) return
    assert(!visiting.has(file), 'Circular dependency at ' + relative(src, file))
    visiting.add(file)
    const code = read(file)
    const refs = file.endsWith('.css')
      ? Array.from(code.matchAll(/@import\s+['"]([^'"]+)['"]/g), (m) => m[1])
      : ts.preProcessFile(code, true, true).importedFiles.map((f) => f.fileName)
    for (const ref of refs) {
      const dest = resolve(dirname(file), ref)
      const a = layer(file),
        b = layer(dest)
      const shared = ['core.js', 'state.js'].includes(b)
      const entry = ['index.js', 'style.css'].includes(a)
      assert(
        ref.startsWith('.') &&
          b !== '..' &&
          (entry ||
            a === b ||
            (['standard', 'editor', 'game'].includes(a) && (shared || b === 'standard'))),
        'Invalid import ' + relative(src, file) + ' → ' + ref,
      )
      check(dest)
    }
    visiting.delete(file)
    visited.add(file)
  }
  writeFileSync(join(temp, 'package.json'), '{"type":"module"}')
  copyFileSync('tests/usage.ts', join(temp, 'usage.ts'))
  copyFileSync('tests/tsconfig.json', join(temp, 'tsconfig.json'))
  execFileSync(process.execPath, [resolve('node_modules/typescript/bin/tsc'), '--noEmit', '-p', temp], {
    stdio: 'inherit',
  })
  const programs = Object.values(manifest.exports).filter((item) => item.types)
  const program = ts.createProgram(
    programs.map((item) => join(pkg, item.types)),
    { module: ts.ModuleKind.NodeNext, types: [] },
  )
  const checker = program.getTypeChecker()
  const probe = join(temp, 'consumer.mjs')
  writeFileSync(probe, 'export const load = name => import(name)')
  const { load } = await import(pathToFileURL(probe))
  for (const [key, entry] of Object.entries(manifest.exports)) {
    check(join(pkg, entry.import ?? entry))
    if (typeof entry === 'string') continue
    const source = program.getSourceFile(join(pkg, entry.types))
    const names = checker
      .getExportsOfModule(checker.getSymbolAtLocation(source))
      .filter((symbol) => {
        const declared = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol
        return declared.flags & ts.SymbolFlags.Value
      })
      .map((s) => s.name)
    const name = manifest.name + key.slice(1)
    assert.deepEqual(
      Object.keys(await load(name)).sort(),
      names.sort(),
      name + ' types and runtime exports disagree',
    )
  }
  console.log(
    'Verified',
    Object.keys(manifest.exports).length,
    'entry points and',
    visited.size,
    'modules and styles in the packed library.',
  )
} finally {
  rmSync(temp, { recursive: true, force: true })
}
