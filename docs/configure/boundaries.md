---
title: Module boundaries
description: Declare which module may import which, the files that know every module, and the layers inside each one.
---

# Module boundaries

In the `modules` layout, `boundaries` makes the dependencies between modules explicit. The reasons are in
[Modules and boundaries](../architecture/modules-and-boundaries.md). This page is about the settings.

```js
// eslint.config.js
adonis({
  layout: 'modules',
  boundaries: {
    dependencies: { core: [], auth: ['core'], billing: ['core', 'auth'] },
    layers: true,
    composition: ['app/core/ui/app/navigation.ts', 'app/core/middleware/inertia_middleware.ts'],
    entrypoints: ['app/core/ui/app/{app,ssr}.tsx', 'config/capabilities.ts'],
    sharedActions: ['auth/actions/sync_user_roles'],
  },
})
```

| Key             | What it holds                                                                                        |
| --------------- | ---------------------------------------------------------------------------------------------------- |
| `dependencies`  | Required. Every module of `app/` and the modules it may import. A module missing here fails the lint |
| `layers`        | `true` also checks the imports between folders. Off by default                                       |
| `composition`   | Files that may import every module, as globs from the root of the app                                |
| `entrypoints`   | Files that compose the modules, and that no module may import back. They may be outside `app/`       |
| `sharedActions` | Actions that another action may import, as `<module>/actions/<name>`                                 |

A module nobody declared, or a cycle, throws when ESLint loads the config.

## How an import is read

The rule finds the file an import lands in. So an alias, a relative path and an `import()` with a fixed path
count the same. An `import type` from another module still needs the dependency, but passes in `layers` and in
`entrypoints`.

`composition` only lifts the list of dependencies. Those files still follow `layers`, and still may not import
an action into an action.

The schema classes that Lucid writes are not checked, since a column may take its
[type from any module](https://lucid.adonisjs.com/docs/schema-classes). The rule knows the file by the header Lucid puts at
the top, wherever `outputPath` writes it. Do not list it in `composition`. The models that extend its classes are checked as
usual.

## Which layer may import which

With `layers: true`, these imports fail, unless they are `import type`:

| Files in                                 | May not import                                     |
| ---------------------------------------- | -------------------------------------------------- |
| `services`, `models`                     | `actions`, `controllers`                           |
| `queries`                                | `actions`, `controllers`, `workflows`, `listeners` |
| `policies`, `transformers`, `validators` | `actions`, `controllers`, `workflows`              |
| `actions`                                | `controllers`, `listeners`                         |
| `listeners`, `workflows`, `steps`        | `controllers`                                      |

Turn it on in a change of its own. When it reports something, move the coordination to the caller.

## What it does not follow

- What a barrel file exports again, `require()` and a computed `import()`.
- A dependency injected through the container.

A long-lived process, such as the ESLint server of an editor, reads the aliases of `package.json` once.
Restart it after you change them.
