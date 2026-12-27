---
title: Events and jobs
description: Rules on events, listeners, jobs and model hooks, so that effects wait for the commit.
---

# Events and jobs

Who may cause an effect, and when. See [Transactions and side effects](../architecture/transactions-and-effects.md) and [Dispatch or event](../architecture/dispatch-or-event.md).

## `emitter-on-in-start-events`

`emitter.on/once/listen` only in `start/events.ts` (or the module's).

Wrong:

```ts
// app/services/receipts.ts
emitter.on('order:placed', [listeners.ScheduleReceipt])
```

Right:

```ts
// start/events.ts
emitter.on('order:placed', [listeners.ScheduleReceipt])
```

What ESLint says:

> `emitter.on()` outside start/events.ts. Every binding lives in `start/events.ts` (or the module's `start/events.ts`): `emitter.on(events.PostPublished, [listeners.SchedulePostNotifications])`. It is the one place that shows who reacts to what.

Checks `app/**/*.ts`, `start/**/*.ts`, `providers/**/*.ts`.

## `job-writes-through-action`

A job owns the external effect (mail, notification, HTTP) but writes to the database only through an action; a maintenance job says why in a comment.

Wrong:

```ts
// app/jobs/send_receipt_job.ts
export default class SendReceiptJob extends Job<{ orderId: number }, void> {
  async process() {
    const order = await Order.findOrFail(this.data.orderId)
    await mail.send(new ReceiptMail(order))
    await order.merge({ receiptSentAt: DateTime.now() }).save()
  }
}
```

Right:

```ts
// app/jobs/send_receipt_job.ts
export default class SendReceiptJob extends Job<{ orderId: number }, void> {
  async process() {
    const order = await Order.findOrFail(this.data.orderId)
    await mail.send(new ReceiptMail(order))
    await new MarkReceiptSent().handle(order)
  }
}
```

What ESLint says:

> Job writes to the database in `process()` itself: the change lives outside an action. The job owns the external effect (mail, notification, HTTP) and stays idempotent: check if it already happened, do it, then record it through an action, e.g. `await new MarkWelcomeSent().handle(user)`. Maintenance that is not a use case (pruning past a retention) may write here: say so in a comment on the line above.

Checks `app/jobs/**/*.ts`, `app/*/jobs/**/*.ts`.

## `listener-only-schedules`

A listener only schedules (`XJob.dispatch`, or `mail.sendLater` without a job queue): no `mail.send`, notify, broadcast, `fetch`, no read (`Model.query/find*`, `db.*`) and no write.

Wrong:

```ts
// app/listeners/schedule_receipt.ts
export default class ScheduleReceipt {
  async handle({ orderId }: EventsList['order:placed']) {
    const order = await Order.findOrFail(orderId)
    await mail.send(new ReceiptMail(order))
  }
}
```

Right:

```ts
// app/listeners/schedule_receipt.ts
export default class ScheduleReceipt {
  async handle({ orderId }: EventsList['order:placed']) {
    await SendReceiptJob.dispatch({ orderId })
  }
}
```

What ESLint says:

> Listener executes instead of scheduling (mail.send, notification, broadcast, HTTP, a database read or write): the in-process emitter has no retry, and a failure here is lost. A listener only schedules: `await SendWelcomeJob.dispatch({ userId: event.userId })`, with the ids from the event, or, for a single e-mail in a project without a job queue, `await mail.sendLater(new WelcomeMail(...))`. The job decides whom to reach, performs the effect with retries, and writes only through an action.

Checks `app/listeners/**/*.ts`, `app/*/listeners/**/*.ts`.

## `model-hook-no-effects`

No dispatch, emit, mail, notify, broadcast or `fetch` inside a `@before*`/`@after*` hook.

Wrong:

```ts
// app/models/order.ts
export default class Order extends OrderSchema {
  @afterCreate()
  static async announce(order: Order) {
    await emitter.emit('order:placed', { orderId: order.id })
  }
}
```

Right:

```ts
// app/models/order.ts
export default class Order extends OrderSchema {
  @beforeCreate()
  static setNumber(order: Order) {
    order.number ??= Order.nextNumber()
  }
}
```

What ESLint says:

> Model hook with a side effect (`emitter.emit('order:placed', { orderId: order.id })`). A hook runs on every save, from any caller, inside whatever transaction is open. The effect belongs to the action: it writes, commits, then dispatches the job or workflow, or emits its event.

Checks `app/models/**/*.ts`, `app/*/models/**/*.ts`.

## `no-emit-in-transaction`

No `emitter.emit`/`emitSerial`, `X.dispatch` (events, jobs and workflows), mail, notification, broadcast or `fetch` inside a `.transaction()` callback; schedule after the commit (or in `trx.after('commit')`).

Wrong:

```ts
// app/actions/place_order.ts
await db.transaction(async (trx) => {
  const order = await Order.create(input, { client: trx })
  await emitter.emit('order:placed', { orderId: order.id })
})
```

Right:

```ts
// app/actions/place_order.ts
const order = await db.transaction((trx) => Order.create(input, { client: trx }))
await emitter.emit('order:placed', { orderId: order.id })
```

What ESLint says:

> `emitter.emit('order:placed', { orderId: order.id })` inside a transaction: it can run before the commit, miss data that is not there yet, and still happen when it rolls back. Return what the reaction needs from the transaction callback (`const review = await db.transaction(async (trx) => ...)`) and schedule after it: dispatch the job or workflow directly when it is the only reaction, or emit the event when independent consumers react. Scheduling after the commit is not atomic with it: a crash in between loses the reaction.

Checks `app/**/*.ts`.

## `no-event-classes`

No `BaseEvent` subclass and no import from an `events/` folder; events are strings typed in `types/events.ts`.

Wrong:

```ts
// app/services/order_events.ts
export class OrderPlaced extends BaseEvent {
  constructor(public orderId: number) {
    super()
  }
}
```

Right:

```ts
// app/types/events.ts
declare module '@adonisjs/core/types' {
  interface EventsList {
    'order:placed': { orderId: number }
  }
}
```

What ESLint says:

> Event class `OrderPlaced`. An event is a string with its payload typed in `<module>/types/events.ts` (`declare module '@adonisjs/core/types' { interface EventsList { 'delivery:moved': { deliveryId: number } } }`), emitted after the commit with `emitter.emit('delivery:moved', { deliveryId })`. No `BaseEvent` class, no `events/` folder: one way to declare an event, and the listener registered in `start/events.ts` reads the payload without importing the emitting module.

Checks `app/**/*.ts`, `start/**/*.ts`.
