import type { Assembly, Computer } from '../../../src/computer'
import { assemble, IO_PAGE } from '../assembler'
import { programs } from '../programs'

// DEC-11-XPTSA-B-D, PDP-11 Paper Tape Software Handbook, §6.2.3.
// https://www.retro11.de/manp/w11/man/cat5/lda-11.0.html
// The length includes the header but not the final checksum byte.
export function encodeTape(image: Assembly): Uint8Array {
  if (!image.words.has(image.start)) throw Error('Missing PDP-11 entry word')
  const tape: number[] = Array(16).fill(0)
  const data: number[] = []
  function record(at: number) {
    const size = data.length + 6
    const block = [1, 0, size & 255, size >> 8, at & 255, at >> 8, ...data]
    tape.push(...block, -block.reduce((a, b) => a + b) & 255)
    data.length = 0
  }
  let base = 0
  for (const [at, word] of [...image.words].sort(([a], [b]) => a - b)) {
    if (!Number.isInteger(at) || at < 0 || at >= IO_PAGE || (at & 1) ||
        !Number.isInteger(word) || word < 0 || word > 65535)
      throw Error('Expected a 16-bit word at an even PDP-11 RAM address')
    if (data.length && (base + data.length !== at || data.length === 128)) record(base)
    if (!data.length) base = at
    data.push(word & 255, word >> 8)
  }
  record(base)
  record(image.start)
  return Uint8Array.from([...tape, ...Array(16).fill(0)])
}

export function decodeTape(bytes: Uint8Array): Assembly {
  const words = new Map<number, number>()
  const read = (i: number) => bytes[i] | bytes[i + 1] << 8
  let first: number | undefined, start: number | undefined, i = 0
  while (i < bytes.length) {
    if (bytes[i] === 0) { i++; continue }
    if (start !== undefined) throw Error('Unexpected data after PDP-11 transfer record')
    if (i + 7 > bytes.length || read(i) !== 1) throw Error('Expected PDP-11 absolute binary tape')
    const size = read(i + 2), address = read(i + 4)
    if (size < 6 || i + size >= bytes.length) throw Error('Invalid PDP-11 record length')
    let sum = 0
    for (let j = i; j <= i + size; j++) sum += bytes[j]
    if (sum & 255) throw Error('PDP-11 tape checksum failed')
    if (size === 6) {
      // An odd transfer address tells the DEC loader to halt. The museum
      // always stops on load, so point at the first word for inspection.
      if (first === undefined) throw Error('No PDP-11 data records')
      start = address & 1 ? first : address
      if (!words.has(start)) throw Error('Missing PDP-11 entry word')
    } else {
      if (address + size - 6 > IO_PAGE) throw Error('Tape data outside PDP-11 RAM')
      first ??= address & ~1
      for (let j = 6; j < size; j++) {
        const at = address + j - 6
        const shift = (at & 1) * 8
        const old = words.get(at & ~1) ?? 0
        words.set(at & ~1, (old & ~(255 << shift)) | (bytes[i + j] << shift))
      }
    }
    i += size + 1
  }
  if (start === undefined) throw Error('Missing PDP-11 transfer record')
  return { start, words }
}

function reel(id: string) {
  const program = programs.find(p => p.id === id)!
  return { name: program.name + ' · absolute', bytes: encodeTape(assemble(program.source)),
    description: 'Load this binary tape, then press Run. ' + program.description }
}

export const tapes: Computer['tapes'] = [
  reel('hello'), reel('match'), reel('weave'), reel('unix'),
  {
    name: 'Night watch',
    description: 'Run Console echo, then feed this text tape as keyboard input.',
    bytes: new TextEncoder().encode('NIGHT WATCH   02:45   DRIVE 0 READY\r'),
  },
]
