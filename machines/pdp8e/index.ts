import type { Assembly, Computer, PanelState } from '../../src/computer'
import { assemble, disassemble, MASK, operand } from './assembler'
import { programs } from './programs'
import { decodeTape, encodeTape, tapes } from './tapes'
import { DECtape } from './dectape'

// PDP-8/E, field 0, KL8-E console, PC8-E paper tape and TC08 DECtape.
// The paper devices use eight-bit frames. KRB sees the ASR-33 mark bit.
export class PDP8E implements Computer {
  readonly radix = 8
  readonly addressBits = 12
  readonly wordBits = 12
  readonly memory = new Uint16Array(4096)
  readonly drive = new DECtape()
  readonly programs = programs
  readonly tapes = tapes
  readonly tapeFormat = 'RIM'
  readonly assemble = assemble
  readonly encodeTape = encodeTape
  readonly decodeTape = decodeTape
  readonly controls = [
    { id: 'load', label: 'Addr load', help: 'Set the next address from the twelve switches.' },
    { id: 'exam', label: 'Exam', help: 'Read one word into MD and advance the address.' },
    { id: 'dep', label: 'Dep', help: 'Store the switches in core and advance the address.' },
    { id: 'select', label: 'Selector', help: 'Cycle through STATE, STATUS, AC, MD, MQ and BUS.' },
    { id: 'sw', label: 'SW', help: 'Toggle the external switch. See bit 8 of STATE.' },
    { id: 'ext', label: 'Extd addr', help: 'Field 0 is fixed on this 4K machine.' },
  ]
  pc = 0
  ac = 0
  link = 0
  mq = 0
  ir = 0
  md = 0
  switches = 0
  running = false
  power = true
  output = (_byte: number) => {}
  reader?: () => number | undefined
  punch?: (byte: number) => void
  private select = 2
  /** The HALT key stays down until the operator lifts it. HLT never moves it. */
  private halt = false
  private sw = 0
  private enabled = false
  private delay = false
  private consoleInterrupt = true
  private tapeInterrupt = true
  private printerFlag = false
  private printerDelay = 0
  private punchFlag = false
  private punchDelay = 0
  private reading = false
  private readerFlag = false
  private readerBuffer = 0
  private keyboardBuffer = 0
  private keys = new Uint8Array(4096)
  private head = 0
  private count = 0

  registers() {
    return { PC: this.pc, AC: this.ac, L: this.link, MQ: this.mq, IR: this.ir, MD: this.md,
      SR: this.switches, IE: +this.enabled, IRQ: +this.request }
  }

  private get request() {
    return (this.consoleInterrupt && (this.count > 0 || this.printerFlag)) ||
      (this.tapeInterrupt && (this.readerFlag || this.punchFlag)) || this.drive.interrupt
  }
  private get status() {
    return (this.link << 11) | (+this.request << 9) | (+this.enabled << 7)
  }
  panel(): PanelState {
    // Sample STATE at the fetch boundary. BUS holds the last memory transfer.
    const state = 0o4000 | ((this.ir >>> 9) << 6) | (this.sw << 3)
    const data = [state, this.status, this.ac, this.md, this.mq, this.md][this.select]
    return {
      power: this.power, running: this.running, address: this.pc, switches: this.switches,
      data, display: ['STATE', 'STATUS', 'AC', 'MD', 'MQ', 'BUS'][this.select],
      lights: { select: this.select, sw: this.sw, link: this.link, halt: +this.halt },
    }
  }
  disassemble(address: number) {
    return disassemble(this.memory[address & MASK], address)
  }
  deposit(address: number, value: number) {
    if (this.running || !this.power || !Number.isInteger(address) || address < 0 || address > MASK ||
        !Number.isInteger(value) || value < 0 || value > MASK) return false
    this.memory[address] = this.md = value
    return true
  }
  clearReader() {
    // A reel change discards the old frame but preserves any outstanding RFC.
    this.reading ||= this.readerFlag
    this.readerFlag = false
    this.readerBuffer = 0
  }

