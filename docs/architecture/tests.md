---
title: Tests
description: Tests that share your development database without touching it, fakes that clean up, and what each kind of test proves.
---

# Tests

These tests run on the database you develop with. They leave it as they found it, and they do not
depend on what is there.

## Each test creates what it needs, and rolls it back

```ts
// tests/functional/orders/orders.spec.ts
import testUtils from '@adonisjs/core/services/test_utils'
import { test } from '@japa/runner'
import { OrderFactory } from '#database/factories/order_factory'
import { UserFactory } from '#database/factories/user_factory'

test.group('Orders', (group) => {
  group.each.setup(() => testUtils.db().wrapInGlobalTransaction())

  test('a customer does not see the order of another', async ({ client }) => {
    const order = await OrderFactory.with('customer').create()
    const stranger = await UserFactory.create()

    const response = await client.get(`/orders/${order.id}`).loginAs(stranger)

    response.assertForbidden()
  })
})
```

- **Rows come from factories**, with a state for each variation.
- **Assert on what you created.** "There is one order" fails on a database that already has some. "This
  customer has one order" does not.
- **Compare ids, not text.** The id 1 is also inside 12 and 21.

A browser test runs against a server with its own connection, so it cannot share the transaction. It
cleans up after itself.

## Fakes restore themselves

```ts
// tests/unit/jobs/send_receipt_job.spec.ts
import mail from '@adonisjs/mail/services/main'
import testUtils from '@adonisjs/core/services/test_utils'
import { test } from '@japa/runner'
import { OrderFactory } from '#database/factories/order_factory'
import ReceiptMail from '#mails/receipt_mail'
import { runJob } from '#tests/helpers/run_job'

test.group('SendReceiptJob', (group) => {
  group.each.setup(() => testUtils.db().wrapInGlobalTransaction())

  test('mails the receipt', async () => {
    using fake = mail.fake()
    const order = await OrderFactory.with('customer').create()

    await runJob('send_receipt', { orderId: order.id })

    fake.mails.assertSent(ReceiptMail)
  })
})
```

`using` ends the fake together with the test, even when an assertion fails first. Create it inside the
test, so the test says what it fakes. `runJob` stands for a helper of your own.

## What each kind of test proves

| Folder        | It proves                                                                             |
| ------------- | ------------------------------------------------------------------------------------- |
| `unit/`       | An action, a query, a policy or a job, called directly. Its folder mirrors the source |
| `functional/` | A request, from the route to the answer: login, permission, validation                |
| `browser/`    | What only a browser does: focus, navigation, a modal                                  |

## Test what the lint cannot see

The other pages end with a list of what the lint misses. These are the tests that cover the most
expensive ones:

- **Rollback.** Make the last write fail, then check that the first is gone and nothing was announced.
- **Permission.** Use a person with exactly one permission, not only an administrator and a visitor.
- **Race.** Run the same action twice at once.
- **Order.** Insert rows out of order and check the exact sequence, in both directions.

## What the lint checks

- `spec-db-needs-transaction`, `spec-no-destructive-db`: the database stays as it was.
- `test-entity-from-factory`, `spec-no-global-count`, `test-no-table-totals`, `spec-no-substring-id`: what
  you created, and only that.
- `fake-uses-using`, `fake-inside-test`, `no-shared-state`: nothing leaks into the next test.
- `spec-mail-needs-fake`, `spec-upload-needs-drive-fake`, `spec-no-real-fetch`, `spec-no-raw-fs`: nothing
  leaves the machine.
- `spec-no-conditional-skip`: no test skipped in silence.
- `unit-test-mirrors-layer`, `functional-test-uses-http`, `unit-test-no-http`: each test in its folder.

## What it cannot see

- A test without an assertion, or one that would pass with the code broken.
- An action that sends mail or writes a file deep inside the code under test, without a fake.
