---
title: Troubleshooting
description: Rules that report nothing, cached results, peer warnings with ESLint 10 and other surprises.
---

# Troubleshooting

What to look at when the preset is silent, stale or complains about itself.

## The rules report nothing

- **ESLint runs from another folder.** The paths of the rules start at the root of the app. In a monorepo, run it
  inside `apps/web`, not in the root.
- **The layout is the wrong one.** An app in modules needs `layout: 'modules'`.
- **The rule needs an option.** The page of each [rule](../rules/all.md) says so.

To see what applies to a file, run `npx eslint --print-config app/actions/place_order.ts`.

## An old result comes back

`eslint --cache` looks only at the file it checks. These changes do not invalidate it:

- A model that gains `Auditable`, for the [files that write to it](../configure/audited-writes.md#it-helps-and-does-not-guarantee).
- An upgrade from a version before 0.9.0, if only a JavaScript rule changed.

Delete `.eslintcache`, and run without `--cache` in CI.

## The editor shows an error the terminal does not

Its ESLint server read `package.json` or the config when it started. Restart it.

## npm stops with `ERESOLVE`

`eslint-plugin-react` 7.37.5 and `eslint-plugin-jsx-a11y` 6.10.2 say they support ESLint up to version 9. They work with
ESLint 10, but npm refuses the install. Tell it to use the ESLint of your app, in `package.json`:

```json
{
  "overrides": {
    "eslint-plugin-react": { "eslint": "$eslint" },
    "eslint-plugin-jsx-a11y": { "eslint": "$eslint" }
  }
}
```

Do not use `--legacy-peer-deps` instead: the install passes, and the next `npm ci` fails.

pnpm installs them and shows a warning, which you can ignore.

## `typescript-eslint does not support TS 7.0`

`npm i typescript` now brings TypeScript 7, and `typescript-eslint` does not read it yet. Keep the app on TypeScript 6.

## `Unknown option of adonis()`

The name is misspelled, or belongs to `ui()` or to `boundaries`. The config fails on purpose. See
[Options](../configure/options.md).

## `Circular module dependency`

Two modules in `boundaries.dependencies` reach each other, and the message shows the path. Move what they share to a
module below both, or let one of them [react to an event](../architecture/dispatch-or-event.md#event).

## Two rules report one line

A mail inside a transaction breaks two rules: it is in an action, and it goes out before the commit. Fix the first
message, and the other usually goes away with it.
