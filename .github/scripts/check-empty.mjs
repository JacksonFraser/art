// Stop before the first deploy if the Convex project already holds something.
// Logs are public, so this prints counts and never what it found.
import { spawnSync } from 'node:child_process'

const key = process.env.CONVEX_DEPLOY_KEY ?? ''
if (!key) stop('CONVEX_DEPLOY_KEY is missing or empty.')
const kind = key.includes('|') ? key.split('|')[0].split(':')[0] : ''
console.log(
  `Key type: ${['prod', 'dev', 'preview', 'project'].includes(kind) ? kind : 'not recognised'}`,
)
if (kind !== 'prod') stop('This needs a production deploy key.')

const tables = convex('data').stdout.split('\n').filter((line) => line.trim())
const spec = JSON.parse(convex('function-spec').stdout)
console.log(`Tables: ${tables.length}. Functions: ${spec.functions.length}.`)
if (tables.length || spec.functions.length) stop('The project isn’t empty.')

function convex(...args) {
  const result = spawnSync('npx', ['convex', ...args], { encoding: 'utf8' })
  if (result.status !== 0) {
    const reason = key
      .split('|')
      .filter((part) => part.length > 3)
      .reduce((text, part) => text.replaceAll(part, '***'), result.stderr)
    console.log(reason.split('\n').slice(0, 8).join('\n'))
    stop(`Convex refused to answer “${args.join(' ')}”.`)
  }
  return result
}

function stop(reason) {
  console.log(`::error::${reason}`)
  process.exit(1)
}
