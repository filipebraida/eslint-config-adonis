import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { ESLint } from 'eslint'
import ts from 'typescript-eslint'
import { adonis, ui } from '../index.js'

const dependencies = { core: [], auth: ['core'], users: ['auth'] }

test('invalid exceptions fail during configuration, before any file is linted', () => {
  const configure = (overrides) => adonis({ layout: 'modules', boundaries: { dependencies, ...overrides } })
  assert.throws(() => configure({ compositon: ['app/**'] }), /compositon/)
  assert.throws(() => configure({ composition: 'app/**' }), /composition/)
  assert.throws(() => configure({ layers: 'false' }), /layers/)
  assert.throws(() => configure({ sharedActions: ['auth/actions/*'] }), /sharedActions/)
  assert.throws(() => configure({ sharedActions: ['unknown/actions/sync'] }), /sharedActions/)
  assert.throws(() => configure({ dependencies: { '../users': [] } }), /dependencies/)
  assert.throws(() => configure({ entrypoints: 'config/**' }), /entrypoints/)
  assert.throws(() => adonis({ aliasesOnly: 'false' }), /aliasesOnly/)
  assert.throws(() => adonis({ auditedWrites: 1 }), /auditedWrites/)
  assert.throws(() => adonis({ namespace: '' }), /namespace/)
  assert.throws(() => adonis({ aliasOnly: true }), /Unknown option of adonis\(\): aliasOnly/)
  assert.throws(() => ui({ file: [] }), /Unknown option of ui\(\): file/)
  assert.throws(() => ui({ files: 'app/**' }), /files must be an array/)
})

test('module checks use the package of each ESLint cwd, including exact and wildcard aliases', async (t) => {
  const preset = adonis({
    layout: 'modules',
    namespace: 'kit',
    aliasesOnly: true,
    boundaries: { dependencies, composition: ['app/core/ui/app/**', 'app/*/actions/compose.ts'] },
  })
  function project(target) {
    const cwd = mkdtempSync(join(tmpdir(), 'boundaries-'))
    t.after(() => rmSync(cwd, { recursive: true, force: true }))
    const imports = {
      '#app/*': './app/*.js',
      '#account': './app/users/models/user.js',
      '#lib/*': './app/core/*.js',
      '#lib/domain/*': `./app/${target}/*.js`,
      '#lib/domain/public': './config/public.js',
      '#lib/actions/*.js': './app/auth/actions/*.js',
      '#config/*': './config/*.js',
    }
    writeFileSync(join(cwd, 'package.json'), JSON.stringify({ imports }))
    const linter = new ESLint({
      cwd,
      overrideConfigFile: true,
      overrideConfig: [
        { files: ['**/*.ts'], languageOptions: { parser: ts.parser }, plugins: { '@typescript-eslint': ts.plugin } },
        ...preset,
      ],
    })
    return async (code, filePath = 'app/auth/models/example.ts') => {
      const [result] = await linter.lintText(code, { filePath })
      assert.equal(result.fatalErrorCount, 0)
      return result.messages
        .filter((m) => m.ruleId === 'kit/module-boundaries' || m.ruleId === 'kit/no-relative-imports')
        .map((m) => m.messageId)
    }
  }
  const lint = project('users')
  const other = project('core')
  const code = "export * from '#lib/domain/models/user'"
  assert.deepEqual(await lint(code), ['forbidden'])
  assert.deepEqual(await other(code), [])
  assert.deepEqual(await lint("export * from '#lib/domain/public'"), [])
  assert.deepEqual(await lint("type User = import('#account').User"), ['forbidden'])
  assert.deepEqual(await lint("import('#app/users/models/user')"), ['forbidden'])
  assert.deepEqual(await lint("import '#config/auth'"), [])
  assert.deepEqual(await lint(code, 'app/core/ui/app/nav.ts'), [])
  assert.deepEqual(await lint("import './nav'", 'app/core/ui/app/index.ts'), ['relative'])
  assert.deepEqual(await lint("import '#lib/actions/reset.js'", 'app/auth/actions/compose.ts'), ['action'])
  assert.deepEqual(await lint(code, 'app/new/actions/compose.ts'), ['undeclared'])
  // Without `layers`, the preset reports what 0.7.0 did.
  assert.deepEqual(await lint("import '#lib/actions/reset.js'", 'app/auth/services/a.ts'), [])
  assert.deepEqual(await lint("import '#app/auth/controllers/login'", 'app/auth/actions/a.ts'), [])
})

