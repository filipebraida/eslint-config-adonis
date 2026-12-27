import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { astGrep } from '@adonisjs/eslint-ast-grep'
import routeParamMatcher from '../rules/routes/route-param-matcher.js'
import functionSize from '../rules/size/function-size.js'
import moduleBoundaries from '../rules/structure/modules/module-boundaries.js'
import noRelativeImports from '../rules/structure/modules/no-relative-imports.js'
import { packageImports, validateBoundaries } from './imports.js'
import { rejectUnknown } from './options.js'
import auditedBulkWrite from '../rules/database/audited-bulk-write.js'
import policyDecides from '../rules/controllers/policy-decides.js'

const { name, version } = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'package.json'), 'utf8'))

export const RULES_DIR = join(import.meta.dirname, '..', 'rules')

/** The page of each area of rules, with a heading for each rule. */
const RULES_URL = 'https://filipe.braida.com.br/eslint-config-adonis/rules/'

/** Rule id → its area: the first folder under `rules/`. */
const AREAS = new Map(
  readdirSync(RULES_DIR, { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.(yml|js)$/.test(file) && !file.endsWith('.test.yml'))
    .map((file) => [basename(file).replace(/\.(yml|js)$/, ''), file.split(/[\\/]/)[0]]),
)

/** The rule with the address of its documentation, which editors open from the rule id. */
const documented = (id, rule) => ({
  ...rule,
  meta: { ...rule.meta, docs: { ...rule.meta.docs, url: `${RULES_URL}${AREAS.get(id)}#${id}` } },
})

/**
 * App layouts. Rules in a `<area>/<layout>/` folder only apply to that layout;
 * every other rule is layout-agnostic.
 *
 * - flat: one layer per folder, `app/<layer>/`, `tests/`, `inertia/`.
 * - modules: one folder per module, `app/<module>/<folder>/`, with its own
 *   `routes.ts`, `tests/` and `ui/`.
 */
export const LAYOUTS = ['flat', 'modules']

/** The layout a rule file belongs to, or `undefined` when it applies to all. */
export const layoutOf = (file) => file.split(/[\\/]/).find((segment) => LAYOUTS.includes(segment))

/**
 * Rules that only make sense in an app with translations: without them there
 * is no locale file for the label to live in.
 */
export const I18N_RULES = ['enum-no-labels']

/**
 * Whether the app at `root` translates its text: `@adonisjs/i18n` among the
 * dependencies of its `package.json`. No `package.json` means no.
 */
export function usesI18n(root = process.cwd()) {
  const file = join(root, 'package.json')
  if (!existsSync(file)) return false
  const { dependencies = {}, devDependencies = {} } = JSON.parse(readFileSync(file, 'utf8'))
  return '@adonisjs/i18n' in dependencies || '@adonisjs/i18n' in devDependencies
}

/** Rule files only: the `*.test.yml` cases live next to them. */
const ruleFiles = (layout, i18n, indexedListeners) =>
  readdirSync(RULES_DIR, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.yml') && !file.endsWith('.test.yml'))
    .filter((file) => [undefined, layout].includes(layoutOf(file)))
    .filter((file) => i18n || !I18N_RULES.includes(basename(file, '.yml')))
    .filter((file) => indexedListeners || basename(file) !== 'listener-filename.yml')
    .sort()
    .map((file) => join(RULES_DIR, file))

/** Both layouts: `app/<layer>/` and `app/<module>/<layer>/`. */
const layer = (name, ext = 'ts') => [`app/${name}/**/*.${ext}`, `app/*/${name}/**/*.${ext}`]

const SCREENS = ['inertia/{pages,components,layouts}/**/*.tsx', 'app/*/ui/{pages,components,layouts}/**/*.tsx']
const REGISTRY = ['inertia/components/ui/**', 'app/*/ui/components/ui/**']

/**
 * Lines of code per function, by layer: blank and comment lines do not count.
 * The limits sit above what the model projects write, so a function past
 * them is doing the work of another layer; the advice says which. Screens
 * only warn: a page is a tree of markup before it is logic.
 */
export const SIZE_LIMITS = [
  {
    files: layer('actions'),
    max: 80,
    advice:
      'Move domain rules to the model, reads to a query and effects to a job or workflow. Name private methods after the domain step (`#reserveSeat()`, never `#processData()`).',
  },
  {
    files: layer('controllers'),
    max: 100,
    advice:
      'A controller method authorizes, validates, delegates, transforms and responds. Domain logic goes to the action or the query, the shape of the data to the transformer, a second verb to its own single-action controller (`handle()`, named verb_object).',
  },
  {
    files: layer('queries'),
    max: 130,
    advice:
      'Split the read: a filter repeated elsewhere becomes a scope on the model, a block of the screen its own query, the row shape the transformer.',
  },
  {
    files: layer('services'),
    max: 120,
    advice:
      'A service method does one cohesive operation: name its steps as private methods, and move the invariants of one entity to its model.',
  },
  {
    files: layer('jobs'),
    max: 60,
    advice: 'A job performs one effect: the decision goes to a query, the write to an action.',
  },
  {
    files: layer('listeners'),
    max: 20,
    advice: 'A listener only dispatches a job or workflow with the ids of the event.',
  },
  {
    files: [...layer('models'), ...layer('policies')],
    max: 40,
    advice:
      'One method per rule (or per verb in a policy): split it by rule, and keep each one on the model it is about.',
  },
  {
    files: layer('transformers'),
    max: 40,
    advice: 'One variant per screen: a variant that grows is another screen, or a computed field on the model.',
  },
  {
    files: SCREENS,
    ignores: REGISTRY,
    max: 200,
    severity: 'warn',
    advice:
      'Split the screen into components in `components/<resource>/`, one per block (the table, the filters, a form section); the state the blocks share stays in the page.',
  },
]

/** Nesting depth: past three levels, invert the condition and return early. */
const DEPTH = {
  name: 'adonis/max-depth',
  files: ['app/**/*.{ts,tsx}', 'inertia/**/*.{ts,tsx}', 'start/**/*.ts'],
  ignores: REGISTRY,
  rules: { 'max-depth': ['error', 3] },
}

/** Code the assembler generates (routes, controllers, client registry), never edited by hand. */
const GENERATED = ['.adonisjs/**']

/**
 * The AdonisJS preset rejects a leading underscore on any variable, while
 * TypeScript's `noUnusedLocals` accepts an unused variable only when it starts
 * with one. `using _fake = drive.fake()`, a fake a test needs but never
 * asserts, hits both. An unused variable may take the underscore; every other
 * selector is the AdonisJS one, unchanged.
 */
const UNUSED_UNDERSCORE = {
  name: 'adonis/naming-unused-underscore',
  files: ['**/*.{ts,tsx}'],
  // The assembler writes `.adonisjs/`; the AdonisJS preset leaves it out, and
  // a block that matched it would make ESLint lint the generated code.
  ignores: GENERATED,
  rules: {
    '@typescript-eslint/naming-convention': [
      'error',
      { selector: 'variable', format: ['camelCase', 'UPPER_CASE', 'PascalCase'] },
      {
        selector: 'variable',
        modifiers: ['unused'],
        format: ['camelCase', 'UPPER_CASE', 'PascalCase'],
        leadingUnderscore: 'allow',
      },
      { selector: 'typeLike', format: ['PascalCase'] },
      { selector: 'class', format: ['PascalCase'] },
      { selector: 'interface', format: ['PascalCase'], custom: { regex: '^I[A-Z]', match: false } },
    ],
  },
}

/** Rules that ast-grep YAML cannot express, as plain ESLint rules. */
const JS_RULES = [
  {
    id: 'route-param-matcher',
    rule: routeParamMatcher,
    blocks: [{ files: ['start/**/routes.ts', 'start/routes/**/*.ts', 'app/*/routes.ts'] }],
  },
  {
    id: 'policy-decides',
    rule: policyDecides,
    blocks: [{ files: layer('policies') }],
  },
  {
    id: 'function-size',
    rule: functionSize,
    blocks: SIZE_LIMITS.map(({ files, ignores, max, advice, severity = 'error' }) => ({
      files,
      ignores,
      options: [{ max, advice }],
      severity,
    })),
  },
]

const boundariesBlock = (namespace, options) => ({
  name: `${namespace}/module-boundaries`,
  files: ['app/*/**/*.{ts,tsx}'],
  rules: { [`${namespace}/module-boundaries`]: ['error', options] },
})

/**
 * Architecture rules for an AdonisJS app, as flat-config blocks. Globs are
 * relative to the ESLint working directory (the app root).
 *
 *   export default configApp(...adonis())
 *   export default configApp(...adonis({ layout: 'modules' }))
 *
 * @param {object} [options]
 * @param {'flat' | 'modules'} [options.layout] how `app/` is organized
 * @param {string} [options.namespace] prefix of the rule ids
 * @param {boolean} [options.i18n] whether the app translates its text; by
 *   default, whether `@adonisjs/i18n` is in the `package.json` of the ESLint
 *   working directory. Turns on the rules in `I18N_RULES`.
 * @param {boolean} [options.aliasesOnly] forbid relative code imports inside app/
 * @param {boolean} [options.indexedListeners] enforce the modular *_listener.ts index glob
 * @param {boolean} [options.auditedWrites] forbid query writes on models with the
 *   `Auditable` mixin of `@filipebraida/adonis-auditing`
 * @param {object} [options.boundaries] who may import whom between modules
 *   (layout `modules`); without it `module-boundaries` stays off.
 * @param {Record<string, string[]>} options.boundaries.dependencies every
 *   module of `app/` and the modules it may import
 * @param {boolean} [options.boundaries.layers] restrict runtime dependencies between layers
 * @param {string[]} [options.boundaries.composition] globs of the files that
 *   may import every module
 * @param {string[]} [options.boundaries.entrypoints] globs, relative to the app
 *   root, of the files that compose the modules and no module imports back
 * @param {string[]} [options.boundaries.sharedActions] actions another action
 *   may import, as `<module>/actions/<name>`
 */
export function adonis(options = {}) {
  const {
    layout = 'flat',
    namespace = 'adonis',
    i18n = usesI18n(),
    boundaries,
    aliasesOnly = false,
    indexedListeners = false,
    auditedWrites = false,
    ...unknown
  } = options
  rejectUnknown('adonis', unknown)
  if (!LAYOUTS.includes(layout)) {
    throw new Error(`Unknown layout "${layout}". Use one of: ${LAYOUTS.join(', ')}.`)
  }
  if (typeof namespace !== 'string' || !namespace) throw new Error('namespace must be a non-empty string.')
  for (const [name, value] of Object.entries({ i18n, aliasesOnly, auditedWrites })) {
    if (typeof value !== 'boolean') throw new Error(`${name} must be a boolean.`)
  }
  if (boundaries !== undefined && layout !== 'modules') {
    throw new Error("`boundaries` needs `layout: 'modules'`: the flat layout has no modules.")
  }
  if (boundaries !== undefined) validateBoundaries(boundaries)
  if (typeof indexedListeners !== 'boolean' || (indexedListeners && layout !== 'modules')) {
    throw new Error("Use indexedListeners: true only with layout: 'modules'.")
  }
  const [pluginBlock, ...ruleBlocks] = astGrep(ruleFiles(layout, i18n, indexedListeners), { namespace })
  const plugin = pluginBlock.plugins[namespace]
  // The bridge versions the YAML rules only; `eslint --cache` would keep the results of an old JS rule.
  plugin.meta = { name, version: `${version}-${plugin.meta.version}` }
  for (const { id, rule } of JS_RULES) plugin.rules[id] = rule
  const resolveImport = packageImports()
  plugin.rules['module-boundaries'] = {
    ...moduleBoundaries,
    create: (context) => moduleBoundaries.create(context, resolveImport),
  }
  plugin.rules['no-relative-imports'] = {
    ...noRelativeImports,
    create: (context) => noRelativeImports.create(context, resolveImport),
  }
  plugin.rules['audited-bulk-write'] = {
    ...auditedBulkWrite,
    create: (context) => auditedBulkWrite.create(context, resolveImport),
  }
  for (const [id, rule] of Object.entries(plugin.rules)) plugin.rules[id] = documented(id, rule)
  return [
    pluginBlock,
    ...ruleBlocks,
    ...JS_RULES.flatMap(({ id, blocks }) =>
      blocks.map(({ files, ignores, options = [], severity = 'error' }) => ({
        name: `${namespace}/${id}`,
        files,
        ...(ignores ? { ignores } : {}),
        rules: { [`${namespace}/${id}`]: [severity, ...options] },
      })),
    ),
    ...(boundaries ? [boundariesBlock(namespace, boundaries)] : []),
    ...(aliasesOnly
      ? [
          {
            name: `${namespace}/no-relative-imports`,
            files: ['app/**/*.{ts,tsx}'],
            rules: { [`${namespace}/no-relative-imports`]: 'error' },
          },
        ]
      : []),
    ...(auditedWrites
      ? [
          {
            name: `${namespace}/audited-bulk-write`,
            files: ['app/**/*.ts'],
            ignores: ['app/*/tests/**', 'app/*/database/**', 'app/*/ui/**'],
            rules: { [`${namespace}/audited-bulk-write`]: 'error' },
          },
        ]
      : []),
    DEPTH,
    UNUSED_UNDERSCORE,
  ]
}
