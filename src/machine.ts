import { H316, assemble, disassemble, type Image, oct } from './cpu'
import { ADM3A } from './adm'
import { Paper, menuPrintout } from './paper'
import { TapeDeck } from './paper-tape'
import { menuForCode, type Menu } from '../machines/h316/programs/lessons'
import type { PanelState } from './panel'
import { library, type Job } from '../machines/h316/programs'
import { printerTest } from '../machines/h316/tapes'
export { library, teletype, teletypePrograms, teletypeProgram, type Job, type BuiltIn } from '../machines/h316/programs'

export type TtyMode = 'line' | 'local' | 'off'
export const registers = ['A', 'B', 'OP', 'P/Y', 'M']
export const modes = ['Run', 'Single instruction', 'Memory access']

/** The front panel and the guided controls share one processor and core. */
export class Machine {
  cpu = new H316()
  readonly crt = new ADM3A()
  readonly paper = new Paper()
  readonly tape = new TapeDeck(printerTest())
  ttyMode: TtyMode = 'line'
  timedTeletype = false
  onImpression?: (frame: number, punched: boolean) => void
  power = true
  running = false
  readonly breakpoints = new Set<number>()
  readonly trace: string[] = []
  tracing = false
  private stoppedAt?: number
  get atBreakpoint() {
    return !this.running && this.stoppedAt === this.cpu.pc && this.breakpoints.has(this.cpu.pc)
  }
  program: Job = 'chase'
  image!: Image
  register = 0
  mode = 0
  store = false
  increment = false
  buffer = 0
  pressed = ''
  custom = ''
  attempts: { value: number; result: number }[] = []
  menu?: Menu
  terms: number[] = []
  phase: 'ready' | 'paused' | 'halted' = 'ready'
  submitted?: number
  constructor() {
    this.cpu.teletypeIdle = () => this.crt.connected || (this.ttyMode === 'line' && (!this.timedTeletype || !this.paper.pending))
    this.cpu.onOutput = (_, frame) => {
      if (this.crt.connected) {
        // Our 316 listings use LF alone to start a new line. Expand it only
        // in the museum adapter, leaving the original OTA frame intact.
        if ((frame & 127) === 10) this.crt.write(13)
        this.crt.write(frame)
      } else this.paper.enqueueFrame(frame)
    }
    this.paper.onStrike = (frame) => {
      const before = this.tape.position
      this.tape.capture(frame)
      this.onImpression?.(frame, this.tape.position > before)
    }
    this.load('chase')
  }

  /** Buffer type-ahead while the echo listing briefly reverses the line. */
  get receives() {
    return this.ttyMode === 'line' && (this.cpu.receiving || this.program === 'echo')
  }

  ttyKey(char: string) {
    if (this.crt.connected) {
      if (!this.crt.locked) this.cpu.input += char
      return
    }
    if (this.ttyMode === 'off') return
    if (this.receives) this.cpu.input += char
    else this.paper.enqueue(char === '\r' ? '\n' : char)
  }

  // Guided programs return their results in A. Keep these printouts separate
  // from the raw stream of bytes actually sent by OTA 4.
  private printResult(text: string) {
    if (this.crt.connected) {
      for (const ch of text.replaceAll('\n', '\r\n')) this.crt.write(ch.charCodeAt(0))
      return
    }
    if (this.ttyMode !== 'line') return
    if (this.paper.needsLineFeed) this.paper.enqueue('\n')
    this.paper.enqueue(text)
  }

