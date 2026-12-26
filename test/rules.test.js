import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { configApp } from '@adonisjs/eslint-config'
import { ESLint } from 'eslint'
import tseslint from 'typescript-eslint'
import { parse, parseAllDocuments } from 'yaml'
import { adonis, I18N_RULES, LAYOUTS, layoutOf, RULES_DIR, usesI18n } from '../presets/adonis.js'
import { ui } from '../presets/ui.js'

const NAMESPACE = 'adonis'
// A fake app root; `resolve` makes it absolute on Windows too (`D:\project`).
const ROOT = resolve('/project')

/** The modules the cases of `module-boundaries` import between. */
const BOUNDARIES = {
  layers: true,
  dependencies: { core: [], auth: ['core'], users: ['core', 'auth'] },
  composition: ['app/core/ui/app/**'],
  sharedActions: ['auth/actions/sync_roles'],
}

/** One ESLint per layout, each with the full `adonis({ layout })` preset. */
const linters = Object.fromEntries(
  LAYOUTS.map((layout) => [
    layout,
    new ESLint({
      cwd: ROOT,
      overrideConfigFile: true,
      overrideConfig: [
        // `adonis()` configures a typescript-eslint rule; in an app `configApp` registers the plugin.
        { plugins: { '@typescript-eslint': tseslint.plugin } },
        {
          files: ['**/*.ts'],
          languageOptions: { parser: tseslint.parser, ecmaVersion: 'latest', sourceType: 'module' },
        },
        {
          files: ['**/*.tsx'],
          languageOptions: {
            parser: tseslint.parser,
            ecmaVersion: 'latest',
            sourceType: 'module',
            parserOptions: { ecmaFeatures: { jsx: true } },
          },
        },
        // Every rule runs its cases, the ones that need translations included.
        ...adonis({
          layout,
          namespace: NAMESPACE,
          i18n: true,
          aliasesOnly: true,
          indexedListeners: layout === 'modules',
          auditedWrites: true,
          boundaries: layout === 'modules' ? BOUNDARIES : undefined,
        }),
      ],
    }),
  ]),
)

test('module contracts reject cycles and missing dependencies before linting', () => {
  const configure = (dependencies) => adonis({ layout: 'modules', boundaries: { dependencies } })
  assert.throws(() => configure({ a: ['b'], b: ['c'], c: ['a'] }), /a -> b -> c -> a/)
  assert.throws(() => configure({ a: ['b'] }), /Declare b/)
})

const files = readdirSync(RULES_DIR, { recursive: true, encoding: 'utf8' }).sort()
const suites = files.filter((file) => file.endsWith('.test.yml'))
const rules = files.filter((file) => (file.endsWith('.yml') && !file.endsWith('.test.yml')) || file.endsWith('.js'))

// Every rule has its cases, and every YAML rule parses cleanly: a duplicated
// key (two `any:` in one mapping) silently drops half the rule.
describe('rule files', () => {
  for (const file of rules) {
    test(`${file} has a test file`, () => {
      const cases = file.replace(/\.(yml|js)$/, '.test.yml')
      assert.ok(suites.includes(cases), `missing ${cases}`)
    })
    if (!file.endsWith('.yml')) continue
    test(`${file} is valid YAML`, () => {
      for (const doc of parseAllDocuments(readFileSync(join(RULES_DIR, file), 'utf8'))) {
        assert.deepEqual(doc.errors.map(String), [])
        assert.equal(doc.toJS().id, basename(file, '.yml'), 'the rule id matches the file name')
      }
    })
  }
})

// A layout rule is configured only by its own layout's preset.
test('adonis() loads each layout rule only in its layout', () => {
  const configured = (layout) =>
    adonis({ layout, namespace: NAMESPACE })
      .filter((block) => block.files)
      .map((block) => block.name)
  assert.ok(configured('flat').includes(`${NAMESPACE}/app-allowed-layers`))
  assert.ok(!configured('flat').includes(`${NAMESPACE}/module-allowed-dirs`))
  assert.ok(configured('modules').includes(`${NAMESPACE}/module-allowed-dirs`))
  assert.ok(!configured('modules').includes(`${NAMESPACE}/listener-filename`))
  assert.ok(!configured('modules').includes(`${NAMESPACE}/app-allowed-layers`))
  assert.ok(!configured('modules').includes(`${NAMESPACE}/inertia-allowed-folders`))
})

