---
title: Input and output
description: Rules on validators, enums, transformers, middleware and shared props.
---

# Input and output

What enters is validated, and what leaves is transformed. See [Controllers and routes](../architecture/controllers-and-routes.md).

## `enum-no-labels`

No `*_LABELS` map, `Record<…, string>` of display text or `label:` in `enums/`; labels are i18n keys `<module>.<enum>.<value>`; only in an app with `@adonisjs/i18n` (`adonis({ i18n })`).

Wrong:

```ts
// app/enums/order_status.ts
export const ORDER_STATUS_LABELS = { draft: 'Draft', paid: 'Paid' }
```

Right:

```ts
// app/enums/order_status.ts
export const ORDER_STATUSES = ['draft', 'paid'] as const
```

What ESLint says:

> `ORDER_STATUS_LABELS` holds display text in an enum file. An enum holds the values, never the text the user reads: a label map is in one language, so a screen or a flash in another locale shows it untranslated. The label is the i18n key `<module>.<enum>.<value>` (`deliveries.stage.in_progress`) in every locale file, read with `t()` on the screen and `i18n.t()` on the server.

On with `i18n`, on by itself in an app with `@adonisjs/i18n`. Checks `app/enums/**/*.ts`, `app/*/enums/**/*.ts`.

## `no-ts-enum`

No TypeScript `enum`; a constant list in `enums/`.

Wrong:

```ts
// app/enums/order_status.ts
export enum OrderStatus {
  Draft = 'draft',
  Paid = 'paid',
}
```

Right:

```ts
// app/enums/order_status.ts
export const ORDER_STATUSES = ['draft', 'paid'] as const
export type OrderStatus = (typeof ORDER_STATUSES)[number]
```

What ESLint says:

> TypeScript `enum OrderStatus`. An enum is a constant list in `app/enums/`: `export const POST_STATUSES = ['draft', 'published'] as const`, its type `(typeof POST_STATUSES)[number]`; the labels are i18n keys `<module>.<enum>.<value>`. The validator consumes the list (`vine.enum(POST_STATUSES)`), the model and the page read the same one.

Checks `app/**/*.{ts,tsx}`, `inertia/**/*.{ts,tsx}`, `start/**/*.ts`, `database/**/*.ts`.

## `request-validated`

Controllers read input only through `request.validateUsing()`, never `request.all/input/only/except/body`.

Wrong:

```ts
// app/controllers/orders_controller.ts
const status = request.input('status')
```

Right:

```ts
// app/controllers/orders_controller.ts
const { status } = await request.validateUsing(listOrdersValidator)
```

What ESLint says:

> `request.input()` reads the body without validating it. Use `await request.validateUsing(validator)` with a VineJS validator in app/validators/.

Checks `app/controllers/**/*.ts`, `app/*/controllers/**/*.ts`.

## `share-no-actions`

Middleware and the Inertia shared props never import an action; they only read.

Wrong:

```ts
// app/middleware/inertia_middleware.ts
import CreateCart from '#actions/create_cart'
```

Right:

```ts
// app/middleware/inertia_middleware.ts
import FindCart from '#queries/find_cart'
```

What ESLint says:

> Middleware or Inertia share imports the action '#actions/create_cart'. A middleware runs on every request and the shared props are read on every page: a write there runs again on each navigation, outside the controller that authorizes it. Shared props are lazy closures over queries (`user: () => ...`); a write that must exist before the page (a default channel) happens in the action that creates its owner, or in a listener of that event.

Checks `app/middleware/**/*.ts`, `app/*/middleware/**/*.ts`, `start/**/*middleware*.ts`, `config/inertia.ts`.

## `transformer-variant-names`

Transformer methods are `toObject()` or `for<Screen>()`.

Wrong:

```ts
// app/transformers/order_transformer.ts
export default class OrderTransformer extends BaseTransformer<Order> {
  list() {
    return this.pick(this.resource, ['id', 'number'])
  }
}
```

Right:

```ts
// app/transformers/order_transformer.ts
export default class OrderTransformer extends BaseTransformer<Order> {
  forList() {
    return this.pick(this.resource, ['id', 'number'])
  }
}
```

What ESLint says:

> Transformer method `list()` is neither `toObject()` nor a `for<Screen>` variant. A transformer has a base `toObject()` and one variant per screen that needs a different shape, `forList()`, `forEdit()`, `forShow()`, consumed as `.useVariant('forEdit')` and typed as `Data.<Name>.Variants['forEdit']`. The codegen only types variants named `for<Screen>`.

Checks `app/transformers/**/*_transformer.ts`, `app/*/transformers/**/*_transformer.ts`.

## `vine-create`

`vine.create()`, never `vine.compile()`.

Wrong:

```ts
// app/validators/order.ts
export const noteValidator = vine.compile(vine.object({ note: vine.string() }))
```

Right:

```ts
// app/validators/order.ts
export const noteValidator = vine.create({ note: vine.string() })
```

What ESLint says:

> `vine.compile()`, the old name. Write `vine.create(...)`: it takes an object of fields, or a `vine.object(...)` when you chain `.merge()` or `.use()`.

Checks `app/**/*.ts`, `start/**/*.ts`.

## `vine-file-no-svg`

`vine.file()` never accepts `svg`.

Wrong:

```ts
// app/validators/product.ts
const photo = vine.file({ size: '2mb', extnames: ['png', 'svg'] })
```

Right:

```ts
// app/validators/product.ts
const photo = vine.file({ size: '2mb', extnames: ['png', 'webp'] })
```

What ESLint says:

> `svg` accepted in an upload. An SVG carries script and runs in the browser that opens it. Accept raster images (`jpg`, `png`, `webp`) or PDF.

Checks `app/**/*.ts`.

## `vine-file-requires-size`

`vine.file()` always gets a `size` limit (anywhere in `app/`).

Wrong:

```ts
// app/validators/product.ts
const manual = vine.file({ extnames: ['pdf'] })
```

Right:

```ts
// app/validators/product.ts
const manual = vine.file({ size: '5mb', extnames: ['pdf'] })
```

What ESLint says:

> `vine.file()` without a `size` limit. Pass the limit and the accepted types: `vine.file({ size: '2mb', extnames: ['pdf'] })`. Without `size`, any upload size is accepted.

Checks `app/**/*.ts`.
