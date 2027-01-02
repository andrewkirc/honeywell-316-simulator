import type { RemovableDrive } from '../../src/storage'

const tracks = 77, sectors = 32
// 360 rpm, 32 sector starts per revolution, at a nominal 2 MHz.
const sectorCycles = Math.round(2_000_000 / (6 * sectors))

/** One 88-DCDD unit at drive address 0. A raw .dsk keeps all 137 bytes of
 * each sector, including headers and checksums supplied by the software. */
export class FloppyDrive implements RemovableDrive {
  readonly kind = 'floppy'
  readonly blockSize = 137
  readonly capacity = tracks * sectors
  readonly example = {
    source: `        XRA A
        OUT 08H     ; Select drive 0
HOME:   IN 08H
        CPI 0FFH    ; No disk?
        JZ DONE
        ANI 40H     ; Track 0 is active low
        JZ LOAD
        MVI A,2
        OUT 09H     ; Step outward
        JMP HOME
LOAD:   MVI A,4
        OUT 09H     ; Load the head
WAIT:   IN 09H
        ANI 3FH
        JNZ WAIT    ; Sector 0, start pulse
        IN 0AH      ; Read the first byte
        OUT 11H     ; Print it
DONE:   HLT`,
    result: 'A museum disk leaves 4D in register A and prints M on the teletype.',
  }
  private image?: Uint8Array
  private block = 0
  private changed = 0
  private locked = false
  private selected = false
  private head = false
  private writing = false
  private offset = 0
  private phase = 0
  private interruptEnabled = false
  private elapsed = 0
  interrupt = false
  transfers = 0
  mounts = 0
  get enabled() { return this.selected }
  get headLoaded() { return this.head }

  get mounted() { return !!this.image }
  get revision() { return this.changed }
  get position() { return this.block }
  get track() { return Math.floor(this.block / sectors) }
  get protected() { return this.locked }
  set protected(value: boolean) {
    this.locked = value
    if (value) this.writing = false
  }

  mount(image?: Uint8Array) {
    const size = this.capacity * this.blockSize
    if (image && image.length !== size) throw Error('Choose a raw 337,568-byte Altair disk image.')
    this.image = image ? new Uint8Array(image) : new Uint8Array(size)
    this.mounts++
    this.replace()
  }

  eject() {
    this.image = undefined
    this.replace()
  }

  private replace() {
    this.reset()
    this.block = 0
    this.locked = false
    this.changed++
  }

  private disk() {
    if (!this.image) throw Error('Mount a floppy disk first.')
    return this.image
  }

  exportImage() { return this.disk().slice() }

  private check(block: number) {
    if (!Number.isInteger(block) || block < 0 || block >= this.capacity)
      throw Error('Disk sector must be in the range 0–2463.')
  }

  seek(block: number) {
    this.disk()
    this.check(block)
    this.block = block
    this.startSector()
  }

  readBlock(block: number) {
    this.check(block)
    return this.disk().slice(block * this.blockSize, (block + 1) * this.blockSize)
  }

  writeBlock(block: number, bytes: Uint8Array) {
    this.check(block)
    if (this.locked) throw Error('Disk is write-protected.')
    if (bytes.length !== this.blockSize) throw Error('Write exactly 137 bytes per sector.')
    this.disk().set(bytes, block * this.blockSize)
    this.changed++
  }

  reset() {
    this.selected = this.head = this.interruptEnabled = false
    this.startSector()
  }

  private startSector() {
    this.offset = this.elapsed = 0
    this.writing = this.interrupt = false
    this.phase = 0
  }

  private rotate() {
    this.block += this.block % sectors === sectors - 1 ? 1 - sectors : 1
    this.startSector()
    this.interrupt = this.interruptEnabled
  }

  // Allow interrupt-driven software to wait without polling the sector port.
  tick(cycles: number) {
    if (this.head && this.interruptEnabled && (this.elapsed += cycles) >= sectorCycles) this.rotate()
  }

  /** IN 08H, 09H and 0AH. Status and Sector True use negative logic. */
  input(port: number, inte: boolean) {
    if (!this.selected || !this.image) return 0xff
    if (port === 8) {
      const readable = this.head && !this.writing && this.offset < this.blockSize
      return (readable ? 0 : 128) | (this.block < sectors ? 0 : 64) | (inte ? 0 : 32) |
        (this.head ? 0 : 4) | (this.writing ? 2 : 1)
    }
    if (!this.head) return 0xff
    if (port === 9) {
      // In polled operation expose the start pulse and gap in turn. Bytes
      // remain available even when single-stepping through a transfer.
      if (this.phase === 2) this.rotate()
      return ((this.block % sectors) << 1) | this.phase++
    }
    if (this.writing || this.offset >= this.blockSize) return 0xff
    this.transfers++
    this.phase ||= 1
    return this.image[this.block * this.blockSize + this.offset++]
  }

  /** OUT 08H, 09H and 0AH. There are no drives at addresses 1–15. */
  output(port: number, value: number) {
    if (port === 8) {
      this.reset()
      this.selected = this.mounted && (value & 0x8f) === 0
      return
    }
    if (!this.selected || !this.image) return
    if (port === 9) {
      const step = (value & 1) - ((value >>> 1) & 1)
      if (step && (!this.writing || this.offset === this.blockSize)) {
        const next = this.block + step * sectors
        if (next >= 0 && next < this.capacity) this.seek(next)
      }
      if (value & 0x0c) {
        this.head = !(value & 8)
        this.startSector()
      }
      if (value & 0x10) this.interruptEnabled = true
      if (value & 0x20) this.interruptEnabled = this.interrupt = false
      if (value & 0x80 && this.head && !this.locked) {
        this.offset = 0
        this.phase ||= 1
        this.writing = true
      }
      return
    }
    if (!this.writing || this.locked) return
    // The 138th byte clocks out the last data byte on a physical drive.
    // It is padding, never byte zero of the next sector.
    if (this.offset === this.blockSize) {
      this.writing = false
      return
    }
    this.image[this.block * this.blockSize + this.offset++] = value
    this.changed++
  }
}
