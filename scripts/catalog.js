// Writes docs/rules/ from the rules themselves: the description of each one,
// the files it checks, an example of scripts/examples.yml and what ESLint says
// about it. `pnpm run catalog` rewrites the pages; the test fails when they are stale.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { configApp } from '@adonisjs/eslint-config'
import { ESLint } from 'eslint'
import { format, resolveConfig } from 'prettier'
import { parse } from 'yaml'
import { adonis, layoutOf, RULES_DIR, SIZE_LIMITS } from '../presets/adonis.js'

export const PAGES_DIR = join(import.meta.dirname, '..', 'docs', 'rules')
export const EXAMPLES = parse(readFileSync(join(import.meta.dirname, 'examples.yml'), 'utf8'))
/** Its example would be a function longer than the page: the table of limits says it. */
export const WITHOUT_EXAMPLE = ['function-size']

/** The pages, in the order of the menu: the text before the rules is `intro`. */
export const AREAS = {
  structure: {
    title: 'Structure',
    description: 'Rules on folders, file names, services and the dependencies between modules.',
    intro:
      'Where each file lives and what it is called. The generators of AdonisJS already write these names, and the indexes it generates look for them. See [Modules and boundaries](../architecture/modules-and-boundaries.md).',
  },
  actions: {
    title: 'Actions',
    description: 'Rules on actions, with one public handle(), plain input, no effects and documented refusals.',
    intro:
      'One use case for each action, called by anyone. See [Actions, queries and services](../architecture/actions-queries-services.md).',
  },
  queries: {
    title: 'Queries',
    description: 'Rules on queries, which only read, once for the whole set and through the relations.',
    intro:
      'Reads, in one place. See [Actions, queries and services](../architecture/actions-queries-services.md#queries).',
  },
  controllers: {
    title: 'Controllers and policies',
    description: 'Rules on controllers and policies, in the order authorize, validate, delegate and respond.',
    intro:
      'A controller translates HTTP, and a policy decides. See [Controllers and routes](../architecture/controllers-and-routes.md).',
  },
  http: {
    title: 'Input and output',
    description: 'Rules on validators, enums, transformers, middleware and shared props.',
    intro:
      'What enters is validated, and what leaves is transformed. See [Controllers and routes](../architecture/controllers-and-routes.md).',
  },
  routes: {
    title: 'Routes',
    description: 'Rules on routes, about names, params with a matcher and controllers written inline.',
    intro:
      'Every route has a name. See [Controllers and routes](../architecture/controllers-and-routes.md#routes-have-names).',
  },
  database: {
    title: 'Database',
    description: 'Rules on migrations, raw queries, public ids and audited models.',
    intro:
      'Migrations that still run next year, and queries that go through the models. Some rules assume PostgreSQL: `uuidv7()` comes with version 18, and an older one needs a function of that name.',
  },
  events: {
    title: 'Events and jobs',
    description: 'Rules on events, listeners, jobs and model hooks, so that effects wait for the commit.',
    intro:
      'Who may cause an effect, and when. See [Transactions and side effects](../architecture/transactions-and-effects.md) and [Dispatch or event](../architecture/dispatch-or-event.md).',
  },
  comments: {
    title: 'Comments',
    description: 'Rules on comments, which ask for a docblock on the main classes and no reference to a ticket.',
    intro: 'A comment helps who reads the code later, without the task that produced it at hand.',
  },
  tests: {
    title: 'Test rules',
    description: 'Rules on specs, about factories, rollback, fakes with using and assertions on your own rows.',
    intro: 'Tests that leave the development database as it was. See [Tests](../architecture/tests.md).',
  },
  ui: {
    title: 'Screen rules',
    description: 'Rules on Inertia pages, about generated props, links by route name, permissions and formatters.',
    intro:
      'These come with `adonis()`. The rules on React, accessibility and the design system come with [`ui()`](../configure/ui.md). See [Screens](../architecture/screens.md).',
  },
  size: {
    title: 'Size and depth',
    description: 'How long a function may be in each layer, and where the rest goes.',
    intro:
      'A function past the limit of its layer is usually doing the work of another one, so the message says where the extra code goes. Blank lines and comments do not count.',
  },
}

