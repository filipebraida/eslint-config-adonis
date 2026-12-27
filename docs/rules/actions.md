---
title: Actions
description: Rules on actions, with one public handle(), plain input, no effects and documented refusals.
---

# Actions

One use case for each action, called by anyone. See [Actions, queries and services](../architecture/actions-queries-services.md).

## `action-handle-only`

An action exposes no public method besides `handle()`.

Wrong:

```ts
// app/actions/place_order.ts
export default class PlaceOrder {
  async handle(input: PlaceOrderInput) {}
  async cancel(order: Order) {}
}
```

Right:

```ts
// app/actions/place_order.ts
export default class PlaceOrder {
  async handle(input: PlaceOrderInput) {}
  async #reserveStock(order: Order) {}
}
```

What ESLint says:

> Action exposes `cancel()` besides `handle()`. An action is one use case with a single public `handle(input)`: make the method private or move it to another action.

Checks `app/actions/**/*.ts`, `app/*/actions/**/*.ts`.

## `action-no-authorization`

Actions do not use `bouncer`; the controller authorizes through a policy.

Wrong:

```ts
// app/actions/cancel_order.ts
export default class CancelOrder {
  async handle({ order, bouncer }: CancelOrderInput) {
    await bouncer.with(OrderPolicy).authorize('cancel', order)
  }
}
```

Right:

```ts
// app/controllers/cancel_order_controller.ts
await bouncer.with(OrderPolicy).authorize('cancel', order)
await new CancelOrder().handle({ order })
```

What ESLint says:

> Action uses `bouncer`: authorization in the use case mixes who may do it with what it does. Authorize HTTP entry in the controller through a policy (`await bouncer.with(ArticlePolicy).authorize(...)`). Keep domain invariants such as preventing self-demotion in the operation so they also protect non-HTTP callers.

Checks `app/actions/**/*.ts`, `app/*/actions/**/*.ts`.

## `action-no-external-effects`

Actions do not call `fetch`, `facteur`, `transmit.broadcast`, `mail.send` or `mail.sendLater`; a job or workflow does, scheduled by the action or through an event.

Wrong:

```ts
// app/actions/place_order.ts
const order = await Order.create(input)
await mail.send(new ReceiptMail(order))
```

Right:

```ts
// app/actions/place_order.ts
const order = await Order.create(input)
await SendReceiptJob.dispatch({ orderId: order.id })
```

What ESLint says:

> Action calls an external service (mail, notification, broadcast or HTTP): the effect cannot be undone if the transaction rolls back, and slows the request. A job or durable workflow performs the effect. The action writes and, after the commit, dispatches it (`await SendWelcomeWorkflow.dispatch({ userId })`) when that is the only reaction and lives in the same module; otherwise it emits an event (`await emitter.emit('user:registered', { userId })`), whose listeners dispatch.

Checks `app/actions/**/*.ts`, `app/*/actions/**/*.ts`.

## `action-no-http-context`

Actions do not import `HttpContext` as a value (`import type` is fine).

Wrong:

```ts
// app/actions/place_order.ts
import { HttpContext } from '@adonisjs/core/http'

export default class PlaceOrder {
  async handle({ request, auth }: HttpContext) {}
}
```

Right:

```ts
// app/actions/place_order.ts
export default class PlaceOrder {
  async handle({ customerId, items }: PlaceOrderInput) {}
}
```

What ESLint says:

> Action receives HttpContext. The controller extracts what the action needs and passes it as plain input. A type-only import (`import type`) is fine.

Checks `app/actions/**/*.ts`, `app/*/actions/**/*.ts`.

## `action-no-injection`

No constructor and no `@inject()` in an action; a provider to swap is injected into a service.

Wrong:

```ts
// app/actions/place_order.ts
@inject()
export default class PlaceOrder {
  constructor(private gateway: PaymentGateway) {}
  async handle(input: PlaceOrderInput) {}
}
```

Right:

