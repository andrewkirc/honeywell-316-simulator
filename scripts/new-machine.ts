import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { buildRegistry } from '../src/exhibits-registry'

const id = process.argv[2]
try {
  const starter = process.argv.length === 4 && process.argv[3] === '--console'
  if (!id || (!starter && process.argv.length !== 3))
    throw Error('Usage: npm run new:machine -- my-computer [--console]')
  const manifest = {
    version: 1,
    name: id.replaceAll('-', ' ').toUpperCase(),
    summary: 'Describe the computer and an experiment visitors can try.',
    author: 'Your name',
    license: 'Specify redistribution terms before contributing',
    ...(starter ? { summary: 'A four-bit starter console. Press Step to light the first lamp.',
      bits: 4, tools: ['programs'], license: 'MIT', author: '3D Museum of Computing project' } : {}),
  }
  const template = (file: string) => readFileSync(new URL('../examples/teaching-4/' + file, import.meta.url), 'utf8')
  const html = starter ? template('index.html').replaceAll('Teaching 4', manifest.name)
    .replace('Teaching <span>4</span>', manifest.name) : ''
  buildRegistry({ ['../machines/' + id + '/machine.json']: manifest }, {},
    starter ? { ['../machines/' + id + '/index.html']: html } : {})
  const dir = join('machines', id)
  mkdirSync(dir)
  writeFileSync(join(dir, 'machine.json'), JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx' })
  if (starter) {
    writeFileSync(join(dir, 'index.html'), html, { flag: 'wx' })
    writeFileSync(join(dir, 'test.mjs'), template('test.mjs'), { flag: 'wx' })
    console.log('Replace the sample four-bit CPU and update its tests. Run node --test ' + dir + '/test.mjs')
  }
  console.log('Edit ' + dir + '/machine.json, then run npm run dev and visit /#gallery.')
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
}
