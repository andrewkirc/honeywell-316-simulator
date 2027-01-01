import type { RemovableDrive } from '../../src/storage'

// SIMH standard .tap, with ordinary data records, file marks and optional EOM.
// Keep the pad byte for a lossless round trip of someone else's odd-sized record.
const maxImage = 8 * 1024 * 1024
const maxRecord = 65536
const endMarker = 0xffffffff
const span = (n: number) => n ? 8 + n + (n & 1) : 4
type TapeRecord = { start: number; bytes: Uint8Array; pad: number }

export class MagneticReel implements RemovableDrive {
  readonly kind = 'reel'
  readonly capacity = 8192
  readonly blockSize = 512
  readonly example = {
    source: `        ORG 100
        OCP 1410    ; Rewind unit 0
        OCP 110     ; Read one record in byte pairs
        INA 1010    ; Take its first word and skip if ready
        JMP EMPTY
        HLT
EMPTY:  CRA
        HLT`,
    result: 'On a museum reel, the first two characters MC leave 046503 octal in A.',
  }
  mounted = false
  protected = false
  position = 0
  revision = 0
  transfers = 0
  mounts = 0
  reverse = false
  private records: TapeRecord[] = []
  private explicitEnd = false
  private size = 0
  private input?: Uint8Array
  private offset = 0
  private output?: number[]
  private packing: 'bytes' | 'bcd' | 'binary' = 'bytes'
  private fileMark = false
  private end = false
  private fault = false

  get length() { return this.records.length }

  mount(image: Uint8Array = new Uint8Array()) {
    if (image.length > maxImage) throw Error('Choose a reel image up to 8 MiB.')
    const view = new DataView(image.buffer, image.byteOffset, image.byteLength)
    const records: TapeRecord[] = []
    let size = 0
    while (size < image.length) {
      if (size + 4 > image.length) throw Error('Truncated reel header.')
      const n = view.getUint32(size, true)
      if (n === endMarker && size + 4 === image.length) break
      if (records.length >= this.capacity) throw Error('The reel exceeds 8,192 records.')
      if (n > maxRecord) throw Error('Invalid reel marker or record larger than 64 KiB.')
      const next = size + span(n)
      if (next > image.length || (n && view.getUint32(next - 4, true) !== n))
        throw Error('Incomplete or mismatched magnetic tape record.')
      const bytes = new Uint8Array(image.subarray(size + 4, size + 4 + n))
      records.push({ start: size, bytes, pad: n & 1 ? image[size + 4 + n] : 0 })
      size = next
    }
    this.records = records
    this.size = size
    this.explicitEnd = size !== image.length
    this.mounted = true
    this.mounts++
    this.protected = false
    this.seek(0)
    this.revision++
  }

  eject() {
    this.clear()
    this.records = []
    this.size = this.position = 0
    this.explicitEnd = this.mounted = this.protected = false
    this.revision++
  }

  exportImage() {
    if (!this.mounted) throw Error('Mount a reel first.')
    const image = new Uint8Array(this.size + (this.explicitEnd ? 4 : 0))
    const view = new DataView(image.buffer)
    for (const { start, bytes, pad } of this.records) {
      const n = bytes.length
      // Zero-filled four-byte metadata is a file mark, without a trailer.
      if (!n) continue
      view.setUint32(start, n, true)
      image.set(bytes, start + 4)
      if (n & 1) image[start + 4 + n] = pad
      view.setUint32(start + span(n) - 4, n, true)
    }
    if (this.explicitEnd) view.setUint32(this.size, endMarker, true)
    return image
  }

  private check(block: number) {
    if (!this.mounted) throw Error('Mount a reel first.')
    if (!Number.isInteger(block) || block < 0 || block > this.length)
      throw Error('Position outside the recorded tape.')
  }

  seek(block: number) {
    this.check(block)
    this.clear()
    this.position = block
  }

  readBlock(block: number) {
    this.check(block)
    if (block === this.length) throw Error('End of reel.')
    return this.records[block].bytes.slice()
  }

  // Magnetic tape has no holes. Writing in the middle replaces the entire tail.
  writeBlock(block: number, bytes: Uint8Array) {
    this.check(block)
    if (this.protected) throw Error('The reel is write-protected.')
    const start = this.records[block]?.start ?? this.size
    const next = start + span(bytes.length)
    if (bytes.length > maxRecord) throw Error('A tape record may contain up to 64 KiB.')
    if (block >= this.capacity || next + (this.explicitEnd ? 4 : 0) > maxImage)
      throw Error('The reel is full.')
    this.clear()
    this.records.length = block
    this.records.push({ start, bytes: new Uint8Array(bytes), pad: 0 })
    this.size = next
    this.position = block + 1
    this.revision++
  }

