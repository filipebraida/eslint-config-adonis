---
title: Where code goes
description: One table to decide between a policy, a query, an action, a model, a service and a job, and the test to run before you extract anything.
---

# Where code goes

This is the architecture the preset suggests, and the one its rules check. It keeps what
AdonisJS already gives you (controllers, policies, validators, Lucid models) and settles the
question the framework leaves open: where does this piece of behavior belong?

## The request, from end to end

```
route → controller → policy → validator → action ──→ transformer or redirect
                                       └→ query ──→ transformer
                                          action ─ after the commit → job or workflow
```

The controller handles HTTP. An action changes something. A query reads. What reaches outside
the app (mail, notifications, another API) happens after the commit, in a job or a workflow.

## Ask in this order

| Question                                                                              | It goes in                                           |
| ------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Who may do this?                                                                      | A [policy](./controllers-and-routes.md)              |
| Does it only read?                                                                    | A [query](./actions-queries-services.md#queries)     |
| Would this step disappear together with one use case?                                 | That [action](./actions-queries-services.md#actions) |
| Must the rule hold whenever this entity changes, whoever calls it?                    | A method of the model                                |
| Does it relate several entities and belong to none? Is it a client of another system? | A [service](./actions-queries-services.md#services)  |
| Does it reach outside the app, and may it need a retry?                               | A [job or workflow](./transactions-and-effects.md)   |
| Does it give the data a shape for a screen?                                           | A transformer                                        |

Take the first answer that is yes.

## Before you extract something

Delete one caller in your head.

- **The other callers still need the same rule, unchanged.** It is a shared rule: extract it.
- **You would have to remove a flag or an `if` from the shared code.** They were two use cases
  that looked alike. Keep them apart.

Two actions that both create an account may still differ in everything else: one sends an
invitation, the other does not. What they share is the rule about who may grant a role, and only
that rule moves to a shared place. A `createUser({ invite, skipMail })` would make each caller
answer for the choices of the other.

A second caller is not a reason by itself, and a single caller is not a reason against it.

## Why this shape

- **You can delete a feature.** A use case lives in one action, with its route, its page and its
  tests. Removing it does not mean untangling it from the others.
- **You find things by name.** `publish_order.ts` in `actions/` is where an order is published. A
  person or a coding agent gets there without reading the rest of the app.
- **The rules can be checked.** A folder that means one thing lets the lint say "this does not
  belong here", and where it does.

It keeps Lucid on purpose. There is no repository for each model, and an action uses the model
directly.

## Suggested, not universal

These are choices, and other good apps make different ones. The preset checks the ones on these
pages. If your app decided otherwise on a point, turn that rule off in `eslint.config.js`, with a
comment that says why. That is better than an exception in every file.
