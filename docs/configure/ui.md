---
title: The ui() preset
description: React, hooks, accessibility and the design system for the screens, and what each component lets a screen change.
---

# The ui() preset

`ui()` checks the screens with rules that already exist, set to work together:

- the React preset of AdonisJS, with `react-hooks` 7;
- `@eslint-react`, in `strict-typescript`;
- `jsx-a11y`, recommended;
- `@shadcn/lint`, for the design system: raw colors, arbitrary values, inline styles, classes Tailwind does not
  know, and components restyled by a screen.

| Option      | Default                        | What it is                                                              |
| ----------- | ------------------------------ | ----------------------------------------------------------------------- |
| `files`     | `['inertia/**/*.{ts,tsx}']`    | The screens to check                                                    |
| `registry`  | `['inertia/components/ui/**']` | Your design system. It defines the styles, so the rules on them skip it |
| `ui`        | `'~/components/ui'`            | The alias screens import those components from                          |
| `note`      | none                           | Text added to every design system error, such as where your tokens live |
| `contracts` | `CONTRACTS`                    | What each component lets a screen decide                                |

## What a screen may change

By default a screen gives a component its place in the layout and nothing else. `CONTRACTS` opens some exceptions:
the spacing and the typography of a card or a table cell, the shape of a skeleton. Add yours:

```js
// eslint.config.js
import { CONTRACTS, ui } from '@filipebraida/eslint-config-adonis'

ui({ contracts: [...CONTRACTS, { pattern: '^Avatar$', allow: ['layout', 'shape'] }] })
```

For any other look, add a variant to the component.

## Text that nobody translated

The preset does not look for text written in the page. If every screen of your app is translated, a rule of
`eslint-plugin-react`, already loaded by `ui()`, does it:

```js
// eslint.config.js
{
  files: ['inertia/**/*.tsx'],
  rules: { 'react/jsx-no-literals': ['error', { allowedStrings: ['·', '/', '%'] }] },
}
```

## The same error twice

`react-hooks` and `@eslint-react` both have a rule for some problems, such as `purity` and `set-state-in-effect`.
Each finds cases the other misses, so both stay on, and one error may appear twice.
