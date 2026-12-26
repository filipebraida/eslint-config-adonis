import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { ESLint } from 'eslint'
import ts from 'typescript-eslint'
import { adonis } from '../index.js'

const MODEL = (mixins) =>
  `import { Auditable } from '@filipebraida/adonis-auditing'\nexport default class M extends compose(S, ${mixins}) {}\n`

test('audited-bulk-write reads the model the import points at', async (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'audited-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  mkdirSync(join(cwd, 'app/users/models'), { recursive: true })
  writeFileSync(join(cwd, 'package.json'), JSON.stringify({ imports: { '#users/*': './app/users/*.js' } }))
  writeFileSync(join(cwd, 'app/users/models/user.ts'), MODEL('Auditable'))
  // Mentions the mixin without extending it.
  writeFileSync(join(cwd, 'app/users/models/token.ts'), MODEL('Expirable'))
  const model = (name, text) => writeFileSync(join(cwd, `app/users/models/${name}.ts`), text)
  // The mixin comes from a base class of the app, two files up.
  model('base', MODEL('Auditable').replace('default class M', 'class Base'))
  model(
    'admin',
    "import { Base as Root } from '#users/models/base'\nclass Admin extends Root {}\nexport default Admin\n",
  )
  // Comments and strings that mention the mixin.
  model(
    'note',
    "// import { Auditable } from '@filipebraida/adonis-auditing'\n/** class Note extends compose(S, Auditable) */\nexport default class Note extends compose(S /* Auditable */, X('Auditable')) {}\n",
  )
  // The mixin on a neighbour of the default export.
  model(
    'pair',
    MODEL('Auditable').replace('default class M', 'class Other') + 'export default class Pair extends S {}\n',
  )
  const lint = async (code, options = { auditedWrites: true }) => {
    const eslint = new ESLint({
      cwd,
      overrideConfigFile: true,
      overrideConfig: [
        { files: ['**/*.ts'], languageOptions: { parser: ts.parser }, plugins: { '@typescript-eslint': ts.plugin } },
        ...adonis({ layout: 'modules', ...options }),
      ],
    })
    const [result] = await eslint.lintText(code, { filePath: 'app/users/actions/a.ts' })
    assert.equal(result.fatalErrorCount, 0)
    return result.messages.filter((m) => m.ruleId === 'adonis/audited-bulk-write').length
  }
  const write = (model, path, comment = '') =>
    `import ${model} from '${path}'\n${comment}\nawait ${model}.query().where('id', 1).update({ a: 1 })`
  assert.equal(await lint(write('User', '#users/models/user')), 1)
  assert.equal(await lint(write('Account', '../models/user.js')), 1)
  assert.equal(await lint(write('Token', '#users/models/token')), 0)
  assert.equal(await lint(write('Gone', '#users/models/gone')), 0)
  assert.equal(await lint(write('Vendor', 'some-package')), 0)
  assert.equal(await lint(write('User', '#users/models/user'), {}), 0, 'off by default')
  assert.equal(await lint(write('Admin', '#users/models/admin')), 1, 'inherited')
  assert.equal(await lint(write('Note', '#users/models/note')), 0, 'only mentioned')
  assert.equal(await lint(write('Pair', '#users/models/pair')), 0, 'default export')
  assert.equal(
    await lint(write('{ Other }', '#users/models/pair').replace('{ Other }.query', 'Other.query')),
    1,
    'named',
  )

  const user = (comment) => write('User', '#users/models/user', comment)
  const reason = 'audit-exempt: recalculates a derived counter nobody edits'
  for (const comment of [
    '// This operation requires audit from the whole team',
    '// Expired rows leave no audit trail: nobody acted on them.',
    '// audit-exempt',
    '// audit-exempt:',
    '// audit-exempt: ok',
    '// audit-exempt: not needed',
    '// audit-exempt: TODO decide this with the team',
    '// audit-exempt: todo: decide this with the team',
    '// See audit-exempt: recalculates a derived counter nobody edits',
    `// ${reason}\n`,
    `// ${reason}\nconst other = 1`,
    `const other = 1 // ${reason}`,
  ]) {
    assert.equal(await lint(user(comment)), 1, comment)
  }
  for (const comment of [
    `// ${reason}`,
    `/* ${reason} */`,
    `/**\n * ${reason}\n */`,
    '// audit-exempt: the caller records\n// order.closed with auditCustom',
    `// Runs every night.\n// ${reason}`,
    '// audit-exempt: recalcula todo o saldo derivado',
  ]) {
    assert.equal(await lint(user(comment)), 0, comment)
  }

  // One marker, one write: the first is covered, its neighbours are not.
  const header = "import User from '#users/models/user'\n"
  const bulk = 'User.query().delete()'
  for (const [code, left] of [
    [`// ${reason}\nawait ${bulk}\nawait ${bulk}`, 1],
    [`// ${reason}\nawait Promise.all([${bulk}, ${bulk}])`, 1],
    [`await Promise.all([\n// ${reason}\n${bulk},\n// ${reason}\n${bulk},\n])`, 0],
    [`await Promise.all([\n// ${reason}\n${bulk},\n${bulk},\n])`, 1],
    [`// ${reason}\nif (late) {\nawait ${bulk}\n}`, 1],
    [`// ${reason}\nexport const clear = () => ${bulk}`, 0],
    [`// ${reason}\nexport class A {\nclear = () => ${bulk}\n}`, 1],
    [`export class A {\n// ${reason}\nclear = () => ${bulk}\n}`, 0],
    [`// ${reason}\nexport class A {\nasync clear() {\nawait ${bulk}\n}\n}`, 1],
  ]) {
    assert.equal(await lint(header + code), left, code)
  }

  // In an editor the process stays: the model gains the mixin and the next lint sees it.
  model('token', MODEL('Auditable').replace('compose', '  compose'))
  assert.equal(await lint(write('Token', '#users/models/token')), 1, 'changed model')
})