```ts
// app/actions/place_order.ts
export default class PlaceOrder {
  async handle(input: PlaceOrderInput) {}
}
```

What ESLint says:

> Action with a constructor or `@inject()`. An action is called as `new PublishPost().handle(input)`: its dependency is the database, which is global and real in the test. A provider that must be swapped (a payment gateway, a remote API) is injected into a service, and the effect runs there, outside the action.

Checks `app/actions/**/*.ts`, `app/*/actions/**/*.ts`.

## `action-no-side-effect-imports`

Actions do not import `@adonisjs/mail` or `@adonisjs/transmit`; side effects go through a job or workflow.

Wrong:

```ts
// app/actions/place_order.ts
import mail from '@adonisjs/mail/services/main'
```

Right:

```ts
// app/actions/place_order.ts
import SendReceiptJob from '#jobs/send_receipt_job'
```

What ESLint says:

> Action imports '@adonisjs/mail/services/main'. A job or durable workflow sends mail and notifications. After the commit the action dispatches it when that is the only reaction and lives in the same module; otherwise it emits an event, whose listeners dispatch.

Checks `app/actions/**/*.ts`, `app/*/actions/**/*.ts`.

## `action-no-status-result`

An action returns the model (or nothing), never a `{ status: '...' }` result, declared or returned; an expected refusal throws a domain exception.

Wrong:

```ts
// app/actions/cancel_order.ts
export default class CancelOrder {
  async handle(order: Order) {
    if (order.isShipped) return { status: 'already_shipped' }
    await order.merge({ cancelledAt: DateTime.now() }).save()
    return { status: 'cancelled' }
  }
}
```

Right:

```ts
// app/actions/cancel_order.ts
/** @throws OrderShippedException if the order already left. */
export default class CancelOrder {
  async handle(order: Order) {
    if (order.isShipped) throw new OrderShippedException()
    return order.merge({ cancelledAt: DateTime.now() }).save()
  }
}
```

What ESLint says:

> `status: 'already_shipped'` is a status result. The action returns what it wrote (the model) or nothing. An expected business refusal throws a domain exception from `<module>/exceptions/` (`throw new CardAlreadyAnsweredException()`), whose `handle()` flashes the translated message and redirects back; the action documents it with `@throws`. The controller stays a straight line, with no table of refusals.

Checks `app/actions/**/*.ts`, `app/*/actions/**/*.ts`.

## `action-requires-handle`

The exported action class has a public `handle()`.

Wrong:

```ts
// app/actions/place_order.ts
export default class PlaceOrder {
  async run(input: PlaceOrderInput) {}
}
```

Right:

```ts
// app/actions/place_order.ts
export default class PlaceOrder {
  async handle(input: PlaceOrderInput) {}
}
```

What ESLint says:

> Action without `handle()`. The exported class exposes a single public method `handle(input)`, as in app/actions/\<verb>_\<object>.ts.

Checks `app/actions/**/*.ts`, `app/*/actions/**/*.ts`.

## `action-throws-documented`

A `throw` in an action is documented with `@throws` in the docblock of the action (or of the method or function that throws).

Wrong:

```ts
// app/actions/cancel_order.ts
/** Cancels an order. */
export default class CancelOrder {
  async handle(order: Order) {
    if (order.isShipped) throw new OrderShippedException()
  }
}
```

Right:

```ts
// app/actions/cancel_order.ts
/**
 * Cancels an order.
 * @throws OrderShippedException if the order already left.
 */
export default class CancelOrder {
  async handle(order: Order) {
    if (order.isShipped) throw new OrderShippedException()
  }
}
```

What ESLint says:

> `throw` without `@throws` in the docblock. A refusal the caller must expect is part of the contract: name it in the class docblock, `@throws CardAlreadyAnsweredException if the card was answered.`, so the controller and the tests know what to expect without reading the body. Rethrowing the error a `catch` received is not a new refusal.

Checks `app/actions/**/*.ts`, `app/*/actions/**/*.ts`.
