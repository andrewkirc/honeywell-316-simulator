import assert from 'node:assert/strict'
import { test } from 'node:test'
import { indexCollection } from '../src/collection'
import type { Exhibit } from '../src/exhibits-registry'

function machine(id: string, name: string, extra: Partial<Exhibit> = {}): Exhibit {
  return { id, name, version: 1, author: 'Contributor', license: 'MIT', summary: '', ...extra }
}
const source = { label: 'Manual', url: 'https://example.org/offsite' }
const entries = Object.freeze([
  machine('display', 'École 12', { collection: 'Teaching', html: '<p>privatetext</p>', poster: '/picture.png' }),
  machine('pet-2001', 'Commodore PET 2001', {
    year: 1977, collection: 'Personal', bits: 8, memory: '4 KB', keywords: 'MOS 6502',
    summary: 'An integrated keyboard and screen.', intro: 'A built-in cassette recorder.',
  }),
  machine('apple-ii', 'Apple II', { year: 1977, collection: 'Personal', bits: 8, keywords: 'Apple 2 6502' }),
  machine('pdp8e', 'DEC PDP-8/E', {
    year: 1970, collection: 'Minicomputers', bits: 12, memory: '4K words',
    history: [{ title: 'ASR-33 Teletype', text: 'The printer was still in use in 1977.', view: 'cable', sources: [source] }],
  }),
  machine('osborne-1', 'Osborne 1', { year: 1981, collection: 'Portable', memory: '64 KB', keywords: 'Z80 CP/M' }),
  machine('demo', 'École 2', { summary: 'Display hexadecimal values on an Intel 8080.' }),
])
const index = indexCollection(entries)
const ids = (...args: Parameters<typeof index.search>) => index.search(...args).matches.map(e => e.id)

test('chronological by default with ID ties and undated exhibits last, natural A–Z on demand', () => {
  assert.deepEqual(ids(''), ['pdp8e', 'apple-ii', 'pet-2001', 'osborne-1', 'demo', 'display'])
  assert.deepEqual(ids('  ', '', 'name'), ['apple-ii', 'pet-2001', 'pdp8e', 'demo', 'display', 'osborne-1'])
  assert.equal(entries[0].id, 'display')
  assert.equal(index.search('1977').matches[0], entries[2])
})

test('one case-insensitive search across identifiers, aliases, CPU, hardware and history', () => {
  for (const query of ['PDP‑8/e', 'pdp8e', 'DEC', 'DEC   pdp  8', 'asr33', 'PRINTER 12-bit', '4K words'])
    assert.deepEqual(ids(query), ['pdp8e'], query)
  for (const query of ['pet2001', '2001', 'MOS 6502', 'mos6502', 'keyboard 8 bit', 'CASSETTE 1977', '4kb', '4 KB'])
    assert.deepEqual(ids(query), ['pet-2001'], query)
  assert.deepEqual(ids('Apple 2'), ['apple-ii'])
  assert.deepEqual(ids('apple2'), ['apple-ii'])
  assert.deepEqual(ids('Intel8080'), ['demo'])
  assert.deepEqual(ids('cable'), ['pdp8e'])
  assert.deepEqual(ids(' Z-80  cp/m '), ['osborne-1'])
  assert.deepEqual(ids('ecole', '', 'name'), ['demo', 'display'])
  assert.deepEqual(ids('1977'), ['apple-ii', 'pet-2001'])
  assert.deepEqual(ids('printer 1977'), [])
  assert.deepEqual(ids('printer cassette'), [])
})

test('categories come from contributors and counts include other categories for the same query', () => {
  assert.deepEqual(index.categories, ['Minicomputers', 'Personal', 'Portable', 'Other', 'Teaching'])
  const { matches, counts } = index.search('6502', 'Portable')
  assert.equal(matches.length, 0)
  assert.equal(counts.get('Personal'), 2)
  assert.equal(counts.get(''), 2)
  assert.deepEqual(ids('ecole', 'Teaching'), ['display'])
  assert.deepEqual(ids('', 'Other'), ['demo'])
  assert.deepEqual(ids('', 'Personal', 'name'), ['apple-ii', 'pet-2001'])
  assert.equal(indexCollection([]).search('').matches.length, 0)
})

test('guest markup, poster paths and external URLs stay out of the index', () => {
  for (const term of ['privatetext', 'picture', 'offsite', 'undefined'])
    assert.deepEqual(ids(term), [], term)
})
