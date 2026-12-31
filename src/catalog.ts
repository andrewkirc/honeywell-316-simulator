import { library, teletypePrograms, type BuiltIn } from './machine'

export type Listing = {
  title: string
  source: string
  author: string
  instructions: string
}

export type Entry = Listing & {
  id?: BuiltIn
  category: 'Games' | 'Demos' | 'Saved' | 'Shared'
  goal: string
}

const guide = {
  chase: {
    goal: 'Follow a rotating pattern across the sixteen lamps.',
    instructions:
      'Press Run. Toggle sense switch 1 to reverse the rotation. Pause and Step to follow the shifts in register A.',
  },
  fibonacci: {
    goal: 'Build a sequence one addition at a time.',
    instructions:
      'Press Run for each term. Watch register A or read the printed numbers. The program starts over before a signed overflow.',
  },
  game: {
    goal: 'Find the hidden number from 1 to 63 in six guesses or fewer.',
    instructions:
      'Enter a decimal guess, or set register A with the switches. Press Guess. Use the higher or lower hint to cut the remaining range in half.',
  },
  kitchen: {
    goal: 'Plan four courses with a single 16-bit word.',
    instructions:
      'Choose an entrée, press Run, then open View menu & recipe. Each group of four lamps identifies one course in the cookbook.',
  },
  tty: {
    goal: 'Print a greeting from core memory.',
    instructions:
      'Set the ASR-33 to Line and press Run. In Editor, change the message in the TEXT instruction, then assemble and run your own greeting.',
  },
  echo: {
    goal: 'Send a line through device 04 and back to paper.',
    instructions:
      'Set the ASR-33 to Line and press Run. Use the teletype keys or your keyboard, then press Return to finish the line.',
  },
  ...teletypePrograms,
}

const order: BuiltIn[] = [
  'lunar',
  'sonar',
  'lab',
  'game',
  'primes',
  'chase',
  'fibonacci',
  'tty',
  'echo',
  'kitchen',
]
export const catalog: Entry[] = order.map((id) => ({
  id,
  title: library[id].title,
  source: library[id].source,
  goal: guide[id].goal,
  instructions: guide[id].instructions,
  category: ['lunar', 'sonar', 'lab', 'game'].includes(id) ? 'Games' : 'Demos',
  author: 'Honeywell 316 Simulator project',
}))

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
const site = 'https://andrewkirc.github.io/honeywell-316-simulator/'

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

export function readShelf(storage: Pick<Storage, 'getItem'>): Listing[] {
  const items: unknown = JSON.parse(storage.getItem(storageKey) ?? '[]')
  if (!Array.isArray(items)) throw Error('Cannot read the saved programs.')
  return items.map(validate)
}

export function updateShelf(storage: Pick<Storage, 'getItem' | 'setItem'>, title: string, next?: Listing) {
  const items = readShelf(storage).filter((item) => item.title !== title.trim())
  if (next) {
    const checked = validate(next)
    if (items.some((item) => item.title === checked.title)) throw Error('Choose another program title.')
    items.unshift(checked)
  }
  storage.setItem(storageKey, JSON.stringify(items))
  return items
}

export function shareLink(entry: Entry) {
  if (entry.id) return site + '#program=' + entry.id
  const data = new TextEncoder().encode(JSON.stringify(validate(entry)))
  if (data.length > maxLinkBytes)
    throw Error('This program is too long for a link. Share the .asm or .tap file instead.')
  const payload = btoa(String.fromCharCode(...data))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '')
  return site + '#asm=1.' + payload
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
