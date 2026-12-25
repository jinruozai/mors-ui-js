// Exercise only what a consumer gets. No workspace resolver, bundler or DOM globals.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import {
  realpathSync,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'

const read = (file) => readFileSync(file, 'utf8')
const temp = realpathSync(mkdtempSync(join(tmpdir(), 'mors-ui-')))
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
  const lock = JSON.parse(read('package-lock.json'))
  assert.equal(lock.version, manifest.version, 'Stale package-lock version')
  assert.equal(lock.packages[''].version, manifest.version, 'Stale root package in lockfile')
  const tag = 'v' + manifest.version
  if (process.env.GITHUB_REF_TYPE === 'tag')
    assert.equal(process.env.GITHUB_REF_NAME, tag, 'Tag must match the package version')
  assert(
    read('CHANGELOG.md')
      .split(/\r?\n/)
      .includes('## ' + manifest.version),
    'Missing changelog for ' + tag,
  )
  assert.deepEqual(Object.keys(manifest.dependencies ?? {}), [], 'Runtime dependencies must be reviewed')
  const src = join(pkg, 'src')
  const styles = new Set(
    archive.files.filter((f) => f.path.endsWith('.css')).map((f) => join(pkg, f.path)),
  )
  const styleEntries = new Map([['./style.css', './src/style.css']])
  for (const layer of ['standard', 'game', 'editor'])
    styleEntries.set('./' + layer + '.css', './src/' + layer + '/style.css')
  for (const [key, target] of styleEntries)
    assert.equal(manifest.exports[key], target, 'Missing or misdirected style export ' + key)
  const visited = new Set()
  const visiting = new Set()
  const layer = (file) => relative(src, file).split(/[\\/]/)[0]
  // The library uses local static imports only. Fail on unknown syntax instead of skipping edges.
  function styleImports(file, code) {
    const refs = []
    for (const rule of code.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/@import\b([^;]*)(;|$)/gi)) {
      const target = rule[1].trim()
      const url = /^url\(\s*(.*?)\s*\)$/is.exec(target)
      const match = /^(["']?)(\.\.?\/[\w./-]+\.css)\1$/.exec(url?.[1] ?? target)
      assert(
        match && (url || match[1]) && rule[2],
        'Unsupported @import in ' + relative(src, file) + ' → ' + rule[0],
      )
      refs.push(match[2])
    }
    return refs
  }
  function check(file) {
    if (visited.has(file)) return
    assert(!visiting.has(file), 'Circular dependency at ' + relative(src, file))
    visiting.add(file)
    if (file.endsWith('.css')) assert(styles.has(file), 'Missing packed style ' + relative(src, file))
    const code = read(file)
    const refs = file.endsWith('.css')
      ? styleImports(file, code)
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
  check(join(src, 'style.css'))
  assert.deepEqual(visited, styles, 'Every packed stylesheet must be reachable from style.css')
  writeFileSync(join(temp, 'package.json'), '{"type":"module"}')
  copyFileSync('tests/usage.ts', join(temp, 'usage.ts'))
  copyFileSync('tests/tsconfig.json', join(temp, 'tsconfig.json'))
  const config = ts.readConfigFile(join(temp, 'tsconfig.json'), ts.sys.readFile)
  const options = ts.parseJsonConfigFileContent(config.config, ts.sys, temp)
  const program = ts.createProgram(options.fileNames, options.options)
  const diagnostics = [...options.errors, ...ts.getPreEmitDiagnostics(program)]
  if (diagnostics.length)
    throw new Error(
      ts.formatDiagnostics(diagnostics, {
        getCurrentDirectory: () => temp,
        getCanonicalFileName: (name) => name,
        getNewLine: () => '\n',
      }),
    )
  const checker = program.getTypeChecker()
  // Resolve actual calls, including renamed imports and re-exports, in the packed consumer.
  const called = new Set()
  const resolveSymbol = (symbol) =>
    symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol
  function visit(node) {
    if (ts.isCallExpression(node)) {
      const symbol = checker.getSymbolAtLocation(node.expression)
      if (symbol) called.add(resolveSymbol(symbol))
    }
    ts.forEachChild(node, visit)
  }
  visit(program.getSourceFile(join(temp, 'usage.ts')))
  const missing = new Set()
  const covered = new Set()
  const probe = join(temp, 'consumer.mjs')
  writeFileSync(probe, 'export const load = name => import(name)')
  const { load } = await import(pathToFileURL(probe))
  for (const [key, entry] of Object.entries(manifest.exports)) {
    check(join(pkg, entry.import ?? entry))
    if (typeof entry === 'string') {
      assert(styleEntries.has(key), 'Unexpected export ' + key)
      continue
    }
    const source = program.getSourceFile(join(pkg, entry.types))
    assert(source, 'Consumer did not load ' + entry.types)
    const names = []
    for (const symbol of checker.getExportsOfModule(checker.getSymbolAtLocation(source))) {
      const declared = resolveSymbol(symbol)
      if (!(declared.flags & ts.SymbolFlags.Value)) continue
      names.push(symbol.name)
      if (!checker.getTypeOfSymbolAtLocation(declared, source).getCallSignatures().length) continue
      if (called.has(declared)) covered.add(declared)
      else missing.add(declared.name)
    }
    const name = manifest.name + key.slice(1)
    assert.deepEqual(
      Object.keys(await load(name)).sort(),
      names.sort(),
      name + ' types and runtime exports disagree',
    )
  }
  assert.equal(missing.size, 0, 'Missing consumer calls in tests/usage.ts: ' + [...missing].join(', '))
  console.log(
    'Verified',
    covered.size,
    'public callables,',
    Object.keys(manifest.exports).length,
    'entry points and',
    visited.size - styles.size,
    'JavaScript modules,',
    styleEntries.size,
    'CSS entries reaching',
    styles.size,
    'stylesheets in the packed library.',
  )
} finally {
  rmSync(temp, { recursive: true, force: true })
}
