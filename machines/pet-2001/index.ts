import type { Assembly } from '../../src/computer'
import type { Micro } from '../../src/micro'
import { CommodoreDisplay } from '../../src/basic/display'
import { MOS6502, assemble, disassemble } from '../../src/mos6502'
import { character, width, height, raster } from './video'
import { programs } from './programs'
import { screenCode } from '../../src/petscii'

const screen = 0x8000
const pa = 0xe810, ca = 0xe811, pb = 0xe812, cb = 0xe813, pcr = 0xe84c
const key = 0xe900, tape = 0xe901, block = 0xe902, print = 0xe903
const page = 0x1d00

// Matrix in PB0..PB7 order, left to right. Each selected column is low.
// The two cursor keys send opposite directions when shifted.
const rows = [
  '!#%&(_\x13\x1d', '"$\x27\\)\0\x11\x14', 'QETUO^79', 'WRYIP\x008/',
  'ADGJL\x0046', 'SFHK:\x005*', 'ZCBM;\r13', 'XVN,?\x002+', '\0@]\0>\x000-', '\x12[ <\x03\0.=',
]
const petKey: Record<number, number> = { 8: 20, 28: 157, 29: 29, 30: 145, 31: 17 }
const positions = rows.join('')

function writable(at: number) {
  return Number.isInteger(at) && ((at >= 0 && at < 8192) || (at >= screen && at < screen + 1024))
}

export class Pet implements Micro {
  readonly programs = programs
  readonly memory = new Uint8Array(65536)
  readonly width = width
  readonly height = height
  readonly syntax = 'MOS 6502 · Start at .org $0400. Try LDA #$41, STA $8000 and BRK on separate lines. Run to draw a spade. Change $41 to $01 for A. BRK stops the simulator.'
  readonly devices = 'The display has 40 columns and 25 rows starting at $8000. Add 128 to reverse a cell. JSR $FFE4 reads a key into A or returns zero. JSR $FFD2 prints A. Select a keyboard row at $E810 and read it at $E812. The museum cassette bridge uses $E901–$E902 and buffer $1D00.'
  readonly assemble = assemble
  private readonly cpu = new MOS6502(a => this.read(a), (a,b) => this.write(a,b))
  private readonly video = this.memory.subarray(screen, screen + 1000)
  private queue: number[] = []
  private cursor = 0
  private caret = -1
  private reverse = false
  private ddrA = 15
  private ddrB = 0
  revision = 0
  readBlock?: Micro['readBlock']
  writeBlock?: Micro['writeBlock']
  tone?: Micro['tone']

