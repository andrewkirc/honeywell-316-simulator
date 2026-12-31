import { lstatSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { buildRegistry } from '../src/exhibits-registry'

const formats = { png: 'png', jpg: 'jpeg', svg: 'svg+xml', webp: 'webp' }

// Read only the agreed entry points. No contributor JS runs during the build.
export function galleryData(root = 'machines') {
  const manifests: Record<string, unknown> = {}
  const posters: Record<string, string> = {}
  const consoles: Record<string, string> = {}
  for (const folder of readdirSync(root, { withFileTypes: true })) {
    if (folder.name.startsWith('.') || folder.isFile()) continue
    const dir = join(root, folder.name)
    if (!folder.isDirectory()) throw Error('Expected a machine folder: ' + dir)
    const files = readdirSync(dir)
    const prefix = '../machines/' + folder.name + '/'
    const read = (file: string) => {
      const path = join(dir, file)
      if (!lstatSync(path).isFile()) throw Error('Expected a regular file: ' + path)
      return readFileSync(path)
    }
    try {
      manifests[prefix + 'machine.json'] = JSON.parse(read('machine.json').toString().replace(/^\uFEFF/, ''))
    } catch (error) {
      throw Error(dir + '/machine.json: ' + String(error))
    }
    for (const [ext, mime] of Object.entries(formats)) {
      const file = 'poster.' + ext
      if (files.includes(file)) {
        const bytes = read(file)
        if (!bytes.length || bytes.length > 1024 * 1024) throw Error(dir + ': use a poster of 1 byte to 1 MiB.')
        posters[prefix + file] = 'data:image/' + mime + ';base64,' + bytes.toString('base64')
      }
    }
    if (files.includes('index.html')) consoles[prefix + 'index.html'] = read('index.html').toString()
  }
  const entries = buildRegistry(manifests, posters, consoles)
  if (!entries.some((m) => m.id === 'h316')) throw Error('Missing machines/h316/machine.json')
  // Keep embedded HTML and arbitrary display text inert inside the JSON script element.
  return JSON.stringify(entries).replaceAll('<', '\\u003c')
}