// A label lives in a locale file only when the app has one.
describe('rules that need translations', () => {
  const configured = (options) =>
    adonis({ namespace: NAMESPACE, ...options })
      .filter((block) => block.files)
      .map((block) => block.name)

  test('i18n: false leaves them out', () => {
    for (const id of I18N_RULES) assert.ok(!configured({ i18n: false }).includes(`${NAMESPACE}/${id}`))
  })

  test('i18n: true turns them on', () => {
    for (const id of I18N_RULES) assert.ok(configured({ i18n: true }).includes(`${NAMESPACE}/${id}`))
  })

  test('usesI18n() reads @adonisjs/i18n from the package.json of the app', () => {
    const app = (pkg) => {
      const root = mkdtempSync(join(tmpdir(), 'app-'))
      if (pkg) writeFileSync(join(root, 'package.json'), JSON.stringify(pkg))
      return root
    }
    assert.equal(usesI18n(app({ dependencies: { '@adonisjs/i18n': '^3.0.0' } })), true)
    assert.equal(usesI18n(app({ devDependencies: { '@adonisjs/i18n': '^3.0.0' } })), true)
    assert.equal(usesI18n(app({ dependencies: { '@adonisjs/core': '^7.0.0' } })), false)
    assert.equal(usesI18n(app()), false)
  })
})

test('adonis() rejects an unknown layout', () => {
  assert.throws(() => adonis({ layout: 'nested' }), /Unknown layout "nested"/)
})

async function messagesFor(layout, id, { file, code }) {
  const [result] = await linters[layout].lintText(code, { filePath: join(ROOT, file) })
  const fatal = result.messages.filter((m) => m.fatal)
  assert.deepEqual(fatal, [], `parse error in ${file}`)
  return result.messages.filter((m) => m.ruleId === `${NAMESPACE}/${id}`)
}

// A suite runs with the layout it declares (`layout: modules` at the top of
// the file), else the layout of its folder (`<area>/flat/`, `<area>/modules/`).
// Layout-agnostic suites run with every layout.
for (const suite of suites) {
  const id = basename(suite, '.test.yml')
  const { layout, valid = [], invalid = [] } = parse(readFileSync(join(RULES_DIR, suite), 'utf8'))
  const layouts = layout ? [layout] : layoutOf(suite) ? [layoutOf(suite)] : LAYOUTS
  for (const l of layouts) assert.ok(LAYOUTS.includes(l), `${suite}: unknown layout "${l}"`)

  for (const l of layouts) {
    describe(`${id} (${l})`, () => {
      for (const c of valid) {
        test(`${id} valid: ${c.file}`, async () => {
          const found = await messagesFor(l, id, c)
          assert.deepEqual(
            found.map((m) => m.message),
            [],
            `expected no ${id} report in ${c.file}`,
          )
        })
      }
      for (const c of invalid) {
        test(`${id} invalid: ${c.file}`, async () => {
          const found = await messagesFor(l, id, c)
          if (c.errors === undefined) assert.ok(found.length > 0, `expected ${id} to report in ${c.file}`)
          else assert.equal(found.length, c.errors, `expected ${c.errors} ${id} report(s) in ${c.file}`)
        })
      }
    })
  }
}

// The ast-grep bridge fills in metavariables in `message` only: in a `note`
// the reader would see a literal `$X`.
test('no note holds a metavariable', () => {
  const raw = rules
    .filter((file) => file.endsWith('.yml'))
    .filter((file) => /\$[A-Z]/.test(parse(readFileSync(join(RULES_DIR, file), 'utf8')).note ?? ''))
  assert.deepEqual(raw, [])
})

// ESLint's cache is keyed by the name and version of each plugin. The bridge
// hashes the YAML rules only: a release that changes a JS rule must differ too.
test('the plugin version carries the version of the package', () => {
  const [{ plugins }] = adonis()
  const { version } = JSON.parse(readFileSync(join(RULES_DIR, '../package.json'), 'utf8'))
  assert.ok(plugins[NAMESPACE].meta.version.startsWith(`${version}-`))
})

test('the hooks rules both plugins share are reported once, by react-hooks', async () => {
  const eslint = new ESLint({ overrideConfigFile: true, overrideConfig: configApp(...ui({ files: ['**/*.tsx'] })) })
  const code = `import { useEffect, useState } from 'react'
export function A({ a }: { a: number }) {
  if (a) useState(1)
  useEffect(() => { console.log(a) }, [])
  return <p>{new Date().getFullYear()}</p>
}
`
  const [result] = await eslint.lintText(code, { filePath: 'app/shop/ui/a.tsx' })
  const ids = result.messages.map((message) => message.ruleId)
  const count = (name) => ids.filter((id) => id?.endsWith(`/${name}`))
  assert.deepEqual(count('rules-of-hooks'), ['react-hooks/rules-of-hooks'])
  assert.deepEqual(count('exhaustive-deps'), ['react-hooks/exhaustive-deps'])
  // Only @eslint-react sees this one.
  assert.deepEqual(count('purity'), ['@eslint-react/purity'])
})
