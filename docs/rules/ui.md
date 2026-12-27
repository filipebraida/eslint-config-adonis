---
title: Screen rules
description: Rules on Inertia pages, about generated props, links by route name, permissions and formatters.
---

# Screen rules

These come with `adonis()`. The rules on React, accessibility and the design system come with [`ui()`](../configure/ui.md). See [Screens](../architecture/screens.md).

## `format-only-in-core`

Screens format dates and numbers only through the shared formatters (`app/core/ui/format/`, `inertia/lib/format/`): no `Intl.*`, `toLocaleString/DateString/TimeString()` or Luxon `toFormat/toRelative()` elsewhere.

Wrong:

```tsx
// inertia/components/orders/total.tsx
const total = new Intl.NumberFormat('en').format(order.total)
```

Right:

```tsx
// inertia/components/orders/total.tsx
const total = formatMoney(order.total, locale)
```

What ESLint says:

> `Intl.NumberFormat` formats outside the shared formatters. Dates, numbers and relative times go through one formatter in `app/core/ui/format/` (`inertia/lib/format/` in the flat layout), which takes the locale of the user: `formatDate(value, locale)`, `formatRelativeTime(value, locale)`. Formatting scattered across screens drifts (one screen shows `02/11`, another `Nov 2`) and ignores the user locale.

Checks `app/*/ui/**/*.{ts,tsx}`, `inertia/**/*.{ts,tsx}`.

## `page-props-from-generated`

Page props are `InertiaProps<{ ...Data.* }>`, never written by hand, in a type or in the signature; a modal page (it imports the modal components) types its own props from `Data.*`.

Wrong:

```tsx
// inertia/pages/orders/show.tsx
type Props = { order: { id: number; number: string } }

export default function OrderPage({ order }: Props) {
  return <h1>{order.number}</h1>
}
```

Right:

```tsx
// inertia/pages/orders/show.tsx
type Props = InertiaProps<{ order: Data.Order.Variants['forShow'] }>

export default function OrderPage({ order }: Props) {
  return <h1>{order.number}</h1>
}
```

What ESLint says:

> Page props written by hand. Type the page from what the server sends: `InertiaProps<{ post: Data.Post.Variants['forShow'] }>`, with `Data` from `@generated/data` and the variant the controller uses. A modal page (one that imports the modal components) may type `Data.*` props without the wrapper; with none to type, it uses `InertiaProps<{ name: string }>` as any page. A copy of the server shape drifts on the next migration.

Checks `inertia/pages/**/*.tsx`, `app/*/ui/pages/**/*.tsx`.

## `page-renders-head`

A page renders `<Head>` from `@inertiajs/react`; `PageHead`, `TableHead` or a wrapper do not count; a modal page (`form.tsx`, `*_form.tsx`, or a default export that returns a `*Modal*` element as its root) is exempt.

Wrong:

```tsx
// inertia/pages/orders/index.tsx
export default function OrdersPage() {
  return <main />
}
```

Right:

```tsx
// inertia/pages/orders/index.tsx
import { Head } from '@inertiajs/react'

export default function OrdersPage() {
  return (
    <main>
      <Head title="Orders" />
    </main>
  )
}
```

What ESLint says:

> Page without `<Head>` from `@inertiajs/react`. Every page sets its own title: `import { Head } from '@inertiajs/react'` and `<Head title={t('deliveries.show.title')} />`, next to the shared `PageHead` that draws the heading on the screen. `PageHead` does not set the title, and a layout that sets a default one does not name this page. A modal page keeps the title of the page under it: it is named `form.tsx` (or `<entity>_form.tsx`), or its component returns the modal as its root (`return <Modal>...</Modal>`). A page that only renders a modal inside its layout is still a page.

Checks `inertia/pages/**/*.tsx`, `app/*/ui/pages/**/*.tsx`.

## `page-single-default-export`

A page exports only its default component.

Wrong:

```tsx
// inertia/pages/orders/index.tsx
export function OrderRow() {
  return <tr />
}

export default function OrdersPage() {
  return <OrderRow />
}
```

Right:

```tsx
// inertia/pages/orders/index.tsx
import { OrderRow } from '~/components/orders/order_row'

export default function OrdersPage() {
  return <OrderRow />
}
```

What ESLint says:

> Named export in a page. A page file exports exactly one thing, `export default` the page component: the page indexer reads it to build the props contract. A component another screen reuses moves to `components/<resource>/`.

Checks `inertia/pages/**/*.tsx`, `app/*/ui/pages/**/*.tsx`.

## `ui-copy-no-em-dash`

No em dash in interface text.

Wrong:

```tsx
// inertia/components/orders/empty.tsx
export const Empty = () => <p>No orders yet — place the first one.</p>
```

