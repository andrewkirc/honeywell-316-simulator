import type { RemovableDrive } from '../../src/storage'
import { MASK } from './assembler'

// TC08 status A (command), status B (flags/field), and three-cycle data break.
const REVERSE = 0o400, GO = 0o200, CONTINUOUS = 0o100, ENABLE = 0o004
const ERROR = 0o4000, END = 0o1000, SELECT = 0o400, TIMING = 0o100, FIELD = 0o070, DONE = 1
const WC = 0o7754, CA = 0o7755

// Four successive three-bit lines form a word. In reverse the lines arrive
// in opposite order and with inverted polarity (TC08 manual, section 2.3).
function obverse(word: number) {
  return MASK ^ (((word & 7) << 9) | ((word & 0o70) << 3) | ((word & 0o700) >>> 3) | (word >>> 9))
}

export class DECtape implements RemovableDrive {
  readonly kind = 'dectape'
  readonly capacity = 1474
  readonly blockSize = 129
  readonly example = {
    result: 'On a museum program reel, AC stops at 0115, the letter M.',
    source: `*0200
        CLA CLL
        TAD (0600       / Move in reverse to the beginning of tape
        DTLA
        DTSF
        JMP .-1
        TAD (-1         / One word
        DCA I (7754
        TAD (0377       / Address before the buffer
        DCA I (7755
        TAD (0320       / Unit 8, forward, continuous read
        DTLA
        DTSF
        JMP .-1
        DTCA            / Stop, retaining the flags
        DTRB
        SPA
        HLT             / Negative status indicates an error
        CLA
        TAD I (0400
        HLT
$ 0200`,
  }
  position = 0
  revision = 0
  transfers = 0
  mounts = 0
  reverse = false
  protected = false
  private tape?: Uint16Array
  private a = 0
  private b = 0
  private ticks = 0
  // The head is between blocks after a transfer. Just after a search the
  // program can still switch to read/write for the block it found.
  private boundary = 0
  private found?: number

  get mounted() { return !!this.tape }
  get interrupt() { return !!(this.a & ENABLE) && !!(this.b & (ERROR | DONE)) }

  mount(image?: Uint8Array) {
    const words = new Uint16Array(this.capacity * this.blockSize)
    if (image) {
      if (image.length !== words.byteLength) throw Error('Choose a full 380,292-byte PDP-8 DECtape image.')
      const view = new DataView(image.buffer, image.byteOffset, image.byteLength)
      for (let i = 0; i < words.length; i++) {
        words[i] = view.getUint16(i * 2, true)
        if (words[i] > MASK) throw Error('DECtape words must fit in 12 bits.')
      }
    }
    this.replace(words)
    this.mounts++
  }
  eject() { this.replace(undefined) }
  private replace(words?: Uint16Array) {
    this.clear()
    this.tape = words
    this.boundary = this.position = 0
    this.found = undefined
    this.protected = false
    this.revision++
  }
  exportImage() {
    if (!this.tape) throw Error('Mount a DECtape first.')
    const view = new DataView(new ArrayBuffer(this.tape.byteLength))
    for (let i = 0; i < this.tape.length; i++) view.setUint16(i * 2, this.tape[i], true)
    return new Uint8Array(view.buffer)
  }
  private check(block: number) {
    if (!this.tape) throw Error('Mount a DECtape first.')
    if (!Number.isInteger(block) || block < 0 || block >= this.capacity)
      throw Error('DECtape block out of range.')
    return this.tape
  }
  private locate(block: number) {
    const tape = this.check(block)
    this.ticks = 0
    this.a &= ~GO
    this.boundary = this.position = block
    this.found = undefined
    return tape
  }
  seek(block: number) { this.locate(block) }
  // The museum uses one byte per word. Image files and CPU DMA retain all 12 bits.
  readWords(block: number) {
    return this.check(block).slice(block * this.blockSize, (block + 1) * this.blockSize)
  }
  readBlock(block: number) {
    const words = this.readWords(block)
    if (words.some(word => word > 255)) throw Error('This block contains 12-bit data. Read it with the TC08.')
    return Uint8Array.from(words)
  }
  writeBlock(block: number, bytes: Uint8Array) {
    if (this.protected) throw Error('This DECtape is write-protected.')
    if (bytes.length !== this.blockSize) throw Error('Provide 129 bytes per DECtape block.')
    this.locate(block).set(bytes, block * this.blockSize)
    this.revision++
  }

