---
title: Actions, queries and services
description: What each of the three may do, what stays a plain function, and when a service is worth having.
---

# Actions, queries and services

An action writes, a query reads, and a service holds a rule or an integration that belongs to
neither.

## Actions

One file, one use case, one public method. The input is a plain object, never the `HttpContext`,
so a command or a job can call the action too.

```ts
// app/actions/publish_order.ts
import type Order from '#models/order'

export interface PublishOrderInput {
  order: Order
  publishedBy: number
}

/**
 * Publishes a draft order.
 * @throws OrderAlreadyPublishedException if it is not a draft anymore.
 */
export default class PublishOrder {
  async handle({ order, publishedBy }: PublishOrderInput): Promise<Order> {
    // The rule is about the order, so it lives in the model, which throws.
    order.publish(publishedBy)
    return order.save()
  }
}
```

- **It returns the model, or nothing.** An expected refusal is an exception from `exceptions/`,
  which knows how to answer the request. The controller then needs no table of statuses.
- **It does not ask who the user is.** The controller authorized the entry through a policy. A rule
  that must hold for every caller (nobody demotes the last administrator) still belongs to the
  operation.
- **It does not call another action.** Each one owns its transaction and announces its result, so
  nesting them does both twice. What two actions share goes [where it belongs](./where-code-goes.md#ask-in-this-order).
- **Small is fine.** An action of ten lines saves the next person from deciding whether this one
  deserved to exist.

## Queries

A query is a class in `queries/` with a `handle()` that only reads.

```ts
// app/queries/list_orders.ts
import Order from '#models/order'

export interface ListOrdersFilters {
  status?: string
  page: number
}

/** Orders, newest first, with their customer. */
export default class ListOrders {
  async handle({ status, page }: ListOrdersFilters) {
    const query = Order.query().preload('customer')
    if (status) query.where('status', status)
    return query.orderBy('created_at', 'desc').orderBy('id', 'desc').paginate(page, 20)
  }
}
```

Split queries by what they answer: not one per widget, nor one per screen. A total comes from its
own query, not from the page of rows you have at hand.

Load relations for the whole set. This asks the database once per order:

<!-- reports: no-query-in-loop -->

```ts
// app/queries/order_totals.ts
import type Order from '#models/order'

/** Totals of the orders of a page. */
export default class OrderTotals {
  async handle(orders: Order[]) {
    for (const order of orders) {
      await order.load('items')
    }
    return orders.map((order) => order.items.length)
  }
}
```

## Services

A service earns its place in two cases:

- **It is a client of another system**: a payment gateway, a storage, a remote API. It is a class
  because a test must be able to replace it.
- **It is a rule that relates several entities and belongs to none of them.** Granting a role
  involves who grants, the role and who receives it.

It receives the transaction of its caller, and it never calls an action.

Do not create one to give a home to "everything about orders". What belongs to one use case stays in
the action, and a rule about one entity stays in its model.

## A calculation is a function

Code that computes and awaits nothing needs no class. If one action uses it, it stays in the file of that action:

```ts
// app/actions/place_order.ts
import Order from '#models/order'

const BASE = 900
const PER_KILO = 250

function shippingPrice(weightInKilos: number) {
  return BASE + Math.ceil(weightInKilos) * PER_KILO
}

export interface PlaceOrderInput {
  customerId: number
  weightInKilos: number
}

/** Places an order, with its shipping price. */
export default class PlaceOrder {
  async handle({ customerId, weightInKilos }: PlaceOrderInput): Promise<Order> {
    return Order.create({ customerId, weightInKilos, shipping: shippingPrice(weightInKilos) })
  }
}
```

A class around it would only please a rule that does not ask for one.

## What the lint checks

- `action-handle-only`, `action-requires-handle`: one public `handle()`.
- `action-no-http-context`, `query-no-http-context`: plain input.
- `action-no-authorization`: no `bouncer` in an action.
- `action-no-status-result`, `action-throws-documented`: refusals are exceptions, and documented.
- `action-no-injection`: an action has no constructor.
- `query-no-writes`, `query-no-transaction`: a query only reads.
- `no-query-in-loop`: one query for the set, not one per row.
- `services-export-provider`: no loose `async` function in `services/`.
- `function-size`: a limit of lines for each layer, with advice on where the rest goes.
- `module-boundaries`: an action does not import another, only with
  [`boundaries`](./modules-and-boundaries.md) configured. In the `flat` layout nothing checks it.

## What it cannot see

- Whether a service has a responsibility of its own, or is a drawer.
- Whether a rule is in the right entity.
- A query in a `while` or a `do...while`: a large table is read that way, one batch per turn.
- A query in the condition or the update of a `for (;;)`, which runs on every turn. Only the body is checked.
- I/O without `async`: a function that uses `readFileSync`, or returns a promise without declaring
  it, passes as a calculation.