  /** INITIALIZE affects I/O flags, AC, Link and interrupt logic. It preserves core and PC. */
  private clear() {
    this.drive.clear()
    this.ac = this.link = 0
    this.enabled = this.delay = false
    this.consoleInterrupt = this.tapeInterrupt = true
    this.printerFlag = this.punchFlag = this.readerFlag = this.reading = false
    this.printerDelay = this.punchDelay = this.count = this.head = 0
    this.keyboardBuffer = this.readerBuffer = 0
  }
  load(image: Assembly) {
    this.power = true
    this.running = this.halt = false
    this.clear()
    this.memory.fill(0)
    for (const [address, word] of image.words) this.memory[address & MASK] = word & MASK
    this.pc = image.start & MASK
    this.mq = this.ir = 0
    this.md = this.memory[this.pc]
    this.select = 2
  }
  action(name: string) {
    if (name === 'power') {
      this.running = this.halt = false
      this.power = !this.power
      if (this.power) this.clear()
    } else if (/^bit(?:[0-9]|1[01])$/.test(name)) this.switches ^= 1 << Number(name.slice(3))
    else if (name === 'sw') this.sw ^= 1
    else if (name === 'select') this.select = (this.select + 1) % 6
    else if (this.power) {
      switch (name) {
        case 'run': this.running = true; this.halt = false; break
        case 'stop': this.running = false; this.halt = true; break
        // Like the other keys, CLEAR is locked out by RUN. It starts no timing cycle.
        case 'reset': if (!this.running) this.clear(); break
        case 'step': this.running = false; this.step(); break
        case 'load': if (!this.running) this.pc = this.switches & MASK; break
        case 'exam':
        case 'dep':
          if (this.running) return
          if (name === 'dep') this.deposit(this.pc, this.switches & MASK)
          this.md = this.memory[this.pc]
          this.pc = (this.pc + 1) & MASK
          this.select = 3
          break
      }
    }
  }

