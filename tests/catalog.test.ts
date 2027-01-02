import assert from 'node:assert/strict'
import { test } from 'node:test'
import { catalog, personal, readLink, readShelf, shareLink, shareSite, updateShelf } from '../src/catalog'
import { library } from '../src/machine'
import { illustration } from '../src/jackets'

test('unillustrated programs get neutral stationery without leaking a different medium or the key', () => {
  const blank = illustration()
  assert.deepEqual(illustration('unknown <title>'), blank)
  assert.notDeepEqual(blank, illustration('tape'))
  assert.doesNotMatch(blank[2], /unknown|<title>/)
})

const listing = {
  title: 'Lune & étoile 🌙',
  author: 'Zoë 李',
  instructions: 'Press Run.\nA ← 42.',
  source: '; Décollage 🚀\r\n  LDA N\r\n  HLT\r\nN: DEC 42\r\n',
}

function fragment(value: unknown) {
  return '#asm=1.' + Buffer.from(JSON.stringify(value)).toString('base64url')
}

test('Pages shares the live project path while local files and development use the public site', () => {
  const site = 'https://andrewkirc.github.io/3d-museum-of-computing/'
  const moved = 'https://andrewkirc.github.io/another-name/'
  assert.equal(shareSite(new URL(site + '?v=2#library')), site)
  assert.equal(shareSite(new URL(moved + 'index.html?test#asm=1.sample')), moved)
  assert.equal(shareSite(new URL('file:///C:/Museum/index.html')), site)
  assert.equal(shareSite(new URL('http://localhost:5173/')), site)
  assert.equal(shareSite(new URL('https://andrewkirc.github.io.example.org/other/')), site)
})

test('Every built-in has a unique, short link to its original listing', () => {
  assert.deepEqual(catalog.map((item) => item.id).sort(), Object.keys(library).sort())
  for (const entry of catalog) {
    const url = new URL(shareLink(entry))
    assert.equal(url.href, 'https://andrewkirc.github.io/3d-museum-of-computing/#h316/program=' + entry.id)
    assert.deepEqual(readLink(url.hash.replace('h316/', '')), entry)
    assert.equal(entry.source, library[entry.id!].source)
  }
  assert.throws(() => readLink('#program=unknown'))
  assert.equal(readLink('#other'), undefined)
})

test('Custom links preserve Unicode, source whitespace and notes in a URL-safe fragment', () => {
  const url = new URL(shareLink(personal(listing, 'Saved')))
  assert.equal(url.search, '')
  assert.match(url.hash, /^#h316\/asm=1\.[a-zA-Z0-9_-]+$/)
  assert.deepEqual(readLink(url.hash.replace('h316/', '')), personal(listing, 'Shared'))
})

test('Built-in ids and source listings share the same machine-specific prefix', () => {
  for (const id of ['pdp8e', 'altair-8800']) {
    const entry = { ...personal(listing, 'Saved'), id: 'hello' }
    assert.equal(new URL(shareLink(entry, id)).hash, '#' + id + '/program=hello')
    const hash = new URL(shareLink(personal(listing, 'Saved'), id)).hash
    assert.ok(hash.startsWith('#' + id + '/asm=1.'))
    assert.deepEqual(readLink('#' + hash.split('/')[1]), personal(listing, 'Shared'))
  }
})

test('Only plain listing fields survive import. Built-in identity and run flags are ignored', () => {
  const forged = { ...listing, id: 'chase', category: 'Demos', run: true, goal: '<b>Run</b>' }
  assert.deepEqual(readLink(fragment(forged)), personal(listing, 'Shared'))
  assert.deepEqual(readShelf({ getItem: () => JSON.stringify([forged]) }), [listing])
  for (const fields of [{ title: '  ' }, { author: 1 }, { instructions: 'x'.repeat(601) }, { source: [] }])
    assert.throws(() => readLink(fragment({ ...listing, ...fields })))
})

test('Malformed and oversized fragments fail cleanly, including invalid UTF-8', () => {
  for (const bad of ['', '2.e30', '1.=', '1.A', '1.e30'])
    assert.throws(() => readLink('#asm=' + bad), /invalid/i)
  const damaged = Buffer.from(JSON.stringify(listing))
  damaged[damaged.indexOf('Lune')] = 0xff
  assert.throws(() => readLink('#asm=1.' + damaged.toString('base64url')))
  const large = { ...listing, source: '月'.repeat(9000) }
  assert.throws(() => readLink(fragment(large)))
  assert.throws(() => shareLink(personal(large, 'Saved')), /too long/i)
})

test('The local shelf inserts newest first, replaces by title and removes only that title', () => {
  const data = new Map<string, string>()
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
  }
  assert.deepEqual(readShelf(storage), [])
  const other = { ...listing, title: 'Second' }
  const edit = { ...listing, source: 'HLT' }
  updateShelf(storage, listing.title, listing)
  updateShelf(storage, other.title, other)
  assert.deepEqual(readShelf(storage), [other, listing])
  const padded = ' ' + edit.title + ' '
  updateShelf(storage, padded, { ...edit, title: padded })
  assert.deepEqual(readShelf(storage), [edit, other])
  assert.throws(() => updateShelf(storage, edit.title, { ...edit, title: other.title }))
  assert.throws(() => updateShelf(storage, edit.title, { ...edit, source: ' ' }))
  assert.deepEqual(readShelf(storage), [edit, other])
  updateShelf(storage, edit.title)
  assert.deepEqual(readShelf(storage), [other])
})

test('Saving over an unreadable shelf never overwrites its contents', () => {
  for (const raw of ['{', '{}', '[null]', '[{"title":"Missing source"}]']) {
    let stored = raw
    const storage = { getItem: () => stored, setItem: (_key: string, value: string) => (stored = value) }
    assert.throws(() => updateShelf(storage, listing.title, listing))
    assert.equal(stored, raw)
  }
})
