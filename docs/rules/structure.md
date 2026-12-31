---
title: Structure
description: Rules on folders, file names, services and the dependencies between modules.
---

# Structure

Where each file lives and what it is called. The generators of AdonisJS already write these names, and the indexes it generates look for them. See [Modules and boundaries](../architecture/modules-and-boundaries.md).

## `app-allowed-layers`

Only the allowed layers under `app/` (actions, queries, controllers, models, policies, validators, transformers, middleware, events, listeners, jobs, mails, notifications, services, exceptions, enums, types, abilities, audit_resolvers, and the one utils).

Wrong: `app/managers/order_manager.ts`. Right: `app/services/payment_gateway.ts`.

What ESLint says:

> This folder under app/ is not an allowed layer. Layers: actions, queries, controllers, models, policies, validators, transformers, middleware, events, listeners, jobs, mails, notifications, services, exceptions, enums, types, abilities, audit_resolvers, utils. A read goes in a query; a step of one action, in a function of its file; a rule of one entity, on its model; a function with no domain that several layers share, in app/utils/; a client of another system or a rule between several entities, in a service. A new layer is an architecture decision: record it in docs/adr/ and add it to this rule.

Only in the `flat` layout. Checks `app/*/**/*.{ts,tsx}`.

## `app-no-loose-files`

No loose file at the root of `app/`.

Wrong: `app/order.ts`. Right: `app/models/order.ts`.

What ESLint says:

> Loose file at the root of app/. Move it into the folder of its concept: a layer (actions, queries, controllers...) in the flat layout, a module in the modules layout.

Checks `app/*.{ts,tsx}`.

## `controller-file-suffix`

Files in `controllers/` end in `_controller.ts`.

Wrong: `app/controllers/orders.ts`. Right: `app/controllers/orders_controller.ts`.

What ESLint says:

> File in controllers/ without the `_controller.ts` suffix. Name it `<resources>_controller.ts`: `#generated/controllers` and the route wiring find controllers by this suffix. Code that is not a controller moves to the layer it belongs to.

Checks `app/controllers/**/*.ts`, `app/*/controllers/**/*.ts`.

## `exception-file-suffix`

Files in `exceptions/` end in `_exception.ts`, except the global `handler.ts`.

Wrong: `app/exceptions/order_shipped.ts`. Right: `app/exceptions/order_shipped_exception.ts`.

What ESLint says:

> File in exceptions/ without the `_exception.ts` suffix. Name it `<name>_exception.ts`, the name `node ace make:exception` writes. Only the global `handler.ts` has no suffix.

Checks `app/exceptions/**/*.ts`.

## `factory-file-suffix`

Files in `database/factories/` end in `_factory.ts`.

Wrong: `database/factories/order.ts`. Right: `database/factories/order_factory.ts`.

What ESLint says:

> File in database/factories/ without the `_factory.ts` suffix. Name it `<model>_factory.ts`, the name `node ace make:factory` writes, and export `<Model>Factory`.

Only in the `flat` layout. Checks `database/factories/**/*.ts`.

## `inertia-allowed-folders`

Only components, css, hooks, layouts, lib and pages under `inertia/`.

Wrong: `inertia/widgets/total.tsx`. Right: `inertia/components/orders/total.tsx`.

What ESLint says:

> This folder under inertia/ is not allowed. Folders: components, css, hooks, layouts, lib, pages. A new folder is an architecture decision: add it to this rule.

Only in the `flat` layout. Checks `inertia/*/**/*.{ts,tsx}`.

## `inertia-no-loose-files`

Only app.tsx, ssr.tsx, client.ts and types.ts at the root of `inertia/`.

Wrong: `inertia/total.tsx`. Right: `inertia/components/total.tsx`.

What ESLint says:

> Loose file at the root of inertia/. A page goes in pages/, a component in components/, a hook in hooks/. Only app.tsx, ssr.tsx, client.ts and types.ts live at the root.

Only in the `flat` layout. Checks `inertia/*.{ts,tsx}`.

## `job-file-suffix`

Files in `jobs/` end in `_job.ts`, as `make:job` writes them.

Wrong: `app/jobs/send_receipt.ts`. Right: `app/jobs/send_receipt_job.ts`.

What ESLint says:

