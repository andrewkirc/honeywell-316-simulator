import type { Machine } from './machine'

export const maxFrames = 65536
export type Destination = 'load' | 'list' | 'input' | 'raw' | 'boot'
export type Reel = { name: string; bytes: number[]; destination: Destination }

export function checkSize(size: number) {
  if (!size) throw Error('The tape is empty.')
  if (size > maxFrames) throw Error('Choose a tape of at most 65,536 frames.')
}

/** One ASR transport. A clock tick moves at most one frame. Live punching
 * follows actual paper strikes, including controls that leave no ink. */
export class TapeDeck {
  private stock: number[] = []
  activity: 'read' | 'punch' | 'record' | 'idle' = 'idle'
  mode: 'read' | 'punch' = 'read'
  position = 0
  paused = false
  jammed = false
  reel: Reel
  constructor(reel: Reel) {
    this.reel = reel
  }
  get bytes() {
    return this.reel.bytes
  }
  get total() {
    return this.activity === 'punch' ? this.stock.length : this.bytes.length
  }
  get active() {
    return this.activity !== 'idle'
  }
  get running() {
    return this.active && !this.paused && !this.jammed
  }
  get streaming() {
    return this.activity === 'read' && this.reel.destination !== 'load' && this.reel.destination !== 'list'
  }
  // Keep the lever in START while the processor consumes the previous byte.
  // An INA stall holds the paper in place without cycling the lever.
  engaged(m: Machine) {
    return (
      this.running &&
      m.ttyMode !== 'off' &&
      (this.streaming ? m.ttyMode === 'line' && m.power && m.running : !this.waiting(m))
    )
  }
  mount(reel: Reel) {
    if (this.active) throw Error('Stop the tape first.')
    checkSize(reel.bytes.length)
    this.reel = reel
    this.rewind()
  }
  rewind() {
    this.stop()
    this.mode = 'read'
    this.position = 0
  }
  read(destination: Destination) {
    if (this.active) throw Error('Stop the tape first.')
    checkSize(this.bytes.length)
    this.rewind()
    this.reel.destination = destination
    this.activity = 'read'
  }
  punch(name: string, frames?: number[], destination: Destination = 'list') {
    if (this.active) throw Error('Stop the tape first.')
    if (frames) checkSize(frames.length)
    this.rewind()
    this.mode = 'punch'
    this.activity = frames ? 'punch' : 'record'
    this.stock = frames ?? []
    this.reel = { name, bytes: [], destination }
  }
  stop() {
    this.activity = 'idle'
    this.paused = this.jammed = false
    this.stock = []
  }
  capture(frame: number) {
    if (this.running && this.activity === 'record') {
      this.bytes.push(frame)
      if (++this.position === maxFrames) this.stop()
    }
  }
  waiting(m: Machine): string {
    if (this.jammed) return 'Tape jam'
    if (this.paused) return 'Paused'
    if (m.ttyMode === 'off') return 'Teletype off'
    if (this.activity !== 'read' || this.reel.destination === 'list') return ''
    if (m.ttyMode !== 'line') return 'Select Line'
    if (!m.power) return 'Power off'
    if (this.reel.destination === 'load') return m.running ? 'Pause CPU' : ''
    if (!m.running) return 'Run CPU'
    if (!m.cpu.receiving || m.cpu.input.length || m.paper.pending) return 'Waiting for INA'
    return ''
  }
  /** Called on the same ten-Hz clock as the printer. Returns true on the
   * last frame so a guided load can assemble the complete source at once. */
  advance(m: Machine, count: number) {
    if (!this.running || this.activity === 'record' || this.waiting(m)) return false
    const { destination } = this.reel
    const end = Math.min(this.total, this.position + count)
    while (this.position < end) {
      if (this.activity === 'punch') this.bytes.push(this.stock[this.position])
      else if (destination === 'list') {
        m.paper.enqueueFrame(this.bytes[this.position])
      } else if (destination !== 'load') {
        // A one-character input register. Wait for INA before advancing again.
        if (m.cpu.input.length) break
        const byte = this.bytes[this.position]
        m.cpu.input = String.fromCharCode(destination === 'input' ? byte & 127 : byte)
      }
      this.position++
    }
    if (this.position < this.total) return false
    this.stop()
    return true
  }
}
