import type { Micro } from '../../src/micro'
import { Terminal, type Bus, integer } from '../../src/basic/display'
import { type AppleVideo, hiresRow, textRow } from './video'

interface AppleBus extends Bus {
  paddle(n: number): number
}

export const clockHz = 1_023_000
// Monitor BELL2 ($FBE4) toggles the speaker 192 times. WAIT(12) takes
// 535 cycles and the rest of the repeating loop takes 11.
export function monitorBell(tone: Micro['tone']) {
  tone?.(clockHz / (2 * 546), 192 * 546 / clockHz, 'square')
}

// Keep the display in real Apple screen RAM, including the gaps between
// bands. PEEK and a program's graphics always agree on the contents.
export class AppleDisplay extends Terminal {
  private pen = 15
  private hiPen = 3
  private lastX = 0
  private lastY = 0
  private style = 128
  private windowTop = 0
  protected position = 0

  constructor(machine: Micro, private video: AppleVideo, private io: AppleBus) {
    super(machine, io, 40, 24, true)
  }
  protected initialize() {
    this.pen = 15
    this.hiPen = 3
    this.style = 128
    this.lastX = this.lastY = this.windowTop = 0
  }
  protected clear() {
    this.position = this.windowTop * 40
    for (let row = this.windowTop; row < 24; row++) this.clearRow(row, 160)
    // Make an empty screen displace the assembly exhibit's title overlay.
    this.io.write(textRow(this.windowTop), 160)
    this.video.revision++
  }
  private clearRow(row: number, byte: number) {
    const first = textRow(row)
    this.machine.memory.fill(byte, first, first + 40)
  }
  protected bell() { monitorBell(this.machine.tone) }
  key(byte: number) { this.machine.input(byte) }
  getKey() {
    const key = this.io.read(0xc000)
    if (!(key & 128)) return ''
    this.io.read(0xc010)
    return String.fromCharCode(key & 127)
  }
  protected put(byte: number) {
    byte &= 127
    if (byte === 7) return this.bell()
    if (byte === 13) this.position += 40 - this.column()
    else if (byte === 8) {
      if (this.position <= this.windowTop * 40) return
      this.position--
      this.io.write(textRow(Math.floor(this.position / 40)) + this.column(), 160)
    } else if (byte >= 32) {
      const code = byte >= 96 ? byte - 32 : byte
      this.io.write(textRow(Math.floor(this.position / 40)) + this.column(),
        this.style === 128 ? code | 128 : (code & 63) | this.style)
      this.position++
    }
    if (this.position >= 960) {
      const m = this.machine.memory
      for (let y = this.windowTop; y < 23; y++) {
        const start = textRow(y + 1)
        m.copyWithin(textRow(y), start, start + 40)
      }
      this.clearRow(23, 160)
      this.position -= 40
      this.video.revision++
    }
  }
  protected command(name: string, args: number[]) {
    const [a, b, c] = args
    switch (name) {
      case 'TEXT':
        this.video.switch(0xc051)
        this.video.switch(0xc054)
        this.windowTop = 0
        this.position = 920
        break
      case 'NORMAL': this.style = 128; break
      case 'INVERSE': this.style = 0; break
      case 'FLASH': this.style = 64; break
      case 'VTAB': this.position = (integer(a, 1, 24) - 1) * 40 + this.column(); break
      case 'HTAB': this.position += integer(a, 1, 40) - 1 - this.column(); break
      case 'PDL': return this.io.paddle(integer(a, 0, 3))
      case 'GR': case 'HGR': case 'HGR2': {
        const full = name === 'HGR2'
        this.video.switch(0xc050) // graphics
        this.video.switch(full ? 0xc052 : 0xc053) // split display
        this.video.switch(full ? 0xc055 : 0xc054) // page
        this.video.switch(name === 'GR' ? 0xc056 : 0xc057)
        this.windowTop = 20
        this.position = 920
        if (name === 'GR') {
          for (let y = 0; y < 20; y++) this.clearRow(y, 0)
        } else {
          const start = this.video.page * 8192
          this.machine.memory.fill(0, start, start + 8192)
          this.lastX = this.lastY = 0
        }
        break
      }
      case 'COLOR': this.pen = integer(a, 0, 255) & 15; break
      case 'HCOLOR': this.hiPen = integer(a, 0, 7); break
      case 'PLOT': this.lo(integer(a, 0, 39), integer(b, 0, 47)); break
      case 'SCRN': {
        const x = integer(a, 0, 39), y = integer(b, 0, 47)
        return this.machine.memory[textRow(y >> 1) + x] >> (y % 2 * 4) & 15
      }
      case 'HLIN': case 'VLIN': {
        const across = name === 'HLIN'
        const limit = across ? 39 : 47
        const from = integer(a, 0, limit), to = integer(b, 0, limit), at = integer(c, 0, across ? 47 : 39)
        for (let i = Math.min(from, to); i <= Math.max(from, to); i++) {
          if (across) this.lo(i, at)
          else this.lo(at, i)
        }
        break
      }
      case 'HPLOT': case 'HPLOT TO': {
        const x = integer(a, 0, 279), y = integer(b, 0, 191)
        if (name === 'HPLOT') this.dot(x, y)
        else this.line(x, y)
        this.lastX = x
        this.lastY = y
        break
      }
      default: return super.command(name, args)
    }
    return 0
  }
  private lo(x: number, y: number) {
    const at = textRow(y >> 1) + x
    const shift = (y & 1) * 4
    this.io.write(at, (this.machine.memory[at] & ~(15 << shift)) | (this.pen << shift))
  }
  private dot(x: number, y: number) {
    // Alternating bits produce green or violet. Bit 7 is stored, although
    // this Revision 0 color display has no half-dot palette shift.
    const at = hiresRow(y, this.video.page) + Math.floor(x / 7)
    const mask = 1 << (x % 7)
    const bit = this.hiPen & (x & 1 ? 1 : 2) ? mask : 0
    this.io.write(at, (this.machine.memory[at] & 127 & ~mask) | bit | ((this.hiPen & 4) << 5))
  }
  private line(x: number, y: number) {
    let i = this.lastX, j = this.lastY
    const dx = Math.abs(x - i), dy = -Math.abs(y - j)
    const sx = i < x ? 1 : -1, sy = j < y ? 1 : -1
    let error = dx + dy
    for (;;) {
      this.dot(i, j)
      if (i === x && j === y) break
      const doubled = error * 2
      if (doubled >= dy) { error += dy; i += sx }
      if (doubled <= dx) { error += dx; j += sy }
    }
  }
}