test('layer checks follow custom aliases and still apply to composition files', async (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'layers-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  writeFileSync(join(cwd, 'package.json'), JSON.stringify({ imports: { '#reset': './app/auth/actions/reset.js' } }))
  const linter = new ESLint({
    cwd,
    overrideConfigFile: true,
    overrideConfig: [
      { files: ['**/*.ts'], languageOptions: { parser: ts.parser }, plugins: { '@typescript-eslint': ts.plugin } },
      ...adonis({
        layout: 'modules',
        boundaries: { dependencies, layers: true, composition: ['app/core/services/compose.ts'] },
      }),
    ],
  })
  const lint = async (code, filePath) => {
    const [result] = await linter.lintText(code, { filePath })
    assert.equal(result.fatalErrorCount, 0)
    return result.messages.filter((m) => m.ruleId === 'adonis/module-boundaries')
  }
  const ids = async (code, filePath) => (await lint(code, filePath)).map((m) => m.messageId)
  assert.deepEqual(await ids("import reset from '#reset'", 'app/auth/services/a.ts'), ['layer'])
  assert.deepEqual(await ids("import type { Result } from '#reset'", 'app/auth/services/a.ts'), [])
  assert.deepEqual(await ids("import reset from '#reset'", 'app/core/services/compose.ts'), ['layer'])
  assert.deepEqual(await ids("import User from '#users/models/user'", 'app/core/services/compose.ts'), [])
  const [listener] = await lint("import '#auth/listeners/x_listener'", 'app/auth/actions/a.ts')
  assert.match(listener.message, /[Dd]ispatch the workflow/)
})