  clear() {
    this.a = this.b = this.ticks = 0
  }
  // Device 76 and 77 pulses are applied in order, so 6766 clears A
  // before XOR and behaves as a direct load (DTLA).
  iot(word: number, cpu: { ac: number; pc: number }) {
    if (!(word & 0o10)) {
      if (word & 1) cpu.ac |= this.a
      if (word & 2) this.a = this.ticks = 0
      if (word & 4) {
        this.a ^= cpu.ac & 0o7774
        if (!(cpu.ac & 2)) this.b &= FIELD | DONE
        if (!(cpu.ac & 1)) this.b &= ~DONE
        cpu.ac = 0
        this.ticks = this.a & GO ? 8 : 0
      }
    } else {
      if ((word & 1) && (this.b & (ERROR | DONE))) cpu.pc = (cpu.pc + 1) & MASK
      if (word & 2) cpu.ac |= this.b
      if (word & 4) {
        this.b = (this.b & ~FIELD) | (cpu.ac & FIELD)
        cpu.ac = 0
      }
    }
  }
  private fault(reason: number) {
    this.b |= ERROR | reason
    this.a &= ~GO
    this.ticks = 0
  }
  /** Model a block at a time. Polling programs see a nonzero delay, and
   * the CPU can acknowledge normal-mode flags before the next block. */
  tick(core: Uint16Array) {
    if (!this.ticks || --this.ticks) return
    if (!this.tape || (this.a & 0o7000)) return this.fault(SELECT)
    const fn = (this.a >>> 3) & 7
    const reverse = !!(this.a & REVERSE)
    if (fn === 0) {
      this.transfers++
      this.reverse = reverse
      this.boundary = reverse ? 0 : this.capacity
      this.position = reverse ? 0 : this.capacity - 1
      this.found = undefined
      return this.fault(END)
    }
    if ((this.b & FIELD) || (fn !== 1 && fn !== 2 && fn !== 4) || (fn === 4 && this.protected))
      return this.fault(SELECT)
    if (this.b & DONE) return this.fault(TIMING)
    const next = reverse ? this.boundary - 1 : this.boundary
    const block = fn !== 1 && this.found !== undefined ? this.found : next
    if (block < 0 || block >= this.capacity) return this.fault(END)
    this.transfers++
    this.reverse = reverse
    this.position = block
    this.boundary = block + (reverse ? 0 : 1)
    this.found = fn === 1 ? block : undefined
    const continuous = !!(this.a & CONTINUOUS)
    let overflow = false
    if (fn === 1) {
      // Search deposits each block number at the same address.
      core[WC] = (core[WC] + 1) & MASK
      overflow = core[WC] === 0
      core[core[CA]] = block
    } else {
      for (let i = 0; i < this.blockSize; i++) {
        const offset = block * this.blockSize + (reverse ? this.blockSize - 1 - i : i)
        if (overflow) {
          // A short write pads through the end of this block.
          this.tape[offset] = reverse ? MASK : 0
          continue
        }
        core[WC] = (core[WC] + 1) & MASK
        core[CA] = (core[CA] + 1) & MASK
        overflow = core[WC] === 0 && (continuous || fn === 4)
        if (fn === 2) {
          const word = this.tape[offset]
          core[core[CA]] = reverse ? obverse(word) : word
          if (overflow) break
        } else {
          const word = core[core[CA]]
          this.tape[offset] = reverse ? obverse(word) : word
        }
      }
      if (fn === 4) this.revision++
    }
    if (!continuous || overflow) this.b |= DONE
    this.ticks = (this.b & DONE) ? 128 : 8
  }
}
