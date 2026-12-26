import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { ESLint } from 'eslint'
import ts from 'typescript-eslint'
import { adonis } from '../index.js'

const dependencies = { core: [], auth: ['core'], users: ['auth'] }

test('invalid exceptions fail during configuration, before any file is linted', () => {
  const configure = (overrides) => adonis({ layout: 'modules', boundaries: { dependencies, ...overrides } })
  assert.throws(() => configure({ compositon: ['app/**'] }), /compositon/)
  assert.throws(() => configure({ composition: 'app/**' }), /composition/)
  assert.throws(() => configure({ layers: 'false' }), /layers/)
  assert.throws(() => configure({ sharedActions: ['auth/actions/*'] }), /sharedActions/)
  assert.throws(() => configure({ sharedActions: ['unknown/actions/sync'] }), /sharedActions/)
  assert.throws(() => configure({ dependencies: { '../users': [] } }), /dependencies/)
  assert.throws(() => adonis({ aliasesOnly: 'false' }), /aliasesOnly/)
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
