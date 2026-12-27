---
title: Routes
description: Rules on routes, about names, params with a matcher and controllers written inline.
---

# Routes

Every route has a name. See [Controllers and routes](../architecture/controllers-and-routes.md#routes-have-names).

## `route-controllers-inline`

Controllers are written inline as `controllers.<module>.X` in each route, never destructured or aliased.

Wrong:

```ts
// start/routes.ts
const { Orders } = controllers
router.get('/orders', [Orders, 'index']).as('orders.index')
```

Right:

```ts
// start/routes.ts
router.get('/orders', [controllers.Orders, 'index']).as('orders.index')
```

What ESLint says:

> `{ Orders } = controllers` takes controllers out of `controllers`. Write the controller inline in the route: `router.post('/deliveries/:id/move', [controllers.deliveries.MoveDelivery]).as('deliveries.move')`. The full path says which module answers the route, and a search for `controllers.deliveries.MoveDelivery` finds every route of the controller.

Checks `start/routes.ts`, `start/**/routes.ts`, `start/routes/**/*.ts`, `app/*/routes.ts`.

## `route-named`

Every `router.get/post/...` has `.as()` (on the route or an enclosing group).

Wrong:

```ts
// start/routes.ts
router.get('/orders', [controllers.Orders, 'index'])
```

Right:

```ts
// start/routes.ts
router.get('/orders', [controllers.Orders, 'index']).as('orders.index')
```

What ESLint says:

> Route `'/orders'` without a name. Name every route with `.as('posts.show')`, and build every URL from the name (`urlFor`, `<Link route>`, `toRoute`). Without one, AdonisJS takes the name from the controller class, so renaming the class breaks the links, two modules can collide, and a closure has no name at all. `router.resource` names its routes by itself.

Checks `start/**/routes.ts`, `start/routes/**/*.ts`, `app/*/routes.ts`.

## `route-param-matcher`

Every route `:param` has a `.where()` matcher, and so does a `router.resource()` with a route that takes one.

Wrong:

```ts
// start/routes.ts
router.get('/orders/:id', [controllers.Orders, 'show']).as('orders.show')
```

Right:

```ts
// start/routes.ts
router.get('/orders/:id', [controllers.Orders, 'show']).where('id', router.matchers.number()).as('orders.show')
```

What ESLint says:

> `:id` has no matcher. Add `.where('id', router.matchers.number())` (or `uuid()`); without it an invalid value reaches the database and becomes a 500.

Checks `start/**/routes.ts`, `start/routes/**/*.ts`, `app/*/routes.ts`.

## `route-param-naming`

Route params are `:id` for the resource and camelCase for the others (`:itemId`), never snake_case.

Wrong:

```ts
// start/routes.ts
router.get('/orders/:id/items/:item_id', [controllers.Items, 'show']).as('items.show')
```

Right:

```ts
// start/routes.ts
router.get('/orders/:id/items/:itemId', [controllers.Items, 'show']).as('items.show')
```

What ESLint says:

> Route param in snake_case or PascalCase in '/orders/:id/items/:item_id'. The resource the route acts on is `:id`; any other param is camelCase, as the controller reads it (`params.id`, `params.deliveryId`): `/projects/:id/deliveries/:deliveryId`. The matcher goes on the group or the route with the same name (`.where('id', router.matchers.number())`).

Checks `start/routes.ts`, `start/**/routes.ts`, `start/routes/**/*.ts`, `app/*/routes.ts`.

## `routes-use-generated-controllers`

Route files never import a controller (static or `import()`); they use `controllers` from `#generated/controllers`.

Wrong:

```ts
// start/routes.ts
const OrdersController = () => import('#controllers/orders_controller')
```

Right:

```ts
// start/routes.ts
import { controllers } from '#generated/controllers'
```

What ESLint says:

> Route file imports a controller directly. Use `import { controllers } from '#generated/controllers'` and `router.get('/x', [controllers.Articles, 'index'])`: the controllers are lazy loaded and typed.

Checks `start/routes.ts`, `start/**/routes.ts`, `start/routes/**/*.ts`, `app/*/routes.ts`.

## `verb-controller-handle`

A controller routed only to `store` or only to `update` by hand is a verb: a single-action controller with `handle()`; a real resource uses `router.resource()`.

Wrong:

```ts
// start/routes.ts
router.post('/orders/:id/ship', [controllers.OrderShipments, 'store']).as('orders.ship')
```

Right:

```ts
// start/routes.ts
router.post('/orders/:id/ship', [controllers.ShipOrder]).as('orders.ship')
```

What ESLint says:

> `controllers.OrderShipments` answers this route only with `'store'`. A verb outside CRUD is a single-action controller named verb_object with `handle()` as its only public method: `move_delivery_controller.ts`, routed as `router.post('/deliveries/:id/move', [controllers.deliveries.MoveDelivery]).as('deliveries.move')`. If it is a real resource with one CRUD method, declare it with `router.resource('messages', controllers.channels.Messages).only(['store'])`. A form and its submit (`create` + `store`) pass; a `create` or `show` route added only to silence this rule does not make the verb a resource.

Checks `start/routes.ts`, `start/**/routes.ts`, `start/routes/**/*.ts`, `app/*/routes.ts`.
