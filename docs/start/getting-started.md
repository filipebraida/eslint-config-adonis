---
title: Getting started
description: Install the preset in an AdonisJS 7 app, run it, and read the first error.
---

# Getting started

The preset turns the [architecture](../architecture/where-code-goes.md) of an app into lint errors, and each
error says where the code goes. You need an app with AdonisJS 7, ESLint 10 and Node 24.

## Install

```sh
pnpm add -D @filipebraida/eslint-config-adonis
```

**With npm**, first add this to your `package.json`. Two plugins do not declare ESLint 10 yet, although they work
with it, and npm [refuses to install them](../operate/troubleshooting.md#npm-stops-with-eresolve):

```json
{
  "overrides": {
    "eslint-plugin-react": { "eslint": "$eslint" },
    "eslint-plugin-jsx-a11y": { "eslint": "$eslint" }
  }
}
```

```sh
npm i -D @filipebraida/eslint-config-adonis
```

An AdonisJS 7 app already has `eslint`, `typescript` and `@adonisjs/eslint-config`. The preset uses
those.

## Turn it on

```js
// eslint.config.js
import { configApp } from '@adonisjs/eslint-config'
import { adonis, ui } from '@filipebraida/eslint-config-adonis'

export default configApp(...ui(), ...adonis())
```

- **`adonis()`** brings the rules on the backend, the tests and the shape of the pages.
- **`ui()`** brings React, hooks, accessibility and the design system. Leave it out of an app without
  React.

If the app is organized by module (`app/<module>/<folder>/`), say so:

```js
// eslint.config.js
export default configApp(
  ...ui({ files: ['app/*/ui/**/*.{ts,tsx}'], registry: ['app/core/ui/components/ui/**'] }),
  ...adonis({ layout: 'modules' }),
)
```

Run ESLint from the root of the app: the rules find the files from there.

## Read an error

```sh
npx eslint .
```

Take this action:

<!-- reports: action-no-status-result -->

```ts
// app/actions/cancel_order.ts
import type Order from '#models/order'

/** Cancels an order. */
export default class CancelOrder {
  async handle(order: Order) {
    if (order.isShipped) return { status: 'already_shipped' }
    return order.merge({ isCancelled: true }).save()
  }
}
```

The error has the problem, and then what to do instead:

```txt
7:34  error  `status: 'already_shipped'` is a status result. The action returns what it wrote
             (the model) or nothing. An expected business refusal throws a domain exception […]
             adonis/action-no-status-result
```

The name at the end is the rule. [All rules](../rules/all.md) has an example of each one, and many editors
open its page from the name.

## Where to go next

- [Put it in an app that already exists](./existing-app.md), without fixing everything first.
- [Read the architecture](../architecture/where-code-goes.md) behind the rules.
- [Accept an exception](../configure/exceptions.md) where a rule does not fit.
- [Tell your coding agent](./coding-agents.md) how to answer an error.
