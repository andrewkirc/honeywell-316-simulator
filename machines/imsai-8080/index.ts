import type { Assembly, Computer, PanelState } from '../../src/computer'
import { assemble, ramSize } from '../altair-8800/assembler'
import { Intel8080, HLTA, INP, INT, M1, MEMR, OUT, READ, STACK } from '../altair-8800/cpu'
import { disassemble } from '../altair-8800/opcodes'
import { decodeTape, encodeTape, validate } from '../altair-8800/tapes'
import { programs } from './programs'
import { SerialChannel } from './sio'
import { tapes } from './tapes'

export class Imsai implements Computer {
  readonly radix = 16
  readonly addressBits = 16
  readonly wordBits = 8
  readonly memory = new Uint8Array(ramSize)
  readonly programs = programs
  readonly tapes = tapes()
  readonly tapeFormat = 'Intel HEX'
  readonly assemble = assemble
  readonly encodeTape = encodeTape
  readonly decodeTape = decodeTape
  readonly controls = [
    { id: 'examine', label: 'Examine', help: 'Read the address set by all 16 paddles.' },
    { id: 'next', label: 'Examine next', help: 'Advance one address and display that byte.' },
    { id: 'deposit', label: 'Deposit', help: 'Write the right eight paddles to this address.' },
    { id: 'depositNext', label: 'Deposit next', help: 'Advance one address and write the right eight paddles.' },
    { id: 'clear', label: 'External clear', help: 'Clear pending input and reinitialize both serial channels.' },
  ]
  power = true
  running = false
  switches = 0
  output = (_byte: number) => {}
  reader?: () => number | undefined
  punch?: (byte: number) => void
  private keys: number[] = []
  private lamps = 0
  private console = new SerialChannel(() => this.keys.shift(), b => this.output(b))
  private tape = new SerialChannel(() => this.reader?.(), b => this.punch?.(b))
  readonly cpu = new Intel8080(this.memory, port => this.read(port), (port, b) => this.write(port, b))

  constructor() { this.clear() }

  get pc() { return this.cpu.pc }
  set pc(value: number) { this.cpu.pc = value & 0xffff }

  registers() {
    const c = this.cpu
    return { PC: c.pc, SP: c.sp, A: c.a, F: c.f, B: c.r[0], C: c.r[1], D: c.r[2], E: c.r[3],
      H: c.r[4], L: c.r[5], IE: +c.interrupts, PO: this.lamps }
  }

  panel(): PanelState {
    const c = this.cpu
    const bus = this.running && c.cycles > 0
    const s = bus ? c.status : c.halted ? HLTA | MEMR | READ : MEMR | M1 | READ
    const address = bus ? c.address : c.pc
    return {
      power: this.power, running: this.running, switches: this.switches,
      address, data: bus ? c.data : this.memory[address] ?? 0xff,
      lights: {
        MEMR: +!!(s & MEMR), INP: +!!(s & INP), M1: +!!(s & M1), OUT: +!!(s & OUT),
        HLTA: +!!(s & HLTA), STACK: +!!(s & STACK), WO: +!!(s & READ), INT: +!!(s & INT),
        INTE: +c.interrupts, RUN: +this.running, WAIT: +!this.running, HLDA: 0, PO: this.lamps,
      },
    }
  }

  disassemble(address: number) { return disassemble(this.memory, address) }

  deposit(address: number, value: number) {
    if (!this.power || this.running || !Number.isInteger(address) || address < 0 || address >= ramSize
      || !Number.isInteger(value) || value < 0 || value > 255) return false
    this.memory[address] = value
    return true
  }

  load(image: Assembly) {
    validate(image)
    this.power = true
    this.reset()
    this.cpu.r.fill(0)
    this.cpu.f = 2
    this.cpu.sp = 0
    this.memory.fill(0)
    for (const [at, byte] of image.words) this.memory[at] = byte
    this.pc = image.start
  }

  private reset() {
    this.running = false
    this.cpu.reset()
    this.cpu.cycles = 0
    this.lamps = 0
    this.clear()
  }

  private clear() {
    this.keys.length = 0
    // Museum convenience for hand entry and short listings. Programs are
    // free to reset each 8251 and install their own mode and command words.
    for (const channel of [this.console, this.tape]) {
      channel.reset()
      channel.control(0x4e)
      channel.control(0x37)
    }
  }

  clearReader() { this.tape.clearReader() }

  input(byte: number) {
    if (!this.power || this.keys.length >= 128) return false
    this.keys.push(byte & 255)
    return true
  }

  // Jumper-select base 00H. A1 selects channel A, A2 selects B, A0
  // selects status/command. The CP-A decodes FFH independently.
  private read(port: number) {
    switch (port) {
      case 2: return this.console.read()
      case 3: return this.console.status()
      case 4: return this.tape.read()
      case 5: return this.tape.status()
      case 0xff: return this.switches >>> 8
      default: return 0xff
    }
  }

  private write(port: number, byte: number) {
    switch (port) {
      case 2: this.console.write(byte); break
      case 3: this.console.control(byte); break
      case 4: this.tape.write(byte); break
      case 5: this.tape.control(byte); break
      case 0xff: this.lamps = byte ^ 0xff; break // A zero lights the corresponding LED.
    }
  }

  action(name: string) {
    if (/^bit(?:[0-9]|1[0-5])$/.test(name)) {
      this.switches ^= 1 << Number(name.slice(3))
      return
    }
    if (name === 'power') {
      this.power = !this.power
      this.reset()
      return
    }
    if (!this.power) return
    switch (name) {
      case 'run': this.cpu.halted = false; this.running = true; return
      case 'stop': this.running = false; return
      case 'reset': this.reset(); return
      case 'clear': this.clear(); return
    }
    if (this.running) return
    if (name === 'step') return this.step()
    if (name === 'examine') this.pc = this.switches
    else if (name === 'next' || name === 'depositNext') this.pc++
    else if (name !== 'deposit') return
    this.cpu.halted = false
    this.cpu.cycles = 0
    if (name === 'deposit' || name === 'depositNext') this.deposit(this.pc, this.switches & 255)
  }

  step() {
    if (!this.power) return
    this.cpu.halted = false
    this.cpu.step()
    if (this.cpu.halted) this.running = false
  }
}

export function createMachine(): Computer {
  const machine = new Imsai()
  machine.load(assemble(programs[0].source))
  return machine
}
