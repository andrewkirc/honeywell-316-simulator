import { MOS6502, assemble, disassemble } from '../../src/mos6502'
import type { Micro } from '../../src/micro'
import { CommodoreDisplay } from '../../src/basic/display'
import type { Assembly } from '../../src/computer'
import { height, width, Video, transcript, screenStart, glyphs } from './video'
import { programs } from './programs'
import { columns, contact, hostKey, inks, logoKey, shifted } from './keys'
import { screenCode } from '../../src/petscii'

const valid = (n: number, max: number) => Number.isInteger(n) && n >= 0 && n <= max
const getIn = 0xffe4, chrOut = 0xffd2

export class C64 implements Micro {
  readonly memory = new Uint8Array(65536)
  readonly video = new Video()
  readonly cpu = new MOS6502(a => this.read(a), (a, b) => this.write(a, b))
  readonly programs = programs
  readonly width = width
  readonly height = height
  readonly syntax = 'Use 6510 assembly. Start with .org $0801. LDA #1 followed by STA $0400 and BRK displays A. Use .byte for data, .text for quoted characters and a colon after a label. A semicolon begins a comment.'
  readonly devices = 'The VIC-II reads 40 × 25 screen codes at $0400 and colors at $D800. Border and background are $D020 and $D021. JSR $FFE4 reads a key, JSR $FFD2 prints A. Port 2 joystick switches pull bits 0–4 of $DC00 low. The SID responds to gate pulses. Disk lens reads museum blocks, without a DOS ROM.'
  readBlock?: Micro['readBlock']
  writeBlock?: Micro['writeBlock']
  tone?: Micro['tone']
  revision = 0
  private joystick = 0
  private reverse = 0
  private ticks = 0
  private lastGate = [-1e6, -1e6, -1e6]
  private lastKey = 0
  private releaseAt = 0
  private queue: number[] = []
  private commodore = false
  private modified?: number
  private get cursor() { return this.video.cursor }
  private set cursor(n: number) { this.video.cursor = n }
  readonly keyNames = {
    3: 'RUN/STOP', 8: 'INST/DEL', 12: 'CLR/HOME', 18: 'Commodore', 27: 'RESTORE', 28: '← · Cursor left',
    29: 'CRSR ← →', 31: 'CRSR ↑ ↓', 92: '£', 94: '↑', 133: 'f1', 134: 'f3', 135: 'f5', 136: 'f7',
  }
  get latched() { return this.commodore ? 'Commodore' : undefined }
  repeats() { return !this.queue.length }

  constructor() {
    this.load({ start: 0x801, words: new Map() })
  }
  get pc() { return this.cpu.pc }
  set pc(n: number) { this.cpu.pc = n & 65535 }
  get running() { return this.cpu.running }
  set running(running: boolean) { this.cpu.running = running }
  registers() {
    const { a, x, y, sp, p, pc } = this.cpu
    return { PC: pc, A: a, X: x, Y: y, SP: sp, P: p }
  }
  assemble(source: string) { return assemble(source) }
  disassemble(address: number) { return disassemble(this.memory, address) }

  load(image: Assembly) {
    if (!valid(image.start, 65535)) throw Error('Choose a C64 address from $0000 to $FFFF.')
    for (const [address, value] of image.words)
      if (!valid(address, 65535) || !valid(value, 255)) throw Error('Invalid C64 address or byte.')
    const m = this.memory
    m.fill(0)
    this.video.underIO.fill(0)
    this.video.caret = -1
    m[0] = 0x2f
    m[1] = 0x37
    m[0x286] = 14
    m[0xcc] = 1 // no cursor until a program clears this KERNAL flag
    m[0xdd00] = 3
    m[0xdc00] = m[0xdc01] = m[0xdc02] = 0xff
    m[0xd011] = 0x1b
    m[0xd016] = 8
    m[0xd018] = 0x15
    m[0xd020] = 14
    m[0xd021] = 6
    m.fill(32, 0x400, 0x400 + 1000)
    m.fill(14, 0xd800, 0xd800 + 1000)
    // Two original host services return through a real 6502 RTS. An image
    // can overwrite these stubs. The loader never issues a drive command.
    m[getIn] = m[chrOut] = 0x60
    for (const [address, value] of image.words) m[address] = value
    this.cpu.reset(image.start)
    this.joystick = this.cursor = this.reverse = this.ticks = this.releaseAt = 0
    this.lastGate.fill(-1e6)
    this.queue.length = 0
    this.commodore = false
    this.modified = undefined
    this.revision++
  }
  deposit(address: number, value: number) {
    if (!valid(address, 65535) || !valid(value, 255)) return false
    this.write(address, value)
    return true
  }
  control(name: string, value: number) {
    if (name === 'joystick') this.joystick = value & 31
  }
  shifted(byte: number) { return shifted(byte) }
  controlled(byte: number) {
    // Preserve literal control codes for one key. PETSCII red, green and
    // blue coincide with the host's Left, Up and Down events.
    const extra: Record<number, number> = { 48: 146, 57: 18, 58: 27, 59: 29, 61: 31 }
    this.modified = byte >= 49 && byte <= 56 ? inks[byte - 49] : extra[byte] ?? (byte & 31)
    return this.modified
  }
  input(byte: number) {
    const direct = byte === this.modified
    this.modified = undefined
    if (!valid(byte, 255) || this.queue.length >= 128) return false
    if (!direct && byte === 18) {
      this.commodore = !this.commodore
      return true
    }
    let key = direct ? byte : hostKey[byte] ?? (byte >= 97 && byte <= 122 ? byte - 32 : byte)
    if (this.commodore) {
      key = logoKey(key)
      this.commodore = false
    }
    this.lastKey = key
    this.releaseAt = this.ticks + 5000
    this.queue.push(this.lastKey)
    return true
  }

