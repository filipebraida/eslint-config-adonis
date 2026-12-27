---
title: Test rules
description: Rules on specs, about factories, rollback, fakes with using and assertions on your own rows.
---

# Test rules

Tests that leave the development database as it was. See [Tests](../architecture/tests.md).

## `exact-locator`

Playwright text locators pass `exact`, so "Sign in" does not find "Sign in with code".

Wrong:

```ts
// tests/browser/access/sign_in.spec.ts
await page.getByText('Sign in').click()
```

Right:

```ts
// tests/browser/access/sign_in.spec.ts
await page.getByText('Sign in', { exact: true }).click()
```

What ESLint says:

> `getByText` without `exact` matches by substring: "Sign in" also finds "Sign in with code". Pass `{ exact: true }`, or `{ exact: false }` when a partial match is intended.

Checks `tests/**/*.{ts,tsx}`, `app/*/tests/**/*.{ts,tsx}`.

## `fake-inside-test`

`mail/emitter/drive/facteur.fake()` only inside a `test()`, never in a hook, the bootstrap or a helper.

Wrong:

```ts
// tests/unit/jobs/send_receipt_job.spec.ts
group.each.setup(() => {
  mail.fake()
})
```

Right:

```ts
// tests/unit/jobs/send_receipt_job.spec.ts
test('mails the receipt', async () => {
  using fake = mail.fake()
})
```

What ESLint says:

> `mail.fake()` outside a test (a hook, the bootstrap, a helper): every test inherits it, and the one that needs the real service cannot opt out. Create the fake inside the test that asserts on it: `using fake = mail.fake()`. Then the test says what it fakes, and the fake is restored when it ends.

Checks `tests/**/*.{ts,tsx}`, `app/*/tests/**/*.{ts,tsx}`.

## `fake-uses-using`

`mail`, `emitter`, `drive` and `facteur` fakes are created with `using`; no `.restore()`.

Wrong:

```ts
// tests/unit/jobs/send_receipt_job.spec.ts
test('mails the receipt', async () => {
  const fake = mail.fake()
  mail.restore()
})
```

Right:

```ts
// tests/unit/jobs/send_receipt_job.spec.ts
test('mails the receipt', async () => {
  using fake = mail.fake()
})
```

What ESLint says:

> `mail.fake()` outside a `using` declaration: the fake is restored by hand, or not at all, and leaks into the next test when an assertion throws first. Write `using fake = mail.fake()` inside the test: the fake is restored when the test ends, even on failure, so `.restore()` is never needed.

Checks `tests/**/*.{ts,tsx}`, `app/*/tests/**/*.{ts,tsx}`.

## `functional-test-in-resource-folder`

Functional tests live in `tests/functional/<area>/`.

Wrong: `tests/functional/store.spec.ts`. Right: `tests/functional/orders/store.spec.ts`.

What ESLint says:

> Functional test outside a resource folder. Functional tests live in tests/functional/\<area>/\<resource>.spec.ts.

Checks `tests/functional/*.spec.{ts,tsx}`.

## `functional-test-uses-http`

A functional spec has at least one test using `client`.

Wrong:

```ts
// tests/functional/orders/store.spec.ts
test('places an order', async () => {
  await new PlaceOrder().handle(input)
})
```

Right:

```ts
// tests/functional/orders/store.spec.ts
test('places an order', async ({ client }) => {
  const response = await client.post('/orders').json(input)
  response.assertStatus(200)
})
```

What ESLint says:

> No test in this file uses `client`. Without HTTP it is a unit test: move it to unit/\<layer>/ in the same tests/ folder.

Checks `tests/functional/**/*.spec.{ts,tsx}`, `app/*/tests/functional/**/*.spec.{ts,tsx}`.

## `no-shared-state`

No `let`/`var` outside a `test()`.

Wrong:

```ts
// tests/unit/actions/place_order.spec.ts
let order: Order

test('places an order', async () => {})
```

Right:

```ts
// tests/unit/actions/place_order.spec.ts
test('places an order', async () => {
  const order = await OrderFactory.create()
})
```

What ESLint says:

> `let`/`var` outside a test shares state between tests. Declare it with `const` inside the `test()` that uses it.

Checks `tests/**/*.spec.{ts,tsx}`, `app/*/tests/**/*.spec.{ts,tsx}`.

## `spec-db-needs-transaction`

