---
title: Size and depth
description: How long a function may be in each layer, and where the rest goes.
---

# Size and depth

A function past the limit of its layer is usually doing the work of another one, so the message says where the extra code goes. Blank lines and comments do not count.

## `function-size`

A function stays within the line limit of its layer.

| Files                                                                                                | Lines         | Where the rest goes                                                                                                                                                                                                                                       |
| ---------------------------------------------------------------------------------------------------- | ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app/actions/**/*.ts`<br>`app/*/actions/**/*.ts`                                                     | 80            | Move domain rules to the model, reads to a query and effects to a job or workflow. Name private methods after the domain step (`#reserveSeat()`, never `#processData()`).                                                                                 |
| `app/controllers/**/*.ts`<br>`app/*/controllers/**/*.ts`                                             | 100           | A controller method authorizes, validates, delegates, transforms and responds. Domain logic goes to the action or the query, the shape of the data to the transformer, a second verb to its own single-action controller (`handle()`, named verb_object). |
| `app/queries/**/*.ts`<br>`app/*/queries/**/*.ts`                                                     | 130           | Split the read: a filter repeated elsewhere becomes a scope on the model, a block of the screen its own query, the row shape the transformer.                                                                                                             |
| `app/services/**/*.ts`<br>`app/*/services/**/*.ts`                                                   | 120           | A service method does one cohesive operation: name its steps as private methods, and move the invariants of one entity to its model.                                                                                                                      |
| `app/jobs/**/*.ts`<br>`app/*/jobs/**/*.ts`                                                           | 60            | A job performs one effect: the decision goes to a query, the write to an action.                                                                                                                                                                          |
| `app/listeners/**/*.ts`<br>`app/*/listeners/**/*.ts`                                                 | 20            | A listener only dispatches a job or workflow with the ids of the event.                                                                                                                                                                                   |
| `app/models/**/*.ts`<br>`app/*/models/**/*.ts`<br>`app/policies/**/*.ts`<br>`app/*/policies/**/*.ts` | 40            | One method per rule (or per verb in a policy): split it by rule, and keep each one on the model it is about.                                                                                                                                              |
| `app/transformers/**/*.ts`<br>`app/*/transformers/**/*.ts`                                           | 40            | One variant per screen: a variant that grows is another screen, or a computed field on the model.                                                                                                                                                         |
| `inertia/{pages,components,layouts}/**/*.tsx`<br>`app/*/ui/{pages,components,layouts}/**/*.tsx`      | 200 (warning) | Split the screen into components in `components/<resource>/`, one per block (the table, the filters, a form section); the state the blocks share stays in the page.                                                                                       |

## Depth

`max-depth`, a rule of ESLint, allows three levels of `if`, `for` and the like. Past that, invert the condition and return early.

## When a function is right as it is

If none of the advice applies, disable `adonis/function-size` on that function, with the reason in the comment.
