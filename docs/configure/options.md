---
title: Options
description: Every option of adonis(), its default, and what the two layouts expect of your folders.
---

# Options

`adonis()` works without options in an app that follows the folders of AdonisJS. Each option turns on
something the preset cannot guess.

| Option             | Default           | What it does                                                                                                  |
| ------------------ | ----------------- | ------------------------------------------------------------------------------------------------------------- |
| `layout`           | `'flat'`          | `'flat'` or `'modules'`. See below                                                                            |
| `i18n`             | read from the app | Turns on the rule against labels in enums. On when `package.json` has `@adonisjs/i18n`                        |
| `aliasesOnly`      | `false`           | Code inside `app/` is imported by alias, not by a relative path                                               |
| `boundaries`       | off               | Which module may import which. Only for `modules`. See [Module boundaries](./boundaries.md)                   |
| `indexedListeners` | `false`           | Listeners end in `_listener.ts`, as the index AdonisJS generates may expect. Only for `modules`               |
| `auditedWrites`    | `false`           | No bulk write on models audited by `@filipebraida/adonis-auditing`. See [Audited models](./audited-writes.md) |
| `namespace`        | `'adonis'`        | The prefix of the rules                                                                                       |

A misspelled option, or an unknown layout, throws when ESLint loads the config. Otherwise a rule would stay off
in silence.

## Layouts

|          | `flat`                             | `modules`                                       |
| -------- | ---------------------------------- | ----------------------------------------------- |
| Backend  | `app/<layer>/`                     | `app/<module>/<layer>/`                         |
| Routes   | `start/**/routes.ts`               | The same, and `app/<module>/routes.ts`          |
| Tests    | `tests/{unit,functional,browser}/` | `app/<module>/tests/{unit,functional,browser}/` |
| Frontend | `inertia/`                         | `app/<module>/ui/`                              |

Any folder directly under `app/` is a module. Rules on the shape of the code are the same in both layouts. Only
the rules on where files live change.

## `aliasesOnly`

`import '../models/order'` becomes `import '#models/order'`. Images, fonts and styles keep their relative paths.

`eslint --fix` writes the alias when there is no doubt: the path lands in one `.ts` or `.tsx` file, and one
alias reaches it. In any other case it only reports. Run the typecheck after a fix.

The aliases come from `imports` in the `package.json` of the app, with an exact key or one `*`. Aliases that
exist only in `tsconfig.json`, and conditional targets, are not read.

## What else `adonis()` sets

- [`function-size`](../rules/size.md) and `max-depth`, with a limit for each layer.
- An unused variable may start with an underscore, as in `using _disk = drive.fake()`. TypeScript's
  `noUnusedLocals` asks for it, and the preset of AdonisJS would refuse it.