> File in jobs/ without the `_job.ts` suffix. Name it `<name>_job.ts`, the name `node ace make:job` writes. Code that is not a job moves to the layer it belongs to.

Checks `app/jobs/**/*.ts`, `app/*/jobs/**/*.ts`.

## `listener-filename`

Listener files end in `_listener.ts` so the generated index includes them.

Wrong: `app/orders/listeners/schedule_receipt.ts`. Right: `app/orders/listeners/schedule_receipt_listener.ts`.

What ESLint says:

> This listener is missing the `_listener.ts` suffix. Rename it to \<verb>_\<object>_listener.ts and run node ace codegen to update #generated/listeners.

On with `indexedListeners: true`. Only in the `modules` layout. Checks `app/*/listeners/**/*.ts`.

## `middleware-file-suffix`

Files in `middleware/` end in `_middleware.ts`, as `make:middleware` writes them.

Wrong: `app/middleware/locale.ts`. Right: `app/middleware/locale_middleware.ts`.

What ESLint says:

> File in middleware/ without the `_middleware.ts` suffix. Name it `<name>_middleware.ts`, the name `node ace make:middleware` writes. Code that is not a middleware moves to the layer it belongs to.

Checks `app/middleware/**/*.ts`, `app/*/middleware/**/*.ts`.

## `module-allowed-dirs`

Only declared module layers under `app/<module>/`, including durable `workflows` and `steps`; `utils`, `authz` and `hooks` belong to core only.

Wrong: `app/orders/managers/order_manager.ts`. Right: `app/orders/services/payment_gateway.ts`.

What ESLint says:

> This folder under app/\<module>/ is not an allowed module folder. Module folders: actions, controllers, database, enums, exceptions, jobs, middleware, models, notifications, policies, queries, services, start, tests, transformers, types, ui, validators, events, listeners, mails, abilities, audit_resolvers, mixins, workflows, steps; core alone has utils, authz and hooks. A read goes in a query; a step of one action, in a function of its file; a rule of one entity, on its model; a function with no domain that several layers share, in app/core/utils/; a client of another system or a rule between several entities, in a service. Mirror new layers in unit-test-mirrors-layer.

Only in the `modules` layout. Checks `app/*/*/**/*.{ts,tsx}`.

## `module-boundaries`

A module imports only the modules `boundaries.dependencies` lists for it, and an action imports no other action; only with `adonis({ boundaries })`.

Wrong:

```ts
// app/orders/queries/list_orders.ts
// `orders` lists only `core` in `boundaries.dependencies`
import Invoice from '#billing/models/invoice'
```

Right:

```ts
// app/billing/queries/list_invoices.ts
// `billing` lists `orders`
import Order from '#orders/models/order'
```

What ESLint says:

> `orders` does not depend on `billing`. Allowed dependencies: core. Move shared behavior to a common dependency, or emit an event when the other module reacts to a fact. If this module really needs `billing`, declaring the dependency is a design decision, not a lint fix.

On with `boundaries`. Only in the `modules` layout. Checks `app/*/**/*.{ts,tsx}`.

## `module-no-loose-files`

Only `routes.ts` at the root of `app/<module>/`.

Wrong: `app/orders/constants.ts`. Right: `app/orders/enums/order_status.ts`.

What ESLint says:

> Loose file at the root of a module. Only routes.ts lives at the root of app/\<module>/; move the file into the folder of its concept (actions, queries, controllers, services...).

Only in the `modules` layout. Checks `app/*/*.{ts,tsx}`.

## `no-generic-names`

