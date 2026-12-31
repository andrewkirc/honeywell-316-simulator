import assert from 'node:assert/strict'
import { test } from 'node:test'
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { buildRegistry } from '../src/exhibits-registry'
import { galleryData } from '../scripts/machines'

const base = Object.freeze({
  version: 1, name: 'Teaching 4', summary: 'Count to fifteen.', author: 'Learner', license: 'MIT',
})
const path = (id: string, file = 'machine.json') => '../machines/' + id + '/' + file
const manifest = { [path('teaching-4')]: base }

test('scaffolding, one-folder discovery and safe offline embedding', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'core-memory-'))
  t.after(() => rmSync(cwd, { force: true, recursive: true }))
  const root = join(cwd, 'machines')
  mkdirSync(root)
  const scaffold = (id: string) =>
    execFileSync(process.execPath, ['--import', import.meta.resolve('tsx'), resolve('scripts/new-machine.ts'), id],
      { cwd, stdio: 'pipe' })
  scaffold('h316')
  scaffold('demo')
  const file = join(root, 'demo', 'machine.json')
  const name = 'Test </script> <b>Ω</b>'
  writeFileSync(file, JSON.stringify({ ...base, name }))
  assert.throws(() => scaffold('demo'))
  assert.equal(JSON.parse(readFileSync(file, 'utf8')).name, name)
  assert.throws(() => scaffold('../invalid'))
  cpSync('examples/teaching-4', join(root, 'teaching-4'), { recursive: true })
  const embedded = galleryData(root)
  assert.equal(embedded.includes('<'), false)
  const records = JSON.parse(embedded)
  assert.equal(records.length, 3)
  assert.equal(records[0].name, name)
  assert.deepEqual(records[2].tools, ['programs'])
  assert.match(records[2].html, /<script id="cpu">/)
  assert.match(records[2].poster, /^data:image\/svg\+xml;base64,/)
})

test('machines need no common architecture, host, artwork or simulator', () => {
  assert.deepEqual(buildRegistry({}, {}, {}), [])
  assert.deepEqual(buildRegistry(manifest, {}, {}), [{ id: 'teaching-4', ...base }])
  const m = { ...base, name: '  T  ', bits: 36, memory: ' 2K words ', intro: ' Try it. ', color: 'green',
    source: 'https://example.org' }
  const html = ' \n<!doctype html><title>T</title>\n'
  const [entry] = buildRegistry({ [path('t')]: m }, {}, { [path('t', 'index.html')]: html })
  assert.deepEqual(entry, {
    ...m, id: 't', name: 'T', memory: '2K words', intro: 'Try it.', source: 'https://example.org/', html,
  })
  assert.equal(m.name, '  T  ')
})

test('each runnable computer offers only its own program or tape views', () => {
  const entries = {
    [path('h316')]: { ...base, tools: ['programs', 'tapes'] },
    [path('demo')]: { ...base, tools: ['programs'] },
    [path('museum')]: base,
  }
  const list = buildRegistry(entries, {}, { [path('demo', 'index.html')]: '<p>Demo</p>' })
  assert.deepEqual(list.map((e) => e.tools), [['programs'], ['programs', 'tapes'], undefined])
  assert.throws(() => buildRegistry(entries, {}, {}), /index.html/)
  for (const tools of [['programs', 'programs'], ['unknown'], 'tapes', null])
    assert.throws(() => buildRegistry({ [path('h316')]: { ...base, tools } }, {}, {}), /tools/)
})

test('chronological order with ID tiebreaks and undated exhibits last', () => {
  const list = buildRegistry({
    [path('z')]: { ...base, year: null },
    [path('b')]: { ...base, year: 1970 },
    [path('h316')]: { ...base, year: 1969 },
    [path('a')]: { ...base, year: 1970 },
    ...manifest,
  }, {}, { [path('a', 'index.html')]: '   ' })
  assert.deepEqual(list.map(m => m.id), ['h316', 'a', 'b', 'teaching-4', 'z'])
  assert.ok(list.every(m => m.html === undefined))
  assert.equal(list.at(-1)?.year, undefined)
})

test('rejects invalid folders, metadata, and manifest overrides', () => {
  for (const id of ['9', 'A', 'bad-', 'a--b', 'a_b', 'com1', 'nul', '../escape', 'x'.repeat(49)])
    assert.throws(() => buildRegistry({ [path(id)]: base }, {}, {}))
  for (const bad of [null, [], 1, { version: 1 }])
    assert.throws(() => buildRegistry({ [path('t')]: bad }, {}, {}))
  for (const patch of [
    { version: 2 }, { year: 0 }, { year: 10000 }, { bits: 0 }, { bits: 2.5 }, { bits: '4' },
    { name: ' ' }, { name: 'a'.repeat(57) }, { summary: 'a'.repeat(241) }, { author: null },
    { license: '' }, { intro: 'a'.repeat(121) }, { memory: 'a'.repeat(31) }, { color: 'red' },
    { id: 'h316' }, { html: '<script></script>' }, { poster: 'https://example.org/image.png' },
  ]) assert.throws(() => buildRegistry({ [path('t')]: { ...base, ...patch } }, {}, {}))
})

test('only HTTPS sources without credentials and local poster assets', () => {
  for (const source of ['javascript:alert(1)', '//example.org', 'https://user:pw@example.org',
    'http://example.org', 'https://[', 'https://example.org/' + 'x'.repeat(512)])
    assert.throws(() => buildRegistry({ [path('t')]: { ...base, source } }, {}, {}), /source/)
  for (const url of ['javascript:alert(1)', 'data:text/html,x', '//example.org', ''])
    assert.throws(() => buildRegistry(manifest, { [path('teaching-4', 'poster.svg')]: url }, {}))
})

test('choose one optional poster per machine and reserve the host console', () => {
  for (const ext of ['png', 'webp', 'jpg', 'svg']) {
    const poster = '/machines/teaching-4/poster.' + ext
    assert.equal(buildRegistry(manifest, { ['..' + poster]: poster }, {})[0].poster, poster)
  }
  const art = { [path('teaching-4', 'poster.png')]: 'data:image/png;base64,AA==' }
  assert.throws(() => buildRegistry(manifest, { ...art, [path('teaching-4', 'poster.svg')]: '/a' }, {}), /one poster/)
  assert.throws(() => buildRegistry({}, art, {}), /machine.json/)
  assert.throws(() => buildRegistry({}, {}, { [path('x', 'index.html')]: 'test' }), /machine.json/)
  assert.throws(() => buildRegistry({ [path('h316')]: base }, {}, { [path('h316', 'index.html')]: '' }), /built-in/)
})
