---
title: In an existing app
description: Accept the errors you have today, block new ones, and pay the rest off one rule at a time.
---

# In an existing app

A mature app may start with hundreds of errors. You do not have to fix them before you gain something:
ESLint can accept the ones of today and block the next.

## Accept today, block tomorrow

```sh
npx eslint . --suppress-all
```

It writes `eslint-suppressions.json`, with a count for each file and rule. Commit it. From now on, one
more error in a file fails the lint. This is ESLint's own
[bulk suppressions](https://eslint.org/docs/latest/use/suppressions).

To accept a single rule, use `--suppress-rule adonis/<rule>`.

## Pay it off

Pick a rule, fix some files, and drop what is no longer needed:

```sh
npx eslint . --prune-suppressions
```

Start with the rules that find bugs rather than style:

1. [`no-emit-in-transaction`](../rules/events.md#no-emit-in-transaction): effects that go out even when
   the transaction rolls back.
2. [`controller-authorizes`](../rules/controllers.md#controller-authorizes): a route anyone may call.
3. [`request-validated`](../rules/http.md#request-validated): input nobody checked.
4. [`no-query-in-loop`](../rules/queries.md#no-query-in-loop): one query for each row.

The names of files and folders can wait. They move a lot of code and fix no bug.

## What to expect from the counts

- Fix one error and add another of the same rule in the same file, and nobody notices.
- A renamed file loses its entry, and its errors come back.
- Warnings are never suppressed.
- An entry that is no longer needed fails the run. Keep that in CI, and let a commit hook that lints only
  the staged files pass `--pass-on-unpruned-suppressions`.

## Turn the options on one at a time

`boundaries`, `boundaries.layers`, `aliasesOnly` and `auditedWrites` are off by default. Give each a change
of its own, so that a review looks at one thing. See [Options](../configure/options.md).
