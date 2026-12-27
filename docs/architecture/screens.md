---
title: Screens
description: Pages typed by the server, links by route name, permissions instead of roles, and one place for the look.
---

# Screens

A page receives data and shows it. The server decided what the data is and what the person may do.

## Props come from the server

AdonisJS generates the types of your transformers. The page uses them, and never writes its own copy:

```tsx
// inertia/pages/orders/index.tsx
import type { Data } from '@generated/data'
import { Head } from '@inertiajs/react'
import { Link } from '@adonisjs/inertia/react'
import type { InertiaProps } from '~/types'

type Props = InertiaProps<{ orders: { data: Data.Order.Variants['forList'][] }; canCreate: boolean }>

export default function OrdersPage({ orders, canCreate }: Props) {
  return (
    <>
      <Head title="Orders" />
      {canCreate && <Link route="orders.create">New order</Link>}
      <ul>
        {orders.data.map((order) => (
          <li key={order.id}>
            <Link route="orders.show" params={{ id: order.id }}>
              {order.number}
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}
```

Remove a field from the transformer and the typecheck shows every screen that used it. A type written by
hand would go on compiling.

## Ask what they can do, not who they are

`user.role === 'admin'` in a screen is a second copy of the policy, and it goes stale first. Send the
answer of the policy (`canCreate` above), or check a permission. The server still checks it on every
request, because hiding a button protects nothing.

## One place for each thing

- **The address** comes from the route name: `<Link route>` or `urlFor()`.
- **The text** of an enum value is a translation key, not a label in the enum.
- **Dates and numbers** go through one formatter, which knows the language of the person.
- **The look** belongs to the component. A screen that needs another button asks for a variant and does
  not restyle it with classes.
- **A form** uses the project's `<Form>`, which already shows errors and the sending state.

## What the lint checks

- `page-props-from-generated`, `page-single-default-export`, `page-renders-head`: the shape of a page.
- `ui-no-raw-url`, `ui-no-internal-anchor`: links by route name.
- `ui-no-role-flags`: permissions, not roles.
- `format-only-in-core`, `enum-no-labels`: one formatter, and translated labels in an app with `@adonisjs/i18n`.
- `ui-use-project-form`: the project's form, or a reason next to the exception.
- `inertia-allowed-folders`, `ui-allowed-folders`: where pages and components live.

The `ui()` preset adds React, hooks, accessibility and the design system.

## What it cannot see

- Text written straight in the page, unless you turn on `react/jsx-no-literals`.
- Whether the empty, loading, error and "no permission" states exist.
- Whether the screen is good. Look at it.
