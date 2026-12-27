---
title: Why this shape
description: What the architecture gives you, starting with features that are easy to remove, what it costs, and how it compares with other ways to organize an app.
---

# Why this shape

Most code is written once and changed for years. So the question behind each choice here is not "is it elegant?", but
"what happens the day this has to change, or to go?".

## Easy to remove

This is the property that decides the others. If you can take a feature out without fear, you can also change it,
replace it or give it to someone else: you know where it starts and where it ends.

Take invitations. An app creates users in two ways: an admin fills in a form, or sends an invitation. Both create an
account, so one `UserService.create({ invite, skipMail })` looks right. Now remove invitations:

| With a shared service                                       | With one action for each use case               |
| ----------------------------------------------------------- | ----------------------------------------------- |
| Open the service, and find what each flag does              | Delete `invite_user.ts`, its route and its page |
| Take the flags out, and hope the other path never used them | `create_user.ts` does not change                |
| Test every caller again                                     | Run the tests that are left                     |

What the two really share is the rule on who may grant a role. That rule has one place, and stays there: it would be
needed with or without invitations. That is the [test before you extract something](./where-code-goes.md#before-you-extract-something).

Four choices serve this:

- **One action for each use case**, so a use case is a file.
- **An action does not call another**, so none is held by a caller you forgot.
- **Other modules react to events**, so the module that states a fact does not know who listens.
- **Modules list what they import**, so you read who depends on one before you delete it.

Some things stay behind: migrations that already ran, jobs still in the queue and links to a route by its name. The
typecheck finds the links, if your routes are typed. The other two are yours to handle.

## What else you get

| Property                  | What gives it                                                                                            |
| ------------------------- | -------------------------------------------------------------------------------------------------------- |
| **Found by name**         | `cancel_order.ts` in `actions/` is where an order is cancelled. The list of files says what the app does |
| **A change stays small**  | A new step in a use case touches its action, not a service that ten screens share                        |
| **Reads are safe**        | A query never writes, so you can call it, cache it or run it again                                       |
| **Failure is thought of** | What cannot be rolled back waits for the commit, and runs where it can be retried                        |
| **Runs without HTTP**     | An action gets its input, not the request. A command, a job and a test call it like a controller does    |
| **Checked by a machine**  | A folder means one thing, so a lint can say what does not belong in it                                   |

The last one matters more with coding agents. An agent copies what it finds near, right or wrong. A rule that fails
the lint reaches it on the first try, and one that lives in a document may not.

## What it costs

- **More files.** A CRUD of one table has a controller, some actions, a query, a policy and a validator.
- **Some repetition.** Two actions may have three lines in common. That is on purpose: a little duplication is
  [cheaper than the wrong abstraction](https://sandimetz.com/blog/2016/1/20/the-wrong-abstraction).
- **It is tied to AdonisJS and Lucid.** Leaving either is a rewrite.
- **A name for everything.** You decide what each use case is called, and that takes thought.

For a prototype, or an app of a few screens that one person keeps, plain controllers and models may be all you need.

## Compared with other ways

None of these is wrong. Each one pays for something, and the question is whether your app needs it.

### Controllers and models

This is where AdonisJS starts: the controller validates, writes and answers. It is the shortest path, and it is good
until the same operation is needed by a command or a job, or the controller has more business than HTTP. The shape here
is the next step, and keeps the rest of the framework as it is.

### A service for each entity

`OrderService` has `create`, `cancel`, `ship` and `report`. It begins tidy, and becomes the place for all that has to do
with orders: each method brings its dependencies, and nobody knows which are still used. Here those are actions and a
query. A [service](./actions-queries-services.md) is left for a rule that relates several entities, or for a client of another system.

If the rules on one entity also move to services, the model is left with only data, which Martin Fowler calls an
[anemic domain model](https://martinfowler.com/bliki/AnemicDomainModel.html). Here they stay on the model.

### Clean and hexagonal architecture

Both keep the business apart from the web, the database and other tools: in
[ports and adapters](https://alistair.cockburn.us/hexagonal-architecture/), or in
[circles that only depend inwards](https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html).

We take half of it. HTTP stays out of the actions, and what talks to another system is behind a service. But an action
uses Lucid directly, with no repository and no second set of classes for the domain. That layer pays off when the
domain is complex and must outlive the framework, or has several sources of data. In most apps it mirrors the model
field by field, and every new column goes through it.

### Vertical slices

[Vertical slice architecture](https://www.jimmybogard.com/vertical-slice-architecture/) puts together all that one
request needs, and asks for little coupling between slices and a lot inside each one. The idea of a use case that
stands alone comes from there.

The difference is in the folders. A pure slice has one folder with its controller, validator, query and screen. Here the
files of a use case are in the folders AdonisJS already uses, and `layout: 'modules'` groups them by subject. You open
more folders to see one use case, and in exchange `node ace make`, other people and the lint know where each file is.

### CQRS

[CQRS](https://martinfowler.com/bliki/CQRS.html) uses one model to write and another to read. We separate only the code: an
action writes, a query reads, and both use the same Lucid models and the same database. There is no second model to
keep up to date.

### Microservices

A module with a list of dependencies gives you a border, without a network in the middle: one deploy, one database, and
transactions that still work. If one day a module has to leave, that list says what it takes along. Fowler makes the
case for [starting with the monolith](https://martinfowler.com/bliki/MonolithFirst.html).

## Where the ideas come from

- [Write code that is easy to delete, not easy to extend](https://programmingisterrible.com/post/139222674273/write-code-that-is-easy-to-delete):
  the property this page starts with.
- [Transaction Script](https://martinfowler.com/eaaCatalog/transactionScript.html), by Martin Fowler: one procedure for each
  request, which is what an action is.
- [Active Record](https://martinfowler.com/eaaCatalog/activeRecord.html), also his: data and its rules in one object,
  which is what a Lucid model is.
- _Domain-Driven Design_, by Eric Evans, chapter 5: a service is for an operation that belongs to no entity.
- [Yagni](https://martinfowler.com/bliki/Yagni.html): do not build for a need you only imagine.