A spec that uses a factory, a `client` write (post, put, patch, delete) or `db` calls `wrapInGlobalTransaction` (browser specs excepted).

Wrong:

```ts
// tests/unit/actions/cancel_order.spec.ts
test.group('CancelOrder', () => {
  test('cancels a draft', async () => {
    const order = await OrderFactory.create()
  })
})
```

Right:

```ts
// tests/unit/actions/cancel_order.spec.ts
test.group('CancelOrder', (group) => {
  group.each.setup(() => testUtils.db().wrapInGlobalTransaction())

  test('cancels a draft', async () => {
    const order = await OrderFactory.create()
  })
})
```

What ESLint says:

> This spec touches the database (factory, a `client` write or `db`) without `wrapInGlobalTransaction`: its rows stay in the developer database. Add `group.each.setup(() => testUtils.db().wrapInGlobalTransaction())` to the group, so every test rolls back what it wrote.

Checks `tests/**/*.spec.{ts,tsx}`, `app/*/tests/**/*.spec.{ts,tsx}`.

## `spec-mail-needs-fake`

`mail.send`/`mail.sendLater` in a spec only with `mail.fake()` in the file.

Wrong:

```ts
// tests/unit/mails/receipt_mail.spec.ts
test('mails the receipt', async () => {
  await mail.send(new ReceiptMail(order))
})
```

Right:

```ts
// tests/unit/mails/receipt_mail.spec.ts
test('mails the receipt', async () => {
  using fake = mail.fake()
  await mail.send(new ReceiptMail(order))
  fake.mails.assertSent(ReceiptMail)
})
```

What ESLint says:

> `mail.send()` in a spec without `mail.fake()`: the e-mail really goes out (Mailpit locally, SMTP on CI). Start the test with `using fake = mail.fake()` and assert with `fake.mails.assertSent(...)`. This rule only sees `mail.send`/`mail.sendLater` written in the spec: an action, listener or request that sends mail needs the same fake, and the lint cannot see it.

Checks `tests/**/*.spec.{ts,tsx}`, `app/*/tests/**/*.spec.{ts,tsx}`.

## `spec-no-conditional-skip`

No skipped or focused tests, including `test(...).skip()` and `test.only(...)`.

Wrong:

```ts
// tests/unit/services/payment_gateway.spec.ts
test('charges the card', async () => {}).skip(!process.env.GATEWAY_KEY)
```

Right:

```ts
// tests/unit/services/payment_gateway.spec.ts
test('charges the card', async () => {})
```

What ESLint says:

> A skipped or focused test can leave the suite green without running all cases. Fix the test or delete it. A test that depends on the environment (a key, a service) stubs that dependency instead of skipping itself.

Checks `tests/**/*.spec.{ts,tsx}`, `app/*/tests/**/*.spec.{ts,tsx}`.

## `spec-no-declarations`

Classes and types are declared inside a `test()` or in a helper; a spec declares only local functions that compose factories.

Wrong:

```ts
// tests/unit/services/payment_gateway.spec.ts
class FakeGateway {}

test('charges the card', async () => {})
```

Right:

```ts
// tests/helpers/fake_gateway.ts
export class FakeGateway {}
```

What ESLint says:

> `FakeGateway` declared at the top of a spec. A spec declares only local functions that compose factories. A type or a class goes to helpers/\<name>.ts in the same tests/ folder, or inside the `test()` that uses it.

Checks `tests/**/*.spec.{ts,tsx}`, `app/*/tests/**/*.spec.{ts,tsx}`.

## `spec-no-destructive-db`

No `truncate()`, `migrate()` or `seed()` in test files, bootstrap included, nor `migration:*`/`db:seed` passed to a command runner.

Wrong:

```ts
// tests/functional/orders/index.spec.ts
group.each.setup(() => testUtils.db().truncate())
```

Right:

```ts
// tests/functional/orders/index.spec.ts
group.each.setup(() => testUtils.db().wrapInGlobalTransaction())
```

What ESLint says:

> A test truncates, migrates or seeds the database: tests run against the developer database and must not wipe or rewrite it. Migrate and seed outside the test run (`node ace migration:run`, `node ace db:seed`). Each test creates the rows it needs inside `wrapInGlobalTransaction()`, which rolls them back.

Checks `tests/**/*.{ts,tsx}`, `app/*/tests/**/*.{ts,tsx}`.

## `spec-no-exports`

