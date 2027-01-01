# Changelog

What to check when you upgrade is under the version you upgrade to.

## 0.11.1 — 2027-01-01

No rule was added, renamed or removed, and none checks anything new.

### More precise: an override of yours may not be needed anymore

- `module-boundaries` does not check the schema classes that Lucid writes, wherever `outputPath` puts them. If you listed the
  file in `boundaries.composition`, remove the entry.

### Changed

- New text in `app-allowed-layers`, `module-allowed-dirs`, `controller-file-suffix` and `transformer-file-suffix`: they name
  the layer the code belongs to, and no longer send leftover code to `services/`. Update a tool that matches on it.
- The pages and the skill say where [a function with no domain](docs/architecture/where-code-goes.md#ask-in-this-order) goes:
  `app/utils/`, or `app/core/utils/` with modules. A calculation that one action uses stays in the file of that action.

## 0.11.0 — 2026-12-28

No rule was added, renamed or removed. One checks more, so the upgrade may bring new errors to an app that passed.

### Stricter: may report code that passed before

- `no-query-in-loop` also reports a query in the body of a loop without braces, as it did with them: `for`, `for...of`,
  `for...in` and `for await`. A single query in the iterable still passes, and `while` and `do...while` are still not
  checked.

## 0.10.0 — 2026-12-27

No rule was added, renamed or removed, and none checks anything new.

### Added

- [A documentation site](https://filipe.braida.com.br/eslint-config-adonis/), with the
  [architecture](docs/architecture/where-code-goes.md) behind the rules and an
  [example of each one](docs/rules/all.md).
- Each rule carries the address of its page, which many editors open from the name of the rule.
- The npm package ships the pages, this changelog and [a skill](skills/eslint-config-adonis/SKILL.md) for coding agents.

### Changed

- The README is shorter. What it had is in the pages.
- The install instructions say what [npm needs](docs/operate/troubleshooting.md#npm-stops-with-eresolve) with ESLint 10. The
  command alone fails, in this version and in the ones before.
- The examples in the message of `route-param-naming` are in English.

## 0.9.0 — 2026-12-26

No rule was renamed or removed. Both new options are off by default.

### Added

- `auditedWrites`: no bulk write on audited models. See [Audited models](docs/configure/audited-writes.md).
- `boundaries.entrypoints`: files that no module may import back.
- With `aliasesOnly`, `eslint --fix` writes the alias when the target is certain.

### Stricter: may report code that passed before

- An unknown or malformed option of `adonis()` or `ui()` throws.
- `route-param-matcher` checks `router.resource()` and `start/routes/**`.
- `no-emit-in-transaction` also reports mail, notifications, broadcasts and `fetch`. `trx.after('commit', ...)` passes.
- `no-query-in-loop` also reports `row.load('x')` and `row.related('x').query()`. The iterable of the loop and `while` pass.
- `page-props-from-generated` also checks a type written in the signature of the page, and a type of any name.
- `action-no-external-effects` also reports `mail.use('x').send()` and `globalThis.fetch()`.
- `no-raw-datetime-in-query` also reports a `DateTime` inside `whereBetween()`.
- `ui-no-raw-url` also reports `fetch('/x')`, `location` and `router.prefetch`.
- `job-writes-through-action` also reports `Model.query().update()`.
- The rules that look at an import accept any prefix of alias, such as `#my-shop/`.

### More precise: an override of yours may not be needed anymore

- `redirect-by-route` accepts `toPath(url)` with a value known only at runtime.
- `services-export-provider` reports only functions written as `async` or typed `Promise<...>`.
- `no-app-uuid` reports only a value that becomes the `id` or `uuid` of a row.
- `query-no-writes`, `spec-upload-needs-drive-fake`, `ui-no-role-flags`, `action-no-status-result`,
  `controller-authorizes-first` and `foreign-key-on-delete` report fewer false or repeated errors.
- `no-agentic-comments` accepts Cloudflare R2 and colors such as `#000000`. `spec-no-raw-fs` accepts `redis.unlink()`.
- `@eslint-react/rules-of-hooks` and `@eslint-react/exhaustive-deps` are off, since `react-hooks` reports the same. If you
  turned them off yourself, remove the entry. An override that turns them on brings the duplicate back.

### Fixed

- `eslint --cache` notices a new version of this package. When you come from an older one, delete the cache once.

## 0.8.0 — 2026-12-26

No rule was renamed or removed.

### Added

- `boundaries.layers`, off by default: [imports between folders](docs/configure/boundaries.md#which-layer-may-import-which). Turn
  it on in a change of its own.

### Changed

- `redirect-by-route` accepts `router.on('/').redirect('posts.index')`, whose argument is a name. It now reports
  `redirectToPath('/x')`.
- New text in `module-boundaries`, `no-emit-in-transaction`, `services-export-provider`, `action-no-authorization` and
  `function-size`. Update a tool that matches on it.

## 0.7.0 — 2026-12-25

### Added

- `boundaries`, `aliasesOnly` and `indexedListeners`, off by default. Turn on the first two separately, to review
  dependencies and paths each on its own. Leave `indexedListeners` off if you import the listeners directly.

### Stricter: may report code that passed before

- Skipped or focused specs, writes through a relation in jobs and queries, and fixed URLs in `router.visit`.
- The rules on React and hooks follow the `files` of `ui()`.

## 0.6.2 — 2026-11-17

- The `modules` layout accepts `workflows/`, `app/core/ui/format/` and the folders that only `core` has.
- A unit test mirrors every folder of code.

## 0.6.1 — 2026-11-08

- Labels in enums are reported only in an app with translations.
- One `utils` for the app is accepted, and a modal page is known by what it returns.

## 0.6.0 — 2026-11-02

- New rules that close the conventions of the reference project.
- A verb outside CRUD is a controller with a single `handle()`.
- The generated code in `.adonisjs/` is no longer checked.

## 0.5.0 — 2026-10-30

- An unused variable may start with an underscore.

## 0.4.0 — 2026-10-30

- The suffixes of exceptions and notifications belong to the layout of the app.

## 0.3.0 — 2026-10-18

- A controller may have a lone `handle()`, and not next to other public methods.

## 0.2.0 — 2026-10-16

- New rule `no-hand-written-foreign-key`.

## 0.1.1 — 2026-10-12

- Works on Windows, and asks for Node 24.

## 0.1.0 — 2026-10-12

- First version.
