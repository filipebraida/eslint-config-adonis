---
title: Dispatch or event
description: When the action dispatches the job itself, when it emits an event, and what a listener may do.
---

# Dispatch or event

After the commit, an action has two ways to make something happen. Start with the direct one.

| The reaction                                                                     | The action                         |
| -------------------------------------------------------------------------------- | ---------------------------------- |
| One reaction, in the same module, from this action alone                         | Dispatches the job or the workflow |
| Several reactions, another module reacts, or several actions state the same fact | Emits an event                     |

A mail and the in-app notification that goes with it are **one** reaction: do both in the same job or
workflow.

## Dispatch

`await SendReceiptJob.dispatch({ orderId: order.id })` in the action. Whoever reads the action sees
the next step, and the editor takes them there. The [previous page](./transactions-and-effects.md)
has the whole example.

An app without modules has only the other two reasons left for an event.

## Event

An event keeps the source from knowing who reacts. When billing and shipping both care that an order
was placed, the action states the fact and each of them listens. The name is a string in the past,
with its payload typed once:

```ts
// app/types/events.ts
declare module '@adonisjs/core/types' {
  interface EventsList {
    'order:placed': { orderId: number }
  }
}
```

The bindings live in one place, so one file answers "who reacts to this?":

```ts
// start/events.ts
import emitter from '@adonisjs/core/services/emitter'
import { listeners } from '#generated/listeners'

emitter.on('order:placed', [listeners.ScheduleReceipt])
emitter.on('order:placed', [listeners.ScheduleShipping])
```

## A listener only schedules

The emitter runs inside the process and never retries. If a listener sends the mail and the mail
server is down, the mail is gone. So the listener hands the work to something that retries:

```ts
// app/listeners/schedule_receipt.ts
import type { EventsList } from '@adonisjs/core/types'
import SendReceiptJob from '#jobs/send_receipt_job'

/** Schedules the receipt of a placed order. */
export default class ScheduleReceipt {
  async handle({ orderId }: EventsList['order:placed']) {
    await SendReceiptJob.dispatch({ orderId })
  }
}
```

An app without a queue may use `mail.sendLater()` in the listener for a single e-mail. The message
waits in memory by default, so a restart loses it.

## Why not an event for everything

An event with one listener in the same module adds three stops (the type, the binding, the listener)
between the action and what it causes, and often a new name at each. Whoever changes that flow has to
find all of them. Introduce the event when the second reaction appears: the job does not change, only
who dispatches it.

## What the lint checks

- `listener-only-schedules`: no mail, HTTP, read or write in a listener.
- `emitter-on-in-start-events`: bindings only in `start/events.ts`, or in the module's.
- `no-event-classes`: events are typed strings.
- `listener-filename`: the `_listener.ts` suffix, only with `indexedListeners`.

## What it cannot see

- An event with a single listener that should be a dispatch.
- A listener nobody bound: the event is emitted and nothing happens. Test the action together with
  what it schedules.
