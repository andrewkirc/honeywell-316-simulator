import type { Assembly, Computer, PanelState } from '../../src/computer'
import { assemble, ramSize } from './assembler'
import { Intel8080, HLTA, INP, INT, M1, MEMR, OUT, READ, STACK } from './cpu'
import { disassemble } from './opcodes'
import { FloppyDrive } from './floppy'
import { programs } from './programs'
import { decodeTape, encodeTape, tapes, validate } from './tapes'

// Both 6850 channels accept back-to-back writes. The museum's paper queue
// supplies the physical printing rate. Bit 7 enables receive interrupts;
// transmit interrupts are selected by bits 6:5 equal to 01.
function irq(control: number, ready: boolean) {
  return (!!(control & 128) && ready) || (control & 0x60) === 0x20
}

function status(control: number, ready: boolean) {
  return (irq(control, ready) ? 128 : 0) | 2 | +ready
}

export class Altair implements Computer {
  readonly radix = 16
  readonly addressBits = 16
  readonly wordBits = 8
  readonly memory = new Uint8Array(ramSize)
  readonly drive = new FloppyDrive()
  readonly programs = programs
  readonly tapes = tapes()
  readonly tapeFormat = 'Intel HEX'
  readonly assemble = assemble
  readonly encodeTape = encodeTape
  readonly decodeTape = decodeTape
  readonly controls = [
    { id: 'examine', label: 'Examine', help: 'Set PC from all 16 switches and read that address.' },
    { id: 'next', label: 'Examine next', help: 'Advance PC and read the next byte.' },
    { id: 'deposit', label: 'Deposit', help: 'Write switches A7–A0 to the current address.' },
    { id: 'depositNext', label: 'Deposit next', help: 'Advance PC before writing the low byte.' },
    { id: 'clear', label: 'Clear', help: 'Reset the disk controller and both serial channels. Discard pending input.' },
    { id: 'protect', label: 'Protect', help: 'Block writes to the selected 4 KB memory board.' },
    { id: 'unprotect', label: 'Unprotect', help: 'Allow writes to the memory board.' },
  ]
  switches = 0
  running = false
  power = true
  output = (_byte: number) => {}
  reader?: () => number | undefined
  punch?: (byte: number) => void
  private keys: number[] = []
  private tapeByte?: number
  private terminalControl = 0
  private tapeControl = 0
  readonly cpu = new Intel8080(this.memory, port => this.read(port), (port, n) => this.write(port, n))

  /** Halted with interrupts enabled. The clock keeps running until a request arrives. */
  get waiting() { return this.running && this.cpu.halted && this.cpu.interrupts }

  get pc() { return this.cpu.pc }
  // A new address also ends a wait for an interrupt.
  set pc(value: number) { this.cpu.pc = value & 0xffff; this.cpu.halted = false }

  registers() {
    const c = this.cpu
    return { PC: c.pc, SP: c.sp, A: c.a, F: c.f, B: c.r[0], C: c.r[1], D: c.r[2], E: c.r[3],
      H: c.r[4], L: c.r[5], IE: +c.interrupts }
  }

  panel(): PanelState {
    const c = this.cpu
    const bus = (this.running && c.cycles > 0) || !!(c.status & INT)
    const s = bus ? c.status : c.halted ? HLTA | MEMR | READ : MEMR | M1 | READ
    const address = bus ? c.address : c.pc
    return {
      power: this.power, running: this.running, switches: this.switches,
      address, data: bus ? c.data : this.memory[address] ?? 0xff,
      lights: {
        MEMR: +!!(s & MEMR), INP: +!!(s & INP), M1: +!!(s & M1), OUT: +!!(s & OUT),
        HLTA: +!!(s & HLTA), STACK: +!!(s & STACK), WO: +!!(s & READ), INT: +!!(s & INT),
        INTE: +c.interrupts, PROT: +(c.protectedRAM && address < ramSize), WAIT: +!this.running, HLDA: 0,
      },
    }
  }

  disassemble(address: number) {
    return disassemble(this.memory, address)
  }

  deposit(address: number, value: number) {
    if (!this.power || this.running || this.cpu.protectedRAM || !Number.isInteger(address)
      || address < 0 || address >= ramSize || !Number.isInteger(value) || value < 0 || value > 255) return false
    this.memory[address] = value
    return true
  }

