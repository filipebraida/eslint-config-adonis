import { importSources } from '../../../presets/imports.js'

const asset = /\.(?:css|scss|png|jpe?g|gif|webp|avif|svg|ico|woff2?)$/i

export default {
  meta: {
    type: 'problem',
    docs: {
      description: 'Use aliases for module code, including reexports and dynamic imports; relative assets are allowed',
    },
    schema: [],
    messages: {
      relative: 'Use the #<module>/… alias from package.json instead of a relative code path, even within this module.',
    },
  },
  create(context) {
    return importSources((node, path) => {
      if (/^\.{1,2}(?:\/|$)/.test(path) && !asset.test(path.split(/[?#]/)[0])) {
        context.report({ node, messageId: 'relative' })
      }
    })
  },
}
