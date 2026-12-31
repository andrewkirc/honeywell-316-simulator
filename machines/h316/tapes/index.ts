import { checkSize, type Reel, type Destination } from '../../../src/paper-tape'
import { library, type BuiltIn } from '../programs'

export const routes: Record<Destination, [string, string]> = {
  load: [
    'Load program',
    'Read the source, assemble it and replace the program in core. Press Run in Console to start.',
  ],
  list: ['Print listing', 'Copy the tape to the paper roll. Use Read paper to see the complete listing.'],
  input: [
    'Send to computer',
    'Feed seven-bit characters to the running program. Try Teletype echo with the Line test tape.',
  ],
  raw: [
    'Send raw bytes',
    'Feed all eight channels to device 04. Run a program that reads with INA 4 or INA 1004.',
  ],
  boot: [
    'Boot from tape',
    'Replace core with the key-in loader and run from 0001. The 316 demo leaves 316 in A (octal 000474).',
  ],
}

// BX48 §VI. Each source record starts with LF and ends with CR, X-OFF,
// RUBOUT. The eighth channel is marked even on the control characters.
// Leave one inch of blank, sprocketed paper at both ends.
export function sourceFrames(source: string) {
  const leader = Array<number>(10).fill(0)
  const frames = leader.slice()
  // The bundled Kitchen listing has accented names in comments.
  const ascii = source.replace(/"(?:\\.|[^"\\])*"|;[^\n]*/g, (part) =>
    part.startsWith(';') ? part.normalize('NFD').replace(/\p{M}/gu, '') : part,
  )
  if (/[^\t\n\r -~]/.test(ascii)) throw Error('Use ASCII characters for paper tape.')
  if (!ascii.trim()) throw Error('Enter some assembly source first.')
  for (const line of ascii.split(/\r\n?|\n/)) {
    checkSize(frames.length + line.length + 4 + leader.length)
    frames.push(0o212)
    for (const c of line) frames.push(c.charCodeAt(0) | 128)
    frames.push(0o215, 0o223, 0o377)
  }
  return frames.concat(leader)
}

export function tapeSource(bytes: number[]) {
  // Plain ASCII listings and marked records from the ASR are both useful.
  const decoded = bytes.map((b) => String.fromCharCode(b & 127)).join('')
  let end = decoded.length
  while (end && decoded[end - 1] === '\0') end--
  const src = decoded.slice(0, end).replace(/^\0+/, '')
  if (src.startsWith('\n') && src.includes('\r\x13\x7f')) {
    if (!src.endsWith('\r\x13\x7f')) throw Error('Incomplete source record at the end of the tape.')
    const listing = src.slice(1, -3).split('\r\x13\x7f\n').join('\n')
    if (/[^\t\n -~]/.test(listing)) throw Error('Damaged source record. Check the tape.')
    return listing
  }
  if (/[^\t\n\r -~]/.test(src)) throw Error('Expected an ASCII listing. Try reading raw frames instead.')
  return src.replace(/\r\n?/g, '\n')
}

// ASR column of BX47 fig. 2-15. The first word read into 0020 supplies
// the loop-back jump. A zero word falls through to 0021 via SZE.
export const keyInLoader = `; ASR key-in loader
        ORG 1
START:  STA 57
        OCP 4
FIRST:  INA 1004
        JMP FIRST
        SNZ
        JMP FIRST
        STA 0
HIGH:   INA 1004
        JMP HIGH
        LGL 8
LOW:    INA 4
        JMP LOW
        STA* 0
        IRS 0
        SZE
        END START`

export function bootstrapDemo(): Reel {
  // JMP 10 / LDA 23 / JMP 24 / decimal 316 / HLT
  const words = [0o2010, 0o4023, 0o2024, 316, 0]
  return {
    name: 'Key-in loader · 316',
    bytes: [0, 0, 0, 0, 0o20, ...words.flatMap((word) => [word >> 8, word & 255])],
    destination: 'boot',
  }
}

// This first-stage routine loops via JMP 10 at 0020 until it stores a
// zero word. Catch truncated strips before replacing the operator's core.
export function checkBootstrap(bytes: number[]) {
  const first = bytes.findIndex((byte) => byte !== 0)
  if (bytes[first] !== 0o20)
    throw Error('This loader expects 020 octal after the leader. Choose a binary tape or change Read as.')
  const word = (i: number) => (bytes[i] << 8) | bytes[i + 1]
  if (word(first + 1) !== 0o2010) throw Error('Missing the jump to 0010. Try Device 04 · raw bytes.')
  for (let i = first + 3; i + 1 < bytes.length; i += 2) {
    if (word(i) === 0) return
  }
  throw Error('This tape ends before the loader’s zero word.')
}

export function printerTest(): Reel {
  const line = 'THE QUICK BROWN FOX JUMPS OVER THE LAZY DOG.\r\n0123456789\x07\r\n'
  return {
    name: 'Bell & printer test',
    bytes: Array.from(line, (c) => c.charCodeAt(0) | 128),
    destination: 'list',
  }
}

// Each console gets independent, mutable reels, including copies of the program listings.
export function tapeShelf(mounted: Reel): Reel[] {
  return [
    mounted,
    bootstrapDemo(),
    {
      name: 'Line test · HELLO 316',
      bytes: Array.from('HELLO 316\r', (c) => c.charCodeAt(0) | 128),
      destination: 'input',
    },
    ...Object.values(library).map(
      (job): Reel => ({ name: job.title, bytes: sourceFrames(job.source), destination: 'load' }),
    ),
  ]
}

export function identifyListing(source: string): BuiltIn | undefined {
  return (Object.keys(library) as BuiltIn[]).find((id) => tapeSource(sourceFrames(library[id].source)) === source)
}

export function importedTape(name: string, bytes: number[]): Reel {
  let destination: Destination = 'list'
  if (/\.(asm|src|s)$/i.test(name) || (bytes.includes(0o223) && bytes.includes(0o377))) destination = 'load'
  if (bytes.find((byte) => byte !== 0) === 0o20) destination = 'boot'
  return { name, bytes, destination }
}
