// Kept in JS: whether the model is audited is written in another file, the
// model's own, which ast-grep cannot reach.
import { readFileSync, statSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { packageImports } from '../../presets/imports.js'

const PACKAGE = '@filipebraida/adonis-auditing'
const BULK_WRITES = new Set(['update', 'delete', 'del', 'increment', 'decrement'])
/** Where the search for the marker stops: the statement or class member that holds the write. */
const HOLDER = /Statement$|Declaration$|Definition$/
const MARKER = /^[\s*]*audit-exempt:([\s\S]*)/m

/** The parsed files, by path; a changed file is parsed again (an editor keeps the process alive). */
const parsed = new Map()

function parseFile(file, parser) {
  const { mtimeMs } = statSync(file, { throwIfNoEntry: false }) ?? {}
  if (mtimeMs === undefined) return
  if (parsed.get(file)?.mtimeMs !== mtimeMs) {
    let ast
    try {
      const text = readFileSync(file, 'utf8')
      const options = { sourceType: 'module', ecmaVersion: 'latest' }
      ast = parser.parseForESLint ? parser.parseForESLint(text, options).ast : parser.parse(text, options)
    } catch {
      // A syntax error is reported when that file is linted.
    }
    parsed.set(file, { mtimeMs, ast })
  }
  return parsed.get(file).ast
}

/** The top-level class exported or declared under a name; `default` is the default export. */
function classNamed(ast, name) {
  const exported = ast.body.find((node) => node.type === 'ExportDefaultDeclaration')?.declaration
  if (name === 'default' && exported?.type !== 'Identifier') return exported
  const local = name === 'default' ? exported.name : name
  return ast.body
    .map((node) => node.declaration ?? node)
    .find((node) => node.type === 'ClassDeclaration' && node.id?.name === local)
}

/** Where an imported name comes from: `{ source, name }`. */
function importOf(ast, local) {
  for (const node of ast.body) {
    if (node.type !== 'ImportDeclaration') continue
    const specifier = node.specifiers.find((item) => item.local.name === local)
    if (!specifier) continue
    const name = { ImportDefaultSpecifier: 'default', ImportSpecifier: specifier.imported?.name }[specifier.type]
    return { source: node.source.value, name }
  }
}

function identifiersOf(node) {
  if (Array.isArray(node)) return node.flatMap(identifiersOf)
  if (!node || typeof node.type !== 'string') return []
  if (node.type === 'Identifier') return [node.name]
  return Object.entries(node).flatMap(([key, value]) => (key === 'parent' ? [] : identifiersOf(value)))
}

/** `ok`, `not needed` and a TODO give no reason. Whether a sentence is a good one is for the reviewer. */
function givesReason(comment) {
  const reason = comment.match(MARKER)?.[1] ?? ''
  return !/\b(?:TODO|FIXME)\b|\b(?:todo|fixme):/.test(reason) && (reason.match(/\p{L}{2,}/gu)?.length ?? 0) >= 4
}

export default {
  meta: {
    type: 'problem',
    docs: {
      description:
        'No `Model.query().update()/delete()/increment()` on a model with the `Auditable` mixin, unless an `audit-exempt: <reason>` comment sits right above that write; only with `adonis({ auditedWrites: true })`',
    },
    schema: [],
    messages: {
      bulk: '`{{model}}.query().{{method}}()` changes audited rows without a trace: a query write runs no model hook, and the audit trail of `{{model}}` lives in its hooks. Load the rows and save or delete each one through the model, which keeps the trail. Only when the trail does not need this write (a derived column), or the operation already records it with `auditCustom()`, declare it on the line above: `// audit-exempt: <the reason, in a sentence>`. One comment covers one write.',
    },
  },
  create(context, resolveImport = packageImports()) {
    const source = context.sourceCode

    function fileOf(specifier, importer) {
      const mapped = specifier.startsWith('#') ? resolveImport(context.cwd, specifier) : undefined
      const path = specifier.startsWith('.')
        ? resolve(dirname(importer), specifier)
        : typeof mapped === 'string' && mapped.startsWith('./') && resolve(context.cwd, mapped)
      return path ? path.replace(/(\.[jt]s)?$/, '.ts') : undefined
    }

    /** Whether the class, or a base class of the app, extends the mixin. */
    function isAudited(ast, file, name, seen = new Set()) {
      if (!ast || seen.has(`${file}:${name}`)) return false
      seen.add(`${file}:${name}`)
      const parents = identifiersOf(classNamed(ast, name)?.superClass)
      const imports = parents.map((parent) => importOf(ast, parent))
      if (imports.some((item) => item?.source === PACKAGE && item.name === 'Auditable')) return true
      return parents.some((parent, index) => {
        const item = imports[index]
        if (!item) return isAudited(ast, file, parent, seen)
        const target = item.name && fileOf(item.source, file)
        return target ? isAudited(parseFile(target, context.languageOptions.parser), target, item.name, seen) : false
      })
    }

    /** Whether the name still means the top-level import or class where the call is. */
    function isShadowed(node) {
      let scope = source.getScope(node)
      while (scope && !scope.set.has(node.name)) scope = scope.upper
      return !['ImportBinding', 'ClassName'].includes(scope?.set.get(node.name)?.defs[0]?.type)
    }

    function isAuditedModel(node) {
      if (isShadowed(node)) return false
      const item = importOf(source.ast, node.name)
      if (!item) return isAudited(source.ast, context.filename, node.name)
      const file = item.name && fileOf(item.source, context.filename)
      return file ? isAudited(parseFile(file, context.languageOptions.parser), file, item.name) : false
    }

    /** The comments that touch the node from above, or sit right before it on its line. */
    function commentsAbove(node) {
      const comments = []
      let below = node.loc.start.line
      for (const comment of source.getCommentsBefore(node).reverse()) {
        const previous = source.getTokenBefore(comment)
        const trailsOtherCode = previous?.loc.end.line === comment.loc.start.line
        if (below - comment.loc.end.line > 1 || (trailsOtherCode && comment.loc.end.line !== node.loc.start.line)) break
        comments.unshift(comment)
        below = comment.loc.start.line
      }
      return comments
    }

    /** The markers that already cover a write: a second write under the same one is reported. */
    const spent = new Set()

    /** An `audit-exempt` comment above the write, or above the property, argument or statement that holds it. */
    function isExempt(node) {
      for (let current = node; current; current = current.parent) {
        const comments = commentsAbove(current)
        if (givesReason(comments.map((comment) => comment.value).join('\n'))) {
          if (spent.has(comments[0])) return false
          spent.add(comments[0])
          return true
        }
        if (HOLDER.test(current.type) && !current.parent?.type.startsWith('Export')) return false
      }
      return false
    }

    return {
      CallExpression(node) {
        const method = node.callee.type === 'MemberExpression' && node.callee.property.name
        if (!BULK_WRITES.has(method)) return
        // Down the chain to `Model.query(...)`.
        let call = node.callee.object
        while (call.type === 'CallExpression' && call.callee.type === 'MemberExpression') {
          const { object, property } = call.callee
          if (property.name === 'query' && object.type === 'Identifier') {
            if (isAuditedModel(object) && !isExempt(node)) {
              context.report({ node: property, messageId: 'bulk', data: { model: object.name, method } })
            }
            return
          }
          call = object
        }
      },
    }
  },
}
