import { H316, assemble, type Image, oct } from './cpu'
import { Paper, menuPrintout } from './paper'
import { TapeDeck, printerTest } from './paper-tape'
import { menuForCode, programs, type Menu } from './programs'
import type { PanelState } from './panel'
import { lunar } from './lunar'
import { lab } from './lab'
import { primes, sonar } from './exhibits'

export const teletype = {
  title: 'Teletype greeting',
  description: 'Print a message one character at a time. Open the editor to change the text.',
  source: `        ORG 100
START:  OCP 104
        LDA BASE
        STA PTR
NEXT:   LDA* PTR
        SZE
        JMP SEND
        HLT
        JMP START
SEND:   OTA 4
        JMP SEND
        IRS PTR
        JMP NEXT
BASE:   WORD MSG
PTR:    OCT 0
MSG:    TEXT "HELLO FROM THE H316!\\n"
        DEC 0
        END START`,
}
const echo = {
  title: 'Teletype echo',
  description:
    'Press Run, then type a line on the teletype. The H316 reads each key and sends it back to the printer. Return ends the line.',
  source: `        ORG 100
START:  OCP 4
READ:   INA 1004
        JMP READ
        OCP 104
        CAS CR
        JMP SEND
        LDA LF
SEND:   OTA 4
        JMP SEND
        SUB LF
        SZE
        JMP START
        HLT
        JMP START
CR:     DEC 13
LF:     DEC 10
        END START`,
}
export const teletypePrograms = { lunar, sonar, lab, primes }
export const library = { ...programs, tty: teletype, echo, ...teletypePrograms }
export type BuiltIn = keyof typeof library
export type Job = BuiltIn | 'custom'
export function teletypeProgram(id: Job) {
  return Object.hasOwn(teletypePrograms, id)
    ? teletypePrograms[id as keyof typeof teletypePrograms]
    : undefined
}
export type TtyMode = 'line' | 'local' | 'off'
export const registers = ['A', 'B', 'OP', 'P/Y', 'M']
export const modes = ['Run', 'Single instruction', 'Memory access']

/** The front panel and the guided controls share one processor and core. */
export class Machine {
  cpu = new H316()
  readonly paper = new Paper()
  readonly tape = new TapeDeck(printerTest())
  ttyMode: TtyMode = 'line'
  timedTeletype = false
  onImpression?: (frame: number) => void
  power = true
  running = false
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
    this.cpu.teletypeIdle = () => this.ttyMode === 'line' && (!this.timedTeletype || !this.paper.pending)
    this.cpu.onOutput = (_, frame) => this.paper.enqueueFrame(frame)
    this.paper.onStrike = (frame) => {
      this.tape.capture(frame)
      this.onImpression?.(frame)
    }
    this.load('chase')
  }

  ttyKey(char: string) {
    if (this.ttyMode === 'off') return
    // Buffer type-ahead while the echo listing briefly reverses the line.
    if (this.ttyMode === 'line' && (this.cpu.receiving || this.program === 'echo')) this.cpu.input += char
    else this.paper.enqueue(char === '\r' ? '\n' : char)
  }

  // Guided programs return their results in A. Keep these printouts separate
  // from the raw stream of bytes actually sent by OTA 4.
  private printResult(text: string) {
    if (this.ttyMode !== 'line') return
    if (this.paper.needsLineFeed) this.paper.enqueue('\n')
    this.paper.enqueue(text)
  }

  load(id: Job, source = this.custom) {
    const next = assemble(id === 'custom' ? source : library[id].source)
    if (id === 'custom') this.custom = source
    this.image = next
    this.program = id
    this.reset()
  }
  reset() {
    if (this.tape.activity === 'read' && this.tape.reel.destination !== 'list') this.tape.stop()
    this.power = true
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
    for (let i = 0; i < count && this.running; i++) this.execute()
  }
  private execute() {
    const c = this.cpu
    c.step()
    this.buffer = c.memory[c.pc]
    this.phase = c.halted ? 'halted' : 'paused'
    if (!c.halted) return
    this.running = false
    const input = this.submitted
    this.submitted = undefined
    if (c.error) return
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
      return 'Master clear · core retained'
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
