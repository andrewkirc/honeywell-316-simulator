import { MOS6502, assemble, disassemble } from '../../src/mos6502'
import type { Assembly } from '../../src/computer'
import type { Micro } from '../../src/micro'
import { AppleVideo, textRow } from './video'
import { AppleDisplay, clockHz, monitorBell } from './basic'
import { programs } from './programs'

const ramEnd = 0xc000

function requireRam(image: Assembly) {
  if (image.start < 0 || image.start >= ramEnd || [...image.words.keys()].some(a => a < 0 || a >= ramEnd))
    throw Error('Place the program in Apple II RAM ($0000–$BFFF).')
  return image
}

class AppleII implements Micro {
  readonly programs = programs
  readonly memory = new Uint8Array(0x10000)
  readonly video = new AppleVideo(this.memory)
  readonly width = this.video.width
  readonly height = this.video.height
  readonly syntax = 'MOS 6502 · Start with .org $0800. Try LDA #$C1, STA $0400 and BRK on separate lines. This puts A at the upper left. Use a colon after labels, $ for hex and a semicolon for comments. The museum stops at BRK.'
  readonly devices = 'Read $C000 until bit 7 is set, then touch $C010 to acknowledge. Access $C050 for graphics, $C051 for text, $C053 for four text lines, $C056 for low resolution or $C057 for high. $C030 toggles the speaker. Trigger both paddle timers at $C070 and poll $C064 or $C065. Read the buttons at $C061 and $C062. Sector lens uses a museum service for 256-byte disk transfers.'
  tone?: Micro['tone']
  resetSound() { monitorBell(this.tone) }
  readBlock?: Micro['readBlock']
  writeBlock?: Micro['writeBlock']

  private cycles = 0
  private lastEdge = -Infinity
  private nextSound = 0
  private paddles = [128, 128]
  private pressed = [false, false]
  private deadlines = [0, 0]
  private key = 0
  private keys: number[] = []
  private cpu = new MOS6502(address => {
    this.cycles++
    return address < ramEnd ? this.memory[address] : this.io(address)
  }, (address, byte) => {
    this.cycles++
    if (address < ramEnd) this.deposit(address, byte)
    else this.io(address, byte)
  })

  get running() { return this.cpu.running }
  set running(value) { this.cpu.running = value }
  get pc() { return this.cpu.pc }
  set pc(value) { this.cpu.pc = value & 0xffff }
  get revision() { return this.video.revision }

  registers() {
    const { a, x, y, sp, p, pc } = this.cpu
    return { PC: pc, A: a, X: x, Y: y, SP: sp, P: p }
  }
  assemble(source: string) { return requireRam(assemble(source)) }
  disassemble(address: number) { return disassemble(this.memory, address) }

  load(image: Assembly) {
    requireRam(image)
    this.memory.fill(0)
    this.memory.fill(0xa0, 0x400, 0x800)
    // An idle museum label, not an Apple monitor ROM. Keep it off the
    // program's screen once execution starts, including single stepping.
    this.idle = ![...image.words.keys()].some(a => a >= 0x400 && a < 0x800)
    for (const [address, byte] of image.words) this.memory[address] = byte
    this.cpu.reset(image.start)
    this.video.reset()
    this.key = this.cycles = this.nextSound = 0
    this.deadlines.fill(0)
    this.lastEdge = -Infinity
    this.keys.length = 0
  }
  deposit(address: number, value: number) {
    if (!Number.isInteger(address) || address < 0 || address >= ramEnd) return false
    if (this.idle && address >= 0x400 && address < 0x800) {
      this.idle = false
      this.video.revision++
    }
    if (this.memory[address] !== value) {
      this.memory[address] = value
      if ((address >= 0x400 && address < 0xc00) || (address >= 0x2000 && address < 0x6000))
        this.video.revision++
    }
    return true
  }
  step() {
    if (this.idle) {
      this.idle = false
      this.video.revision++
    }
    this.cpu.step()
    const flash = !!(this.cycles & 0x20000)
    if (flash !== this.video.flash) {
      this.video.flash = flash
      this.video.revision++
    }
  }

  private idle = true
  private readonly label = 'APPLE ][   /   READY TO RUN'
  text() { return this.idle ? this.label : this.video.text() }
  draw(c: CanvasRenderingContext2D) {
    if (!this.idle) return this.video.draw(c)
    const preview = new AppleVideo(new Uint8Array(0x800).fill(0xa0))
    const start = textRow(11) + 6
    for (let i = 0; i < this.label.length; i++) preview.memory[start + i] = this.label.charCodeAt(i) | 0x80
    preview.draw(c)
  }

