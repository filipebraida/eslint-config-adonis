# eslint-config-adonis

ESLint for [AdonisJS 7](https://adonisjs.com) apps with Inertia and React. It checks the architecture of the app:
what an action, a query, a controller, a listener and a page may do, and where each file lives.

**[Read the documentation](https://filipe.braida.com.br/eslint-config-adonis/)**, with the architecture behind the
rules and an example of each one.

## A first look

Every message says where the code goes, not only what is wrong:

```
app/actions/publish_post.ts
  12:5  error  `handle` has 96 lines of code (max 80 here). Move domain rules to the
               model, reads to a query and effects to a job or workflow. Name private
               methods after the domain step (`#reserveSeat()`, never
               `#processData()`)  adonis/function-size
```

## Install

```sh
pnpm add -D @filipebraida/eslint-config-adonis
```

npm needs [two lines in your `package.json`](https://filipe.braida.com.br/eslint-config-adonis/start/getting-started#install)
first, or it stops with `ERESOLVE`.

```js
// eslint.config.js
import { configApp } from '@adonisjs/eslint-config'
import { adonis, ui } from '@filipebraida/eslint-config-adonis'

export default configApp(...ui(), ...adonis())
```

Then follow [Getting started](https://filipe.braida.com.br/eslint-config-adonis/start/getting-started). An app that
already has code can [accept today's errors](https://filipe.braida.com.br/eslint-config-adonis/start/existing-app) and
block new ones.

## With a coding agent

From version 0.10.0 on, the package ships a skill and the documentation of its version. Add one line to your `AGENTS.md`
or `CLAUDE.md`:

```md
Before deciding where code goes, read node_modules/@filipebraida/eslint-config-adonis/skills/eslint-config-adonis/SKILL.md
```

There is also an [`llms.txt`](https://filipe.braida.com.br/eslint-config-adonis/llms.txt).

## Requirements

- Node 24 and ESLint 10
- An AdonisJS 7 app. `ui()` is for React

## Documentation

- [Where code goes](https://filipe.braida.com.br/eslint-config-adonis/architecture/where-code-goes), the architecture in
  one table
- [All rules](https://filipe.braida.com.br/eslint-config-adonis/rules/all)
- [Options](https://filipe.braida.com.br/eslint-config-adonis/configure/options),
  [module boundaries](https://filipe.braida.com.br/eslint-config-adonis/configure/boundaries) and
  [exceptions](https://filipe.braida.com.br/eslint-config-adonis/configure/exceptions)
- [Changelog](CHANGELOG.md)

## Contributing

A rule is a YAML file in `rules/<area>/`, with its cases beside it in `<rule>.test.yml` and an example in
`scripts/examples.yml`. `pnpm run catalog` rewrites `docs/rules/`, and `pnpm test` runs everything. The site is in
[`site/`](https://github.com/filipebraida/eslint-config-adonis/tree/main/site).

While the version is 0.x, a patch never brings a new error: it fixes, or reports less. A rule that is on by default, or
one that may report code that passed before, is a minor.

## License

MIT
