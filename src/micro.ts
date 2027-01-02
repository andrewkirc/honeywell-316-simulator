import type { Assembly, Program } from './computer'
import type { Group } from 'three'

// A native video computer can own its buses and raster without emulating
// a serial printer or adopting the control panel of a minicomputer.
export interface Micro {
  basicDisplay?(): import('./basic/io').BasicDisplay
  memory: Uint8Array
  programs: Program[]
  pc: number
  running: boolean
  registers(): Record<string,number>
  load(image: Assembly): void
  assemble(source: string): Assembly
  disassemble(address: number): string
  step(): void
  input(byte: number): boolean // ASCII uppercase, Return 13, Backspace 8, arrows 28 left,29 right,30 up,31 down
  draw(ctx: CanvasRenderingContext2D): void // canvas resolution below, redraw entire screen
  width: number
  height: number
  text(): string // accessible screen transcript or description
  syntax: string
  devices: string
  // Hooks provided by host. Non-blocking sector transfer for original listings.
  readBlock?: (unit: number, block: number) => Uint8Array | undefined
  writeBlock?: (unit: number, block: number, bytes: Uint8Array) => boolean
  tone?: (frequency: number, seconds: number, wave?: OscillatorType, sid?: import('./acoustics').SIDGate) => void
  // Physical reset or switching power on. Loading a listing is silent.
  resetSound?(): void
  control?: (name: string, value: number) => void
  shifted?: (byte: number) => number
  controlled?: (byte: number) => number
  // CTRL chords that move the display window. Return true to send no character.
  pan?: (byte: number) => boolean
  readonly latched?: string // one-key modifier waiting for its key, held by the machine
  // A held key may repeat now. Omit it on a keyboard without automatic repeat.
  repeats?(): boolean
  readonly keyNames?: Record<number, string> // legends that differ from the character sent
  deposit?: (address: number, value: number) => boolean
  revision?: number // bump for visible changes, optional
}

export interface MicroState {
  pressed?: string // action name e.g. key-65
  power: boolean
  glow?: number // light left in the picture tube, 0..1. Follows power when absent
  running: boolean
  media: { mounted: boolean; active: boolean; position: number; writing: boolean }[]
  paddle: number // 0..255
  paddle2?: number
  fire2?: boolean
  joystick: number // active-high bits 0 up, 1 down, 2 left, 3 right, 4 fire
  open: boolean // case/lid or packed Osborne
}

export interface View {
  x: number; y: number; z: number; width: number; height: number
  yaw: number; pitch: number // radians, 0/0 straight on, positive pitch looks down
  narrow?: View // framing for canvases under 600 CSS pixels wide
}
export interface MicroModel {
  group: Group
  views: Record<string, View>
  update(state: MicroState, dt: number, instant: boolean): boolean // true for more frames
  refresh(): void // flag screen texture dirty
}
