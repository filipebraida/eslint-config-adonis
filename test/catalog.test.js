import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { adonis } from '../presets/adonis.js'
import { EXAMPLES, pages, PAGES_DIR, reports, rules, WITHOUT_EXAMPLE } from '../scripts/catalog.js'

const all = await rules()

test('every rule has a description', () => {
  const missing = all.filter((rule) => !rule.description).map((rule) => rule.id)
  assert.deepEqual(missing, [], 'add metadata.description to these rules')
})

describe('every rule has an example (scripts/examples.yml)', () => {
  test('and no example is of a rule that is gone', () => {
    const ids = all.map((rule) => rule.id).filter((id) => !WITHOUT_EXAMPLE.includes(id))
    assert.deepEqual(Object.keys(EXAMPLES).sort(), ids.sort())
  })
  for (const rule of all.filter(({ id }) => EXAMPLES[id])) {
    test(`${rule.id} reports the wrong one, and not the right one`, async () => {
      assert.ok((await reports(rule, EXAMPLES[rule.id].wrong)).length > 0, 'the wrong example passes')
      assert.deepEqual(await reports(rule, EXAMPLES[rule.id].right), [])
    })
  }
})

test('docs/rules/ matches the rules (run `pnpm run catalog`)', async () => {
  const expected = await pages()
  assert.deepEqual(readdirSync(PAGES_DIR).sort(), Object.keys(expected).sort())
  for (const [name, text] of Object.entries(expected)) {
    // A checkout on Windows may turn the pages into CRLF.
    assert.equal(readFileSync(join(PAGES_DIR, name), 'utf8').replace(/\r\n/g, '\n'), text, name)
  }
})

test('every rule links to its heading in the documentation', () => {
  for (const layout of ['flat', 'modules']) {
    const plugin = adonis({ layout, i18n: true })[0].plugins.adonis
    assert.ok(Object.keys(plugin.rules).length > 80)
    for (const [id, rule] of Object.entries(plugin.rules)) {
      const [, page, anchor] =
        /^https:\/\/filipe\.braida\.com\.br\/eslint-config-adonis\/rules\/([a-z]+)#(.+)$/.exec(rule.meta.docs.url) ?? []
      assert.equal(anchor, id, `${id}: ${rule.meta.docs.url}`)
      const file = join(PAGES_DIR, `${page}.md`)
      assert.ok(existsSync(file) && readFileSync(file, 'utf8').includes(`## \`${id}\``), id)
    }
  }
})