  private port() {
    // The bank-select lines float high when configured as inputs.
    return (this.memory[1] | ~this.memory[0]) & 7
  }
  private read(address: number) {
    const m = this.memory
    if (address < 0xd000 || address >= 0xe000) return m[address]
    const port = this.port()
    if (!(port & 3)) return this.video.underIO[address & 4095]
    if (!(port & 4)) return glyphs[(address >> 11) & 1][address & 2047]
    if (address === 0xdc00) return (m[address] | ~m[0xdc02]) & ~this.joystick & 255
    if (address === 0xdc01) {
      let bits = (m[address] | ~m[0xdc03]) & 255
      if (this.ticks < this.releaseAt) {
        const selected = this.read(0xdc00)
        const closed = contact(this.lastKey)
        if (closed) for (let i = 0; i < 8; i++) if (!(selected & (1 << i))) {
          const at = columns[i].indexOf(closed.key)
          if (at >= 0) bits &= ~(1 << at)
          if (i === 1 && closed.modifier === 'shift') bits &= ~128
          if (i === 7 && closed.modifier === 'commodore') bits &= ~32
        }
      }
      return bits
    }
    // Approximate raster for polling at teaching speed, not cycle timing.
    if (address === 0xd012 || address === 0xd011) {
      const line = Math.floor(this.ticks / 7) % 263
      return address === 0xd012 ? line & 255 : (m[address] & 127) | ((line >> 1) & 128)
    }
    return m[address]
  }
  private write(address: number, value: number) {
    const m = this.memory
    if (address >= 0xd000 && address < 0xe000) {
      const port = this.port()
      if (!(port & 3) || !(port & 4)) {
        this.video.underIO[address & 4095] = value
        if (!(m[0xdd00] & 3)) this.revision++
        return
      }
    }
    const old = m[address]
    const color = address >= 0xd800 && address < 0xdc00 || address >= 0xd020 && address <= 0xd02e
    m[address] = color ? value & 15 : value
    if (address === 0xdf00) {
      // Museum I/O cartridge. No raw writes to real hardware or external media.
      const block = m[0xdf01] | (m[0xdf02] << 8)
      let ok = false
      if (value === 1) {
        const data = this.readBlock?.(0, block)
        if (data?.length === 256) { m.set(data, 0xc000); ok = true }
      } else if (value === 2) ok = !!this.writeBlock?.(0, block, m.slice(0xc000, 0xc100))
      m[address] = ok ? 0 : 1
      this.revision++
    } else if (address === 0xd404 || address === 0xd40b || address === 0xd412) {
      if (!(old & 1) && (value & 1)) this.gate(address, value)
    } else if (m[address] !== old && this.visible(address)) this.revision++
  }
  // Stack traffic from repeated keyboard polling must not force a fresh
  // screen texture on every frame while the computer waits for a key.
  private visible(address: number) {
    const m = this.memory
    if (address === 0xcc || address === 0xdd00 || address >= 0xd000 && address < 0xd030 ||
        address >= 0xd800 && address < 0xdc00) return true
    if ((address >> 14) !== (~m[0xdd00] & 3)) return false
    const screen = screenStart(m)
    if (address >= screen && address < screen + 1024) return true
    if (m[0xd011] & 32) {
      if ((address & 8192) === ((m[0xd018] & 8) << 10)) return true
    } else if ((address & 0x3800) === ((m[0xd018] & 14) << 10) && (address & 0x7000) !== 0x1000) return true
    for (let sprites = m[0xd015], n = 0; sprites; sprites >>= 1, n++) {
      if ((sprites & 1) && m[screen + 1016 + n] === ((address >> 6) & 255)) return true
    }
    return false
  }
  private gate(address: number, control: number) {
    const voice = (address - 0xd404) / 7
    if (!this.tone || this.ticks - this.lastGate[voice] < 1800 || !(control & 0xf0) || (control & 8)) return
    const m = this.memory
    if (!(m[0xd418] & 15)) return
    const hz = (m[address - 4] + m[address - 3] * 256) * 1022727 / 16777216
    if (hz < 20) return
    this.lastGate[voice] = this.ticks
    const wave = control & 64 ? 'square' : control & 32 ? 'sawtooth' : 'triangle'
    this.tone(hz, 0.05 + (m[address + 2] & 15) * 0.025, wave, {
      voice, attackDecay: m[address + 1], sustainRelease: m[address + 2], volume: m[0xd418] & 15,
      pulseWidth: (m[address - 2] | (m[address - 1] << 8)) & 4095, noise: !!(control & 128),
    })
  }

