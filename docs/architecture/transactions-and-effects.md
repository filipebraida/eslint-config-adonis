---
title: Transactions and side effects
description: What must roll back together, why mail and other effects wait for the commit, and what a lost effect costs.
---

# Transactions and side effects

A transaction can undo a row. It cannot undo an e-mail. So the writes go together, and the effects
come after.

## What goes in the transaction

Ask: **if the next step fails, which of the earlier writes must disappear?** Those go in one
transaction, and the action owns it. A single write needs none.

Everything inside uses the transaction's client. A service or a query that takes part receives `trx`.
An audit record of the change is part of the change, so it goes inside too.

## Effects wait for the commit

This sends the job too early:

<!-- reports: no-emit-in-transaction -->

```ts
// app/actions/place_order.ts
import db from '@adonisjs/lucid/services/db'
import SendReceiptJob from '#jobs/send_receipt_job'
import Order from '#models/order'

/** Places an order and its items. */
export default class PlaceOrder {
  async handle(input: { customerId: number; items: { sku: string }[] }) {
    return db.transaction(async (trx) => {
      const order = await Order.create({ customerId: input.customerId }, { client: trx })
      await order.related('items').createMany(input.items)
      await SendReceiptJob.dispatch({ orderId: order.id })
      return order
    })
  }
}
```

The job may start before the commit and not find the order. If the transaction rolls back, the
receipt goes out for an order that does not exist. Return what you need, and dispatch afterwards:

```ts
// app/actions/place_order.ts
import db from '@adonisjs/lucid/services/db'
import SendReceiptJob from '#jobs/send_receipt_job'
import Order from '#models/order'

/** Places an order and its items, then schedules the receipt. */
export default class PlaceOrder {
  async handle(input: { customerId: number; items: { sku: string }[] }) {
    const order = await db.transaction(async (trx) => {
      const created = await Order.create({ customerId: input.customerId }, { client: trx })
      await created.related('items').createMany(input.items)
      return created
    })

    await SendReceiptJob.dispatch({ orderId: order.id })
    return order
  }
}
```

The same goes for an event: `emitter.emit()` comes after the commit.

## The job does the effect

An action never sends the mail itself. The request would wait for the mail server, and a failure
would have nobody to retry it. A job or a workflow does it:

```ts
// app/jobs/send_receipt_job.ts
import mail from '@adonisjs/mail/services/main'
import { Job } from '@nemoventures/adonis-jobs'
import ReceiptMail from '#mails/receipt_mail'
import Order from '#models/order'

/** Mails the receipt of an order. */
export default class SendReceiptJob extends Job<{ orderId: number }, void> {
  async process() {
    const order = await Order.find(this.data.orderId)
    if (!order) return
    await mail.send(new ReceiptMail(order))
  }
}
```

- **Send ids, not models.** The input is stored as JSON, and the row may have changed by then.
- **Never send a secret.** The queue keeps its input. Send the id of the token and read the token in
  the job.
- **It may run twice.** Check whether the effect already happened before repeating it.
- **It writes through an action**, as any other caller does.

The examples use [`@nemoventures/adonis-jobs`](https://www.npmjs.com/package/@nemoventures/adonis-jobs).
A durable workflow, such as those of
[`@adonis-agora/durable`](https://www.npmjs.com/package/@adonis-agora/durable), plays the same part
and also remembers which steps finished.

## What if it never runs?

The commit and the dispatch are two separate writes. If the process dies between them, the effect is
lost, and nothing in this architecture brings it back. So ask what the loss costs:

| If it never runs                                            | It is       | What you need                                                                         |
| ----------------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------- |
| Nobody is blocked: a notice to the team                     | Secondary   | Dispatch after the commit                                                             |
| Someone can ask again: a password reset link                | Recoverable | The same, plus a failure people can see and a way to repeat it                        |
| Money, access or a legal record is wrong: a payment to send | Critical    | A pending state in the database, an effect safe to repeat, and a task that reconciles |

**Do not use a dispatch after the commit for a critical effect.** Save the pending state in the same
transaction, for example with a
[transactional outbox](https://microservices.io/patterns/data/transactional-outbox.html).

## Two requests at once

When the action reads a value and writes the next one (a position, a number, the last seat), two
requests can read the same value. Lock the parent row inside the transaction with `.forUpdate()`, and
add a `unique` index for the code that forgets.

## What the lint checks

- `no-emit-in-transaction`: no dispatch, event, mail or `fetch` in the callback of `transaction()`.
  Inside `trx.after('commit', ...)` they pass.
- `action-no-external-effects`, `action-no-side-effect-imports`: an action does not do the effect.
- `model-hook-no-effects`: neither does a model hook, which runs inside whatever transaction is open.
- `job-writes-through-action`: a job does not write to the database by itself.

## What it cannot see

- A write inside the callback that forgot `{ client: trx }`.
- An effect in a helper called from the callback, or in a transaction opened by hand.
- Whether losing the effect is acceptable. A person decides that.
- A race between two requests. Write a test that runs both.
