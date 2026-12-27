---
title: Controllers and policies
description: Rules on controllers and policies, in the order authorize, validate, delegate and respond.
---

# Controllers and policies

A controller translates HTTP, and a policy decides. See [Controllers and routes](../architecture/controllers-and-routes.md).

## `controller-authorizes`

Every public method calls `bouncer.authorize()` / `bouncer.with(Policy).authorize()`, unless the class declares `static readonly public = true`.

Wrong:

```ts
// app/controllers/orders_controller.ts
export default class OrdersController {
  async destroy({ params, response }: HttpContext) {
    await new DeleteOrder().handle(params.id)
    return response.redirect().toRoute('orders.index')
  }
}
```

Right:

```ts
// app/controllers/orders_controller.ts
export default class OrdersController {
  async destroy({ bouncer, params, response }: HttpContext) {
    const order = await Order.findOrFail(params.id)
    await bouncer.with(OrderPolicy).authorize('delete', order)
    await new DeleteOrder().handle(order)
    return response.redirect().toRoute('orders.index')
  }
}
```

What ESLint says:

> `destroy()` does not authorize: no `bouncer.authorize()` or `bouncer.with(Policy).authorize()` in it. Call `await bouncer.with(XPolicy).authorize('action', resource)` before doing anything. A controller that is public on purpose (login, landing page, webhook, health check) declares `static readonly public = true` in its class; a public method inside an authorized controller moves to its own controller, named by its noun.

Checks `app/controllers/**/*.ts`, `app/*/controllers/**/*.ts`.

## `controller-authorizes-first`

`request.validateUsing()` never comes before `authorize()`.

Wrong:

```ts
// app/controllers/orders_controller.ts
export default class OrdersController {
  async store({ bouncer, request }: HttpContext) {
    const payload = await request.validateUsing(placeOrderValidator)
    await bouncer.with(OrderPolicy).authorize('create')
  }
}
```

Right:

```ts
// app/controllers/orders_controller.ts
export default class OrdersController {
  async store({ bouncer, request }: HttpContext) {
    await bouncer.with(OrderPolicy).authorize('create')
    const payload = await request.validateUsing(placeOrderValidator)
  }
}
```

What ESLint says:

> `validateUsing()` runs before `authorize()`: a user who may not act learns from the 422 what the form expects. Authorize first, then validate: `await bouncer.with(XPolicy).authorize('create')` and only then `await request.validateUsing(...)`. For a record-level policy, load the record through the query, authorize it, then validate.

Checks `app/controllers/**/*.ts`, `app/*/controllers/**/*.ts`.

## `controller-crud-methods`

Public methods are only index, show, create, store, edit, update, destroy, or a single `handle()` alone; another verb is a single-action controller named verb_object.

Wrong:

```ts
// app/controllers/orders_controller.ts
export default class OrdersController {
  async ship(ctx: HttpContext) {}
}
```

Right:

```ts
// app/controllers/ship_order_controller.ts
export default class ShipOrderController {
  async handle(ctx: HttpContext) {}
}
```

What ESLint says:

> `ship()` is not a CRUD method (index, show, create, store, edit, update, destroy) nor the `handle()` of a single-action controller. A verb outside CRUD is a single-action controller named verb_object, with `handle()` as its only public method: `PostsController.archive` becomes `ArchivePostController.handle` (`archive_post_controller.ts`, `router.post('/posts/:id/archive', [controllers.posts.ArchivePost]).as('posts.archive')`). `handle()` next to another public method is a mix and fails.

Checks `app/controllers/**/*_controller.ts`, `app/*/controllers/**/*_controller.ts`.

## `controller-no-authenticate`

No `auth.authenticate()`/`authenticateUsing()` in a controller; the `auth` middleware authenticates, the controller calls `auth.getUserOrFail()`.

Wrong:

```ts
// app/controllers/orders_controller.ts
const user = await auth.authenticate()
```

Right:

```ts
// app/controllers/orders_controller.ts
const user = auth.getUserOrFail()
```

What ESLint says:

> `auth.authenticate()` in a controller: the route should already be authenticated. Protect the route with `middleware.auth()` and read the user with `auth.getUserOrFail()`.

Checks `app/controllers/**/*.ts`, `app/*/controllers/**/*.ts`.

## `controller-no-inline-validator`

No `vine.create/compile/object` in a controller; validators live in `validators/`.

Wrong:

```ts
// app/controllers/orders_controller.ts
const placeOrderValidator = vine.create({ items: vine.array(vine.string()) })
```

Right:

```ts
// app/validators/order.ts
export const placeOrderValidator = vine.create({ items: vine.array(vine.string()) })
```

What ESLint says:

> Validator declared inside a controller (`vine.create()`). Declare the validator in validators/ (`export const createArticleValidator = vine.create({...})`) and call `request.validateUsing(createArticleValidator)` in the controller.

Checks `app/controllers/**/*.ts`, `app/*/controllers/**/*.ts`.

## `controller-no-serialize`

No `.serialize()`/`.toJSON()` in a controller; data leaves through a transformer.

Wrong:

```ts
// app/controllers/orders_controller.ts
return inertia.render('orders/show', { order: order.serialize() })
```

Right:

```ts
// app/controllers/orders_controller.ts
return inertia.render('orders/show', {
  order: OrderTransformer.transform(order).useVariant('forShow'),
})
```

What ESLint says:

> `.serialize()` in a controller: the model shape goes to the client as is. What leaves for the client passes through a transformer: `PostTransformer.transform(post).useVariant('forShow')`. Without it, every new column leaks on the next migration, personal data included.

Checks `app/controllers/**/*.ts`, `app/*/controllers/**/*.ts`.

## `policy-decides`

A policy method decides: it calls the authorizer (`this.authz.can`) or reads a parameter in a condition; a method open to every signed-in user takes no parameters and has a `/** */` above it saying who.

Wrong:

```ts
// app/policies/order_policy.ts
export default class OrderPolicy extends BasePolicy {
  async create(user: User): Promise<AuthorizerResponse> {
    return true
  }
}
```

Right:

```ts
// app/policies/order_policy.ts
export default class OrderPolicy extends BasePolicy {
  /** Every signed-in customer places orders. */
  async create(): Promise<AuthorizerResponse> {
    return true
  }

  async cancel(user: User, order: Order): Promise<AuthorizerResponse> {
    return order.customerId === user.id
  }
}
```

What ESLint says:

> `create()` allows without deciding. Check the capability (`this.authz.can(user, CAPABILITIES_DELIVERIES.move)`), then the record (membership, state). A verb open to every signed-in user takes no parameters and has a `/** */` directly above it saying who it is for (`/** Every signed-in user, on their own notifications. */`).

Checks `app/policies/**/*.ts`, `app/*/policies/**/*.ts`.

## `redirect-by-route`

No `redirect('/x')`, `.toPath('/x')` nor `redirectToPath('/x')`; redirect by route name (a path known only at runtime and an external URL pass).

Wrong:

```ts
// app/controllers/orders_controller.ts
return response.redirect('/orders')
```

Right:

```ts
// app/controllers/orders_controller.ts
return response.redirect().toRoute('orders.index')
```

What ESLint says:

> Redirect by URL string. Redirect by route name, so a renamed route breaks the build: `response.redirect().toRoute('posts.show', { id })`, `.back()` when the origin is not fixed, or `router.on('/').redirect('posts.index')` in a routes file. `toPath()` is for a path known only at runtime (the saved return URL, checked as internal) or a URL outside the app.

Checks `app/**/*.ts`, `start/**/*.ts`.
