import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { buildRegistry } from '../src/exhibits-registry'

const id = process.argv[2]
try {
  if (!id || process.argv.length !== 3) throw Error('Usage: npm run new:machine -- my-computer')
  const manifest = {
    version: 1,
    name: id.replaceAll('-', ' ').toUpperCase(),
    summary: 'Describe the computer and an experiment visitors can try.',
    author: 'Your name',
    license: 'Specify redistribution terms before contributing',
  }
  buildRegistry({ ['../machines/' + id + '/machine.json']: manifest }, {}, {})
  const dir = join('machines', id)
  mkdirSync(dir)
  writeFileSync(join(dir, 'machine.json'), JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx' })
  console.log('Edit ' + dir + '/machine.json, then run npm run dev and visit /#gallery.')
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
}