A spec file exports nothing.

Wrong:

```ts
// tests/functional/orders/index.spec.ts
export const paidOrder = () => OrderFactory.apply('paid').with('items').create()
```

Right:

```ts
// tests/helpers/orders.ts
export const paidOrder = () => OrderFactory.apply('paid').with('items').create()
```

What ESLint says:

> A test file exports nothing. Whatever another test reuses goes to helpers/\<name>.ts in the same tests/ folder.

Checks `tests/**/*.spec.{ts,tsx}`, `app/*/tests/**/*.spec.{ts,tsx}`.

## `spec-no-global-count`

No `db.assertCount`/`assertEmpty` on a table, no `assert.lengthOf(await Model.all() / Model.query(), n)`.

Wrong:

```ts
// tests/functional/orders/store.spec.ts
await db.assertCount('orders', 1)
```

Right:

```ts
// tests/functional/orders/store.spec.ts
await db.assertHas('orders', { customer_id: customer.id }, 1)
```

What ESLint says:

> Absolute count over a whole table: the developer database already has rows this test did not create, so the number depends on its current state. Assert only on rows scoped by an id this test created, e.g. `await db.assertHas('reviews', { post_id: post.id }, 1)` or `Review.query().where('postId', post.id)`.

Checks `tests/**/*.{ts,tsx}`, `app/*/tests/**/*.{ts,tsx}`.

## `spec-no-raw-fs`

No `writeFile(Sync)`, `unlink(Sync)`, `rm(Sync)` in test files.

Wrong:

```ts
// tests/functional/products/store.spec.ts
await writeFile('tmp/photo.png', content)
```

Right:

```ts
// tests/functional/products/store.spec.ts
using fake = drive.fake()
```

What ESLint says:

> `writeFile` in a test writes or removes real files: a failed run leaves them behind. Use `using fake = drive.fake()` and upload through the api client, `.file(name, Buffer.from(...), { filename })`, with a buffer generated in the test.

Checks `tests/**/*.{ts,tsx}`, `app/*/tests/**/*.{ts,tsx}`.

## `spec-no-real-fetch`

A spec that calls `fetch` replaces it (`using http = fakeFetch(...)` or `sinon.stub(globalThis, 'fetch')`).

Wrong:

```ts
// tests/unit/services/payment_gateway.spec.ts
test('charges the card', async () => {
  const answer = await fetch('https://gateway.example/charges')
})
```

Right:

```ts
// tests/unit/services/payment_gateway.spec.ts
test('charges the card', async () => {
  const stub = sinon.stub(globalThis, 'fetch').resolves(new Response('{}'))
  const answer = await fetch('https://gateway.example/charges')
})
```

What ESLint says:

> `fetch()` in a spec that does not stub it: the test calls the real network. Use a disposable helper that swaps `globalThis.fetch` and records the calls, `using http = fakeFetch(...)` inside the test, or `sinon.stub(globalThis, 'fetch')` restored in `group.each.teardown(() => sinon.restore())`.

Checks `tests/**/*.spec.{ts,tsx}`, `app/*/tests/**/*.spec.{ts,tsx}`.

## `spec-no-substring-id`

No `assert.include/notInclude(JSON.stringify(...), String(id))`.

Wrong:

```ts
// tests/functional/orders/index.spec.ts
test('lists it', ({ assert }) => {
  assert.include(JSON.stringify(body), String(order.id))
})
```

Right:

```ts
// tests/functional/orders/index.spec.ts
test('lists it', ({ assert }) => {
  assert.include(
    body.map((row) => row.id),
    order.id,
  )
})
```

What ESLint says:

> Looking for an id as a substring of serialized JSON: id 1 is found inside 12, 21 or a date, so the assertion passes or fails by accident. Assert on the parsed field: `assert.equal(body.id, article.id)`, or compare the list of ids, `assert.notInclude(body.map((row) => row.id), article.id)`.

Checks `tests/**/*.{ts,tsx}`, `app/*/tests/**/*.{ts,tsx}`.

## `spec-upload-needs-drive-fake`

A spec that uploads (`.file()`, `setInputFiles`, or `createFromBuffer/File` plus `.save()`) calls `drive.fake()`.

Wrong:

```ts
// tests/functional/products/store.spec.ts
test('stores the photo', async ({ client }) => {
  await client.post('/products').file('photo', Buffer.from('x'), { filename: 'photo.png' })
})
```

