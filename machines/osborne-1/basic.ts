import type { Micro } from '../../src/micro'
import { Terminal, type Bus } from '../../src/basic/display'
import type { Display } from './video'

interface ConsoleBus extends Bus {
  next(): number
  invalidate(): void
}

const cols = 52, rows = 24, end = cols * rows

/** The Osborne's display RAM has a stride of 128, even though 52 columns
 * are visible. Keep the character, underline and brightness together during
 * screen edits. Escape sequences may arrive over separate PRINT statements. */
export class OsborneDisplay extends Terminal {
  protected position = 0
  private underline = 0
  private light = 128
  private escape = ''
  private graphics = false

  constructor(machine: Micro, private crt: Display, private io: ConsoleBus) {
    super(machine, io, cols, rows, true)
  }
  protected initialize() {
    this.underline = 0
    this.light = 128
    this.escape = ''
    this.graphics = false
  }
  key(byte: number) { this.machine.input(byte) }
  getKey() {
    const byte = this.io.next()
    return byte ? String.fromCharCode(byte) : ''
  }
  protected bell() { this.machine.tone?.(1562.5, .085, 'square') }
  // Text keeps its place in memory. The window only chooses what the glass shows.
  private addr(offset: number) { return Math.floor(offset / cols) * 128 + offset % cols }
  private store(pos: number, value: number, light = 128) {
    const at = this.addr(pos)
    this.machine.memory[0xf000 + at] = value
    this.crt.light[at] = light
  }
  private erase(from: number, until: number) {
    for (let n = from; n < until; n++) this.store(n, 32)
  }
  protected clear() {
    this.position = 0
    this.erase(0, end)
    this.io.invalidate()
  }
  private shift(from: number, until: number, by: number) {
    const move = (n: number) => {
      const src = this.addr(n - by)
      this.store(n, this.machine.memory[0xf000 + src], this.crt.light[src])
    }
    if (by < 0) {
      for (let n = from; n < until + by; n++) move(n)
      this.erase(until + by, until)
    } else {
      for (let n = until - 1; n >= from + by; n--) move(n)
      this.erase(from, from + by)
    }
  }
  private commandByte(byte: number) {
    const seq = this.escape + String.fromCharCode(byte)
    this.escape = ''
    if (seq[1] === '=' || seq[1] === 'S') {
      if (seq.length < 4) { this.escape = seq; return }
      const x = seq.charCodeAt(3) - 32, y = seq.charCodeAt(2) - 32
      if (x < 0 || y < 0) return
      if (seq[1] === '=') {
        if (x < cols && y < rows) this.position = y * cols + x
      } else {
        this.crt.top = y & 31
        this.crt.left = x & 127
      }
      return
    }
    const start = this.position - this.column()
    switch (seq[1]) {
      case 'Q': this.shift(this.position, start + cols, 1); break
      case 'W': this.shift(this.position, start + cols, -1); break
      case 'E': this.shift(start, end, cols); break
      case 'R': this.shift(start, end, -cols); break
      case 'T': this.erase(this.position, start + cols); break
      case ')': this.light = 0; break
      case '(': this.light = 128; break
      case 'L': this.underline = 128; break
      case 'M': this.underline = 0; break
      case 'g': this.graphics = true; break
      case 'G': this.graphics = false; break
      case '[': this.crt.left = this.crt.top = 0; break
    }
  }
  protected put(byte: number) {
    if (this.escape) this.commandByte(byte)
    else if (byte === 27) this.escape = '\x1b'
    else if (byte === 7) return this.bell()
    else if (byte === 26) return this.clear()
    else if (byte === 30) this.position = 0
    else if (byte === 11) this.position = Math.max(0, this.position - cols)
    else if (byte === 12) this.position++
    else if (byte === 8) { if (this.position) this.store(--this.position, 32) }
    else if (byte === 13) this.position += cols - this.column()
    else if (byte >= 32) this.store(this.position++, (this.graphics ? byte & 31 : byte & 127) | this.underline, this.light)
    if (this.position >= end) {
      this.shift(0, end, -cols)
      this.position -= cols
    }
    this.io.invalidate()
  }
}
