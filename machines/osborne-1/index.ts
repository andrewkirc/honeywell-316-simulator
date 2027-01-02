import type { Assembly } from '../../src/computer'
import type { Micro } from '../../src/micro'
import { assemble, disassemble, Z80 } from '../../src/z80'
import { programs } from './programs'
import { Display, screen } from './video'
import { OsborneDisplay } from './basic'

// Figure 8.4, in address-bit order. Control and Shift are contacts on
// row zero. Backspace shares the left arrow contact on the matrix.
const matrix = ["\x1b\t\0\0\0\r'[", '12345678', 'QWERTYUI', 'ASDFGHJK',
  'ZXCVBNM,', '\x1e\x1c0 .PO9', '\x1d\x1f-/;\\L=', '']
const shifted = '!@#$%^&*()_+:"<>?|]'
const plain = "1234567890-=;',./\\["

function contact(byte: number) {
  const key = String.fromCharCode(byte === 8 ? 28 : byte)
  const shift = shifted.indexOf(key)
  const ctrl = byte < 27 && ![8, 9, 13].includes(byte)
  const base = ctrl ? String.fromCharCode(64 + byte) : shift < 0 ? key : plain[shift]
  const row = matrix.findIndex(s => s.includes(base))
  return {
    row: row < 0 ? 0 : 1 << row,
    mask: row < 0 ? 0 : 1 << matrix[row].indexOf(base),
    modifier: ctrl ? 4 : shift < 0 ? 0 : 16,
  }
}

// Single density, ten 256-byte sectors per track. The Z80 must transfer
// each byte through the data register. A short write never hits the host.
class Disk {
  track = 0
  sector = 1
  status = 0
  private data = 0
  private offset = 0
  private buffer = new Uint8Array(256)
  private writing = false
  private unit = -1
  private block = -1

  constructor(private readonly host: Micro) {}

  read(reg: number) {
    if (reg === 0) return this.status
    if (reg === 1) return this.track
    if (reg === 2) return this.sector
    if (this.status === 3 && !this.writing) {
      this.data = this.buffer[this.offset++]
      if (this.offset === 256) this.status = 0
    }
    return this.data
  }

  write(reg: number, value: number, unit: number) {
    if (reg === 1) { this.track = value; return }
    if (reg === 2) { this.sector = value; return }
    if (reg === 3) {
      this.data = value
      if (this.status === 3 && this.writing) {
        this.buffer[this.offset++] = value
        if (this.offset === 256)
          this.status = this.host.writeBlock?.(this.unit, this.block, this.buffer.slice()) ? 0 : 0x40
      }
      return
    }
    this.offset = this.status = 0
    const cmd = value >> 4
    if (cmd === 13) return // force interrupt, abandon the current transfer
    if (cmd === 0) { this.track = 0; return }
    if (cmd === 1) { this.track = this.data; return }
    if ((cmd !== 8 && cmd !== 10) || this.track >= 40 || this.sector < 1 || this.sector > 10) {
      this.status = 0x10
      return
    }
    this.writing = cmd === 10
    this.block = this.track * 10 + this.sector - 1
    this.unit = unit
    if (unit < 0) { this.status = 0x80; return }
    if (!this.writing) {
      const bytes = this.host.readBlock?.(unit, this.block)
      if (bytes?.length !== 256) { this.status = 0x80; return }
      this.buffer.set(bytes)
    }
    this.status = 3 // DRQ and busy until byte 256
  }
}

// The PIA control register's bit 2 selects the data latch or direction
// register at the same address. The museum loader leaves both ports ready.
class Pia {
  private latch = [0, 4, 0, 4]
  private direction = [255, 0, 255, 0]

  read(reg: number) {
    if (reg & 1) return this.latch[reg]
    const mask = this.direction[reg]
    return this.latch[reg + 1] & 4 ? (this.latch[reg] | ~mask) & 255 : mask
  }

  write(reg: number, value: number) {
    if (reg & 1) this.latch[reg] = value & 63
    else if (this.latch[reg + 1] & 4) this.latch[reg] = value
    else this.direction[reg] = value
  }

  // The monitor's own scrolling loads a data latch without touching direction.
  set(reg: number, value: number) { this.latch[reg] = value }

  get a() { return this.latch[0] & this.direction[0] }
  get b() { return this.latch[2] & this.direction[2] }
}

class Osborne implements Micro {
  readonly memory = new Uint8Array(65536)
  private readonly crt = new Display(this.memory)
  private readonly cpu = new Z80(a => this.read(a), (a, v) => this.write(a, v),
    p => this.inPort(p & 255), p => this.outPort(p & 255))

  readonly programs = programs
  readonly width = screen.width
  readonly height = screen.height
  readonly assemble = assemble
  readonly syntax = 'Z80 · ORG 4000H, LD A,65, LD (0F000H),A, HALT. Use a new line for each instruction. DB emits text and bytes. End labels with a colon.'
  readonly devices = 'F000H–FFFFH holds 32 rows of 128 bytes. Bit 7 underlines. OUT (0),A maps I/O below 4000H. OUT (1),A restores RAM. 2C00H pans the display. 2100H–2103H operate the disk. IN A,(10H) takes a key or returns zero.'
  revision = 0
  readBlock?: Micro['readBlock']
  writeBlock?: Micro['writeBlock']
  tone?: Micro['tone']

  private keys: number[] = []
  private shadow = false
  private attributes = false
  private video = new Pia()
  private parallel = new Pia()
  private disk = new Disk(this)

  constructor() { this.load({ words: new Map(), start: 0 }) }
  get pc() { return this.cpu.pc }
  set pc(value: number) { this.cpu.pc = value & 65535 }
  get running() { return this.cpu.running }
  set running(value: boolean) { this.cpu.running = value }

