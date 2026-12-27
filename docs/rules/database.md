---
title: Database
description: Rules on migrations, raw queries, public ids and audited models.
---

# Database

Migrations that still run next year, and queries that go through the models. Some rules assume PostgreSQL: `uuidv7()` comes with version 18, and an older one needs a function of that name.

## `audit-include-not-empty`

No `static auditInclude = []` in a model (an empty list audits the whole row).

Wrong:

```ts
// app/models/order.ts
export default class Order extends compose(OrderSchema, Auditable) {
  static auditInclude = []
}
```

Right:

```ts
// app/models/order.ts
export default class Order extends compose(OrderSchema, Auditable) {
  static auditInclude = ['status', 'total']
}
```

What ESLint says:

> `auditInclude` is an empty list: the audit stores the whole row. List the columns worth auditing (`static auditInclude = ['id', 'title']`), never secrets or large payloads; remove the field if the model is not audited.

Checks `app/models/**/*.ts`, `app/*/models/**/*.ts`.

## `audited-bulk-write`

No `Model.query().update()/delete()/increment()` on a model with the `Auditable` mixin, unless an `audit-exempt: <reason>` comment sits right above that write; only with `adonis({ auditedWrites: true })`.

Wrong:

```ts
// app/models/order.ts
import { Auditable } from '@filipebraida/adonis-auditing'

export default class Order extends compose(OrderSchema, Auditable) {
  static async closeMonth(month: string) {
    await Order.query().where('month', month).update({ closed: true })
  }
}
```

Right:

```ts
// app/models/order.ts
import { Auditable } from '@filipebraida/adonis-auditing'

export default class Order extends compose(OrderSchema, Auditable) {
  static async closeMonth(month: string) {
    // audit-exempt: the action records the whole batch with auditCustom
    await Order.query().where('month', month).update({ closed: true })
  }
}
```

What ESLint says:

> `Order.query().update()` changes audited rows without a trace: a query write runs no model hook, and the audit trail of `Order` lives in its hooks. Load the rows and save or delete each one through the model, which keeps the trail. Only when the trail does not need this write (a derived column), or the operation already records it with `auditCustom()`, declare it on the line above: `// audit-exempt: <the reason, in a sentence>`. One comment covers one write.

On with `auditedWrites: true`. Checks `app/**/*.ts`.

## `foreign-key-on-delete`

Every `.references()` says `.onDelete()`.

Wrong:

```ts
// database/migrations/1_create_items_table.ts
table.integer('order_id').references('orders.id')
```

Right:

```ts
// database/migrations/1_create_items_table.ts
table.integer('order_id').references('orders.id').onDelete('CASCADE')
```

What ESLint says:

> Foreign key without `onDelete`. Say what happens to this row when the parent goes: `.references('id').inTable('posts').onDelete('CASCADE')` (or `SET NULL`, or `RESTRICT` when deleting the parent must fail). The default blocks the delete with an error nobody planned for.

Checks `database/migrations/**/*.ts`, `app/*/database/migrations/**/*.ts`.

## `migration-jsonb`

`table.jsonb()`, never `table.json()`, in migrations, unless a comment above says a library manages the column.

Wrong:

```ts
// database/migrations/1_create_orders_table.ts
table.json('address')
```

Right:

```ts
// database/migrations/1_create_orders_table.ts
table.jsonb('address')
```

What ESLint says:

> `table.json()` column in a migration. Use `table.jsonb()`: PostgreSQL stores it parsed, so it can be indexed and queried. For a migration that already ran, add a new one with `table.jsonb(...).alter()`. A column a library manages keeps the library's type, with the reason in a comment on the line above (`// @jrmc/adonis-attachment writes this column as json`).

Checks `database/migrations/**/*.ts`, `app/*/database/migrations/**/*.ts`.

## `migration-no-app-import`

Migrations import nothing from the app (`#enums`, `#<module>/enums`, services...); models are `migration-no-model-import`.

Wrong:

```ts
// database/migrations/1_create_orders_table.ts
import { ORDER_STATUSES } from '#enums/order_status'

table.enum('status', ORDER_STATUSES)
```

Right:

```ts
// database/migrations/1_create_orders_table.ts
table.enum('status', ['draft', 'paid'])
```

