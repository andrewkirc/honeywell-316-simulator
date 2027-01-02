import type { Assembly, Computer, Program } from './computer'
import { ADM3A } from './adm'
import { Paper } from './paper'

type Transfer = 'load' | 'print' | 'input' | 'punch'
export type Reel = Computer['tapes'][number]
const capacity = 128 * 1024

type Processor = Pick<Computer, 'programs' | 'memory' | 'registers' | 'action' | 'step' | 'load' | 'assemble' |
  'disassemble' | 'power' | 'running' | 'pc' | 'radix' | 'addressBits' | 'wordBits' | 'deposit' | 'drive' |
  'memoryStride' | 'readMemory' | 'waiting'>

/** Shared execution clock, listing and debugger. Native video needs no serial peripherals. */
export class Execution<C extends Processor = Processor> {
  readonly breakpoints = new Set<number>()
  readonly trace: string[] = []
  program: Program
  image: Assembly
  rate = 100000
  executed = 0
  status = 'Ready'
  onLoad?: () => void
  tracing = false
  private cpuTime = 0
  private skipBreak?: number

  constructor(readonly cpu: C) {
    this.program = cpu.programs[0]
    this.image = cpu.assemble(this.program.source)
    cpu.load(this.image)
  }
  protected ready() { return true }
  protected resetDevices() {}
  get loading() { return false }
  format(n: number, bits = this.cpu.wordBits) {
    return n.toString(this.cpu.radix).toUpperCase().padStart(Math.ceil(bits / Math.log2(this.cpu.radix)), '0')
  }
  address(n: number) { return this.format(n, this.cpu.addressBits) }

  load(p: Program, image = this.cpu.assemble(p.source)) {
    this.image = image
    this.program = p
    this.breakpoints.clear()
    this.restart()
  }

  restart() {
    this.resetDevices()
    this.cpu.load(this.image)
    this.executed = 0
    this.trace.length = 0
    this.skipBreak = undefined
    this.cpuTime = 0
    this.status = 'Ready'
    this.onLoad?.()
  }

  pause() {
    if (this.cpu.running) this.action('stop')
  }

  action(id: string) {
    const cpu = this.cpu
    if (id === 'step' && cpu.power) {
      this.capture()
      this.executed++
    }
    if (id === 'run' && this.status === 'Breakpoint') this.skipBreak = cpu.pc
    cpu.action(id)
    if (!cpu.power) this.status = 'Off'
    else if (cpu.running) this.status = 'Running'
    else if (id === 'step') this.status = 'Stepped'
    else if (!id.startsWith('bit')) this.status = 'Stopped'
    this.cpuTime = 0
  }

  private capture() {
    if (!this.tracing) return
    const pc = this.cpu.pc
    this.trace.unshift(this.address(pc) + '  ' + this.cpu.disassemble(pc))
    if (this.trace.length > 24) this.trace.pop()
  }

  advance(seconds: number) {
    const cpu = this.cpu
    const dt = Math.max(0, Math.min(seconds, 0.1))
    this.cpuTime = cpu.running ? this.cpuTime + dt * this.rate : 0
    const budget = Math.floor(this.cpuTime)
    this.cpuTime -= budget
    // Back pressure keeps an infinite print loop responsive without dropping characters.
    for (let i = 0; i < budget && cpu.running && this.ready(); i++) {
      // A processor waiting for an interrupt executes no instructions.
      if (cpu.waiting) { cpu.step(); continue }
      if (this.breakpoints.has(cpu.pc) && this.skipBreak !== cpu.pc) {
        this.action('stop')
        this.status = 'Breakpoint'
        break
      }
      this.skipBreak = undefined
      this.capture()
      cpu.step()
      this.executed++
      if (!cpu.running) this.status = 'Halted'
    }
  }
}

/** One independent set of physical devices per computer. All clocks advance
 * only while the machine is on screen. A transfer never runs a program. */
export class Session extends Execution<Computer> {
  readonly crt = new ADM3A()
  readonly paper = new Paper()
  readonly reels: Reel[]