No folder or file named utils, helpers, common, shared or misc at any depth in `app/` or `inertia/` (except the one `utils` of the app, `app/utils/` or `app/core/utils/`, shadcn's `inertia/lib/utils.ts` and the test helpers in `app/<module>/tests/helpers/`).

Wrong: `app/services/helpers.ts`. Right: `app/utils/slug.ts`.

What ESLint says:

> utils, helpers, common, shared and misc do not say what they hold. Name the file after its concept and put it next to its users: a date formatter goes in `format_date.ts`. A function with no domain that several layers share goes to the one utils of the app, `app/utils/` (`app/core/utils/` in the modules layout), never to a utils of its own.

Checks `{app,inertia}/**/{utils,helpers,common,shared,misc}/**/*.{ts,tsx}`, `{app,inertia}/**/{utils,helpers,common,shared,misc}.{ts,tsx}`.

## `no-relative-imports`

Use aliases for module code, including reexports and dynamic imports; relative assets are allowed.

Wrong:

```ts
// app/orders/actions/place_order.ts
import Order from '../models/order'
```

Right:

```ts
// app/orders/actions/place_order.ts
import Order from '#orders/models/order'
```

What ESLint says:

> Use the #\<module>/… alias from package.json instead of a relative code path, even within this module.

On with `aliasesOnly: true`. Checks `app/**/*.{ts,tsx}`.

## `notification-file-suffix`

Files in `notifications/` end in `_notification.ts`.

Wrong: `app/notifications/order_placed.ts`. Right: `app/notifications/order_placed_notification.ts`.

What ESLint says:

> File in notifications/ without the `_notification.ts` suffix. Name it `<name>_notification.ts`, the name `node ace make:notification` writes. Code that is not a notification moves to the layer it belongs to.

Checks `app/notifications/**/*.ts`.

## `policy-file-suffix`

Files in `policies/` end in `_policy.ts`, except `main.ts` and files declaring an abstract class.

Wrong: `app/policies/order.ts`. Right: `app/policies/order_policy.ts`.

What ESLint says:

> File in policies/ without the `_policy.ts` suffix. Name it `<resource>_policy.ts`. Only `main.ts` (the index) and abstract base policies have no suffix.

Checks `app/policies/**/*.ts`, `app/*/policies/**/*.ts`.

## `services-export-provider`

`services/` exports no loose function written as `async` or typed `Promise<...>`; it reads the syntax, not whether the function does I/O.

Wrong:

```ts
// app/services/payments.ts
export async function charge(amount: number) {
  return gateway.post('/charges', { amount })
}
```

Right:

```ts
// app/services/payment_gateway.ts
export default class PaymentGateway {
  async charge(amount: number) {
    return this.client.post('/charges', { amount })
  }
}
```

What ESLint says:

> `charge` is exported from `services/` as a loose function that is `async` or typed `Promise<...>`. Ask what it does. A step of one use case goes in the action, an invariant of an entity on its model, a read in a query. A technical integration, or a cohesive domain operation with no natural owner, is a method of a class a test can replace. A calculation that awaits nothing stays a function: drop the `async`. Do not wrap a function in a class only to pass this rule.

Checks `app/services/**/*.ts`, `app/*/services/**/*.ts`.

## `transformer-file-suffix`

Files in `transformers/` end in `_transformer.ts`.

Wrong: `app/transformers/order.ts`. Right: `app/transformers/order_transformer.ts`.

What ESLint says:

> File in transformers/ without the `_transformer.ts` suffix. Name it `<model>_transformer.ts`: the codegen derives the frontend types from transformers with this suffix. Pagination or formatting helpers move to the transformer that uses them. A function with no domain that several layers share goes to the one utils of the app, `app/utils/` (`app/core/utils/` in the modules layout).

Checks `app/transformers/**/*.ts`, `app/*/transformers/**/*.ts`.

## `ui-allowed-folders`

Only components, context, css, hooks, images, layouts and pages under `app/<module>/ui/` (and, in the core module, `app/` for the composition root of the frontend and `format/` for the formatters).

Wrong: `app/orders/ui/widgets/total.tsx`. Right: `app/orders/ui/components/total.tsx`.

What ESLint says:

> This folder under app/\<module>/ui/ is not allowed. Folders: components, context, css, hooks, images, layouts, pages, and in the core module `app/` for the composition root of the frontend (the entrypoints, i18n, the navigation) and `format/` for the formatters. A new folder is an architecture decision: add it to this rule.

Only in the `modules` layout. Checks `app/*/ui/*/**/*.{ts,tsx}`.

## `ui-no-loose-files`

No loose file at the root of `app/<module>/ui/` (except `app/core/ui/types.ts`, the props contract of the pages).

Wrong: `app/orders/ui/total.tsx`. Right: `app/orders/ui/components/total.tsx`.

What ESLint says:

> Loose file at the root of app/\<module>/ui/. A page goes in pages/, a component in components/, a hook in hooks/, a context in context/. Only `app/core/ui/types.ts`, the props contract every page imports, lives at the root.

Only in the `modules` layout. Checks `app/*/ui/*.{ts,tsx}`.
