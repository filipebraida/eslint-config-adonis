---
name: eslint-config-adonis
description: Use in an AdonisJS app that lints with @filipebraida/eslint-config-adonis - when ESLint reports an `adonis/` rule, when you are about to disable or work around one, or before deciding where code goes (action, query, controller, policy, service, job, listener, event, module, page, test), what belongs in a transaction, or how to configure or upgrade the preset.
---

# eslint-config-adonis

The preset checks the architecture of the app. Each error says where the code goes; follow it.

The pages linked here ship with the package and match the installed version. The links are relative to this file.
From the root of the app, they are in `node_modules/@filipebraida/eslint-config-adonis/docs/`. If the project has its own
instructions on architecture, they win.

## Where code goes

Take the first answer that is yes:

1. Who may do this? A policy, asked by the controller.
2. Only reads? A query.
3. Belongs to one use case? That action.
4. Must hold whenever an entity changes? A method of the model.
5. A function with no domain that several layers share? The one utils of the app: `app/utils/`, or `app/core/utils/` in
   the modules layout.
6. Relates several entities, or talks to another system? A service. It never calls an action.
7. Reaches outside the app? A job or workflow, after the commit.

After the commit, dispatch the job from the action. Emit an event only when another module reacts, there are several
reactions, or several actions state the same fact. A listener only schedules.

## When ESLint reports an error

1. Read the whole message: after the problem comes what to do.
2. Move the code to where it says. Look at a file of the app that already does it.
3. Not clear? The rule has an example in `docs/rules/`: `grep -rn '^## .<rule>' <package>/docs/rules`.
4. Run ESLint on the file again, then the typecheck and the tests of what moved.

## Mistakes to avoid

- **`eslint-disable`, or turning a rule off to pass.** An exception is for the person to decide. Explain the case and ask.
- **Adding to `boundaries.dependencies`, `composition` or `sharedActions` to pass.** That changes the design. Ask.
- **A comment with an invented reason.** `audit-exempt:` and the other reasons are read by a reviewer.
- **`static readonly public = true` on a controller that forgot to authorize.** It is only for pages open to everyone.
- **A class around a pure function.** A calculation stays a function, in the file that uses it. Drop the `async` if it awaits nothing.
- **An event with one listener in the same module.** Dispatch the job from the action.
- **A dispatch after the commit for a payment or a legal record.** It can be lost. Save a pending state in the transaction,
  and raise it with the person.
- **A model, or a secret, in the input of a job.** Send ids.
- **Taking a green lint as proof.** It does not see a wrong permission, a forgotten `{ client: trx }`, a race, or an effect in
  a helper called inside the transaction. Test them.

## Which page to read

| Subject                                     | Page                                                                                                                               |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Where a piece of code goes, when to extract | [Where code goes](../../docs/architecture/where-code-goes.md)                                                                      |
| The reasons, and other architectures        | [Why this shape](../../docs/architecture/why-this-shape.md)                                                                        |
| Actions, queries, services                  | [Actions, queries and services](../../docs/architecture/actions-queries-services.md)                                               |
| Transactions, mail, jobs, what a loss costs | [Transactions and side effects](../../docs/architecture/transactions-and-effects.md)                                               |
| Dispatch, events, listeners                 | [Dispatch or event](../../docs/architecture/dispatch-or-event.md)                                                                  |
| Controllers, policies, routes               | [Controllers and routes](../../docs/architecture/controllers-and-routes.md)                                                        |
| Modules and who imports whom                | [Modules and boundaries](../../docs/architecture/modules-and-boundaries.md)                                                        |
| Inertia pages                               | [Screens](../../docs/architecture/screens.md)                                                                                      |
| Specs, factories, fakes                     | [Tests](../../docs/architecture/tests.md)                                                                                          |
| One rule                                    | [All rules](../../docs/rules/all.md)                                                                                               |
| A case the rule does not fit                | [Exceptions](../../docs/configure/exceptions.md)                                                                                   |
| The config                                  | [Options](../../docs/configure/options.md), [boundaries](../../docs/configure/boundaries.md), [`ui()`](../../docs/configure/ui.md) |
| An app with many errors                     | [In an existing app](../../docs/start/existing-app.md)                                                                             |
| A rule that reports nothing, an old result  | [Troubleshooting](../../docs/operate/troubleshooting.md)                                                                           |
| A new version                               | [The changelog](../../CHANGELOG.md)                                                                                                |