  input(byte: number) {
    if (this.keys.length >= 128) return false
    // The original keyboard has horizontal arrows only.
    if (byte === 28 || byte === 127) byte = 8
    if (byte === 29) byte = 21
    if (byte === 10) byte = 13
    if (byte >= 97 && byte <= 122) byte -= 32
    const code = 0x80 | (byte & 0x7f)
    if (this.key & 0x80) this.keys.push(code)
    else this.key = code
    return true
  }
  shifted(byte: number) {
    // Match the legends on the Datanetics keyboard, including P and N.
    // Shift-M types ] although the cap does not print it.
    const index = '123456789:-P;N,./M'.indexOf(String.fromCharCode(byte))
    return index === -1 ? byte : '!"#$%&\'()*=@+^<>?]'.charCodeAt(index)
  }
  control(name: string, value: number) {
    const channel = name.endsWith('2') ? 1 : 0
    if (name === 'paddle' || name === 'paddle2') this.paddles[channel] = Math.min(255, Math.max(0, Math.round(value)))
    if (name === 'fire' || name === 'fire2') this.pressed[channel] = !!value
  }

  basicDisplay() {
    const access = (address: number, value?: number) => {
      // The keyboard and paddle timers share the assembly soft switches.
      // A BASIC access consumes an estimated interval on the processor clock.
      this.cycles += address === 0xc030 ? 500 : 11
      return this.io(address, value)
    }
    return new AppleDisplay(this, this.video, {
      read: address => address < ramEnd ? this.memory[address] : access(address),
      write: (address, data) => {
        if (address === 0xc0f3 && data === 2) throw Error('USE SAVE')
        if (address < ramEnd) this.deposit(address, data)
        else access(address, data)
      },
      overlay: n => {
        if (this.video.caret !== n) {
          this.video.caret = n
          this.video.flash = n >= 0
          this.video.revision++
        }
      },
      paddle: n => this.paddles[n] ?? 255,
    })
  }

  private io(address: number, value?: number): number {
    if (address < 0xc010) return this.key
    if (address < 0xc020) this.key = this.keys.shift() ?? (this.key & 0x7f)
    if ((address & 0xfff0) === 0xc030) {
      // Group rapid CPU-driven speaker edges into short square-wave bursts.
      const half = this.cycles - this.lastEdge
      this.lastEdge = this.cycles
      if (half > 50 && half < 12000 && this.cycles >= this.nextSound) {
        this.tone?.(clockHz / (2 * half), .055, 'square')
        this.nextSound = this.cycles + 16700
      }
    }
    if (address >= 0xc050 && address < 0xc058) this.video.switch(address)
    if (address >= 0xc058 && address < 0xc060) this.memory[address & ~1] = address & 1
    if ((address & 0xfff0) === 0xc060) {
      const port = address & 7
      if (port === 1 || port === 2) return this.pressed[port - 1] ? 0x80 : 0
      if (port === 4 || port === 5) return this.cycles < this.deadlines[port - 4] ? 0x80 : 0
    }
    if ((address & 0xfff0) === 0xc070) {
      for (let i = 0; i < 2; i++) this.deadlines[i] = this.cycles + 11 * this.paddles[i]
    }
    if (address >= 0xc0f0 && address <= 0xc0f3) {
      if (value !== undefined) {
        if (address === 0xc0f3) this.transfer(value)
        else this.memory[address] = value
      }
      return this.memory[address]
    }
    return 0
  }

  // The teaching service lives in otherwise vacant slot 7. It leaves
  // slot 6 free for a future bit-level Disk II controller and DOS.
  private transfer(command: number) {
    const sector = this.memory[0xc0f0] | (this.memory[0xc0f1] << 8)
    const page = this.memory[0xc0f2] << 8
    this.memory[0xc0f3] = 0x80
    if (page >= ramEnd) return
    try {
      if (command === 1) {
        const result = this.readBlock?.(0, sector)
        if (result?.length !== 256) return
        this.memory.set(result, page)
        this.video.revision++
      } else if (command === 2) {
        if (!this.writeBlock?.(0, sector, this.memory.slice(page, page + 256))) return
      } else return
      this.memory[0xc0f3] = 0
    } catch {
      // Missing, protected and out-of-range media report a status bit.
    }
  }
}

export function createMachine(): Micro { return new AppleII() }
