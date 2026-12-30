import type { Machine } from './machine'

export const maxFrames = 65536
export type Destination = 'load' | 'list' | 'input' | 'raw' | 'boot'
export type Reel = { name: string; bytes: number[]; destination: Destination }

function checkSize(size: number) {
  if (!size) throw Error('The tape is empty.')
  if (size > maxFrames) throw Error('Choose a tape of at most 65,536 frames.')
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

/** One ASR transport. A clock tick moves at most one frame. Live punching
 * follows actual paper strikes, including controls that leave no ink. */
export class TapeDeck {
  private stock: number[] = []
  activity: 'read' | 'punch' | 'record' | 'idle' = 'idle'
  mode: 'read' | 'punch' = 'read'
  position = 0
  paused = false
  jammed = false
  reel: Reel
  constructor(reel: Reel) {
    this.reel = reel
  }
  get bytes() {
    return this.reel.bytes
  }
  get total() {
    return this.activity === 'punch' ? this.stock.length : this.bytes.length
  }
  get active() {
    return this.activity !== 'idle'
  }
  get running() {
    return this.active && !this.paused && !this.jammed
  }
  get streaming() {
    return this.activity === 'read' && this.reel.destination !== 'load' && this.reel.destination !== 'list'
  }
  // Keep the lever in START while the processor consumes the previous byte.
  // An INA stall holds the paper in place without cycling the lever.
  engaged(m: Machine) {
    return (
      this.running &&
      m.ttyMode !== 'off' &&
      (this.streaming ? m.ttyMode === 'line' && m.power && m.running : !this.waiting(m))
    )
  }
  mount(reel: Reel) {
    if (this.active) throw Error('Stop the tape first.')
    checkSize(reel.bytes.length)
    this.reel = reel
    this.rewind()
  }
  rewind() {
    this.stop()
    this.mode = 'read'
    this.position = 0
  }
  read(destination: Destination) {
    if (this.active) throw Error('Stop the tape first.')
    checkSize(this.bytes.length)
    this.rewind()
    this.reel.destination = destination
    this.activity = 'read'
  }
  punch(name: string, frames?: number[], destination: Destination = 'list') {
    if (this.active) throw Error('Stop the tape first.')
    if (frames) checkSize(frames.length)
    this.rewind()
    this.mode = 'punch'
    this.activity = frames ? 'punch' : 'record'
    this.stock = frames ?? []
    this.reel = { name, bytes: [], destination }
  }
  stop() {
    this.activity = 'idle'
    this.paused = this.jammed = false
    this.stock = []
  }
  capture(frame: number) {
    if (this.running && this.activity === 'record') {
      this.bytes.push(frame)
      if (++this.position === maxFrames) this.stop()
    }
  }
  waiting(m: Machine): string {
    if (this.jammed) return 'Tape jam'
    if (this.paused) return 'Paused'
    if (m.ttyMode === 'off') return 'Teletype off'
    if (this.activity !== 'read' || this.reel.destination === 'list') return ''
    if (m.ttyMode !== 'line') return 'Select Line'
    if (!m.power) return 'Power off'
    if (this.reel.destination === 'load') return m.running ? 'Pause CPU' : ''
    if (!m.running) return 'Run CPU'
    if (!m.cpu.receiving || m.cpu.input.length || m.paper.pending) return 'Waiting for INA'
    return ''
  }
  /** Called on the same ten-Hz clock as the printer. Returns true on the
   * last frame so a guided load can assemble the complete source at once. */
  advance(m: Machine, count: number) {
    if (!this.running || this.activity === 'record' || this.waiting(m)) return false
    const { destination } = this.reel
    const end = Math.min(this.total, this.position + count)
    while (this.position < end) {
      if (this.activity === 'punch') this.bytes.push(this.stock[this.position])
      else if (destination === 'list') {
        m.paper.enqueueFrame(this.bytes[this.position])
      } else if (destination !== 'load') {
        // A one-character input register. Wait for INA before advancing again.
        if (m.cpu.input.length) break
        const byte = this.bytes[this.position]
        m.cpu.input = String.fromCharCode(destination === 'input' ? byte & 127 : byte)
      }
      this.position++
    }
    if (this.position < this.total) return false
    this.stop()
    return true
  }
}
