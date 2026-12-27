---
title: Exceptions
description: The three ways to accept a case a rule does not fit, from a reason in the code to a rule turned off.
---

# Exceptions

A rule describes the usual case. When yours is different, write the reason where the next person will look for it.

## With a reason in the code

Some rules accept the case when a comment on the line above says why:

| Rule                                                                        | The case                                         |
| --------------------------------------------------------------------------- | ------------------------------------------------ |
| [`raw-table-needs-reason`](../rules/database.md#raw-table-needs-reason)     | `db.from()` on a table or a view without a model |
| [`migration-jsonb`](../rules/database.md#migration-jsonb)                   | A `json` column that a library manages           |
| [`job-writes-through-action`](../rules/events.md#job-writes-through-action) | A maintenance job that deletes old rows          |
| [`test-no-table-totals`](../rules/tests.md#test-no-table-totals)            | A helper that counts before and after            |

```ts
// The view has no model: it only feeds the monthly chart.
const rows = await db.from('orders_by_month').select('month', 'total')
```

Two others have a marker of their own:

- [`audited-bulk-write`](./audited-writes.md#when-the-bulk-write-is-right) takes `// audit-exempt: <reason>`.
- [`ui-use-project-form`](../rules/ui.md#ui-use-project-form) takes `// useForm and not <Form>: <reason>`,
  anywhere in the file.

And a controller open to everyone [says it in the class](../architecture/controllers-and-routes.md#the-policy-decides),
with `static readonly public = true`.

## For some files

When a rule does not fit a part of the app, turn it off there, with a name that says why:

```js
// eslint.config.js
export default configApp(...ui(), ...adonis(), {
  name: 'The brand marks keep their own colors',
  files: ['inertia/components/brand/**'],
  rules: { 'shadcn/no-raw-colors': 'off' },
})
```

## For the whole app

If you disagree with a rule, turn it off without `files`. The architecture here is
[a suggestion](../architecture/where-code-goes.md#suggested-not-universal), and a rule everybody works around is
worse than no rule.

## Before you accept one

An exception gets copied: the next person, or the next agent, takes the nearest file as the example. So first ask
whether the code can move to where the message says. Changing `boundaries.dependencies` or `composition` to pass the
lint is also an exception, and a bigger one.
