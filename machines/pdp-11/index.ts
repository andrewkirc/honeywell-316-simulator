import type { Assembly, Computer, PanelState } from '../../src/computer'
import { assemble, disassemble } from './assembler'
import { PDP11, isRegister } from './core'
import { RK05, systemPack } from './rk05'
import { programs } from './programs'
import { tapes, encodeTape, decodeTape } from './tapes'

/** The panel sees 18 physical address bits. Instructions and the debugger
 * use 16-bit byte addresses in the current process's virtual address space. */
export class Eleven implements Computer {
  readonly radix = 8
  readonly addressBits = 18
  readonly wordBits = 16
  readonly memoryStride = 2
  readonly programs = programs
  readonly tapes = tapes
  readonly tapeFormat = 'DEC absolute binary'
  readonly core: PDP11
  readonly drive: RK05
  readonly memory: Uint8Array
  readonly controls = [
    { id: 'load', label: 'Load addr', help: 'Copy the switches to the console address for Examine, Deposit and Start. The program counter stays put.' },
    { id: 'exam', label: 'Examine', help: 'Read a word of physical memory or a device register. 777700 to 777707 are R0 to R7. Repeat to read on. A missing address shows 177570.' },
    { id: 'dep', label: 'Deposit', help: 'Store the lower 16 switches. Repeat to deposit successive words.' },
    { id: 'enable', label: 'Enable / Halt', help: 'Lower to halt. In Halt, Continue executes one instruction.' },
    { id: 'cont', label: 'Continue', help: 'Resume where the processor stopped. In Halt, execute one instruction.' },
    { id: 'start', label: 'Start', help: 'With the processor stopped, initialize and run from the console address. In Halt, initialize only.' },
  ]
  power = true
  running = false
  private enabled = true
  private addr = 0
  private value = 0
  /** Console address. Programs never change it. The manual calls it R(TEMPC). */
  private loaded = 0
  private last = ''
  private image?: Assembly
  /** After an initialize, tells whether the program to start is still in core. */
  overwritten = false
  output = (_byte: number) => {}
  assemble = assemble
  encodeTape = encodeTape
  decodeTape = decodeTape
  constructor(gz: Uint8Array) {
    const pack = systemPack(gz)
    const data = new Uint8Array(pack.length)
    const c = this.core = new PDP11(data)
    c.switches = 1
    this.drive = new RK05(c, data, pack)
    this.memory = new Uint8Array(c.ram.buffer, c.ram.byteOffset, 65536)
    c.output = byte => this.output(byte & 127)
  }
  get pc() { return this.core.r[7] }
  set pc(n: number) { this.core.r[7] = n }
  get switches() { return this.core.switches }
  set switches(n: number) { this.core.switches = n & 0o777777 }
  registers() {
    const [R0,R1,R2,R3,R4,R5,SP,PC] = this.core.r
    return { R0,R1,R2,R3,R4,R5,SP,PC, PS: this.core.ps }
  }
  readMemory = (address: number) => this.core.peek(address & 0xffff)
  disassemble(address: number) { return disassemble(address, this.readMemory) }
  deposit(address: number, value: number) {
    return !(address & 1) && this.core.poke(address, value)
  }
  panel(): PanelState {
    const c = this.core
    return {
      power: this.power, running: this.running, switches: this.switches,
      address: this.addr, data: this.value,
      lights: {
        enable: Number(this.enabled), user: Number(!!(c.ps & 0xc000)), console: +!this.running,
        proc: +(this.running && !c.waiting), bus: +(this.running && !c.waiting), wait: +c.waiting,
        // Load addr, Examine and Deposit display a physical address.
        virtual: +(c.mmu && !this.last),
      },
    }
  }
  get idle() { return this.running && this.core.idle }
  input(byte: number) { return this.power && this.core.input(byte & 127) }
  private initialize() {
    this.running = false
    this.last = ''
    const switches = this.switches
    this.core.reset()
    this.switches = switches
  }
  /** System clear from the console or power key. UNIX reuses the memory that
   * held its bootstrap, so restarting it takes a fresh load. */
  private clear() {
    this.initialize()
    this.pc = this.addr = this.loaded & ~1
    this.value = this.core.ps
    this.overwritten = !!this.image && [...this.image.words].some(([at, word]) => this.core.ram[at >> 1] !== word)
  }
  load(image: Assembly) {
    this.power = true
    this.initialize()
    this.image = image
    this.overwritten = false
    this.core.ram.fill(0)
    for (const [at, word] of image.words) this.core.ram[at >> 1] = word
    this.enabled = true
    this.pc = this.addr = this.loaded = image.start
    this.value = this.readMemory(this.pc)
  }
  action(name: string) {
    if (name === 'power') {
      this.power = !this.power
      this.clear()
      return
    }
    if (name.startsWith('bit')) {
      this.switches ^= 1 << Number(name.slice(3))
      return
    }
    if (!this.power) return
    if (name === 'enable') {
      this.enabled = !this.enabled
      if (!this.enabled && this.running) {
        this.running = false
        this.addr = this.pc
        this.value = this.core.ps
      }
      return
    }
    if (name === 'stop') { this.running = false; return }
    if (name === 'run' || name === 'cont' || name === 'step') {
      this.last = ''
      this.core.halted = false
      if (name === 'step' || (name === 'cont' && !this.enabled)) {
        // The console can leave a WAIT. The next instruction runs.
        this.core.waiting = false
        this.step()
      }
      else this.enabled = this.running = true
      return
    }
    if (name === 'start' && this.running) throw Error('Start has no effect while the processor is running.')
    if (name === 'reset' || name === 'start') {
      this.clear()
      this.running = name === 'start' && this.enabled
      return
    }
    if (this.running) throw Error('Halt the processor before using the address switches.')
    if (name === 'load') {
      this.addr = this.loaded = this.switches
      this.value = this.switches & 0xffff
    } else if (name === 'exam' || name === 'dep') {
      const step = this.last !== name ? 0 : isRegister(this.loaded) ? 1 : 2
      const addr = (this.loaded + step) & 0o777777
      this.addr = this.loaded = isRegister(addr) ? addr : addr & ~1
      if (name === 'dep') {
        this.value = this.switches & 0xffff
        this.core.deposit(this.addr, this.value)
      } else {
        // A bus timeout leaves the switch register address in the lamps.
        this.value = this.core.examine(this.addr) ?? 0o177570
      }
    }
    this.last = name
  }
  step() {
    if (!this.power) return
    const c = this.core
    c.step()
    this.addr = this.pc
    // HALT shows R0, a single step PS and WAIT its own instruction. The data
    // paths change too fast to follow at speed, so a running program shows R0.
    this.value = c.halted ? c.r[0] : !this.running ? c.ps : c.waiting ? 1 : c.r[0]
    if (c.halted) this.running = false
  }
}

export function createMachine(image: string) {
  const binary = atob(image.slice(image.indexOf(',') + 1))
  const gz = new Uint8Array(binary.length)
  for (let i = 0; i < gz.length; i++) gz[i] = binary.charCodeAt(i)
  return new Eleven(gz)
}
