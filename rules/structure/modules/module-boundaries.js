// Kept in JS: the rule has to resolve each import to the module it lands in,
// so that an alias, a relative path and a dynamic `import()` are held to the
// same dependencies, and compare it with the ones the app declares.
import { existsSync } from 'node:fs'
import { dirname, join, matchesGlob, relative, resolve, sep } from 'node:path'
import { importSources, packageImports } from '../../../presets/imports.js'

/** The path inside `app/`, or `undefined` when it is outside. */
function insideApp(app, path) {
  const inside = relative(app, path).split(sep).join('/')
  return inside.startsWith('..') ? undefined : inside
}

/** The header Lucid gives the schema classes it writes, wherever `schemaGeneration.outputPath` puts them. */
function isLucidSchema(source) {
  const [first] = source.getAllComments()
  return (
    first?.value.includes('Run "node ace migration:run" command to re-generate this file') &&
    !source.getTokenBefore(first)
  )
}

export default {
  meta: {
    type: 'problem',
    docs: {
      description:
        'A module imports only the modules `boundaries.dependencies` lists for it, and an action imports no other action; only with `adonis({ boundaries })`',
    },
    schema: [{ type: 'object' }],
    messages: {
      undeclared:
        'Module `{{module}}` is not in `boundaries.dependencies` (eslint.config.js): list the modules it may import.',
      forbidden:
        '`{{module}}` does not depend on `{{target}}`. Allowed dependencies: {{allowed}}. Move shared behavior to a common dependency, or emit an event when the other module reacts to a fact. If this module really needs `{{target}}`, declaring the dependency is a design decision, not a lint fix.',
      entrypoint:
        '`{{file}}` composes the modules, and no module imports it back: through it, `{{module}}` would depend on all of them. Take the value from a shared prop, a React context or a service of a module it may import; `import type` is fine for a contract.',
      action:
        'An action does not call an action. Keep use-case steps private, put entity rules on the model or share a domain service. Emit an event for an independent reaction.',
      layer: 'The {{from}} layer cannot import {{to}} at runtime. {{advice}}',
    },
  },
  create(context, resolveImport = packageImports()) {
    const { dependencies, sharedActions = [], composition = [], entrypoints = [] } = context.options[0]
    const app = join(context.cwd, 'app')
    const file = insideApp(app, context.filename)
    if (!file?.includes('/') || isLucidSchema(context.sourceCode)) return {}

    const module = file.split('/')[0]
    const composes = composition.some((pattern) => matchesGlob(`app/${file}`, pattern))
    const composesOrEnters = composes || entrypoints.some((pattern) => matchesGlob(`app/${file}`, pattern))
    const allowed = dependencies[module]
    if (!Object.hasOwn(dependencies, module)) {
      return { Program: (node) => context.report({ node, messageId: 'undeclared', data: { module } }) }
    }

    /** `users/models/user` for whatever way of writing it, `undefined` outside the modules. */
    function targetOf(source) {
      if (source.startsWith('.')) return insideApp(app, resolve(dirname(context.filename), source))
      if (!source.startsWith('#')) return
      const mapped = resolveImport(context.cwd, source)
      if (typeof mapped === 'string') {
        return mapped.startsWith('./') ? insideApp(app, resolve(context.cwd, mapped)) : undefined
      }
      if (source.startsWith('#app/')) return insideApp(app, resolve(app, source.slice(5)))
      const alias = source.match(/^#([^/]+)\/./)?.[1]
      // `#config/*` and `#generated/*` are aliases too, but not modules.
      return alias && (Object.hasOwn(dependencies, alias) || existsSync(join(app, alias))) ? source.slice(1) : undefined
    }

    /** The entrypoint an import lands in, inside `app/` or not (`config/capabilities.ts`). */
    function entrypointOf(source) {
      const mapped = source.startsWith('#') ? resolveImport(context.cwd, source) : undefined
      const target = source.startsWith('.')
        ? resolve(dirname(context.filename), source)
        : typeof mapped === 'string' && mapped.startsWith('./') && resolve(context.cwd, mapped)
      if (!target) return
      const path = relative(context.cwd, target)
        .split(sep)
        .join('/')
        .replace(/\.[jt]sx?$/, '')
      return ['.ts', '.tsx']
        .map((extension) => path + extension)
        .find((name) => entrypoints.some((pattern) => matchesGlob(name, pattern)))
    }

    return importSources((source, value, node) => {
      const entrypoint = entrypoints.length && !composesOrEnters && !isTypeOnly(node) && entrypointOf(value)
      if (entrypoint) {
        context.report({ node: source, messageId: 'entrypoint', data: { module, file: entrypoint } })
        return
      }
      const path = targetOf(value.split('?')[0])?.replace(/\.[jt]sx?$/, '')
      if (!path) return
      const target = path.split('/')[0]
      if (target !== module && !composes && !allowed.includes(target)) {
        context.report({
          node: source,
          messageId: 'forbidden',
          data: { module, target, allowed: allowed.join(', ') || 'none' },
        })
      } else if (context.options[0].layers && violatesLayer(file, path, node)) {
        context.report({ node: source, messageId: 'layer', data: layerData(file, path) })
      } else if (
        file.startsWith(`${module}/actions/`) &&
        path.startsWith(`${target}/actions/`) &&
        !sharedActions.includes(path)
      ) {
        context.report({ node: source, messageId: 'action' })
      }
    })
  },
}

const disallowed = new Map([
  ['services', ['actions', 'controllers']],
  ['models', ['actions', 'controllers']],
  ['queries', ['actions', 'controllers', 'workflows', 'listeners']],
  ['actions', ['controllers', 'listeners']],
  ...['policies', 'transformers', 'validators'].map((layer) => [layer, ['actions', 'controllers', 'workflows']]),
  ...['listeners', 'workflows', 'steps'].map((layer) => [layer, ['controllers']]),
])

function violatesLayer(file, path, node) {
  const blocked = disallowed.get(file.split('/')[1])
  if (!blocked?.includes(path.split('/')[1])) return false
  return !isTypeOnly(node)
}

function isTypeOnly(node) {
  if (node.type === 'TSImportType' || node.importKind === 'type' || node.exportKind === 'type') return true
  return (
    node.specifiers?.length > 0 &&
    node.specifiers.every((item) => item.importKind === 'type' || item.exportKind === 'type')
  )
}

function layerData(file, path) {
  const [from, to] = [file, path].map((name) => name.split('/')[1])
  const advice =
    to === 'listeners'
      ? 'Dispatch the workflow directly, or emit the event the listener reacts to.'
      : 'Let the caller coordinate the use case; use import type for a result shape.'
  return { from, to, advice }
}
