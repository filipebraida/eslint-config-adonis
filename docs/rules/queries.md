---
title: Queries
description: Rules on queries, which only read, once for the whole set and through the relations.
---

# Queries

Reads, in one place. See [Actions, queries and services](../architecture/actions-queries-services.md#queries).

## `no-hand-written-foreign-key`

No foreign key written by hand from an instance at hand: `.where('postId', post.id)` and `create({ postId: post.id })` go through `post.related('<relation>')`.

Wrong:

```ts
// app/queries/order_items.ts
const items = await Item.query().where('orderId', order.id)
```

Right:

```ts
// app/queries/order_items.ts
const items = await order.related('items').query()
```

What ESLint says:

> `'orderId'` filled by hand from `order.id`: the instance is at hand, go through its relation. Read with `post.related('comments').query()` and write with `post.related('comments').create({...})`; declare the relation on the model if it is missing. Inside a transaction the instance carries the client: load it with `{ client: trx }` or call `post.useTransaction(trx)` before `related()`, or the relation runs outside the transaction. A second parent set on a `related()` call is fine; with only the id (no instance), filtering by the column is fine too.

Checks `app/**/*.ts`.

## `no-query-in-loop`

No `Model.find*/query/all/first`, `row.load('x')` or `row.related('x').query()` inside a loop or a `.map/.forEach` callback (N+1).

Wrong:

```ts
// app/queries/list_orders.ts
for (const order of orders) {
  await order.load('customer')
}
```

Right:

```ts
// app/queries/list_orders.ts
const orders = await Order.query().preload('customer')
```

What ESLint says:

> `order.load('customer')` inside a loop: one query per row (N+1). Load once for the whole set: `preload` the relation, `whereIn('id', ids)` and a `Map` by id, or `withCount`/`withAggregate` for numbers.

Checks `app/{actions,queries,services,jobs,controllers,transformers}/**/*.ts`, `app/*/{actions,queries,services,jobs,controllers,transformers}/**/*.ts`.

## `query-no-http-context`

Queries do not import `HttpContext` as a value (`import type` is fine).

Wrong:

```ts
// app/queries/list_orders.ts
import { HttpContext } from '@adonisjs/core/http'

export default class ListOrders {
  async handle({ request }: HttpContext) {}
}
```

Right:

```ts
// app/queries/list_orders.ts
export default class ListOrders {
  async handle({ status, page }: ListOrdersFilters) {}
}
```

What ESLint says:

> Query receives HttpContext. The controller extracts what the query needs (user id, filters, page) and passes it as plain input. A type-only import (`import type`) is fine.

Checks `app/queries/**/*.ts`, `app/*/queries/**/*.ts`.

## `query-no-transaction`

Queries never open a transaction.

Wrong:

```ts
// app/queries/find_order.ts
const order = await db.transaction((trx) => Order.query({ client: trx }).first())
```

Right:

```ts
// app/queries/find_order.ts
const order = await Order.query({ client }).first()
```

What ESLint says:

> Query opens a transaction. A query only reads, and a read needs no transaction of its own. If it must see the caller's writes, take the client as input (`{ client: trx }`); if it writes, it is an action.

Checks `app/queries/**/*.ts`, `app/*/queries/**/*.ts`.

## `query-no-writes`

Queries never call `save`, `create`, `update`, `delete`, `sync`.

Wrong:

```ts
// app/queries/find_cart.ts
const cart = await Cart.findBy('customerId', customerId)
return cart ?? Cart.create({ customerId })
```

Right:

```ts
// app/queries/find_cart.ts
return Cart.findBy('customerId', customerId)
```

What ESLint says:

> `.create()` in a query. A query only reads; writes go to an action in app/actions/\<verb>_\<object>.ts.

Checks `app/queries/**/*.ts`, `app/*/queries/**/*.ts`.
