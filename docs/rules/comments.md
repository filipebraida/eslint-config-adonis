---
title: Comments
description: Rules on comments, which ask for a docblock on the main classes and no reference to a ticket.
---

# Comments

A comment helps who reads the code later, without the task that produced it at hand.

## `class-docblock`

The default export of an action, query, policy, controller, service, job, listener, event, mail or notification, and every exported validator, opens with a `/** */`.

Wrong:

```ts
// app/actions/place_order.ts
export default class PlaceOrder {
  async handle(input: PlaceOrderInput) {}
}
```

Right:

```ts
// app/actions/place_order.ts
/** Places an order and reserves its stock. */
export default class PlaceOrder {
  async handle(input: PlaceOrderInput) {}
}
```

What ESLint says:

> Exported `PlaceOrder` without a docblock. Open it with a `/** */` that a reader understands without opening another file: one sentence of what it is (an action starts with its verb, a query with its noun), then the contract the signature does not say (the domain exception it throws, as `@throws`, the event emitted after the commit), then a domain rule that surprises. Usually one to five lines.

Checks `app/{actions,queries,policies,controllers,services,jobs,listeners,events,mails,notifications,validators}/**/*.ts`, `app/*/{actions,queries,policies,controllers,services,jobs,listeners,events,mails,notifications,validators}/**/*.ts`.

## `no-agentic-comments`

No comment citing a spec criterion or rule (`CA03`, `R19`), task (`T02`), ticket (`#286`) or ADR, no `@param`/`@returns`, no em dash.

Wrong:

```ts
// app/actions/place_order.ts
// Implements CA03 of ticket #286
```

Right:

```ts
// app/actions/place_order.ts
// The stock is reserved before the payment, so two buyers never pay for one item.
```

What ESLint says:

> Comment cites a spec criterion or rule, task, ticket or ADR, uses `@param`/`@returns`, or an em dash. A comment states the rule in the file, for a reader with no spec, ticket, ADR or diff in front of them: "Rejects an expired coupon: a coupon is valid for 48 hours", not "(CA14)". The traceability id goes in the test title; the history goes in the commit. No `@param`/`@returns`, no em dash: two sentences, a colon or a comma.

Checks `app/**/*.{ts,tsx}`, `inertia/**/*.{ts,tsx}`, `start/**/*.ts`, `database/**/*.ts`, `tests/**/*.{ts,tsx}`, `config/**/*.ts`.
