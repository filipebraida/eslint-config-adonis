import assert from 'node:assert/strict'
import { test } from 'node:test'
import { resolve } from 'node:path'
import { configApp } from '@adonisjs/eslint-config'
import { ESLint } from 'eslint'
import { ui } from '../presets/ui.js'

function createESLint(options) {
  return new ESLint({ cwd: resolve('/project'), overrideConfigFile: true, overrideConfig: configApp(...ui(options)) })
}

test('custom UI files scope React hooks to module screens', async () => {
  const eslint = createESLint({ files: ['app/*/ui/**/*.{ts,tsx}'] })
  const screen = await eslint.calculateConfigForFile('app/shop/ui/pages/index.tsx')
  assert.equal(screen.rules['react-hooks/rules-of-hooks']?.[0], 2)
  for (const file of ['inertia/index.tsx', 'resources/js/index.tsx', 'app/shop/controllers/orders_controller.ts']) {
    const config = await eslint.calculateConfigForFile(file)
    assert.equal(config?.rules['react-hooks/rules-of-hooks'], undefined, file)
    assert.equal(config?.rules['shadcn/no-inline-styles'], undefined, file)
  }
})

test('registry components skip design checks but keep hooks and accessibility', async () => {
  const eslint = createESLint()
  const screen = await eslint.calculateConfigForFile('inertia/pages/index.tsx')
  const registry = await eslint.calculateConfigForFile('inertia/components/ui/button.tsx')
  assert.equal(screen.rules['shadcn/no-inline-styles'][0], 2)
  assert.equal(registry.rules['shadcn/no-inline-styles'], undefined)
  assert.equal(registry.rules['react-hooks/rules-of-hooks'][0], 2)
  assert.equal(registry.rules['jsx-a11y/alt-text'][0], 2)
})