  load(id: Job, source = this.custom) {
    const next = assemble(id === 'custom' ? source : library[id].source)
    if (id === 'custom') this.custom = source
    this.image = next
    this.program = id
    this.breakpoints.clear()
    this.reset()
  }
  reset() {
    if (this.tape.activity === 'read' && this.tape.reel.destination !== 'list') this.tape.stop()
    this.power = true
    this.crt.clear()
    this.cpu.load(this.image)
    this.initialize()
    this.attempts = []
    this.terms = []
    this.store = this.increment = false
    if (this.program === 'game')
      this.cpu.memory[this.image.labels.TARGET] = 1 + Math.floor(Math.random() * 63)
    if (this.program === 'chase') this.cpu.a = this.cpu.memory[this.image.labels.LIGHTS]
    if (this.hasInput) this.cpu.a = this.input
  }
  private initialize() {
    this.running = false
    this.stoppedAt = undefined
    this.trace.length = 0
    this.register = this.mode = 0
    this.menu = this.submitted = undefined
    this.phase = 'ready'
    this.buffer = this.cpu.memory[this.cpu.pc]
  }
  get hasInput() {
    return this.program === 'game' || this.program === 'kitchen'
  }
  get input() {
    return this.cpu.memory[this.image.labels.INPUT]
  }
  /** The halt word lies outside the loaded program, as in empty core at 0000 after master clear. */
  get stoppedOutside() {
    return this.phase === 'halted' && !this.image.words.has((this.cpu.pc - 1) & 4095)
  }
  get won() {
    return this.program === 'game' && this.attempts.at(-1)?.result === 3
  }
  get source() {
    return this.program === 'custom' ? this.custom : library[this.program].source
  }
  get word() {
    const c = this.cpu
    return [c.a, c.b, c.op, c.pc, this.buffer][this.register]
  }
  get panel(): PanelState {
    return {
      power: this.power,
      word: this.word,
      register: this.register,
      running: this.running,
      senses: this.cpu.senses,
      mode: this.mode,
      pressed: this.pressed,
      store: this.store,
      increment: this.increment,
    }
  }
  deposit(address: number, value: number) {
    if (!this.power || this.running) return false
    const input = this.hasInput && address === this.image.labels.INPUT
    if (input && this.submitted !== undefined) return false
    this.cpu.memory[address & 4095] = value
    if (address === this.cpu.pc) this.buffer = value & 65535
    if (input) {
      this.cpu.a = value & 65535
      this.menu = undefined
      this.phase = 'ready'
    }
    return true
  }
  inputWord(value: number) {
    if (!this.hasInput || this.submitted !== undefined || this.won || this.running || !this.power) return
    this.register = 0
    this.deposit(this.image.labels.INPUT, value)
    this.menu = undefined
    this.phase = 'ready'
  }
  private setWord(word: number) {
    const cpu = this.cpu
    switch (this.register) {
      case 0:
        if (this.hasInput && this.submitted === undefined && !this.won) this.inputWord(word)
        else cpu.a = word
        break
      case 1:
        cpu.b = word
        break
      case 3:
        cpu.pc = word & 4095
        this.buffer = cpu.memory[cpu.pc]
        break
      case 4:
        this.buffer = word
        break
    }
  }
  private begin() {
    if (this.hasInput && this.submitted === undefined) {
      this.submitted = this.input
      this.menu = undefined
    }
  }
  run() {
    if (!this.power || this.won) return
    this.begin()
    this.mode = 0
    this.running = true
  }
  pause() {
    if (this.running) this.phase = 'paused'
    this.running = false
  }
  step() {
    if (!this.power || this.won) return
    this.pause()
    this.begin()
    this.mode = 1
    this.execute()
  }
  tick(count: number) {
    for (let i = 0; i < count && this.running; i++) {
      // Resume through the stopped instruction once, even in a one-word loop.
      if (this.breakpoints.has(this.cpu.pc) && this.stoppedAt !== this.cpu.pc) {
        this.stoppedAt = this.cpu.pc
        this.pause()
        break
      }
      this.execute()
    }
  }
  private execute() {
    const c = this.cpu
    this.stoppedAt = undefined
    if (this.tracing) {
      this.trace.unshift(oct(c.pc, 4) + '  ' + disassemble(c.memory[c.pc], c.pc))
      if (this.trace.length > 24) this.trace.pop()
    }
    c.step()
    this.buffer = c.memory[c.pc]
    this.phase = c.halted ? 'halted' : 'paused'
    if (!c.halted) return
    this.running = false
    const input = this.submitted
    this.submitted = undefined
    if (c.error || this.stoppedOutside) return
    if (this.program === 'game' && input !== undefined) {
      this.attempts.push({ value: input, result: c.a })
      const hint = ['INVALID - USE 1 TO 63', 'TRY HIGHER', 'TRY LOWER', 'CORRECT'][c.a]
      this.printResult('GUESS ' + input + '    ' + (hint ?? 'UNKNOWN RESULT') + '\n')
      this.register = 0
    }
    if (this.program === 'fibonacci') {
      this.terms.push(c.a)
      this.terms = this.terms.slice(-7)
      this.printResult('FIBONACCI    ' + c.a + '\n')
    }
    if (this.program === 'kitchen') {
      this.menu = menuForCode(c.a)
      this.printResult(this.menu ? menuPrintout(this.menu) : 'KITCHEN COMPUTER    INVALID MENU NUMBER\n')
      this.register = 0
    }
  }
  action(key: string): string {
    if (key === 'power') {
      this.pause()
      this.power = !this.power
      return this.power ? 'Power restored' : 'Power off'
    }
    if (!this.power) return 'Turn on the power first'
    if (key.startsWith('sense')) {
      const n = Number(key.slice(5))
      this.cpu.senses ^= 1 << n
      return ''
    }
    if (key.startsWith('reg')) {
      this.register = Number(key.slice(3))
      return ''
    }
    if (key === 'mode') {
      this.pause()
      this.mode = (this.mode + 1) % 3
      return modes[this.mode]
    }
    if (key === 'start') {
      if (this.running) {
        this.pause()
        return 'Paused'
      }
      if (this.mode === 1) this.step()
      else if (this.mode === 0) this.run()
      else {
        if (this.increment) this.cpu.pc = (this.cpu.pc + 1) & 4095
        const addr = this.cpu.pc
        if (this.store && !this.deposit(addr, this.buffer))
          return 'Finish the current input before storing a new one'
        this.buffer = this.cpu.memory[addr]
        this.register = 4
        return (
          (this.store ? 'Stored ' : 'Fetched ') +
          oct(this.buffer) +
          (this.store ? ' at ' : ' from ') +
          oct(addr, 4)
        )
      }
      return ''
    }
    if (this.running) return 'Pause before changing data'
    if (key === 'master') {
      const mode = this.mode
      this.cpu.masterClear()
      this.initialize()
      this.mode = mode
      this.attempts = []
      this.terms = []
      return 'Master clear · P is 0000. Press Restart to run the program again.'
    }
    if (key === 'increment' || key === 'store' || key === 'fetch') {
      this.mode = 2
      if (key === 'increment') this.increment = !this.increment
      else this.store = key === 'store'
      return 'MA · ' + (this.store ? 'Store' : 'Fetch') + (this.increment ? ' at P + 1' : ' at P')
    }
    if (key.startsWith('bit') || key === 'clear') {
      if (this.register === 2) return 'Operation display is read-only'
      const old = this.hasInput && this.phase === 'halted' && this.register === 0 ? 0 : this.word
      this.setWord(key === 'clear' ? 0 : old ^ (0x8000 >>> Number(key.slice(3))))
    }
    return ''
  }
}