/** Rules that wait for an option of `adonis()`. */
const NEEDS = {
  'enum-no-labels': '`i18n`, on by itself in an app with `@adonisjs/i18n`',
  'audited-bulk-write': '`auditedWrites: true`',
  'listener-filename': '`indexedListeners: true`',
  'module-boundaries': '`boundaries`',
  'no-relative-imports': '`aliasesOnly: true`',
}
/** This one checks both layouts, though it lives with the rules of `modules`. */
const BOTH_LAYOUTS = ['no-relative-imports']

const ROOT = resolve('/project')
const OPTIONS = {
  flat: { layout: 'flat', i18n: true, aliasesOnly: true, auditedWrites: true },
  modules: {
    layout: 'modules',
    i18n: true,
    aliasesOnly: true,
    auditedWrites: true,
    indexedListeners: true,
    boundaries: { layers: true, dependencies: { core: [], orders: ['core'], billing: ['core', 'orders'] } },
  },
}
const linters = Object.fromEntries(
  Object.entries(OPTIONS).map(([layout, options]) => [
    layout,
    new ESLint({ cwd: ROOT, overrideConfigFile: true, overrideConfig: configApp(...adonis(options)) }),
  ]),
)

/** Every rule as `{ id, area, layouts, description }`, in the order of the pages. */
export async function rules() {
  const files = readdirSync(RULES_DIR, { recursive: true, encoding: 'utf8' }).filter(
    (file) => (file.endsWith('.yml') && !file.endsWith('.test.yml')) || file.endsWith('.js'),
  )
  const all = new Map()
  for (const file of files.sort()) {
    const id = basename(file).replace(/\.(yml|js)$/, '')
    const description = file.endsWith('.yml')
      ? parse(readFileSync(join(RULES_DIR, file), 'utf8')).metadata?.description
      : (await import(pathToFileURL(join(RULES_DIR, file)).href)).default.meta.docs.description
    const layout = BOTH_LAYOUTS.includes(id) ? undefined : layoutOf(dirname(file))
    // A rule with a version for each layout is one rule for the reader.
    const known = all.get(id)
    if (known) known.layouts.push(layout)
    else all.set(id, { id, area: file.split(/[\\/]/)[0], layouts: layout ? [layout] : [], description })
  }
  const rank = (rule) => Object.keys(AREAS).indexOf(rule.area)
  return [...all.values()].sort((a, b) => rank(a) - rank(b) || a.id.localeCompare(b.id))
}

const onlyIn = ({ layouts }) => (layouts.length === 1 ? layouts[0] : undefined)

/** What ESLint reports for an example, by its rule. */
export async function reports(rule, { file, code = 'export {}' }) {
  const [result] = await linters[onlyIn(rule) ?? 'flat'].lintText(code, { filePath: join(ROOT, file) })
  const fatal = result.messages.find((message) => message.fatal)
  if (fatal) throw new Error(`${rule.id}: ${file}: ${fatal.message}`)
  return result.messages.filter((message) => message.ruleId === `adonis/${rule.id}`)
}

/** The files a rule checks, as the preset configures it. */
function filesOf(rule) {
  const blocks = adonis(OPTIONS[onlyIn(rule) ?? 'flat']).filter(
    (block) => block.name === `adonis/${rule.id}` && block.files,
  )
  return [...new Set(blocks.flatMap((block) => block.files))]
}

