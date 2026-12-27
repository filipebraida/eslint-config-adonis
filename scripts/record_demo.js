// Lints the two versions of the code of the home page (docs/index.md) with the
// preset and keeps what ESLint said, for the demo of the site.
import { readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { configApp } from '@adonisjs/eslint-config'
import { ESLint } from 'eslint'
import { adonis } from '../presets/adonis.js'

const ROOT = join(import.meta.dirname, '..')

/** The file, and the reports of its first version. The second one must have none. */
export async function record() {
  const page = readFileSync(join(ROOT, 'docs', 'index.md'), 'utf8').replace(/\r\n/g, '\n')
  const versions = [...page.matchAll(/```ts\n(\/\/ (\S+)\n[\s\S]*?)```/g)]
  if (versions.length !== 2) throw new Error('docs/index.md needs two versions of the code')
  const cwd = resolve('/project')
  const eslint = new ESLint({ cwd, overrideConfigFile: true, overrideConfig: configApp(...adonis()) })
  const lint = async ([, code, file]) => {
    const [result] = await eslint.lintText(code, { filePath: join(cwd, file) })
    const meta = eslint.getRulesMetaForResults([result])
    return result.messages
      .filter(({ ruleId }) => ruleId?.startsWith('adonis/'))
      .map(({ line, ruleId, message }) => {
        // The first sentence is the problem, and the rest is what to do.
        const [, problem, advice] = /^(.+?\.) (?=[A-Z])([\s\S]+)$/.exec(message.replace(/`/g, ''))
        const page = meta[ruleId].docs.url.split('/eslint-config-adonis')[1]
        return { line, rule: ruleId.slice(7), page, problem, advice }
      })
  }
  const [before, after] = await Promise.all(versions.map(lint))
  if (!before.length || after.length) throw new Error('The first version must have errors, and the second none')
  return { file: versions[0][2], before }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(join(ROOT, 'site', 'demo', 'record.json'), JSON.stringify(await record(), null, 2) + '\n')
}