  load(image: Assembly) {
    validate(image)
    this.power = true
    this.running = false
    const c = this.cpu
    c.reset()
    c.r.fill(0)
    c.f = 2
    c.cycles = c.sp = c.status = 0
    c.protectedRAM = false
    this.clear()
    this.memory.fill(0)
    for (const [at, byte] of image.words) this.memory[at] = byte
    this.pc = image.start
  }

  clearReader() { this.tapeByte = undefined }

  private clear() {
    this.drive.reset()
    this.keys.length = 0
    this.clearReader()
    this.terminalControl = this.tapeControl = 0
  }

  input(byte: number) {
    if (!this.power || this.keys.length >= 128) return false
    this.keys.push(byte & 255)
    return true
  }

  private tapeReady() {
    if (this.tapeByte === undefined) this.tapeByte = this.reader?.()
    return this.tapeByte !== undefined
  }

  private read(port: number): number {
    switch (port) {
      case 8: case 9: case 10: return this.drive.input(port, this.cpu.interrupts)
      case 0x10: return status(this.terminalControl, !!this.keys.length)
      case 0x11: return this.keys.shift() ?? 0
      case 0x12: return status(this.tapeControl, this.tapeReady())
      case 0x13: {
        if (!this.tapeReady()) return 0
        const n = this.tapeByte!
        this.clearReader()
        return n
      }
      case 0xff: return this.switches >>> 8
      default: return 255
    }
  }

  private write(port: number, byte: number) {
    const reset = (byte & 3) === 3
    switch (port) {
      case 8: case 9: case 10: this.drive.output(port, byte); break
      case 0x10:
        this.terminalControl = reset ? 0 : byte
        if (reset) this.keys.length = 0
        break
      case 0x11: this.output(byte); break
      case 0x12:
        this.tapeControl = reset ? 0 : byte
        if (reset) this.clearReader()
        break
      case 0x13: this.punch?.(byte); break
    }
  }

  action(name: string) {
    const c = this.cpu
    if (/^bit(?:[0-9]|1[0-5])$/.test(name)) {
      this.switches ^= 1 << Number(name.slice(3))
      return
    }
    if (name === 'power') {
      this.running = false
      this.power = !this.power
      // Preserve the user's deposited bytes during a simulated power cycle.
      if (this.power) {
        c.reset()
        c.status = 0
        c.protectedRAM = false
        this.clear()
      }
      return
    }
    if (!this.power) return
    switch (name) {
      case 'run': if (!c.interrupts) c.halted = false; this.running = true; return
      case 'stop': this.running = false; return
      case 'step': this.running = false; this.step(); return
      // RESET leaves the RUN/STOP latch alone, so a running program starts over at 0000.
      case 'reset': c.reset(); this.drive.reset(); c.status = c.cycles = 0; return
      case 'clear': this.clear(); return
    }
    if (this.running) return
    if (name === 'protect' || name === 'unprotect') {
      if (this.pc < ramSize) c.protectedRAM = name === 'protect'
      return
    }
    if (name === 'examine') this.pc = this.switches
    else if (name === 'next' || name === 'depositNext') this.pc++
    else if (name !== 'deposit') return
    c.halted = false
    c.status = 0
    if (name === 'deposit' || name === 'depositNext') this.deposit(this.pc, this.switches & 255)
  }

  step() {
    if (!this.power) return
    const c = this.cpu
    const interrupt = this.drive.interrupt || irq(this.terminalControl, !!this.keys.length) ||
      irq(this.tapeControl, !!(this.tapeControl & 128) && this.tapeReady())
    // While waiting, only the disk turns. HLTA stays lit.
    if (this.waiting && !interrupt) return this.drive.tick(4)
    c.halted = false
    const before = c.cycles
    if (c.interrupts) this.drive.interrupt = false
    c.step(interrupt ? 7 : undefined)
    this.drive.tick(c.cycles - before)
    if (c.halted && !c.interrupts) this.running = false
  }
}

export function createMachine(): Computer {
  const machine = new Altair()
  machine.load(assemble(programs[0].source))
  return machine
}
