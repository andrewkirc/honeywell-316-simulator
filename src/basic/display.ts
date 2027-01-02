import type { Micro } from '../micro'
import type { BasicDisplay } from './io'

export function integer(value: number, min: number, max: number) {
  const n = Math.trunc(value)
  if (!Number.isFinite(n) || n < min || n > max) throw Error('ILLEGAL QUANTITY')
  return n
}

export interface Bus {
  read(address: number): number
  write(address: number, value: number): void
  overlay(offset: number): void
}

/** Shared line discipline. Subclasses supply the machine's cursor, keyboard
 * buffer, terminal controls and memory map. The caret is drawn in the video
 * renderer so that PEEK, program output and the transcript never see it. */
export abstract class Terminal implements BasicDisplay {
  protected abstract get position(): number
  protected abstract set position(offset: number)
  protected abstract put(byte: number): void
  protected abstract clear(): void
  protected abstract bell(): void
  abstract key(byte: number): void
  abstract getKey(): string
  private showing = false

  constructor(protected readonly machine: Micro, protected readonly bus: Bus,
    protected readonly columns: number, protected readonly rows: number, private signed = false) {}

  reset() {
    this.machine.load({ start: 0, words: new Map() })
    this.cursor(false)
    this.initialize()
    this.clear()
  }
  protected initialize() {}
  private address(n: number) { return integer(n, this.signed ? -32768 : 0, 65535) & 65535 }
  peek(address: number) { return this.bus.read(this.address(address)) }
  poke(address: number, value: number) {
    this.bus.write(this.address(address), integer(value, 0, 255))
  }
  column() { return this.position % this.columns }
  cursor(visible: boolean) {
    this.showing = visible
    this.bus.overlay(visible ? this.position : -1)
  }
  print(text: string) {
    for (let i = 0; i < text.length; i++) {
      const byte = text.charCodeAt(i)
      if (byte === 13 && text.charCodeAt(i + 1) === 10) i++
      this.put(byte === 10 ? 13 : byte > 255 ? 63 : byte)
    }
    if (this.showing) this.cursor(true)
  }
  device(name: string, args: number[]): number {
    const [a, b] = args
    switch (name) {
      case 'POS': return this.column()
      case 'HOME': case 'CLS': this.clear(); break
      case 'LOCATE':
        this.position = (integer(a, 1, this.rows) - 1) * this.columns + integer(b, 1, this.columns) - 1
        break
      case 'BEEP': this.bell(); break
      case 'SOUND': {
        const frequency = integer(a, 20, 32767), ticks = integer(b, 1, 65535)
        this.machine.tone?.(frequency, ticks / 18.2, 'square')
        break
      }
      default: {
        const value = this.command(name, args)
        if (this.showing) this.cursor(true)
        return value
      }
    }
    if (this.showing) this.cursor(true)
    return 0
  }
  protected command(_name: string, _args: number[]): number {
    throw Error('UNSUPPORTED ON THIS MACHINE')
  }
}

interface CommodoreBus extends Bus {
  cursor(value?: number): number
  output(code: number): void
  keycode(byte: number): number
  count: number
  buffer: number
  scan(code: number): number[]
  scanAt: number[]
  pens: number[]
}

/** Both Commodore exhibits already have a CHROUT service for assembly.
 * BASIC prints through that service, including graphics and reverse codes. */
export class CommodoreDisplay extends Terminal {
  private release = 0
  constructor(machine: Micro, private readonly io: CommodoreBus) { super(machine, io, 40, 25) }
  get petscii() { return { translate: this.io.keycode, pens: this.io.pens } }
  protected get position() { return this.io.cursor() }
  protected set position(n: number) { this.io.cursor(n) }
  protected put(byte: number) { this.io.output(byte === 8 ? 20 : byte) }
  protected clear() { this.put(147) }
  protected bell() { this.machine.tone?.(880, .09, 'square') }

  protected initialize() {
    this.release = 0
    this.updateScan(0)
  }
  private updateScan(code: number) {
    const values = this.io.scan(code)
    this.io.scanAt.forEach((at,i) => { this.machine.memory[at] = values[i] })
  }
  peek(address: number) {
    if (this.release && performance.now() >= this.release) {
      this.updateScan(0)
      this.release = 0
    }
    return super.peek(address)
  }

  key(byte: number) {
    const code = this.io.keycode(byte)
    if (!code) return
    this.updateScan(code)
    this.release = performance.now() + 80
    const { count, buffer } = this.io
    const m = this.machine.memory
    if (m[count] < 10) m[buffer + m[count]++] = code
  }
  getKey() {
    const { count, buffer } = this.io
    const m = this.machine.memory
    if (!m[count]) return ''
    const code = m[buffer]
    const size = Math.min(m[count], 10)
    m.copyWithin(buffer, buffer + 1, buffer + size)
    m[count] = size - 1
    return String.fromCharCode(code)
  }
}
