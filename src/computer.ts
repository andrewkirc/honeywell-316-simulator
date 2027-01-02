import type { Medium } from './catalog'
import type { RemovableDrive } from './storage'

/** Small contract shared by built-in front-panel computers. Addresses are in native words. */
export interface Program {
  language?: 'basic'
  id: string
  name: string
  description: string
  /** Optional short invitation and single-key shortcuts for the Try it view. */
  brief?: string
  keys?: string
  /** On-screen arrows type the cursor keys instead of moving the joystick. */
  cursor?: boolean
  source: string
  author?: string
  category?: 'Games' | 'Demos'
  medium?: Medium
  art?: string
  /** Operator notes, including inputs and expected results. */
  instructions: string
}

export interface Assembly {
  start: number
  words: Map<number, number>
}

export interface PanelState {
  pressed?: string
  power: boolean
  running: boolean
  switches: number
  address: number
  data: number
  /** Name of the register on the data lamps, when a selector chooses it. */
  display?: string
  /** Other lamps, switches and selectors by panel legend. */
  lights: Record<string, number>
}

export interface Computer {
  readonly drive?: RemovableDrive
  radix: 8 | 16
  addressBits: number
  wordBits: number
  memory: Uint8Array | Uint16Array
  /** For byte-addressed processors whose debugger presents complete words. */
  memoryStride?: number
  readMemory?(address: number): number
  programs: Program[]
  tapes: { name: string; bytes: Uint8Array; description: string }[]
  pc: number
  switches: number
  running: boolean
  /** Running but halted until an interrupt, so no instructions execute. */
  readonly waiting?: boolean
  power: boolean
  registers(): Record<string, number>
  panel(): PanelState
  /** bit0 = LSB. Panel actions include run, stop, reset, step, power. */
  action(name: string): void
  /** Legend and help for controls beyond bitN, power, run, stop, reset, step. */
  controls: { id: string; label: string; help: string }[]
  /** Execute one instruction, even if stopped. Hardware halt clears running. */
  step(): void
  assemble(source: string): Assembly
  /** Reset CPU, clear memory, install program and point PC at start, stopped. */
  load(image: Assembly): void
  disassemble(address: number): string
  /** Type a byte at the keyboard. Return false if input is full. */
  input(byte: number): boolean
  /** True while the processor waits for an interrupt with no typed bytes outstanding. */
  readonly idle?: boolean
  output: (byte: number) => void
  /** Optional dedicated tape device. Otherwise tape shares the terminal. */
  reader?: () => number | undefined
  clearReader?(): void
  /** Return false if the selected memory is write-protected or absent. */
  deposit?(address: number, value: number): boolean
  punch?: (byte: number) => void
  encodeTape(image: Assembly): Uint8Array
  decodeTape(bytes: Uint8Array): Assembly
  tapeFormat: string
}