  constructor() { this.reset() }
  get pc() { return this.cpu.pc }
  set pc(value: number) { this.cpu.pc = value & 65535 }
  get running() { return this.cpu.running }
  set running(value: boolean) { this.cpu.running = value }
  private get blank() { return (this.memory[ca] & 56) === 48 }
  private get lower() { return (this.memory[pcr] & 14) === 14 }
  registers() {
    const { a, x, y, sp, p } = this.cpu
    return { A: a, X: x, Y: y, SP: sp, P: p }
  }
  step() { this.cpu.step() }
  disassemble(at: number) { return disassemble(this.memory, at) }
  private reset() {
    this.memory.fill(0)
    this.video.fill(32)
    this.memory[pa] = 0x0f
    this.memory[pb] = 0xff
    this.memory[cb] = this.memory[ca] = 0x3d
    this.ddrA = 15
    this.ddrB = 0
    this.memory[pcr] = 12
    // Original four-byte service shims, mapped at the PET's public entry
    // points. A debugger can step through the LDA/STA and RTS instructions.
    this.memory.set([0xad, key & 255, key >> 8, 0x60], 0xffe4)
    this.memory.set([0x8d, print & 255, print >> 8, 0x60], 0xffd2)
    this.cursor = 0
    this.caret = -1
    this.reverse = false
    this.queue.length = 0
    this.splash()
    this.revision++
  }
  // A museum title card made entirely from ordinary screen codes. The
  // first instruction of each included program replaces it via CHROUT.
  private splash() {
    const lines = ['####  ##### #####', '#   # #       #  ', '#   # #       #  ',
      '####  ####    #  ', '#     #       #  ', '#     #       #  ', '#     #####   #  ']
    for (const [y, line] of lines.entries()) {
      for (const [x, ch] of [...line].entries()) if (ch === '#') {
        const pos = (6+y)*40 + 3 + x*2
        this.video[pos] = this.video[pos+1] = 160
      }
    }
    const center = (row: number, text: string) => this.video.set(
      [...text].map(c => c.charCodeAt(0) & 63), row * 40 + ((40 - text.length) >> 1))
    center(3, 'C O M M O D O R E')
    center(15, '2 0 0 1 - 8')
    center(18, '6502   /   8K RAM   /   40 X 25')
    center(22, 'READY.')
  }
  load(image: Assembly) {
    if (!writable(image.start)) throw Error('Start in PET RAM at $0000–$1FFF or $8000–$83FF.')
    for (const address of image.words.keys()) if (!writable(address))
      throw Error('Program outside PET RAM at $' + address.toString(16).toUpperCase() + '.')
    this.reset()
    for (const [address, value] of image.words) this.memory[address] = value
    this.cpu.reset(image.start)
  }
  deposit(address: number, value: number) {
    if (this.running || !writable(address) || !Number.isInteger(value) || value < 0 || value > 255) return false
    this.write(address, value)
    return true
  }
  readonly keyNames = {
    3: 'RUN/STOP', 8: 'INST/DEL', 18: 'OFF/RVS', 19: 'CLR/HOME', 29: 'CRSR ← →', 31: 'CRSR ↑ ↓', 94: '↑', 95: '←',
  }
  repeats() { return !this.queue.length }
  shifted(value: number) {
    if (value === 29 || value === 31) return value - 1
    if (value === 8) return 148
    return (value === 19 || value === 18 || value >= 32) ? value | 128 : value
  }
  input(value: number) {
    if (this.queue.length >= 64 || !Number.isInteger(value) || value < 1 || value > 255) return false
    const code = value >= 97 && value <= 122 ? value - 32 : value
    this.queue.push(petKey[code] ?? code)
    return true
  }
  private columns() {
    const row = this.memory[pa] & 15
    // Browser keyboards also have keys outside the PET matrix. Skip those
    // for physical scans so one unsupported key cannot jam every later row.
    while (this.queue.length && !positions.includes(String.fromCharCode(this.queue[0] & 127)))
      this.queue.shift()
    const next = this.queue[0]
    if (next === undefined || !rows[row]) return 255
    const column = rows[row].indexOf(String.fromCharCode(next & 127))
    if (column === -1) return row === 8 && next >= 128 ? 254 : 255
    // Each host keypress closes its switch for one matching scan. GETIN
    // and direct scans share this queue so a tap is never read twice.
    this.queue.shift()
    return 255 ^ (1 << column)
  }
  private read(at: number) {
    if (at === key) return this.queue.shift() ?? 0
    if (at === pa) return this.memory[ca] & 4 ? this.memory[pa] | (~this.ddrA & 255) : this.ddrA
    if (at === pb) {
      if (!(this.memory[cb] & 4)) return this.ddrB
      return (this.columns() & ~this.ddrB) | (this.memory[pb] & this.ddrB)
    }
    return this.memory[at]
  }
  private write(at: number, value: number) {
    if (at === print) return this.put(value)
    if (at === tape) return this.transfer(value)
    // External amplifier at CB2. The VIA shifts the eight-bit pattern
    // repeatedly at a rate set by the low byte of timer 2.
    if (at === 59467 || at === 59464 || at === 59466) {
      this.memory[at] = value
      if ((this.memory[59467] & 28) === 16) {
        const pattern = this.memory[59466]
        const period = pattern === 15 ? 8 : pattern === 51 ? 4 : pattern === 85 ? 2 : 0
        if (period) this.tone?.(500000 / (this.memory[59464] + 2) / period, .16, 'square')
      }
      return
    }
    if (at === pa && !(this.memory[ca] & 4)) { this.ddrA = value; return }
    if (at === pb && !(this.memory[cb] & 4)) { this.ddrB = value; return }
    if (!writable(at) && at !== pa && at !== pb && at !== ca && at !== cb && at !== pcr && at !== block) return
    if (this.memory[at] === value) return
    this.memory[at] = value
    if ((at >= screen && at < screen + 1000) || at === ca || at === pcr) this.revision++
  }

