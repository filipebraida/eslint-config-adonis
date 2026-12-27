---
layout: landing
sidebar: false
pageClass: landing
title: eslint-config-adonis
titleTemplate: Architecture rules for AdonisJS
description: ESLint for AdonisJS 7 apps with Inertia and React. It checks the architecture, and every message says where the code goes.
home:
  note: AdonisJS, Inertia and React
  title: Lint errors that say where the code goes.
  text: An architecture for AdonisJS apps, and the ESLint rules that check it. Each message says what to do instead, to you and to your coding agent.
  start: { text: Get started, link: /start/getting-started }
  command: pnpm add -D @filipebraida/eslint-config-adonis
  code: { title: An action, text: 'It cancels an order and tells the customer.' }
  demo:
    {
      title: What ESLint says,
      text: 'The real output, recorded when this page was built.',
      before: With errors,
      after: Fixed,
    }
  features:
    title: What you get
    all: Getting started
    items:
      - title: An answer to "where does this go?"
        text: 'One table decides between a policy, a query, an action, a model, a service and a job.'
        link: /architecture/where-code-goes
      - title: Features you can remove
        text: 'A use case is one file that no other depends on. See why, and what other architectures do.'
        link: /architecture/why-this-shape
      - title: Effects that wait
        text: 'No mail for an order that was rolled back: what leaves the app comes after the commit.'
        link: /architecture/transactions-and-effects
      - title: Routes nobody forgot to protect
        text: 'Every controller method authorizes, or says that it is open to everyone.'
        link: /architecture/controllers-and-routes
      - title: Modules with borders
        text: 'Each module lists the ones it may import, and a cycle fails.'
        link: /architecture/modules-and-boundaries
      - title: Tests that clean up
        text: 'Specs run on your development database and leave no trace in it.'
        link: /architecture/tests
      - title: A start for apps with history
        text: 'Accept the errors of today, block new ones, and fix the rest rule by rule.'
        link: /start/existing-app
  agents:
    title: Written for your coding agent too
    items:
      - title: A skill in the npm package
        text: 'It says how to answer an error, and matches the version you installed.'
      - title: llms.txt
        text: An index of every page, with full links.
        link: /llms.txt
      - title: Every page as Markdown
        text: Add .md to the address of any page.
    text: 'One line in your AGENTS.md or CLAUDE.md is enough:'
    line: Before deciding where code goes, read node_modules/@filipebraida/eslint-config-adonis/skills/eslint-config-adonis/SKILL.md
    more: { text: More for coding agents, link: /start/coding-agents }
---

<!-- reports: action-no-status-result, action-no-external-effects -->

```ts
// app/actions/cancel_order.ts
/** Cancels an order and tells the customer. */
export default class CancelOrder {
  async handle(order: Order) {
    if (order.isShipped) return { status: 'shipped' }

    await order.merge({ isCancelled: true }).save()
    await mail.send(new CancelledMail(order))
  }
}
```

```ts
// app/actions/cancel_order.ts
/** @throws OrderShippedException if it already left. */
export default class CancelOrder {
  async handle(order: Order) {
    if (order.isShipped) throw new OrderShippedException()

    await order.merge({ isCancelled: true }).save()
    await SendCancelledJob.dispatch({ orderId: order.id })
  }
}
```