Right:

```ts
// tests/functional/products/store.spec.ts
test('stores the photo', async ({ client }) => {
  using fake = drive.fake()
  await client.post('/products').file('photo', Buffer.from('x'), { filename: 'photo.png' })
})
```

What ESLint says:

> This spec uploads files without `drive.fake()`: every run leaves real files in the upload folders. Start the test with `using fake = drive.fake()`: uploads go to a temporary disk that is removed when the test ends, and `fake.assertExists()` checks them.

Checks `tests/**/*.spec.{ts,tsx}`, `app/*/tests/**/*.spec.{ts,tsx}`.

## `test-entity-from-factory`

Entities are born from factories: no `Model.create/createMany/firstOrCreate`, `db.table().insert()` or `db.insertQuery()` in tests or helpers.

Wrong:

```ts
// tests/unit/actions/cancel_order.spec.ts
const order = await Order.create({ status: 'paid' })
```

Right:

```ts
// tests/unit/actions/cancel_order.spec.ts
const order = await OrderFactory.apply('paid').create()
```

What ESLint says:

> Entity created without its factory (`Order.create({ status: 'paid' })`). Entities in tests are born from factories, with states for the variations: `await PostFactory.apply('published').with('author').create()`. A helper composes factories; it never wraps a single one nor calls `Model.create`, `db.table().insert()` or `new Model().save()`. A missing state goes to the factory.

Checks `tests/**/*.{ts,tsx}`, `app/*/tests/**/*.{ts,tsx}`.

## `test-no-table-totals`

A test asserts only on what it created: no unscoped `.count()`/`.first()` or length of a whole-table read (direct or through a variable), no seeder, no fixed natural key (`email`, `name`, `slug`, `repoUrl`) in a factory, lookup or `assertMissing`; a delta helper says so in a comment.

Wrong:

```ts
// tests/functional/orders/store.spec.ts
const order = await Order.query().first()
```

Right:

```ts
// tests/functional/orders/store.spec.ts
const order = await Order.query().where('customerId', customer.id).first()
```

What ESLint says:

> `Order.query().first()` depends on rows this test did not create. The test database is shared and already has rows (seeds, other runs), so a total, a "first row", a seeder's output or a fixed name or e-mail depends on its state. Assert on what the test created: `db.assertHas('cards', { id: card.id })`, `Card.query().where('projectId', project.id)`; make natural keys unique with a marker (`ProjectFactory.merge({ name: marker('orders') })`, a template literal); seeders are not tested. To measure a delta, count before and after in a helper with a comment above it saying so (`// Shared table: count the delta, never the total.`).

Checks `tests/**/*.{ts,tsx}`, `app/*/tests/**/*.{ts,tsx}`.

## `test-suite`

Specs live in `tests/unit/`, `tests/functional/` or `tests/browser/`.

Wrong: `tests/orders.spec.ts`. Right: `tests/unit/actions/place_order.spec.ts`.

What ESLint says:

> Test outside a suite. Tests live in tests/unit/, tests/functional/ or tests/browser/.

Checks `tests/**/*.spec.{ts,tsx}`.

## `unit-test-mirrors-layer`

Unit tests live in `tests/unit/<layer>/`.

Wrong: `tests/unit/place_order.spec.ts`. Right: `tests/unit/actions/place_order.spec.ts`.

What ESLint says:

> Unit test outside a layer folder. A unit test mirrors the layer of its source in tests/unit/\<layer>/, e.g. app/actions/register_review.ts → tests/unit/actions/register_review.spec.ts; app/utils/ → tests/unit/utils/.

Checks `tests/unit/**/*.spec.{ts,tsx}`.

## `unit-test-no-http`

Unit tests do not use the HTTP `client`.

Wrong:

```ts
// tests/unit/actions/place_order.spec.ts
test('places an order', async ({ client }) => {
  await client.post('/orders')
})
```

Right:

```ts
// tests/unit/actions/place_order.spec.ts
test('places an order', async () => {
  await new PlaceOrder().handle(input)
})
```

What ESLint says:

> Unit test using `client`. A test that uses `client` is HTTP: move it to functional/\<resource>/\<action>.spec.ts in the same tests/ folder.

Checks `tests/unit/**/*.spec.{ts,tsx}`, `app/*/tests/unit/**/*.spec.{ts,tsx}`.