Right:

```tsx
// inertia/components/orders/empty.tsx
export const Empty = () => <p>No orders yet. Place the first one.</p>
```

What ESLint says:

> Em dash in interface text. Write two sentences, or use a colon or a comma. For an empty value in a table, use the component the registry provides.

Checks `inertia/**/*.tsx`, `app/*/ui/**/*.tsx`.

## `ui-no-internal-anchor`

No `<a href="/...">`; `<Link route>` for Inertia pages, `href={urlFor(...)}` otherwise.

Wrong:

```tsx
// inertia/components/nav.tsx
export const Nav = () => <a href="/orders">Orders</a>
```

Right:

```tsx
// inertia/components/nav.tsx
export const Nav = () => <Link route="orders.index">Orders</Link>
```

What ESLint says:

> `<a href>` with a hard-coded internal URL. For an Inertia page use `<Link route="articles.show" params={{ id }}>`: it navigates without a full reload. For a page outside Inertia (a mounted dashboard, a download, a new tab) keep `<a>` with `href={urlFor('files.download', { id })}`. External, `mailto:` and `#anchor` links are fine.

Checks `inertia/**/*.{ts,tsx}`, `app/*/ui/**/*.{ts,tsx}`.

## `ui-no-raw-url`

No internal URL literal (`'/x'`, `` `/x/${id}` ``) as first argument of `router.visit/prefetch/get/post/put/patch/delete`, a form's `post/put/...` or `fetch`, in `href`/`action`, nor assigned to `location`.

Wrong:

```tsx
// inertia/components/orders/filters.tsx
router.visit('/orders')
```

Right:

```tsx
// inertia/components/orders/filters.tsx
router.visit(urlFor('orders.index'))
```

What ESLint says:

> Hard-coded internal URL `'/orders'`. Build it from the route name: `urlFor('articles.show', { id })`, or `<Link route="articles.show" params={{ id }}>`. A renamed route then breaks the typecheck instead of the screen. External (`https://`), `mailto:` and `#anchor` links are fine.

Checks `inertia/**/*.{ts,tsx}`, `app/*/ui/**/*.{ts,tsx}`.

## `ui-no-role-flags`

No role decisions in the UI (`isAdmin`, `user.role === 'x'`, `roles.includes('x')`); ask permissions (`useCan`, `<Can permission>`).

Wrong:

```tsx
// inertia/components/orders/actions.tsx
export const Actions = ({ user }) => user.role === 'admin' && <RefundButton />
```

Right:

```tsx
// inertia/components/orders/actions.tsx
export const Actions = ({ canRefund }) => canRefund && <RefundButton />
```

What ESLint says:

> The UI decides by role (`user.role === 'admin'`). Ask what the user can do, not who they are: `useCan('staff.posts')` or `<Can permission="staff.posts">` from `@adonis-agora/authz-react`, read from the shared `authz` prop. For one record, the transformer exposes a predicate (`post.isEditable`). The policy is the only place that maps roles to permissions.

Checks `inertia/**/*.{ts,tsx}`, `app/*/ui/**/*.{ts,tsx}`.

## `ui-page-in-folder`

Pages live in `inertia/pages/<area>/`; no loose page (the home is `site/home.tsx`).

Wrong: `inertia/pages/orders.tsx`. Right: `inertia/pages/orders/index.tsx`.

What ESLint says:

> Loose page at the root of inertia/pages/. A page lives in the folder of its area: `inertia/pages/<area>/<name>.tsx` (e.g. `inertia/pages/articles/index.tsx`). There is no loose page: the home is `site/home.tsx`, an analytics screen is named after what it reads (`activity/index.tsx`).

Only in the `flat` layout. Checks `inertia/pages/*.{ts,tsx}`.

## `ui-use-project-form`

Screens use the project `<Form>`; `useForm` from `@inertiajs/react` only with `// useForm and not <Form>: <reason>` in the file (the registry `components/ui/` is exempt).

Wrong:

```tsx
// inertia/components/orders/order_form.tsx
import { useForm } from '@inertiajs/react'
```

Right:

```tsx
// inertia/components/orders/order_form.tsx
import { Form } from '~/components/ui/form'
```

What ESLint says:

> `useForm` imported from @inertiajs/react in a screen. Use the project `<Form>` (`~/components/ui/form` or the module that holds it): it wires validation errors and the submitting state to its fields. `useForm` is for state that is not a flat set of named inputs (per-card state with one submit, a wizard that posts once, upload progress); then say why next to it: `// useForm and not <Form>: <reason>`.

Checks `inertia/**/*.{ts,tsx}`, `app/*/ui/**/*.{ts,tsx}`.