  // A museum interface for the mounted MC01 volume, independent of
  // motor timing, the 192-byte ROM cassette buffer and analog encoding.
  private transfer(command: number) {
    const index = this.memory[block]
    this.memory[tape] = 0xff
    if (command === 1) {
      const bytes = this.readBlock?.(0,index)
      if (bytes?.length === 256) {
        this.memory.set(bytes, page)
        this.memory[tape] = 0
      }
    }
    if (command === 2 && this.writeBlock?.(0,index,this.memory.slice(page,page + 256)))
      this.memory[tape] = 0
  }

  private put(byte: number) {
    switch (byte) {
      case 147: this.video.fill(32); this.cursor = 0; this.reverse = false; break
      case 19: this.cursor = 0; break
      case 13: this.reverse = false; this.cursor += 40 - this.cursor % 40; break
      case 18: this.reverse = true; return
      case 146: this.reverse = false; return
      case 20: if (this.cursor) this.video[--this.cursor] = 32; break
      case 148: {
        const end = this.cursor - this.cursor % 40 + 40
        this.video.copyWithin(this.cursor + 1, this.cursor, end - 1)
        this.video[this.cursor] = 32
        break
      }
      case 29: this.cursor++; break
      case 157: this.cursor = Math.max(0, this.cursor - 1); break
      case 17: this.cursor += 40; break
      case 145: if (this.cursor >= 40) this.cursor -= 40; break
      default:
        if ((byte & 127) < 32) return
        this.video[this.cursor++] = screenCode(byte) | (this.reverse ? 128 : 0)
    }
    if (this.cursor >= 1000) {
      this.video.copyWithin(0, 40)
      this.video.fill(32, 960)
      this.cursor -= 40
    }
    this.revision++
  }
  basicDisplay() {
    return new CommodoreDisplay(this, {
      read: at => this.read(at),
      write: (at, value) => {
        if (at === tape && value === 2) throw Error('USE SAVE')
        this.write(at, value)
      },
      output: byte => this.put(byte),
      cursor: n => n === undefined ? this.cursor : (this.cursor = n),
      overlay: offset => { if (this.caret !== offset) { this.caret = offset; this.revision++ } },
      keycode: byte => this.input(byte) ? this.queue.shift() ?? 0 : 0,
      count: 525, buffer: 527, pens: [18, 146],
      scanAt: [515, 516],
      scan: code => {
        const i = code ? positions.indexOf(String.fromCharCode(code & 127)) : -1
        return [i < 0 ? 255 : 80 - i, code >> 7]
      },
    })
  }
  draw(ctx: CanvasRenderingContext2D) { raster(ctx,this.video,this.blank,this.lower,this.caret) }
  text() {
    if (this.blank) return ''
    const lines: string[] = []
    for (let offset = 0; offset < 1000; offset += 40) {
      let line = ''
      for (let n = 0; n < 40; n++) {
        const v = this.video[offset + n]
        line += v === 160 ? '█' : character(v, this.lower)
      }
      // Preserve reverse blocks in character art. Read captions as normal
      // text rather than pronouncing a solid block between every word.
      lines.push((/[A-Za-z]{2}/.test(line) ? line.replaceAll('█', ' ') : line).trimEnd())
    }
    return lines.join('\n').trimEnd()
  }
}

export function createMachine(): Micro { return new Pet() }
