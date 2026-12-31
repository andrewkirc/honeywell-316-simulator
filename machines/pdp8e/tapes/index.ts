import type { Assembly } from '../../../src/computer'
import { assemble, MASK } from '../assembler'
import { programs } from '../programs'

// Read-in mode. Four six-bit frames per word, channel 7 set on the
// high address frame, channel 8 reserved for leader and trailer.
export function encodeTape(image: Assembly) {
  if (!image.words.has(image.start)) throw Error('RIM entry address must contain a word')
  const bytes = new Uint8Array(32 + image.words.size * 4).fill(0o200)
  let pos = 16
  function put(address: number, value: number) {
    bytes[pos++] = 0o100 | (address >>> 6)
    bytes[pos++] = address & 63
    bytes[pos++] = value >>> 6
    bytes[pos++] = value & 63
  }
  // RIM has no entry-point record. Put the start word first as a local convention.
  put(image.start, image.words.get(image.start)!)
  for (const [address, value] of image.words)
    if (address !== image.start) put(address, value)
  return bytes
}

export function decodeTape(bytes: Uint8Array): Assembly {
  const words = new Map<number, number>()
  let start: number | undefined
  const section: number[] = []
  let comment = false
  function finish() {
    if (!section.length) return
    if (section.length < 4 || section.length % 2 || section[0] < 64)
      throw Error('Invalid PDP-8/E RIM or BIN section')
    // RIM always alternates origin and data. BIN advances implicitly and
    // ends with the sum of the preceding frames, including origin markers.
    const rim = section.length % 4 === 0 && section.every((frame, i) => (frame >= 64) === (i % 4 === 0))
    let end = section.length
    if (!rim) {
      end -= 2
      let sum = 0
      for (let i = 0; i < end; i++) sum += section[i]
      if ((sum & MASK) !== (section[end] << 6 | section[end + 1]))
        throw Error('PDP-8/E BIN checksum failed')
    }
    let address = 0
    for (let i = 0; i < end; i += 2) {
      const word = (section[i] << 6) | section[i + 1]
      if (word > MASK) address = word & MASK
      else {
        start ??= address
        words.set(address, word)
        address = (address + 1) & MASK
      }
    }
    section.length = 0
  }
  for (const byte of bytes) {
    if (byte === 0o377) { comment = !comment; continue }
    if (comment) continue // BIN diagnostic text between rubouts
    if (byte === 0o200) { finish(); continue }
    if (byte === 0o300) continue // Field zero
    if (byte >= 0o200 || (section.length % 2 && byte >= 64))
      throw Error('Expected PDP-8/E RIM or field-zero BIN tape')
    section.push(byte)
  }
  if (comment) throw Error('Incomplete PDP-8/E BIN diagnostic')
  finish()
  if (start === undefined) throw Error('No PDP-8/E RIM or BIN records')
  return { start, words }
}

function reel(id: string) {
  const program = programs.find(p => p.id === id)!
  return { name: program.name + ' · RIM', bytes: encodeTape(assemble(program.source)),
    description: 'Load this RIM program into core. ' + program.instructions }
}

function message(name: string, text: string) {
  return { name, bytes: new TextEncoder().encode(text + '\r\n\x04'),
    description: 'Text with an EOT stop. Use the Paper tape duplicator program to read and copy it.' }
}

export const tapes = [
  reel('stars'),
  reel('vault'),
  message('Observatory', 'NIGHT LOG  23:18\r\nSKY CLEAR    DOME OPEN\r\nTARGET  M31    EXPOSURE  60 S'),
  message('Printer test', '0123456789  ABCDEFGHIJKLMNOPQRSTUVWXYZ\r\n! " # $ % & \' ( ) * + , - . / : ; < = > ?'),
]
