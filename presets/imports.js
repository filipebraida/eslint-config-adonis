/** Only statically known ESM sources; import(name) has no known target. */
export function importSources(check) {
  function visit(node) {
    const source = node.source ?? node.argument
    if (source?.type === 'Literal' && typeof source.value === 'string') check(source, source.value, node)
    if (source?.type === 'TemplateLiteral' && !source.expressions.length) {
      check(source, source.quasis[0].value.cooked, node)
    }
  }
  return {
    ImportDeclaration: visit,
    ExportNamedDeclaration: visit,
    ExportAllDeclaration: visit,
    ImportExpression: visit,
    TSImportType: visit,
  }
}

/** Reject a broken contract even when only a single file is linted. */
export function validateBoundaries(options) {
  if (!options || typeof options !== 'object' || Array.isArray(options))
    throw new Error('Expected a boundaries object.')
  for (const key of Object.keys(options)) {
    if (!['dependencies', 'composition', 'entrypoints', 'sharedActions', 'layers'].includes(key))
      throw new Error(`Unknown boundaries.${key}`)
  }
  const { dependencies, composition = [], entrypoints = [], sharedActions = [] } = options
  if (options.layers !== undefined && typeof options.layers !== 'boolean')
    throw new Error('boundaries.layers must be a boolean.')
  if (!dependencies || typeof dependencies !== 'object' || Array.isArray(dependencies)) {
    throw new Error('boundaries.dependencies must map each module to its dependencies.')
  }
  for (const [key, values] of Object.entries({ composition, entrypoints, sharedActions })) {
    if (!Array.isArray(values) || values.some((v) => typeof v !== 'string' || !v.trim())) {
      throw new Error(`boundaries.${key} must be an array of non-empty strings.`)
    }
  }
  for (const action of sharedActions) {
    if (!/^[\w-]+\/actions\/[\w-]+(?:\/[\w-]+)*$/.test(action) || !Object.hasOwn(dependencies, action.split('/')[0])) {
      throw new Error(`Invalid boundaries.sharedActions entry '${action}': use <declared module>/actions/<name>.`)
    }
  }
  const visited = new Set()
  function visit(name, path) {
    if (visited.has(name)) return
    if (path.includes(name)) throw new Error(`Circular module dependency: ${[...path, name].join(' -> ')}`)
    if (
      typeof name !== 'string' ||
      !/^[\w-]+$/.test(name) ||
      !Object.hasOwn(dependencies, name) ||
      !Array.isArray(dependencies[name])
    ) {
      throw new Error(`Declare ${name} as an array in boundaries.dependencies.`)
    }
    for (const target of dependencies[name]) visit(target, [...path, name])
    visited.add(name)
  }
  for (const name of Object.keys(dependencies)) visit(name, [])
}
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

/** Static package imports only. Exact matches precede the most specific wildcard. */
function packageResolver(root) {
  const file = join(root, 'package.json')
  const imports = existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')).imports ?? {}) : {}
  const patterns = Object.keys(imports)
    .filter((key) => key.includes('*'))
    .map((key) => key.split('*'))
    .sort(([a, b], [c, d]) => c.length - a.length || d.length - b.length)

  /**
   * The alias a file goes by: the one with the most specific target, if a single one resolves back to it.
   * Only plain `*.js` targets, where the alias hides the extension as the resolvers expect.
   */
  function aliasOf(path) {
    const matches = patterns
      .map(([prefix, suffix]) => ({ prefix, suffix, target: imports[`${prefix}*${suffix}`] }))
      .filter(({ target }) => typeof target === 'string' && /^[^*]*\*[^*]*\.js$/.test(target))
      .map(({ prefix, suffix, target }) => ({ prefix, suffix, ends: target.split('*') }))
      .filter(({ ends: [start, end] }) => path.startsWith(start) && path.endsWith(end))
      .sort((a, b) => b.ends[0].length - a.ends[0].length)
    const [best, next] = matches
    if (!best || next?.ends[0].length === best.ends[0].length) return
    const [start, end] = best.ends
    const alias = `${best.prefix}${path.slice(start.length, path.length - end.length)}${best.suffix}`
    return resolveAlias(alias) === path ? alias : undefined
  }

  function resolveAlias(source) {
    if (Object.hasOwn(imports, source)) return imports[source]
    for (const [prefix, suffix] of patterns) {
      if (!source.startsWith(prefix) || !source.endsWith(suffix) || source.length <= prefix.length + suffix.length)
        continue
      const value = imports[`${prefix}*${suffix}`]
      const match = source.slice(prefix.length, source.length - suffix.length)
      return typeof value === 'string' ? value.replaceAll('*', () => match) : value
    }
  }

  return { resolveAlias, aliasOf }
}

/** The same preset can serve more than one ESLint cwd. A fresh preset reloads the manifest. */
export function packageImports() {
  const roots = new Map()
  const at = (root) => {
    if (!roots.has(root)) roots.set(root, packageResolver(root))
    return roots.get(root)
  }
  const resolveImport = (root, source) => at(root).resolveAlias(source)
  resolveImport.aliasOf = (root, path) => at(root).aliasOf(path)
  return resolveImport
}
