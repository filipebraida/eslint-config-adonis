---
title: Modules and boundaries
description: When to group the app by module, who may import whom, and what makes a module easy to remove.
---

# Modules and boundaries

The preset knows two layouts. Everything on the other pages is the same in both. What changes is the
folder.

| Layout           | A file lives in                     | Good for                                        |
| ---------------- | ----------------------------------- | ----------------------------------------------- |
| `flat` (default) | `app/actions/place_order.ts`        | An app of one subject, and AdonisJS as it comes |
| `modules`        | `app/orders/actions/place_order.ts` | An app of several subjects, or several teams    |

A module groups what changes together: its routes, actions, queries, screens and tests. Inside, the
folders are the same layers.

## Say who depends on whom

With `boundaries`, each module lists the modules it may import:

```js
adonis({
  layout: 'modules',
  aliasesOnly: true,
  boundaries: {
    layers: true,
    dependencies: {
      core: [],
      orders: ['core'],
      billing: ['core', 'orders'],
    },
  },
})
```

Billing knows orders. Orders does not know billing, so this is an error:

<!-- reports: module-boundaries -->

```ts
// app/orders/actions/place_order.ts
import Invoice from '#billing/models/invoice'

/** Places an order. */
export default class PlaceOrder {
  async handle(orderId: number) {
    return Invoice.findBy('orderId', orderId)
  }
}
```

A cycle in the list is an error too, as soon as ESLint loads the config.

## When a module needs something it may not import

1. **It only has to react.** The module that owns the fact emits an
   [event](./dispatch-or-event.md#event), and the other listens.
2. **Both use the same thing.** It belongs to a module below the two.
3. **It really depends on it.** Add the dependency to the list. That is a decision about the design,
   for a person to take, not a way to silence the lint.

## Files that know every module

The navigation and the shared props put the whole app together. List them in `composition`, so they
may import everything. List in `entrypoints` those that nobody should import back: whoever imports
the navigation depends, through it, on every module. Keep both lists short.

## Layers inside the module

With `layers: true`, imports between folders go one way. Models, services, queries, policies,
validators and transformers do not import an action. Those same folders, actions, listeners and
workflows do not import a controller. An `import type` always passes, since it disappears in the build.

## Is it easy to remove?

That is the best test of a module. Delete its folder in your head: what breaks should be its routes, its
line in `dependencies` and the files that compose the app. A link from another module to one of its route
names is a dependency as well, and the lint does not see it.

## What the lint checks

- `module-boundaries`: the list of dependencies, the composition files and the layers.
- `no-relative-imports`: aliases for code inside `app/`, only with `aliasesOnly`.
- `module-allowed-dirs`, `module-no-loose-files`: the folders of a module.
- `app-allowed-layers`, `app-no-loose-files`: the same for the `flat` layout.
- `no-generic-names`: no `helpers` or `common`, which say nothing about what they hold.

## What it cannot see

- The runtime imports of jobs and mails: `layers` does not cover them.
- A dependency through the container, a route name or a table of another module.
- A computed `import()`, or what a barrel file exports again.
- Whether the modules are the right ones.
