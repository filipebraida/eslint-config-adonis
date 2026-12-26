import { statSync } from 'node:fs'
import { dirname, relative, resolve, sep } from 'node:path'
import { importSources, packageImports } from '../../../presets/imports.js'

// Files an alias such as `./app/users/*.js` cannot reach.
const asset = /\.(?:css|scss|png|jpe?g|gif|webp|avif|svg|ico|woff2?|ttf|otf|json|mdx?|txt|html|csv|pdf|mp[34]|webm)$/i

/** The source files each written extension stands for; no extension stands for both. */
const TARGETS = { '': ['.ts', '.tsx'], '.ts': ['.ts'], '.tsx': ['.tsx'], '.js': ['.ts', '.tsx'], '.jsx': ['.tsx'] }
/** What a resolver may pick for the same path. */
const CANDIDATES = ['', '.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs']
/** A query, a hash, or a character that a URL or the literal would escape. */
const UNSAFE = /[?#%\\'"`\p{Cc}]/u

const isFile = (path) => statSync(path, { throwIfNoEntry: false })?.isFile() ?? false

export default {
  meta: {
    type: 'problem',
    docs: {
      description: 'Use aliases for module code, including reexports and dynamic imports; relative assets are allowed',
    },
    fixable: 'code',
    schema: [],
    messages: {
      relative: 'Use the #<module>/… alias from package.json instead of a relative code path, even within this module.',
    },
  },
  create(context, resolveImport = packageImports()) {
    /** The alias of the one source file the path lands in; `undefined` when there is any doubt. */
    function aliasOf(path) {
      // `./x/` and `..` name a folder, even beside a file called `x.ts`.
      if (UNSAFE.test(path) || /(?:^|\/)\.{0,2}$/.test(path)) return
      const written = path.match(/\.[jt]sx?$/)?.[0] ?? ''
      const file = resolve(dirname(context.filename), path.slice(0, path.length - written.length))
      if (file.endsWith('.d')) return
      const found = CANDIDATES.filter((extension) => isFile(file + extension))
      if (found.length !== 1 || !TARGETS[written].includes(found[0])) return
      const alias = resolveImport.aliasOf(context.cwd, `./${relative(context.cwd, file).split(sep).join('/')}.js`)
      return alias && !UNSAFE.test(alias.slice(1)) ? alias : undefined
    }

    return importSources((node, path) => {
      if (/^\.{1,2}(?:\/|$)/.test(path) && !asset.test(path.split(/[?#]/)[0])) {
        const alias = node.type === 'Literal' && aliasOf(path)
        context.report({
          node,
          messageId: 'relative',
          fix: alias ? (fixer) => fixer.replaceTextRange([node.range[0] + 1, node.range[1] - 1], alias) : null,
        })
      }
    })
  },
}
