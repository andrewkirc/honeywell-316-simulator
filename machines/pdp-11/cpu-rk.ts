// RK11-D controller, one removable RK05 at unit 0. DEC EK-RK11D-OP-001,
// chapters 1 and 3, and EK-RK05-OP-001 (203 cylinders, 2 heads, 12 sectors).
// https://bitsavers.org/pdf/dec/disc/rk05/
const done = 0o200, ie = 0o100, addressExtension = 0o60, format = 0o2000
export const packSize = 203 * 2 * 12 * 512

/** DMA runs against physical memory, independently of the current KT11-D map.
 * A transfer completes in a single burst. Seek and rotation are not timed. */
export class RK11 {
  mounted = true
  protected = false
  reads = 0
  writes = 0
  sector = 0
  interrupt = false
  private cs = done
  private error = 0
  private wc = 0
  private ba = 0
  private da = 0
  private data = 0

  constructor(readonly disk: Uint8Array) {
    if (disk.length !== packSize) throw Error('An RK05 cartridge must contain 4,872 sectors.')
  }

  reset() {
    this.interrupt = false
    this.cs = done
    this.error = this.wc = this.ba = this.da = this.data = 0
  }

  read(address: number) {
    switch (address) {
      case 0o177400: {
        if (this.da >> 13) return 0
        if (!this.mounted) return 0o4000
        const counter = this.sector % 12
        return 0o4700 | (this.protected ? 0o40 : 0) | (counter === (this.da & 15) ? 16 : 0) | counter
      }
      case 0o177402: return this.error
      case 0o177404: return this.cs
      case 0o177406: return this.wc
      case 0o177410: return this.ba
      case 0o177412: return this.da
      case 0o177416: return this.data
      default: throw 4
    }
  }

  write(address: number, word: number, memory: Uint16Array) {
    switch (address) {
      case 0o177400: case 0o177402: case 0o177416: return
      case 0o177406: this.wc = word; return
      case 0o177410: this.ba = word & ~1; return
      case 0o177412: this.da = word; return
      case 0o177404: break
      default: throw 4
    }
    this.cs = (this.cs & 0xe080) | (word & 0x0d7e)
    this.interrupt = !!(word & ie)
    if (!(word & 1)) return
    const fn = (word >> 1) & 7
    if (fn === 0) return this.reset()
    if (this.error > 3) return // A hard error requires INIT or a control reset.
    this.cs &= 0x1fff
    this.error = 0
    const track = (this.da >> 4) & 511
    const sector = this.da & 15
    const first = track * 12 + sector
    if ((word & format) && fn !== 1 && fn !== 2) this.error = 0o4000
    else if (this.da >> 13) this.error = 0o200
    else if (!this.mounted) this.error = 0o100000
    else if (fn === 6) { this.da = this.sector = 0; this.cs |= 0o20000 }
    else if (fn === 7) this.protected = true
    else if (track >= 406) this.error = 0o100
    else if (sector >= 12) this.error = 0o40
    else if (fn === 4) { this.sector = first; this.cs |= 0o20000 }
    else if (fn === 1 && this.protected) this.error = 0o20000
    else this.transfer(fn, first, memory)
    if (this.error) this.cs |= this.error > 3 ? 0xc000 : 0x8000
  }

  private transfer(fn: number, first: number, memory: Uint16Array) {
    let bus = (this.ba >> 1) | ((this.cs & addressExtension) << 11)
    let offset = first * 512
    const start = offset
    // A raw image stores sector payloads. Format reads return the cylinder
    // field the controller would have written before each payload.
    const headers = fn === 2 && (this.cs & format)
    do {
      if (offset >= packSize) { this.error |= 0o40000; break }
      if (bus >= memory.length && fn !== 5) { this.error |= 0o2000; break }
      if (fn === 1) {
        this.data = memory[bus]
        this.disk[offset] = this.data
        this.disk[offset + 1] = this.data >> 8
      } else {
        this.data = headers ? Math.floor(offset / (512 * 24)) << 5 :
          this.disk[offset] | this.disk[offset + 1] << 8
        if (fn === 2) memory[bus] = this.data
        if (fn === 3 && this.data !== memory[bus]) this.error |= 1
      }
      offset += headers ? 512 : 2
      if (!(this.cs & 0o4000) && fn !== 5) bus++
      this.wc = (this.wc + 1) & 0xffff
    } while (this.wc && !(this.error && (this.cs & 0o400) && offset % 512 === 0))
    this.ba = (bus * 2) & 0xffff
    this.cs = (this.cs & ~addressExtension) | ((bus >> 11) & addressExtension)
    if (offset === start) return
    const next = Math.ceil(offset / 512)
    if (fn === 1) {
      this.disk.fill(0, offset, next * 512)
      this.writes += next - first
    } else this.reads += next - first
    this.sector = next - 1
    this.da = Math.floor(next / 12) * 16 + next % 12
  }
}
