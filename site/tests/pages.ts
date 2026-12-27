/** The site under test, and one page for each thing the tests need of a page. */
export const NAME = 'eslint-config-adonis'
export const PACKAGE = '@filipebraida/eslint-config-adonis'
export const BASE = `/${NAME}/`
export const SITE = `https://filipe.braida.com.br${BASE}`
export const REPO = `https://github.com/filipebraida/${NAME}`

/** The folders of `docs/`. */
export const GROUPS = ['start', 'architecture', 'configure', 'operate', 'rules']
/** At least this much is there: a build that lost its pages would pass the other checks. */
export const AT_LEAST = { pages: 32, links: 400, markdownLinks: 200 }

/** Has code, links and at least four sections. */
export const PAGE = 'start/getting-started'
/** The last line of the menu. */
export const LAST = { path: 'rules/size', text: 'Size and depth' }
/** Links to a file outside `docs/`. */
export const LINKS_OUTSIDE = {
  path: 'start/coding-agents',
  file: 'skills/eslint-config-adonis/SKILL.md',
}
/** Has a heading with code in it. */
export const CODE_HEADING = { path: 'rules/actions', id: 'action-handle-only' }