/** Text of a message as Markdown: what is not code must not read as HTML or as a Vue expression. */
const escape = (text) =>
  text
    .split(/(`[^`]*`)/)
    .map((part, index) => (index % 2 ? part : part.replace(/[<*]|\{\{/g, '\\$&')))
    .join('')

const fence = ({ file, code }) => `\`\`\`${file.endsWith('x') ? 'tsx' : 'ts'}\n// ${file}\n${code.trim()}\n\`\`\``

async function section(rule) {
  const lines = [`## \`${rule.id}\``, `${escape(rule.description).replace(/\.*$/, '')}.`]
  const example = EXAMPLES[rule.id]
  if (example) {
    const [found] = await reports(rule, example.wrong)
    if (!found) throw new Error(`${rule.id}: the wrong example reports nothing`)
    if (example.wrong.code) lines.push('Wrong:', fence(example.wrong), 'Right:', fence(example.right))
    else lines.push(`Wrong: \`${example.wrong.file}\`. Right: \`${example.right.file}\`.`)
    lines.push('What ESLint says:', `> ${escape(found.message.replace(/\s+/g, ' '))}`)
  }
  const facts = []
  if (NEEDS[rule.id]) facts.push(`On with ${NEEDS[rule.id]}.`)
  if (onlyIn(rule)) facts.push(`Only in the \`${onlyIn(rule)}\` layout.`)
  if (rule.id !== 'function-size')
    facts.push(
      `Checks ${filesOf(rule)
        .map((glob) => `\`${glob}\``)
        .join(', ')}.`,
    )
  if (facts.length) lines.push(facts.join(' '))
  return lines.join('\n\n')
}

const sizes = () =>
  [
    '| Files | Lines | Where the rest goes |',
    '|---|---|---|',
    ...SIZE_LIMITS.map(
      ({ files, max, severity, advice }) =>
        `| ${files.map((glob) => `\`${glob}\``).join('<br>')} | ${max}${severity === 'warn' ? ' (warning)' : ''} | ${escape(advice)} |`,
    ),
  ].join('\n')

const DEPTH = `## Depth

\`max-depth\`, a rule of ESLint, allows three levels of \`if\`, \`for\` and the like. Past that, invert the condition and return early.

## When a function is right as it is

If none of the advice applies, disable \`adonis/function-size\` on that function, with the reason in the comment.`

const page = (title, description, body) =>
  `---\ntitle: ${title}\ndescription: ${description}\n---\n\n# ${title}\n\n${body}\n`

/** Every page of docs/rules/, by file name, as it must be on disk. */
export async function pages() {
  const all = await rules()
  const files = {}
  const list = []
  for (const [area, { title, description, intro }] of Object.entries(AREAS)) {
    const own = all.filter((rule) => rule.area === area)
    const sections = await Promise.all(own.map(section))
    const extra = area === 'size' ? [sizes(), DEPTH] : []
    files[`${area}.md`] = page(title, description, [intro, ...sections, ...extra].join('\n\n'))
    list.push(
      `## ${title}`,
      [
        '| Rule | What it enforces |',
        '|---|---|',
        ...own.map((rule) => {
          const layout = onlyIn(rule) ? ` (\`${onlyIn(rule)}\` only)` : ''
          return `| [\`${rule.id}\`](./${area}.md#${rule.id}) | ${escape(rule.description)}${layout} |`
        }),
      ].join('\n'),
    )
  }
  files['all.md'] = page(
    'All rules',
    `The ${all.length} architecture rules of the preset, by area, with a link to an example of each one.`,
    [
      `The ${all.length} rules that \`adonis()\` adds, all reported as \`adonis/<rule>\`. Most are always on. The page of each rule says when it needs an option or a layout.`,
      ...list,
    ].join('\n\n'),
  )
  const config = await resolveConfig(join(import.meta.dirname, '..', 'package.json'))
  for (const name of Object.keys(files)) files[name] = await format(files[name], { ...config, parser: 'markdown' })
  return files
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  mkdirSync(PAGES_DIR, { recursive: true })
  for (const [name, text] of Object.entries(await pages())) writeFileSync(join(PAGES_DIR, name), text)
}
