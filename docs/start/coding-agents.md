---
title: For coding agents
description: How an agent should answer an error, and the skill, the pages and llms.txt it can read.
---

# For coding agents

The preset is written for the reader who meets these errors most often: a coding agent. Every message says
where the code goes, so an agent that runs ESLint already gets the instruction. What the message does not
give is the reason, and when an exception is fair. That is in the pages, and they ship with the package from
version 0.10.0 on.

## Tell your agent where to look

Add this to the file your agent reads at the start, such as `AGENTS.md` or `CLAUDE.md`:

```md
Run ESLint on the files you change. Before you decide where code goes, or when an `adonis/` error is not
clear, read node_modules/@filipebraida/eslint-config-adonis/skills/eslint-config-adonis/SKILL.md
```

In a monorepo, write the path of the app that installs the package, such as `apps/web/node_modules/…`.

If your project has rules of its own, say there that they win.

## Do not let it silence an error

`eslint-disable` is the shortest way to a green lint. Forbid it, and leave the exceptions to
`eslint.config.js`, where a person sees them:

```js
// eslint.config.js
export default configApp(...ui(), ...adonis(), { linterOptions: { noInlineConfig: true } })
```

The [reasons in comments](../configure/exceptions.md#with-a-reason-in-the-code) still work: they are not
directives of ESLint.

## What the package ships

| Path in `node_modules/@filipebraida/eslint-config-adonis`                            | What it is                                                             |
| ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| [`skills/eslint-config-adonis/SKILL.md`](../../skills/eslint-config-adonis/SKILL.md) | Where code goes, how to answer an error, and the page for each subject |
| `docs/`                                                                              | The pages of this site, in Markdown                                    |
| `CHANGELOG.md`                                                                       | What changed in each version                                           |

## Read this site as Markdown

- [`llms.txt`](https://filipe.braida.com.br/eslint-config-adonis/llms.txt) lists every page, with its
  address and what it holds.
- [`llms-full.txt`](https://filipe.braida.com.br/eslint-config-adonis/llms-full.txt) is every page in one
  file.
- Every page is also there as Markdown: add `.md` to its address, or use **Copy page as Markdown** at its
  top.

The site follows the latest version. For another one, read the files in `node_modules`.