  /** Master clear drops a pending transfer. It never writes or rewinds the reel. */
  clear() {
    this.input = this.output = undefined
    this.offset = 0
    this.fileMark = this.end = this.fault = false
    this.packing = 'bytes'
  }

  private space(reverse: boolean, file: boolean) {
    this.reverse = reverse
    this.transfers++
    do {
      if (reverse ? this.position === 0 : this.position === this.length) {
        this.end = !reverse
        return
      }
      const index = reverse ? --this.position : this.position++
      this.fileMark = !this.records[index].bytes.length
    } while (file && !this.fileMark)
  }

  private commit(bytes: Uint8Array) {
    try {
      this.writeBlock(this.position, bytes)
    } catch {
      this.clear()
      this.fault = true
      this.end = !this.protected
    }
  }

  /** 316/516 programmed I/O. Motion completes immediately. A write commits
   * as a single record at STOP WRITE, never one partial record per OTA. */
  control(fn: number) {
    if (fn === 0o17) {
      if (this.output?.length) this.commit(Uint8Array.from(this.output))
      this.output = undefined
      return
    }
    this.clear()
    if (!this.mounted) {
      this.fault = true
      return
    }
    switch (fn) {
      case 0: case 1: case 2:
        if (this.position === this.length) this.end = true
        else {
          this.reverse = false
          this.transfers++
          const bytes = this.records[this.position++].bytes
          if (!bytes.length) this.fileMark = true
          else this.input = bytes
          this.packing = fn === 2 ? 'binary' : fn === 0 ? 'bcd' : 'bytes'
        }
        break
      case 4: case 5: case 0o10:
        if (this.protected || this.position >= this.capacity) {
          this.fault = true
          this.end = this.position >= this.capacity
        } else {
          this.output = []
          this.packing = fn === 0o10 ? 'binary' : fn === 4 ? 'bcd' : 'bytes'
        }
        break
      case 6: this.commit(new Uint8Array()); break
      case 7: break // Select programmed I/O
      case 0o11: case 0o12: this.space(false, fn === 0o12); break
      case 0o14: this.position = 0; this.transfers++; this.reverse = true; break
      case 0o15: case 0o16: this.space(true, fn === 0o16); break
      default: throw Error('Unsupported magnetic tape control')
    }
  }

  skip(fn: number) {
    switch (fn) {
      case 0: return !!this.input || (!!this.output && !this.protected)
      case 1: return !this.input && !this.output
      case 2: return !this.fault
      case 3: return this.position !== 0
      case 4: return true // No tape interrupts
      case 5: return !this.end
      case 6: return !this.fileMark
      case 7: return this.mounted && !this.protected
      case 0o11: return this.mounted
      case 0o12: case 0o13: case 0o14: return true // No DMA or rewind delay
      default: throw Error('Unsupported magnetic tape sense')
    }
  }

  readWord() {
    if (!this.input) return
    const a = this.input[this.offset++]
    const b = this.input[this.offset++] ?? 0
    let word = (a << 8) | b
    if (this.packing === 'binary') {
      const c = this.input[this.offset++] ?? 0
      word = ((a & 63) << 10) | ((b & 63) << 4) | (c & 15)
    } else if (this.packing === 'bcd') {
      // BCD zero is recorded as octal 12 to ensure a flux transition.
      word = ((a === 0o12 ? 0 : a & 63) << 10) | ((b === 0o12 ? 0 : b & 63) << 4)
    }
    if (this.offset >= this.input.length) this.input = undefined
    return word
  }

  writeWord(word: number) {
    if (!this.output) return false
    if (this.protected || this.output.length + (this.packing === 'binary' ? 3 : 2) > maxRecord) {
      this.output = undefined
      this.fault = true
      return false
    }
    if (this.packing === 'binary') this.output.push(word >>> 10, (word >>> 4) & 63, word & 15)
    else if (this.packing === 'bcd') this.output.push((word >>> 10) || 0o12, ((word >>> 4) & 63) || 0o12)
    else this.output.push(word >>> 8, word & 255)
    return true
  }
}