What ESLint says:

> Migration imports '#enums/order_status' from the app. A migration is frozen in time: the enum, the constant or the helper it imports follows today's code, so replaying the migration later builds another schema. Write the values literally in the migration (`table.enum('status', ['draft', 'published'])`); a later change of the list is a new migration.

Checks `database/migrations/**/*.ts`, `app/*/database/migrations/**/*.ts`.

## `migration-no-model-import`

Migrations never import a model.

Wrong:

```ts
// database/migrations/2_fill_order_numbers.ts
import Order from '#models/order'
```

Right:

```ts
// database/migrations/2_fill_order_numbers.ts
this.defer(async (db) => db.from('orders').whereNull('number').update({ number: 0 }))
```

What ESLint says:

> Migration imports a model ('#models/order'). A migration runs against the schema of its own time; the model follows today's. Move data with `db.from(table)` inside `this.defer(async (db) => { ... })`.

Checks `database/migrations/**/*.ts`, `app/*/database/migrations/**/*.ts`.

## `no-app-uuid`

No `randomUUID()`, `v4()`, `v7()` for the `id` or `uuid` of a row; the database generates it (a file name or an external id may use them).

Wrong:

```ts
// app/actions/place_order.ts
await Order.create({ uuid: randomUUID(), customerId })
```

Right:

```ts
// app/actions/place_order.ts
await Order.create({ customerId })
```

What ESLint says:

> uuid generated by the application (`randomUUID()`). The database generates the public identifier with `uuidv7()` as the column default. The model reads it after the insert: `@afterCreate() static async refreshUuid(row) { await row.refresh() }`.

Checks `app/**/*.ts`, `start/**/*.ts`, `database/**/*.ts`.

## `no-raw-datetime-in-query`

No Luxon `DateTime` passed straight to `.where()`, `.whereBetween()` or `.update({...})`; call `.toSQL()`.

Wrong:

```ts
// app/queries/late_orders.ts
Order.query().where('dueAt', '<', DateTime.now())
```

Right:

```ts
// app/queries/late_orders.ts
Order.query().where('dueAt', '<', DateTime.now().toSQL())
```

What ESLint says:

> Luxon `DateTime` passed straight to the query builder. The query builder does not serialize Luxon: call `.toSQL()` (or `.toSQLDate()`) on the value, e.g. `.where('expires_at', '<', DateTime.now().toSQL())`. Model attributes (`merge`, `fill`, `save`) take a DateTime as is.

Checks `app/**/*.ts`.

## `raw-table-needs-reason`

`db.from/table/query/rawQuery` and `trx.from/table` only with a comment on the line above saying why the model is not used.

Wrong:

```ts
// app/queries/orders_by_month.ts
const rows = await db.from('orders').groupBy('month').count('* as total')
```

Right:

```ts
// app/queries/orders_by_month.ts
// The view has no model: it only feeds this chart.
const rows = await db.from('orders_by_month').select('month', 'total')
```

What ESLint says:

> `db.from('orders')` without a comment saying why the model is not used. A table that has a model is read and written through the model and its relations: `Post.query({ client: trx })`, `post.related('tags').attach(ids)`. `db.from`/`trx.from`/`trx.table` are for a table without a model (a library pivot), SQL the model cannot express, or a count across tables; then say which, in a comment on the line above, so the next agent does not copy it as the default.

Checks `app/**/*.ts`, `start/**/*.ts`.

## `uuid-column-v7`

The public `uuid` column defaults to `this.raw('uuidv7()')`.

Wrong:

```ts
// database/migrations/1_create_orders_table.ts
table.uuid('uuid').notNullable().unique()
```

Right:

```ts
// database/migrations/1_create_orders_table.ts
table.uuid('uuid').notNullable().unique().defaultTo(this.raw('uuidv7()'))
```

What ESLint says:

> uuid column without the database default `uuidv7()`. The public identifier is generated by PostgreSQL 18: `table.uuid('uuid').notNullable().unique().defaultTo(this.raw('uuidv7()'))`. Joins and foreign keys keep the integer `id`; never a uuid foreign key, never a v4.

Checks `database/migrations/**/*.ts`, `app/*/database/migrations/**/*.ts`.
