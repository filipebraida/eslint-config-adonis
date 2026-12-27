---
title: Audited models
description: Stop bulk writes that skip the audit trail of adonis-auditing, and mark the ones that are right.
---

# Audited models

[`@filipebraida/adonis-auditing`](https://filipe.braida.com.br/adonis-auditing/) records a change when a model is
saved. `Order.query().update()` saves no model, so it leaves no row. With `auditedWrites: true`, the preset
reports that write on models that use the `Auditable` mixin:

<!-- reports: audited-bulk-write -->

```ts
// app/models/order.ts
import { compose } from '@adonisjs/core/helpers'
import { Auditable } from '@filipebraida/adonis-auditing'
import { OrderSchema } from '#database/schema'

export default class Order extends compose(OrderSchema, Auditable) {
  static async closeMonth(month: string) {
    await Order.query().where('month', month).update({ closed: true })
  }
}
```

It opens the file of the imported model, so a model without the mixin is free. A mixin in a base class of the
app counts too.

## When the bulk write is right

Say why, just above it:

```ts
// audit-exempt: recalculates a counter nobody edits
await Order.query().where('id', id).update({ itemsCount })

// audit-exempt: the action records the whole batch with auditCustom
await Order.query().where('month', month).update({ closed: true })
```

One comment covers one write. An empty reason, a very short one or a `TODO` does not count. Whether the reason
is good is for the reviewer, who finds them all with `grep audit-exempt`.

## It helps, and does not guarantee

- It misses a write through a relation (`user.related('orders').query().delete()`), a query kept in a variable,
  `db.from('orders')`, a model behind a barrel file and a mixin of yours that wraps `Auditable`.
- With `eslint --cache`, a model that gains the mixin does not recheck the files that write to it. Run ESLint
  without `--cache` in CI.
