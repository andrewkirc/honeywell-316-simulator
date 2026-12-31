import { catalog, type Entry, type Listing } from '../machines/h316/programs/catalog'
export { catalog, type Entry, type Listing } from '../machines/h316/programs/catalog'

export function personal(listing: Listing, category: 'Saved' | 'Shared'): Entry {
  return {
    ...listing,
    category,
    goal: category === 'Saved' ? 'Saved in this browser' : 'Shared assembly listing',
  }
}

const storageKey = 'h316.library.v1'
const maxSource = 1024 * 1024
const maxLinkBytes = 24 * 1024
const maxEncoded = 4 * Math.ceil(maxLinkBytes / 3)

// Offline and development builds share a public address. On Pages, follow
// the project directory and omit index.html, query parameters and fragments.
export function shareSite(page: Pick<Location, 'origin' | 'pathname'> | undefined = globalThis.location) {
  if (page?.origin === 'https://andrewkirc.github.io' && /^\/[\w.-]+\/(?:index\.html)?$/.test(page.pathname))
    return page.origin + page.pathname.replace(/index\.html$/, '')
  return 'https://andrewkirc.github.io/honeywell-316-simulator/'
}

// Only copy the four text fields. Imported data cannot select a built-in
// program, supply markup or request execution.
function validate(value: unknown): Listing {
  if (!value || typeof value !== 'object') throw Error('Invalid program record.')
  const { title, author, instructions, source } = value as Listing
  if (
    typeof title !== 'string' ||
    !title.trim() ||
    title.length > 64 ||
    typeof author !== 'string' ||
    author.length > 64 ||
    typeof instructions !== 'string' ||
    instructions.length > 600 ||
    typeof source !== 'string' ||
    !source.trim() ||
    source.length > maxSource
  )
    throw Error('Check the program title, notes and source (up to 1 MB).')
  return { title: title.trim(), author: author.trim(), instructions: instructions.trim(), source }
}

export function readShelf(storage: Pick<Storage, 'getItem'>, key = storageKey): Listing[] {
  const items: unknown = JSON.parse(storage.getItem(key) ?? '[]')
  if (!Array.isArray(items)) throw Error('Cannot read the saved programs.')
  return items.map(validate)
}

export function updateShelf(storage: Pick<Storage, 'getItem' | 'setItem'>, title: string, next?: Listing, key = storageKey) {
  const items = readShelf(storage, key).filter((item) => item.title !== title.trim())
  if (next) {
    const checked = validate(next)
    if (items.some((item) => item.title === checked.title)) throw Error('Choose another program title.')
    items.unshift(checked)
  }
  storage.setItem(key, JSON.stringify(items))
  return items
}

export function shareLink(entry: Entry) {
  const site = shareSite()
  if (entry.id) return site + '#program=' + entry.id
  return site + '#' + shareSource(entry)
}

export function shareSource(entry: Listing) {
  const data = new TextEncoder().encode(JSON.stringify(validate(entry)))
  if (data.length > maxLinkBytes)
    throw Error('This program is too long for a link. Share the .asm or .tap file instead.')
  const payload = btoa(String.fromCharCode(...data))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '')
  return 'asm=1.' + payload
}

export function readLink(hash: string): Entry | undefined {
  if (hash.startsWith('#program=')) {
    const entry = catalog.find((item) => item.id === hash.slice(9))
    if (!entry) throw Error('This link refers to an unknown program.')
    return entry
  }
  if (!hash.startsWith('#asm=')) return
  try {
    if (hash.length > maxEncoded + 7 || !/^#asm=1\.[A-Za-z0-9_-]+$/.test(hash)) throw Error()
    const raw = atob(hash.slice(7).replaceAll('-', '+').replaceAll('_', '/'))
    const text = new TextDecoder('utf-8', { fatal: true }).decode(
      Uint8Array.from(raw, (ch) => ch.charCodeAt(0)),
    )
    return personal(validate(JSON.parse(text)), 'Shared')
  } catch {
    throw Error('This program link is incomplete or invalid. Ask for the full link or the .asm file.')
  }
}