  reel = 0
  position = 0
  activity?: Transfer
  paused = false
  recording: 'asr' | 'device' | false = false
  mode: 'line' | 'local' | 'off' = 'line'

  fast = true
  readerEnabled = true
  private lastASR = false

  onNotice?: (s: string) => void
  onFrame?: (effect: 'punch' | 'read') => void
  onStrike?: (byte: number) => void
  /** Console bytes on their way to the selected terminal. */
  onOutput?: (byte: number) => void

  private tapeEnded = false
  private nextImage?: Assembly
  private recordingBytes: number[] = []

  private deviceTime = 0

  constructor(cpu: Computer) {
    super(cpu)
    this.reels = [...cpu.tapes]
    cpu.output = byte => {
      this.onOutput?.(byte & 127)
      if (this.crt.connected) this.crt.write(byte)
      else if (this.mode === 'line') this.paper.enqueueFrame(byte)
    }
    this.paper.onStrike = byte => {
      this.recordByte(byte, 'asr')
      this.onStrike?.(byte)
    }
    cpu.reader = () => {
      if (!this.readerEnabled || this.activity) return
      if (this.position >= this.tape.bytes.length) {
        if (!this.tapeEnded && cpu.tapeFormat === 'Intel HEX') this.onNotice?.('End of tape. Rewind in Peripherals > Paper tape.')
        this.tapeEnded = true
        return
      }
      this.lastASR = false
      this.onFrame?.('read')
      return this.tape.bytes[this.position++]
    }
    cpu.punch = byte => this.recordByte(byte, 'device')
  }

  load(p: Program, image?: Assembly) {
    super.load(p, image)
    // Tape dispatch and Readback expect text, so swap a program reel for the text reel.
    if (p.id === 'reader' && this.cpu.tapeFormat === 'Intel HEX' && this.tape.bytes.find(b => b > 32) === 58) {
      const text = this.reels.findIndex(r => r.bytes.at(-1) === 4)
      if (text >= 0) this.mount(text)
    }
  }

  /** Put a reel that has run out back at its start. Recordings in progress are left alone. */
  rewindEnded() {
    if (this.position >= this.tape.bytes.length && !this.activity && !this.recording) this.mount(this.reel)
  }

  protected ready() { return this.crt.connected || this.paper.pending < 96 }
  protected resetDevices() {
    this.stopTransfer()
    this.tapeEnded = false
    this.paper.clear()
    this.crt.clear()
    this.deviceTime = 0
  }
  get loading() { return this.activity === 'load' }
  pause() {
    if (this.activity) this.paused = true
    super.pause()
  }
  action(id: string) {
    if (this.loading && id !== 'stop') throw Error('Finish or stop the tape load first.')
    super.action(id)
  }

  get tape() { return this.reels[this.reel] }
  get busy() { return !!this.activity && !this.paused }
  get punching() { return this.activity === 'punch' || !!this.recording }
  get frames() { return this.recording ? this.recordingBytes : this.tape.bytes }
  get cursor() { return this.recording ? this.recordingBytes.length : this.position }
  get readerPosition() { return this.lastASR || this.activity === 'punch' ? 0 : this.position }
  get asrPosition() { return this.recording === 'asr' ? this.cursor : this.lastASR ? this.position : 0 }
  get awake() { return this.cpu.running || this.busy || !!this.paper.pending }
  key(byte: number) {
    if (this.crt.connected) return !this.crt.locked && this.cpu.input(byte)
    return this.asrKey(byte)
  }

  private asrKey(byte: number) {
    if (this.mode === 'off') throw Error('Set the teletype to Line or Local.')
    if (this.mode === 'local') this.paper.enqueueFrame(byte)
    else if (!this.cpu.input(byte)) return false
    return true
  }

  mount(index: number) {
    if (!this.reels[index]) throw Error('Choose a tape.')
    this.stopTransfer()
    this.reel = index
    this.lastASR = this.tapeEnded = false
    this.cpu.clearReader?.()
    this.position = 0
  }

  addReel(reel: Reel) {
    if (!reel.bytes.length || reel.bytes.length > capacity) throw Error('Choose a tape of 1 byte to 128 KiB.')
    this.mount(this.reels.push(reel) - 1)
  }