  registers() {
    const { pc, sp, a, f, b, c, d, e, h, l, ix, iy } = this.cpu
    return { PC: pc, SP: sp, A: a, F: f, BC: b << 8 | c, DE: d << 8 | e, HL: h << 8 | l,
      IX: ix, IY: iy, X: this.crt.left, Y: this.crt.top }
  }

  load(image: Assembly) {
    this.memory.fill(0)
    this.memory.fill(32, 0xf000)
    this.crt.light.fill(128)
    this.crt.left = this.crt.top = 0
    this.crt.caret = -1
    this.shadow = this.attributes = false
    this.video = new Pia()
    this.video.write(0, 0xeb) // 117 + 11 blank clocks gives column zero. FM selected.
    this.parallel = new Pia()
    this.disk = new Disk(this)
    this.keys.length = 0
    for (const [addr, byte] of image.words) this.memory[addr] = byte
    this.cpu.reset(image.start)
    this.revision++
  }

  step() { this.cpu.step() }
  disassemble(address: number) { return disassemble(this.memory, address) }
  basicDisplay() {
    return new OsborneDisplay(this, this.crt, {
      read: at => this.read(at),
      write: (at, byte) => this.write(at, byte),
      overlay: n => {
        const at = n < 0 ? -1 : Math.floor(n / 52) * 128 + n % 52
        if (this.crt.caret !== at) { this.crt.caret = at; this.revision++ }
      },
      next: () => this.inPort(0x10),
      invalidate: () => { this.revision++ },
    })
  }
  text() { return this.crt.text() }
  draw(g: CanvasRenderingContext2D) { this.crt.draw(g) }

  deposit(address: number, value: number) {
    if (!Number.isInteger(address) || address < 0 || address > 65535) return false
    this.memory[address] = value
    if (address >= 0xf000) this.revision++
    return true
  }

  input(byte: number) {
    if (!Number.isInteger(byte) || byte <= 0 || byte > 127 || this.keys.length >= 256) return false
    this.keys.push(byte >= 97 && byte <= 122 ? byte - 32 : byte)
    return true
  }

  readonly keyNames = { 9: 'Tab' }
  repeats() { return !this.keys.length }
  shifted(byte: number) {
    const pos = plain.indexOf(String.fromCharCode(byte))
    return pos < 0 ? byte : shifted.charCodeAt(pos)
  }

  // CTRL with an arrow (28-31) slides the window, CTRL-] returns it home.
  // The cap that prints ] sends [ unshifted, so both codes count.
  pan(byte: number) {
    let { left, top } = this.crt
    if (byte === 91 || byte === 93) left = top = 0
    else if (byte === 28 || byte === 8) left = (left + 127) & 127
    else if (byte === 29) left = (left + 1) & 127
    else if (byte === 30) top = (top + 31) & 31
    else if (byte === 31) top = (top + 1) & 31
    else return false
    // Keep the display adapter latches in step with what the glass shows.
    this.video.set(0, (((left - 11) & 127) << 1) | 1)
    this.video.set(2, (this.video.b & ~31) | top)
    this.crt.left = left
    this.crt.top = top
    this.revision++
    return true
  }

  private inPort(port: number) {
    // Museum substitute for the monitor ROM's keyboard translation routine.
    if (port === 0x10) return this.keys.shift() ?? 0
    if (port === 0x11) return this.keys.length ? 1 : 0
    return 255
  }

  private outPort(port: number) {
    if (port < 2) this.shadow = port === 0
    if (port === 2 || port === 3) this.attributes = port === 2
  }

  private read(address: number) {
    if (address >= 0xf000 && this.attributes) return 127 | this.crt.light[address & 4095]
    if (!this.shadow || address >= 0x4000) return this.memory[address]
    if (address >= 0x2100 && address <= 0x2103) return this.disk.read(address & 3)
    if ((address >> 8) === 0x22 && this.keys.length) {
      const { row, mask, modifier } = contact(this.keys[0])
      const bits = address & 1 ? modifier : 0
      if (!row || address & row) {
        this.keys.shift()
        return 255 ^ (bits | mask)
      }
      return 255 ^ bits
    }
    if (address >= 0x2900 && address <= 0x2903) return this.parallel.read(address & 3)
    if (address === 0x2a00) return 2 // idle ACIA, transmit register empty
    if (address >= 0x2c00 && address <= 0x2c03) return this.video.read(address & 3)
    return 255 // no monitor ROM installed
  }

  private write(address: number, value: number) {
    if (address >= 0xf000) {
      const data = this.attributes ? this.crt.light : this.memory
      const i = this.attributes ? address & 4095 : address
      const byte = this.attributes ? value & 128 : value
      if (data[i] !== byte) { data[i] = byte; this.revision++ }
    } else if (!this.shadow || address >= 0x4000) this.memory[address] = value
    else if (address >= 0x2100 && address <= 0x2103) {
      const unit = this.video.b & 64 ? 0 : this.video.b & 128 ? 1 : -1
      this.disk.write(address & 3, value, unit)
    } else if (address >= 0x2900 && address <= 0x2903) this.parallel.write(address & 3, value)
    else if (address >= 0x2c00 && address <= 0x2c03) {
      const old = this.video.b
      this.video.write(address & 3, value)
      const left = ((this.video.a >> 1) + 11) & 127
      const top = this.video.b & 31
      if (left !== this.crt.left || top !== this.crt.top) this.revision++
      this.crt.left = left
      this.crt.top = top
      if ((this.video.b & 32) && !(old & 32)) this.tone?.(1562.5, 0.085, 'square')
    }
  }
}

export function createMachine(): Micro { return new Osborne() }