/** An app on disk with its own `package.json` imports, linted with the modules preset. */
function appWith(t, imports, options, files = []) {
  const cwd = mkdtempSync(join(tmpdir(), 'app-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  writeFileSync(join(cwd, 'package.json'), JSON.stringify({ imports }))
  for (const file of files) {
    mkdirSync(join(cwd, file, '..'), { recursive: true })
    writeFileSync(join(cwd, file), 'export default 1\n')
  }
  return (fix = false) =>
    new ESLint({
      cwd,
      fix,
      overrideConfigFile: true,
      overrideConfig: [
        { files: ['**/*.ts'], languageOptions: { parser: ts.parser }, plugins: { '@typescript-eslint': ts.plugin } },
        ...adonis({ layout: 'modules', ...options }),
      ],
    })
}

test('no module imports an entrypoint back, except for its types', async (t) => {
  const linter = appWith(
    t,
    { '#core/*': './app/core/*.js', '#config/*': './config/*.js' },
    {
      boundaries: {
        dependencies,
        composition: ['app/core/middleware/inertia_middleware.ts'],
        entrypoints: ['app/core/ui/app/navigation.ts', 'config/capabilities.ts'],
      },
    },
  )()
  const ids = async (code, filePath = 'app/auth/services/a.ts') => {
    const [result] = await linter.lintText(code, { filePath })
    assert.equal(result.fatalErrorCount, 0)
    return result.messages.filter((m) => m.ruleId === 'adonis/module-boundaries').map((m) => m.messageId)
  }
  assert.deepEqual(await ids("import nav from '#core/ui/app/navigation'"), ['entrypoint'])
  assert.deepEqual(await ids("import nav from '../../core/ui/app/navigation.js'"), ['entrypoint'])
  assert.deepEqual(await ids("import { grants } from '#config/capabilities'"), ['entrypoint'])
  assert.deepEqual(await ids("import type { Nav } from '#core/ui/app/navigation'"), [])
  assert.deepEqual(await ids("import '#core/ui/app/client'\nimport auth from '#config/auth'"), [])
  assert.deepEqual(
    await ids("import nav from '#core/ui/app/navigation'", 'app/core/middleware/inertia_middleware.ts'),
    [],
  )
  assert.deepEqual(await ids("import c from '#config/capabilities'", 'app/core/ui/app/navigation.ts'), [])
})

test('a relative import is fixed to its alias only when the target is certain', async (t) => {
  const imports = {
    '#app/*': './app/*.js',
    '#auth/*': './app/auth/*.js',
    '#users/*': './app/users/*.js',
    '#people/*': './app/users/*.js',
    '#core/*': { node: './app/core/*.js' },
  }
  const files = [
    'app/auth/models/user.ts',
    'app/auth/ui/card.tsx',
    'app/auth/models/both.ts',
    'app/auth/models/both.js',
  ]
  const linter = appWith(t, imports, { aliasesOnly: true }, [...files, 'app/users/models/a.ts', 'app/core/x.ts'])
  const filePath = 'app/auth/actions/a.ts'
  const fix = async (code) => (await linter(true).lintText(code, { filePath }))[0].output ?? code
  const fixed = await fix(
    "import type { User } from '../models/user.js' // why\nexport * from \"../models/user\"\nconst Card = import('../ui/card.js')\n",
  )
  assert.equal(
    fixed,
    "import type { User } from '#auth/models/user' // why\nexport * from \"#auth/models/user\"\nconst Card = import('#auth/ui/card')\n",
  )
  assert.equal(await fix(fixed), fixed)
  // Missing, two candidates on disk, two aliases, a conditional alias (`#app/*` still reaches it), a folder, a query.
  for (const path of ['../models/gone', '../models/both', '../../users/models/a', '../models', '../models/user?raw']) {
    const code = `import x from '${path}'\n`
    assert.equal(await fix(code), code, path)
  }
  assert.equal(await fix("import x from '../../core/x'\n"), "import x from '#app/core/x'\n")
})

test('a hand-written relative import is fixed only when it keeps its target', async (t) => {
  const imports = {
    '#auth/*': './app/auth/*.js',
    '#config/*': './config/*.js',
    '#raw/*': './app/raw/*',
    '#source/*': './app/source/*.ts',
    '#node/*': { types: './app/node/*.d.ts', default: './app/node/*.js' },
    '#list/*': ['./app/list/*.js'],
    '#closed/*': './app/closed/*.js',
    '#closed/internal/*': null,
  }
  const files = [
    'app/auth.ts',
    'app/auth/index.ts',
    'app/auth/models/user.ts',
    'app/auth/models/user/index.ts',
    'app/auth/models/index.ts',
    'app/auth/models/only/index.ts',
    'app/auth/models/typed.d.ts',
    'app/auth/models/typed_js.d.ts',
    'app/auth/models/typed_js.js',
    'app/auth/models/plain.js',
    'app/auth/models/order.entity.ts',
    'app/auth/models/mixed.ts',
    'app/auth/models/mixed.mjs',
    'app/auth/models/chart.vue',
    'app/auth/models/chart.vue.ts',
    'app/auth/ui/card.tsx',
    'app/auth/ui/pair.ts',
    'app/auth/ui/pair.tsx',
    'app/auth/ui/logo.svg',
    'app/auth/ui/logo.svg.ts',
    "app/auth/models/o'brien.ts",
    'app/auth/models/a%20b.ts',
    'config/auth.ts',
    'app/raw/a.ts',
    'app/source/a.ts',
    'app/node/a.ts',
    'app/list/a.ts',
    'app/closed/internal/a.ts',
  ]
  const linter = appWith(t, imports, { aliasesOnly: true }, files)
  const run = async (code) => {
    const [result] = await linter(true).lintText(code, { filePath: 'app/auth/actions/a.ts' })
    assert.equal(result.fatalErrorCount, 0, code)
    return result
  }
  const wrong = []
  for (const [path, alias] of Object.entries({
    '../models/user': '#auth/models/user',
    '../models/user.ts': '#auth/models/user',
    '../models/user/index.js': '#auth/models/user/index',
    '../models/index': '#auth/models/index',
    '../models/order.entity': '#auth/models/order.entity',
    '../ui/card': '#auth/ui/card',
    '../ui/card.js': '#auth/ui/card',
    '../ui/card.jsx': '#auth/ui/card',
    '../ui/card.tsx': '#auth/ui/card',
    '../../../config/auth.js': '#config/auth',
    // A folder, even with a file of the same name beside it.
    '../models/user/': null,
    '..': null,
    '../': null,
    '../models/..': null,
    '../models/only': null,
    // Declarations, JavaScript and files that shadow each other.
    '../models/typed': null,
    '../models/typed.d': null,
    '../models/typed.d.ts': null,
    '../models/typed_js': null,
    '../models/plain': null,
    '../models/mixed': null,
    '../models/chart.vue': null,
    '../ui/pair': null,
    '../ui/pair.js': null,
    // The extension names another file than the one on disk.
    '../models/user.tsx': null,
    '../models/user.jsx': null,
    '../ui/card.ts': null,
    // Characters that a literal or a URL would escape.
    "../models/o'brien": null,
    '../models/a%20b': null,
    '../ui/card?raw': null,
    '../ui/card#x': null,
    // Targets that are not a plain `*.js`.
    '../../raw/a': null,
    '../../source/a': null,
    '../../node/a': null,
    '../../list/a': null,
    '../../closed/internal/a': null,
  })) {
    const literal = JSON.stringify(path)
    for (const write of [
      (source) => `import x from ${source}\n`,
      (source) => `import type { X } from ${source}\n`,
      (source) => `export { x } from ${source}\n`,
      (source) => `export type * from ${source}\n`,
      (source) => `const x = await import(${source})\n`,
      (source) => `type X = import(${source}).X\n`,
    ]) {
      const { output, messages } = await run(write(literal))
      const expected = alias ? write(JSON.stringify(alias)) : undefined
      const left = messages.filter((m) => m.ruleId === 'adonis/no-relative-imports').length
      if (output !== expected || left !== (alias ? 0 : 1)) wrong.push(`${path} -> ${output?.trim() ?? 'no fix'}`)
    }
  }
  assert.deepEqual(wrong, [])
  // An asset is not code, whatever file sits beside it.
  for (const path of ['../ui/logo.svg', '../ui/logo.svg?url', '../ui/app.css?inline']) {
    const { output, messages } = await run(`import x from '${path}'\n`)
    assert.equal(output, undefined, path)
    assert.ok(!messages.some((m) => m.ruleId === 'adonis/no-relative-imports'), path)
  }
})
