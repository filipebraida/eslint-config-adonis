import { defineConfig, type DefaultTheme } from 'vitepress'

import { fromSite } from './plugins/imports'
import { outsideLinks } from './plugins/links'
import { writeLlms } from './plugins/llms'
import { slug } from './plugins/slug'
import { codeTheme } from './theme/code'

const REPO = 'filipebraida/eslint-config-adonis'
const BASE = '/eslint-config-adonis/'
const SITE = `https://filipe.braida.com.br${BASE}`

type Link = [text: string, page: string]

const group = (text: string, links: Link[]): DefaultTheme.SidebarItem => ({
  text,
  items: links.map(([label, link]) => ({ text: label, link })),
})

export default defineConfig({
  srcDir: '../docs',
  base: BASE,
  cleanUrls: true,
  lang: 'en',
  title: 'eslint-config-adonis',
  description:
    'ESLint for AdonisJS 7 apps with Inertia and React. It checks the architecture, and every message says where the code goes.',
  sitemap: { hostname: SITE },
  transformHead: ({ page }) =>
    page === 'index.md' || page === '404.md'
      ? []
      : [['link', { rel: 'alternate', type: 'text/markdown', href: SITE + page }]],
  buildEnd: (config) =>
    writeLlms(config, {
      repo: REPO,
      notes: [
        'The npm package is @filipebraida/eslint-config-adonis, for AdonisJS 7 with ESLint 10.',
        'Start with Where code goes: the architecture the rules check, in one table.',
        'An error named adonis/<rule> has an example in the pages under Rules. All rules lists them.',
        'From version 0.10.0 on, the npm package ships these pages and a skill: node_modules/@filipebraida/eslint-config-adonis/skills/eslint-config-adonis/SKILL.md',
      ].join('\n'),
    }),
  markdown: {
    theme: codeTheme,
    anchor: { slugify: slug },
    config: (md) => {
      outsideLinks(md, REPO)
    },
  },
  vite: {
    plugins: [fromSite()],
  },
  themeConfig: {
    search: { provider: 'local' },
    outline: { level: [2, 3], label: 'On this page' },
    editLink: {
      pattern: `https://github.com/${REPO}/edit/main/docs/:path`,
      text: 'Edit on GitHub',
    },
    footer: {
      message: 'MIT license',
      copyright: 'For AdonisJS 7 with ESLint 10',
    },
    nav: [
      { text: 'Docs', link: '/start/getting-started', activeMatch: '^/(start|configure|operate)/' },
      { text: 'Architecture', link: '/architecture/where-code-goes', activeMatch: '^/architecture/' },
      { text: 'Rules', link: '/rules/all', activeMatch: '^/rules/' },
      { text: 'Changelog', link: '/changelog' },
      { text: 'GitHub', link: `https://github.com/${REPO}`, noIcon: true },
    ],
    sidebar: [
      group('Start', [
        ['Getting started', '/start/getting-started'],
        ['In an existing app', '/start/existing-app'],
        ['For coding agents', '/start/coding-agents'],
      ]),
      group('Architecture', [
        ['Where code goes', '/architecture/where-code-goes'],
        ['Why this shape', '/architecture/why-this-shape'],
        ['Actions, queries, services', '/architecture/actions-queries-services'],
        ['Transactions and effects', '/architecture/transactions-and-effects'],
        ['Dispatch or event', '/architecture/dispatch-or-event'],
        ['Controllers and routes', '/architecture/controllers-and-routes'],
        ['Modules and boundaries', '/architecture/modules-and-boundaries'],
        ['Screens', '/architecture/screens'],
        ['Tests', '/architecture/tests'],
      ]),
      group('Configure', [
        ['Options', '/configure/options'],
        ['Module boundaries', '/configure/boundaries'],
        ['Audited models', '/configure/audited-writes'],
        ['The ui() preset', '/configure/ui'],
        ['Exceptions', '/configure/exceptions'],
      ]),
      group('Operate', [
        ['Troubleshooting', '/operate/troubleshooting'],
        ['Changelog', '/changelog'],
      ]),
      group('Rules', [
        ['All rules', '/rules/all'],
        ['Structure', '/rules/structure'],
        ['Actions', '/rules/actions'],
        ['Queries', '/rules/queries'],
        ['Controllers and policies', '/rules/controllers'],
        ['Input and output', '/rules/http'],
        ['Routes', '/rules/routes'],
        ['Database', '/rules/database'],
        ['Events and jobs', '/rules/events'],
        ['Comments', '/rules/comments'],
        ['Test rules', '/rules/tests'],
        ['Screen rules', '/rules/ui'],
        ['Size and depth', '/rules/size'],
      ]),
    ],
  },
})