  input(byte: number) {
    if (!this.power || this.count === this.keys.length) return false
    this.keys[(this.head + this.count++) & MASK] = byte | 0o200
    if (this.count === 1) this.keyboardBuffer = this.keys[this.head]
    return true
  }
  private consume() {
    if (!this.count) return
    this.head = (this.head + 1) & MASK
    if (--this.count) this.keyboardBuffer = this.keys[this.head]
  }
  private skip(when: boolean) {
    if (when) this.pc = (this.pc + 1) & MASK
  }
  private iot(word: number) {
    if ((word & 0o7760) === 0o6760) return this.drive.iot(word, this)
    switch (word) {
      case 0o6000: this.skip(this.enabled); this.enabled = false; break // SKON
      case 0o6001: // ION
        if (!this.enabled) this.enabled = this.delay = true
        break
      case 0o6002: this.enabled = false; break
      case 0o6003: this.skip(this.request); break
      case 0o6004: this.ac = this.status; break
      case 0o6005: this.link = this.ac >>> 11; this.enabled = this.delay = true; break
      case 0o6007: this.clear(); break
      case 0o6010: this.tapeInterrupt = true; break
      case 0o6011: this.skip(this.readerFlag); break
      case 0o6012: case 0o6014: case 0o6016:
        if (word & 2) this.ac |= this.readerBuffer
        this.readerFlag = false
        if (word & 4) this.reading = true
        break
      case 0o6020: this.tapeInterrupt = false; break
      case 0o6021: this.skip(this.punchFlag); break
      case 0o6022: this.punchFlag = false; break
      case 0o6024: case 0o6026:
        if (word & 2) this.punchFlag = false
        this.punchDelay = 2
        this.punch?.(this.ac & 255)
        break
      case 0o6030: this.consume(); break
      case 0o6031: this.skip(this.count > 0); break
      case 0o6032: this.ac = 0; this.consume(); break
      case 0o6034: this.ac |= this.keyboardBuffer; break
      case 0o6035: this.consoleInterrupt = !!(this.ac & 1); break
      case 0o6036: this.ac = this.keyboardBuffer; this.consume(); break
      case 0o6040: this.printerFlag = true; break
      case 0o6041: this.skip(this.printerFlag); break
      case 0o6042: this.printerFlag = false; break
      case 0o6044: case 0o6046:
        if (word & 2) this.printerFlag = false
        this.printerDelay = 2
        this.output(this.ac & 255)
        break
      case 0o6045: this.skip(this.count > 0 || this.printerFlag); break
    }
  }
  private operate(word: number) {
    if (!(word & 0o400)) {
      // Group 1: clear, complement, increment, rotate in that order.
      let pair = (this.link << 12) | this.ac
      if (word & 0o200) pair &= 0o10000
      if (word & 0o100) pair &= MASK
      if (word & 0o040) pair ^= MASK
      if (word & 0o020) pair ^= 0o10000
      if (word & 1) pair = (pair + 1) & 0o17777
      const shift = word & 2 ? 2 : 1
      switch (word & 0o014) {
        case 0o010: pair = (pair >>> shift) | (pair << (13 - shift)); break
        case 0o004: pair = (pair << shift) | (pair >>> (13 - shift)); break
        case 0: if (word & 2)
          pair = (pair & 0o10000) | ((pair & 63) << 6) | ((pair & MASK) >>> 6)
      }
      this.link = (pair >>> 12) & 1
      this.ac = pair & MASK
    } else if (!(word & 1)) {
      // Reverse sense inverts the entire OR, so combined SPA SNA means positive.
      const test = ((word & 0o100) && (this.ac & 0o4000)) ||
        ((word & 0o040) && this.ac === 0) || ((word & 0o020) && this.link)
      this.skip(!!test !== !!(word & 0o010))
      if (word & 0o200) this.ac = 0
      if (word & 0o004) this.ac |= this.switches
      if (word & 0o002) this.running = false
    } else {
      // Group 3: the base 8/E includes MQ transfers even without the EAE.
      const oldMQ = this.mq
      if (word & 0o200) this.ac = 0
      if (word & 0o020) { this.mq = this.ac; this.ac = 0 }
      if (word & 0o100) this.ac |= oldMQ
    }
  }
  step() {
    if (!this.power) return
    this.drive.tick(this.memory)
    if (this.printerDelay && !--this.printerDelay) this.printerFlag = true
    if (this.punchDelay && !--this.punchDelay) this.punchFlag = true
    if (this.reading) {
      const byte = this.reader?.()
      if (byte !== undefined) {
        this.readerBuffer = byte & 255
        this.readerFlag = true
        this.reading = false
      }
    }
    if (this.enabled && !this.delay && this.request) {
      this.enabled = false
      this.memory[0] = this.pc
      this.pc = 1
    }
    this.delay = false
    const at = this.pc
    const word = this.ir = this.md = this.memory[at]
    this.pc = (at + 1) & MASK
    const opcode = word >>> 9
    if (opcode === 7) return this.operate(word)
    if (opcode === 6) return this.iot(word)

    let address = operand(word, at)
    if (word & 0o400) {
      if (address >= 0o10 && address <= 0o17)
        this.memory[address] = (this.memory[address] + 1) & MASK
      address = this.md = this.memory[address]
    }
    if (opcode !== 5) this.md = this.memory[address]
    switch (opcode) {
      case 0: this.ac &= this.md; break
      case 1:
        this.ac += this.md
        this.link ^= this.ac >>> 12
        this.ac &= MASK
        break
      case 2:
        this.memory[address] = this.md = (this.md + 1) & MASK
        this.skip(this.md === 0)
        break
      case 3: this.memory[address] = this.md = this.ac; this.ac = 0; break
      case 4:
        this.memory[address] = this.md = this.pc
        this.pc = (address + 1) & MASK
        break
      case 5: this.pc = address; break
    }
  }
}

export function createMachine(): Computer {
  const machine = new PDP8E()
  machine.load(assemble(programs[0].source))
  return machine
}
