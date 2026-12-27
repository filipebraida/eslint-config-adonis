---
title: Controllers and routes
description: The five steps of a controller, what a policy decides, when a verb gets its own controller, and why routes have names.
---

# Controllers and routes

A controller translates HTTP into a call and the result into a response. It makes no business
decision.

## Always the same five steps

Authorize, validate, delegate, transform, respond:

```ts
// app/controllers/orders_controller.ts
import type { HttpContext } from '@adonisjs/core/http'
import PlaceOrder from '#actions/place_order'
import OrderPolicy from '#policies/order_policy'
import ListOrders from '#queries/list_orders'
import OrderTransformer from '#transformers/order_transformer'
import { listOrdersValidator, placeOrderValidator } from '#validators/order'

/** The orders of the shop. Two of its methods; the others follow the same steps. */
export default class OrdersController {
  async index({ bouncer, inertia, request }: HttpContext) {
    await bouncer.with(OrderPolicy).authorize('viewList')
    const { status, page } = await request.validateUsing(listOrdersValidator)

    const orders = await new ListOrders().handle({ status, page: page ?? 1 })
    return inertia.render('orders/index', {
      orders: OrderTransformer.paginate(orders.all(), orders.getMeta()).useVariant('forList'),
      canCreate: await bouncer.with(OrderPolicy).allows('create'),
    })
  }

  async store({ auth, bouncer, request, response }: HttpContext) {
    await bouncer.with(OrderPolicy).authorize('create')
    const { items } = await request.validateUsing(placeOrderValidator)

    const order = await new PlaceOrder().handle({ customerId: auth.getUserOrFail().id, items })
    return response.redirect().toRoute('orders.show', { id: order.id })
  }
}
```

**Authorize before you validate.** Otherwise, someone who may not act learns from the validation errors
what the form expects. For a rule about one record, load it, authorize it, then validate.

**Use a transformer for what leaves.** `order.serialize()` sends every column, including the one the
next migration adds.

## The policy decides

A policy answers yes or no about a person and a record. Ask it on the server for every change, even
when the screen hides the button. A controller that is open on purpose says so:

```ts
// app/controllers/landing_controller.ts
import type { HttpContext } from '@adonisjs/core/http'

/** The landing page, open to everyone. */
export default class LandingController {
  static readonly public = true

  async show({ inertia }: HttpContext) {
    return inertia.render('landing/show', {})
  }
}
```

Without that line, a missing `authorize()` could be a decision or an oversight, and nobody could tell.

## A verb gets its own controller

A resource has seven methods: `index`, `show`, `create`, `store`, `edit`, `update` and `destroy`. An
operation that is none of them becomes a controller with a single `handle()`: `ShipOrderController`,
not `OrdersController.ship`.

## Routes have names

```ts
// start/routes.ts
import router from '@adonisjs/core/services/router'
import { controllers } from '#generated/controllers'
import { middleware } from '#start/kernel'

router
  .group(() => {
    router.resource('orders', controllers.Orders).where('id', router.matchers.number())
    router.post('/orders/:id/ship', [controllers.ShipOrder]).where('id', router.matchers.number()).as('orders.ship')
  })
  .use(middleware.auth())
```

Every link and redirect uses the name. With the types AdonisJS generates, a renamed route then breaks
the typecheck, not the screen of a user. The matcher keeps `/orders/abc` away from the database.

## What the lint checks

- `controller-authorizes`, `controller-authorizes-first`: a policy in every method, before validation.
- `policy-decides`: a policy method that decides nothing says who it is open to.
- `request-validated`, `controller-no-inline-validator`: input only through a validator, kept in its folder.
- `controller-no-serialize`, `transformer-variant-names`: data leaves through a transformer.
- `controller-crud-methods`, `verb-controller-handle`: a resource or a verb, not a mix.
- `route-named`, `redirect-by-route`, `route-param-matcher`, `route-param-naming`: names and matchers.
- `routes-use-generated-controllers`, `route-controllers-inline`: a search finds who answers a route.
- `share-no-actions`: middleware and shared props only read.

## What it cannot see

- Whether the policy asks the **right** permission. Test with a person who has one permission and not the
  other: an administrator and a visitor pass or fail everything, and hide the mistake.
- Whether a route has the middleware it needs.
- Business logic in a controller short enough to fit the size limit.
