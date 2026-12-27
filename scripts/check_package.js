// What only shows once the package is packed and installed: files left out or
// in, links between the pages it ships, and a preset that loads and reports.
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, posix } from 'node:path'

const ROOT = join(import.meta.dirname, '..')
const SKILL = 'skills/eslint-config-adonis/SKILL.md'
const run = (command, args, cwd) =>
  execFileSync(command, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] })
const version = (name) => JSON.parse(readFileSync(join(ROOT, 'node_modules', name, 'package.json'), 'utf8')).version

const out = mkdtempSync(join(tmpdir(), 'eslint-config-adonis-'))
try {
  const [pack] = JSON.parse(run('npm', ['pack', '--json', '--ignore-scripts', '--pack-destination', out], ROOT))
  const packed = pack.files.map((file) => file.path)
  const allowed = [
    /^(README|CHANGELOG)\.md$/,
    /^(LICENSE|package\.json|index\.js)$/,
    /^presets\/[a-z]+\.js$/,
    /^rules\/(?!.*\.test\.yml$).+\.(yml|js)$/,
    /^docs\/(changelog|(start|architecture|configure|operate|rules)\/[a-z-]+)\.md$/,
  ]
  const stray = packed.filter((path) => path !== SKILL && !allowed.some((it) => it.test(path)))
  if (stray.length) throw new Error(`Packed by mistake: ${stray.join(', ')}`)

  // The skill sends an agent to these pages, and the pages to each other.
  if (!packed.includes(SKILL)) throw new Error('No skill packed')
  for (const path of packed.filter((it) => /^(docs|skills)\/|^CHANGELOG/.test(it) && it.endsWith('.md'))) {
    for (const [, link] of readFileSync(join(ROOT, path), 'utf8').matchAll(/\]\(((?!\w+:|#)[^)#\s]+)/g)) {
      const target = posix.join(posix.dirname(path), link)
      if (!packed.includes(target)) throw new Error(`${path}: ${link} is not in the package`)
    }
  }

  // What docs/start/getting-started.md tells a person who uses npm.
  const page = readFileSync(join(ROOT, 'docs/start/getting-started.md'), 'utf8')
  const { overrides } = JSON.parse(/```json\n([\s\S]+?)```/.exec(page)[1])
  const app = join(out, 'app')
  mkdirSync(app)
  writeFileSync(join(app, 'package.json'), JSON.stringify({ private: true, type: 'module', overrides }))
  // What an AdonisJS app already has.
  const present = ['eslint', 'typescript', '@adonisjs/eslint-config'].map((name) => `${name}@${version(name)}`)
  run(
    'npm',
    ['install', '--save-dev', '--no-audit', '--no-fund', '--loglevel=error', join(out, pack.filename), ...present],
    app,
  )
  writeFileSync(
    join(app, 'eslint.config.js'),
    `import { configApp } from '@adonisjs/eslint-config'
import { adonis, ui } from '@filipebraida/eslint-config-adonis'
export default configApp(...ui(), ...adonis())`,
  )
  writeFileSync(
    join(app, 'run.js'),
    `import { ESLint } from 'eslint'
const [result] = await new ESLint().lintText('export default class A { run() {} }', { filePath: 'app/actions/a.ts' })
if (!result.messages.some((it) => it.ruleId === 'adonis/action-requires-handle')) throw new Error('The preset reports nothing')`,
  )
  run('node', ['run.js'], app)
  console.log(`${packed.length} files, and the preset reports`)
} finally {
  rmSync(out, { recursive: true, force: true })
}
