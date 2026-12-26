// Kept in JS: the rule has to pull every `:param` out of the route string and
// compare each name with the `.where()` calls on the route and on every
// enclosing group. ast-grep can match the calls but cannot compare a name
// extracted from one string with the arguments of another node.

const VERBS = new Set(['get', 'post', 'put', 'patch', 'delete', 'any'])

/** Names passed to `.where(name, ...)` along the method chain that starts at `call`. */
function chainedWheres(call) {
  const names = new Set()
  let node = call
  while (node.parent?.type === 'MemberExpression' && node.parent.object === node) {
    const outer = node.parent.parent
    if (outer?.type !== 'CallExpression' || outer.callee !== node.parent) break
    const first = outer.arguments[0]
    if (node.parent.property.name === 'where' && first?.type === 'Literal') names.add(first.value)
    node = outer
  }
  return names
}

/** Names covered by `.where()` on any enclosing `router.group()`. */
function groupWheres(node) {
  const names = new Set()
  for (let n = node.parent; n; n = n.parent) {
    if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && n.callee.property.name === 'group') {
      for (const name of chainedWheres(n)) names.add(name)
    }
  }
  return names
}

/** The action names passed to `.only([...])` or `.except([...])`, when they are literals. */
function actionsOf(call) {
  const list = call.arguments[0]
  return list?.type === 'ArrayExpression' ? list.elements.map((element) => element?.value) : []
}

/** Whether `router.resource()` declares a route with a param: any nested resource, or show, edit, update, destroy. */
function resourceHasParam(call, name) {
  if (typeof name === 'string' && name.includes('.')) return true
  let actions = ['show', 'edit', 'update', 'destroy']
  for (let node = call; node.parent?.type === 'MemberExpression' && node.parent.object === node;) {
    const outer = node.parent.parent
    if (outer?.type !== 'CallExpression' || outer.callee !== node.parent) break
    const listed = actionsOf(outer)
    if (node.parent.property.name === 'only') actions = actions.filter((action) => listed.includes(action))
    if (node.parent.property.name === 'except') actions = actions.filter((action) => !listed.includes(action))
    node = outer
  }
  return actions.length > 0
}

export default {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Every route `:param` has a `.where()` matcher, and so does a `router.resource()` with a route that takes one',
    },
    messages: {
      missing:
        "`:{{param}}` has no matcher. Add `.where('{{param}}', router.matchers.number())` (or `uuid()`); without it an invalid value reaches the database and becomes a 500.",
      resource:
        "This resource takes a param without a matcher. Add `.where('id', router.matchers.number())` (or `uuid()`); without it an invalid value reaches the database and becomes a 500.",
    },
    schema: [],
  },
  create(context) {
    // `router.where('id', ...)` covers every route.
    const global = new Set()
    const pending = []
    const missing = (names) => (name) => !names.has(name) && !global.has(name)
    return {
      CallExpression(node) {
        const callee = node.callee
        if (callee.type !== 'MemberExpression') return
        const path = node.arguments[0]
        if (callee.object.name === 'router' && callee.property.name === 'where') return void global.add(path?.value)
        if (callee.object.name === 'router' && callee.property.name === 'resource') {
          const covered = chainedWheres(node).size + groupWheres(node).size > 0
          if (!covered && resourceHasParam(node, path?.value)) {
            pending.push(() => global.size || context.report({ node: path, messageId: 'resource' }))
          }
          return
        }
        if (!VERBS.has(callee.property.name)) return
        if (path?.type !== 'Literal' || typeof path.value !== 'string') return
        const params = [...path.value.matchAll(/:([A-Za-z_][A-Za-z0-9_]*)/g)].map((m) => m[1])
        if (!params.length) return
        const covered = new Set([...chainedWheres(node), ...groupWheres(node)])
        pending.push(() => {
          for (const param of params.filter(missing(covered))) {
            context.report({ node: path, messageId: 'missing', data: { param } })
          }
        })
      },
      'Program:exit'() {
        for (const report of pending) report()
      },
    }
  },
}
