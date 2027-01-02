import type { Assembly, Computer, PanelState } from '../../src/computer'
import { assemble, disassemble } from './assembler'
import { PDP11 } from './core'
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
    { id: 'load', label: 'Load addr', help: 'Copy the switches to the physical address register. Use even addresses.' },
    { id: 'exam', label: 'Examine', help: 'Read a word. Repeated reads advance by two bytes.' },
    { id: 'dep', label: 'Deposit', help: 'Store the lower 16 switches. Repeat to deposit successive words.' },
    { id: 'enable', label: 'Enable / Halt', help: 'Lower to halt. In Halt, Continue executes one instruction.' },
    { id: 'cont', label: 'Continue', help: 'Resume at the program counter or single-step in Halt.' },
    { id: 'start', label: 'Start', help: 'Initialize the processor and start at the loaded address when enabled.' },
  ]
  power = true
  running = false
  private enabled = true
  private addr = 0
  private value = 0
  private last = ''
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
        proc: +(this.running && !c.waiting), bus: +(this.running && !c.waiting), virtual: +c.mmu, wait: +c.waiting,
      },
    }
  }
  input(byte: number) { return this.power && this.core.input(byte & 127) }
  private initialize() {
    this.running = false
    this.last = ''
    const switches = this.switches
    this.core.reset()
    this.switches = switches
  }
  load(image: Assembly) {
    this.initialize()
    this.core.ram.fill(0)
    for (const [at, word] of image.words) this.core.ram[at >> 1] = word
    this.enabled = true
    this.pc = this.addr = image.start
    this.value = this.readMemory(this.pc)
  }
  action(name: string) {
    if (name === 'power') {
      this.power = !this.power
      this.initialize()
      this.pc = this.addr
      return
    }
    if (name.startsWith('bit')) {
      this.switches ^= 1 << Number(name.slice(3))
      return
    }
    if (!this.power) return
    if (name === 'enable') {
      this.enabled = !this.enabled
      if (!this.enabled) this.running = false
      return
    }
    if (name === 'stop') { this.running = false; return }
    if (name === 'run' || name === 'cont' || name === 'step') {
      this.last = ''
      this.core.halted = false
      if (name === 'step' || (name === 'cont' && !this.enabled)) this.step()
      else this.enabled = this.running = true
      return
    }
    if (name === 'reset' || name === 'start') {
      this.initialize()
      this.pc = this.addr
      this.running = name === 'start' && this.enabled
      return
    }
    if (this.running) throw Error('Halt the processor before using the address switches.')
    if (name === 'load') {
      this.addr = this.switches & ~1
      this.pc = this.addr
    } else if (name === 'exam' || name === 'dep') {
      const addr = (this.addr + (this.last === name ? 2 : 0)) & 0o777777
      if (addr >= this.core.ram.byteLength) throw Error('Select a physical RAM address below 400000 octal.')
      this.addr = addr
      if (name === 'dep') this.core.ram[addr >> 1] = this.switches
      this.value = this.core.ram[addr >> 1]
    }
    this.last = name
  }
  step() {
    if (!this.power) return
    this.core.step()
    this.addr = this.pc
    this.value = this.core.halted ? this.core.r[0] : !this.running ? this.core.ps :
      this.core.displayWritten ? this.core.display : this.core.r[0]
    if (this.core.halted) this.running = false
  }
}

export function createMachine(image: string) {
  const binary = atob(image.slice(image.indexOf(',') + 1))
  const gz = new Uint8Array(binary.length)
  for (let i = 0; i < gz.length; i++) gz[i] = binary.charCodeAt(i)
  return new Eleven(gz)
}
