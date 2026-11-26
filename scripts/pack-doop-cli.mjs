import { copyFile, mkdir, rm } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { bundleCli, cliManifest } from './doop-cli-bundle.mjs'

/* Prepare an npm-compatible package in cli/dist for local use. It contains
   the same bundle the web app serves at /cli/doop.mjs. */
const root = new URL('../', import.meta.url)
const out = new URL('cli/dist/', root)
const { name, version } = await cliManifest()

await rm(out, { recursive: true, force: true })
await mkdir(out, { recursive: true })
await bundleCli(new URL('doop.mjs', out).pathname)
await copyFile(new URL('cli/package.json', root), new URL('package.json', out))
await copyFile(new URL('cli/README.md', root), new URL('README.md', out))
/* the licence text ships with the package wherever the repository carries it */
if (existsSync(new URL('LICENSE', root))) await copyFile(new URL('LICENSE', root), new URL('LICENSE', out))
console.log(`Packed ${name}@${version} in cli/dist`)