  private print(code: number) {
    const m = this.memory
    const start = screenStart(m)
    const ink = inks.indexOf(code)
    if (ink >= 0) { m[0x286] = ink; return }
    switch (code) {
      case 147:
        m.fill(32, start, start + 1000)
        m.fill(m[0x286], 0xd800, 0xd800 + 1000)
        this.cursor = this.reverse = 0
        break
      case 19: this.cursor = 0; break
      case 13: this.cursor += 40 - this.cursor % 40; this.reverse = 0; break
      case 17: this.cursor += 40; break
      case 145: this.cursor = Math.max(0, this.cursor - 40); break
      case 157: this.cursor = Math.max(0, this.cursor - 1); break
      case 29: this.cursor++; break
      case 20: if (this.cursor) m[start + --this.cursor] = 32; break
      case 148: {
        const end = this.cursor + 39 - this.cursor % 40
        for (const at of [start, 0xd800]) {
          m.copyWithin(at + this.cursor + 1, at + this.cursor, at + end)
        }
        m[start + this.cursor] = 32
        break
      }
      case 14: m[0xd018] |= 2; break
      case 142: m[0xd018] &= ~2; break
      case 18: this.reverse = 128; break
      case 146: this.reverse = 0; break
      default:
        if (code < 32 || code >= 128 && code < 160) return
        m[start + this.cursor] = screenCode(code) | this.reverse
        m[0xd800 + this.cursor++] = m[0x286] & 15
    }
    if (this.cursor >= 1000) {
      for (const base of [start, 0xd800]) {
        m.copyWithin(base, base + 40, base + 1000)
        m.fill(base === start ? 32 : m[0x286], base + 960, base + 1000)
      }
      this.cursor -= 40
    }
    this.revision++
  }
  step() {
    this.ticks++
    const cpu = this.cpu
    if (cpu.pc === getIn && this.memory[getIn] === 0x60 && (this.port() & 2)) {
      cpu.a = this.queue.shift() ?? 0
      cpu.p = (cpu.p & ~0x82) | (cpu.a & 128) | (cpu.a ? 0 : 2)
    }
    if (cpu.pc === chrOut && this.memory[chrOut] === 0x60 && (this.port() & 2)) this.print(cpu.a)
    cpu.step()
  }
  basicDisplay() {
    // BASIC drives the bus between 6510 sessions. Advance the existing
    // raster and SID gates on the 100k instruction/s teaching clock.
    const clock = () => { this.ticks = Math.floor(performance.now() * 100) }
    return new CommodoreDisplay(this, {
      read: at => { clock(); return this.read(at) },
      write: (at, byte) => {
        if (at === 0xdf00 && byte === 2) throw Error('USE SAVE')
        clock()
        this.write(at, byte)
      },
      output: byte => this.print(byte),
      cursor: n => n === undefined ? this.cursor : (this.cursor = n),
      overlay: n => { if (this.video.caret !== n) { this.video.caret = n; this.revision++ } },
      keycode: byte => { clock(); return this.input(byte) ? this.queue.shift() ?? 0 : 0 },
      count: 198, buffer: 631, pens: [...inks, 14, 142, 18, 146],
      scanAt: [197, 203],
      scan: code => {
        const index = columns.flat().indexOf(contact(code)?.key ?? NaN)
        return index < 0 ? [64, 64] : [index, index]
      },
    })
  }
  text() { return transcript(this.memory) }
  draw(ctx: CanvasRenderingContext2D) { this.video.draw(ctx, this.memory) }
}

export function createMachine(): Micro {
  return new C64()
}
