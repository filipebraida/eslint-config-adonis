// Keeps docs/ true: every example goes through the whole preset (catalog.test.js does it for docs/rules/), every rule
// a page cites exists, and every link between pages lands somewhere.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { configApp } from '@adonisjs/eslint-config'
import { ESLint } from 'eslint'
import { parse } from 'yaml'
import { adonis } from '../presets/adonis.js'
import { rules } from '../scripts/catalog.js'

const DOCS = join(import.meta.dirname, '..', 'docs')
const ROOT = resolve('/project')
const pages = readdirSync(DOCS, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.md'))
const read = (file) => readFileSync(join(DOCS, file), 'utf8').replace(/\r\n/g, '\n')

const linter = (options) =>
  new ESLint({
    cwd: ROOT,
    overrideConfigFile: true,
    overrideConfig: configApp(...adonis({ i18n: true, ...options })),
  })
const linters = {
  flat: linter({ layout: 'flat', auditedWrites: true }),
  modules: linter({
    layout: 'modules',
    aliasesOnly: true,
    boundaries: { layers: true, dependencies: { core: [], orders: ['core'], billing: ['core', 'orders'] } },
  }),
}

/**
 * The examples that name their file in the first line (`// app/actions/x.ts`).
 * `<!-- reports: rule-a, rule-b -->` above one says which rules it breaks; without it, none.
 */
function examples(text) {
  const blocks = text.matchAll(/(?:<!-- reports: ([^>]*?) -->\n+)?```tsx?\n\/\/ (\S+\.tsx?)\n([\s\S]*?)```/g)
  return [...blocks].map(([, reports, file, code]) => ({ file, code, reports: reports?.split(/,\s*/) ?? [] }))
}

const slug = (heading) =>
  heading
    .toLowerCase()
    .replace(/[`*?.,:()'"]/g, '')
    .trim()
    .replace(/\s+/g, '-')
const anchors = (text) => [...text.matchAll(/^#+ (.+)$/gm)].map(([, heading]) => slug(heading))

test('there are pages to check', () => assert.ok(pages.length > 0))

for (const page of pages) {
  const text = read(page)
  const generated = page.startsWith('rules')
  describe(`docs/${page}`, () => {
    for (const { file, code, reports } of generated ? [] : examples(text)) {
      test(`${file} ${reports.length ? `reports ${reports}` : 'is clean'}`, async () => {
        const layout = /^app\/(core|orders|billing)\//.test(file) ? 'modules' : 'flat'
        const [result] = await linters[layout].lintText(code, { filePath: join(ROOT, file) })
        // Prettier has its own check; an example shows one thing and leaves the rest out.
        const found = result.messages.filter((m) => m.fatal || m.ruleId?.startsWith('adonis/'))
        assert.deepEqual(
          [...new Set(found.map((m) => m.ruleId?.replace('adonis/', '') ?? m.message))].sort(),
          [...reports].sort(),
        )
      })
    }

    test('has a title and a description', () => {
      const fields = parse(/^---\n([\s\S]*?)\n---\n/.exec(text)[1])
      assert.ok(fields.title && fields.description)
    })

    test('cites only rules that exist', async () => {
      const known = new Set((await rules()).map((rule) => rule.id))
      const cited = [...text.matchAll(/^- `([a-z-]+)`(?:, `([a-z-]+)`)*/gm)].flatMap(([line]) =>
        [...line.matchAll(/`([a-z-]+)`/g)].map(([, id]) => id),
      )
      assert.deepEqual(
        cited.filter((id) => !known.has(id) && id !== 'max-depth'),
        [],
      )
    })

    test('links only to pages and headings that exist', () => {
      const broken = [...text.matchAll(/\]\((\.{1,2}\/[^)#]+|)(?:#([^)]+))?\)/g)].filter(([, path, hash]) => {
        const target = path ? join(DOCS, dirname(page), path) : join(DOCS, page)
        return !existsSync(target) || (hash && !anchors(readFileSync(target, 'utf8')).includes(hash))
      })
      assert.deepEqual(
        broken.map(([link]) => `${basename(page)} ${link}`),
        [],
      )
    })
  })
}
