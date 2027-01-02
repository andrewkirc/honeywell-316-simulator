import { catalog, type Entry } from '../machines/h316/programs/catalog'
export { catalog, type Entry } from '../machines/h316/programs/catalog'

export type Listing = {
  title: string
  source: string
  author: string
  instructions: string
}

// Only trusted, bundled programs may choose artwork. A medium describes
// the illustrated package, independently of the computer's tape encoding.
export type Medium = 'paper' | 'reel' | 'dectape' | 'floppy' | 'diskette' | 'cassette' | 'magazine' | 'listing'
export type LibraryEntry<Id extends string = string> = Listing & {
  id?: Id
  category: 'Games' | 'Demos' | 'Saved' | 'Shared'
  goal: string
  medium?: Medium
  art?: string
}

export function personal(listing: Listing, category: 'Saved' | 'Shared'): LibraryEntry<never> {
  return {
    title: listing.title,
    author: listing.author,
    source: listing.source,
    instructions: listing.instructions,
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
export function validateListing(value: unknown): Listing {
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
  return items.map(validateListing)
}

export function updateShelf(storage: Pick<Storage, 'getItem' | 'setItem'>, title: string, next?: Listing, key = storageKey) {
  const items = readShelf(storage, key).filter((item) => item.title !== title.trim())
  if (next) {
    const checked = validateListing(next)
    if (items.some((item) => item.title === checked.title)) throw Error('Choose another program title.')
    items.unshift(checked)
  }
  storage.setItem(key, JSON.stringify(items))
  return items
}

export function shareLink(entry: LibraryEntry, machine = 'h316') {
  const prefix = machine === 'h316' ? '#' : '#' + machine + '/'
  return shareSite() + prefix + (entry.id ? 'program=' + entry.id : shareSource(entry))
}

export function shareSource(entry: Listing) {
  const data = new TextEncoder().encode(JSON.stringify(validateListing(entry)))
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
    return personal(validateListing(JSON.parse(text)), 'Shared')
  } catch {
    throw Error('This program link is incomplete or invalid. Ask for the full link or the .asm file.')
  }
}