  start(kind: Transfer, draft?: Program) {
    if (this.activity || this.recording) throw Error('Stop the current tape operation first.')
    if (kind === 'punch') {
      if (!draft) throw Error('Select a listing to punch.')
      const bytes = this.cpu.encodeTape(this.cpu.assemble(draft.source))
      this.addReel({ name: draft.name, bytes, description: this.cpu.tapeFormat + ' · punched from the editor' })
    } else if (kind === 'load') {
      // Validate the entire image before allowing any change to memory.
      this.nextImage = this.cpu.decodeTape(this.tape.bytes)
      if (this.cpu.running) this.action('stop')
      this.position = 0
    } else {
      if (this.mode === 'off') throw Error('Turn the teletype on first.')
      if (this.position >= this.tape.bytes.length) this.position = 0
    }
    this.activity = kind
    this.lastASR = kind === 'input' || kind === 'print'
    this.paused = false
    this.deviceTime = 0
  }

  record(source: 'asr' | 'device') {
    if (this.activity || this.recording) throw Error('Stop the transfer before recording.')
    // The ASR-33 punches what it prints, so it needs the console line and power.
    if (source === 'asr' && this.crt.connected) throw Error('Choose ASR-33 in Try it before recording the teletype.')
    if (source === 'asr' && this.mode === 'off') throw Error('Turn the teletype on first.')
    this.recording = source
  }

  feedReader() {
    if (this.activity || this.cpu.running) throw Error('Stop the transfer and processor before manual feed.')
    if (this.position === this.tape.bytes.length) throw Error('End of tape. Choose Rewind.')
    this.cpu.clearReader?.()
    this.lastASR = false
    this.position++
    this.onFrame?.('read')
  }

  punchLeader() {
    if (this.recording !== 'device') throw Error('Switch the punch on to record a leader.')
    for (let i = 0; i < 10; i++) this.recordByte(0, 'device')
  }

  private recordByte(byte: number, source: 'asr' | 'device') {
    if (this.recording !== source) return
    this.recordingBytes.push(byte & 255)
    this.onFrame?.('punch')
    if (this.recordingBytes.length >= capacity) {
      this.stopTransfer()
      this.onNotice?.('The 128 KiB reel is full. Recording stopped.')
    }
  }

  stopTransfer() {
    if (this.activity === 'punch') {
      this.tape.bytes = this.tape.bytes.slice(0, this.position)
      if (!this.position) {
        this.reels.splice(this.reel, 1)
        this.reel = 0
      }
    }
    this.activity = this.nextImage = undefined
    this.paused = false
    if (this.recording && !this.recordingBytes.length) this.onNotice?.('Nothing was recorded.')
    this.recording = false
    if (this.recordingBytes.length) {
      const bytes = Uint8Array.from(this.recordingBytes)
      this.recordingBytes = []
      this.addReel({ name: 'Recording ' + (this.reels.length + 1), description: 'Recorded output', bytes })
      this.position = bytes.length
    }
  }

  private moveTape() {
    if (!this.busy) return
    const byte = this.tape.bytes[this.position]
    if (this.activity === 'input' && !this.asrKey(byte)) return
    if (this.activity === 'print') this.paper.enqueueFrame(byte)
    this.onFrame?.(this.punching ? 'punch' : 'read')
    if (++this.position < this.tape.bytes.length) return
    const image = this.nextImage
    this.stopTransfer()
    if (image) {
      this.load({ id: '', name: this.tape.name, source: '', description: this.cpu.tapeFormat,
        instructions: 'Loaded from paper tape. Press Run or inspect the words in Memory.' }, image)
    }
    this.onNotice?.(image ? 'Tape loaded. Press Run to begin.' : 'End of tape.')
  }

  advance(seconds: number) {
    super.advance(seconds)
    const dt = Math.max(0, Math.min(seconds, 0.1))
    this.deviceTime += dt * (this.fast ? 160 : 10)
    while (this.deviceTime >= 1) {
      this.deviceTime--
      this.moveTape()
      this.paper.advance(1)
    }
  }
}
