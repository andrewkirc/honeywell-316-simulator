import { validateListing, type Listing } from './catalog'

/** The CPU and the museum's operator tools access the same mounted medium.
 * Positions and block numbers are zero-based. A fresh drive has no medium.
 * Mounting an image validates it before replacing the current contents. */
export interface RemovableDrive {
  readonly kind: 'floppy' | 'dectape' | 'reel' | 'cassette' | 'cartridge'
  /** Native system disks have their own filesystem instead of the MC01 shelf. */
  readonly system?: { label: string; program: string; ready(): boolean; restore(): void }
  readonly format?: { label: string, unit: string, ext: string, format: string }
  readonly volume?: Volume
  readonly example: { source: string; result: string }
  readonly capacity: number
  readonly blockSize: number
  readonly mounted: boolean
  readonly position: number
  /** Zero-based physical track. Disk rotation changes the sector, not the track. */
  readonly track?: number
  readonly revision: number
  /** CPU transfers can complete between frames, even at the same address.
   * Keep activity separate from the revision used for unsaved writes. */
  readonly transfers?: number
  readonly mounts?: number
  readonly reverse?: boolean
  readonly enabled?: boolean
  readonly headLoaded?: boolean
  /** Sequential tape only, including file marks. */
  readonly length?: number
  protected: boolean
  mount(image?: Uint8Array): void
  eject(): void
  exportImage(): Uint8Array
  seek(block: number): void
  readBlock(block: number): Uint8Array
  readWords?(block: number): Uint16Array
  writeBlock(block: number, bytes: Uint8Array): void
}

export interface StoredListing extends Listing {
  start: number
  blocks: number
}

// Museum source format. Each listing starts on a new sector, block or
// record. No directory block needs rewriting when a reel is appended to.
// MC01 | uint32 byte count | uint16 Fletcher check | UTF-8 JSON | padding
const header = 10
const magic = [0x4d, 0x43, 0x30, 0x31]
function check(bytes: Uint8Array) {
  let a = 0, b = 0
  for (const byte of bytes) {
    a = (a + byte) % 255
    b = (b + a) % 255
  }
  return (b << 8) | a
}

function encode(machine: string, listing: Listing, size: number) {
  const data = new TextEncoder().encode(JSON.stringify({ machine, ...validateListing(listing) }))
  const packet = new Uint8Array(Math.ceil((header + data.length) / size) * size)
  packet.set(magic)
  const view = new DataView(packet.buffer)
  view.setUint32(4, data.length, true)
  view.setUint16(8, check(data), true)
  packet.set(data, header)
  return packet
}

const damaged = 'Unrecognized or damaged program. Raw data is still accessible.'
export class Volume {
  private clean = 0
  name = ''
  constructor(readonly drive: RemovableDrive, readonly machine: string) {}
  get dirty() { return this.drive.mounted && this.clean !== this.drive.revision }
  saved() { this.clean = this.drive.revision }

  mount(name: string, image?: Uint8Array) {
    this.drive.mount(image)
    this.drive.protected = !!image
    this.name = name
    this.saved()
  }

  // Read from the medium on each load, including after a CPU write.
  read(start: number): StoredListing {
    const d = this.drive
    const first = d.readBlock(start)
    if (first.length !== d.blockSize || !magic.every((value, i) => first[i] === value)) throw Error(damaged)
    const view = new DataView(first.buffer, first.byteOffset, first.byteLength)
    const length = view.getUint32(4, true)
    const blocks = Math.ceil((header + length) / d.blockSize)
    if (!length || length > 8 * 1024 * 1024 || start + blocks > (d.length ?? d.capacity)) throw Error(damaged)
    const packet = new Uint8Array(blocks * d.blockSize)
    packet.set(first)
    for (let i = 1; i < blocks; i++) {
      const block = d.readBlock(start + i)
      if (block.length !== d.blockSize) throw Error(damaged)
      packet.set(block, i * d.blockSize)
    }
    const bytes = packet.subarray(header, header + length)
    if (view.getUint16(8, true) !== check(bytes)) throw Error(damaged)
    let item
    try {
      item = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
    } catch { throw Error(damaged) }
    if (item?.machine !== this.machine) throw Error('This listing belongs to another computer.')
    return { ...validateListing(item), start, blocks }
  }

  catalog() {
    const d = this.drive
    const files: StoredListing[] = []
    let used = 0, error = ''
    if (d.mounted) {
      try {
        while (used < (d.length ?? d.capacity)) {
          if (d.length === undefined && !d.readBlock(used).some(Boolean)) {
            // Museum images have a nonzero envelope even when all blocks are blank.
            // Programs may also keep raw data after an empty directory (e.g. drive B).
            if (used === 0 && !d.format && d.exportImage().some(Boolean)) throw Error(damaged)
            break
          }
          const item = this.read(used)
          files.push(item)
          used += item.blocks
        }
      } catch (e) { error = (e as Error).message }
    }
    return { files, used, error }
  }

  write(listing: Listing, fresh = false) {
    const d = this.drive
    if (d.system) throw Error('Use the operating system to write files on this disk.')
    if (!fresh && (!d.mounted || d.protected)) throw Error('Mount a writable disk or reel first.')
    const packet = encode(this.machine, listing, d.blockSize)
    const { used, error } = fresh ? { used: 0, error: '' } : this.catalog()
    if (error) throw Error(error)
    if (used + packet.length / d.blockSize > d.capacity) throw Error('This listing will not fit on the medium.')
    if (fresh) this.mount(listing.title)
    else if (d.length === undefined) {
      for (let i = 0; i < packet.length / d.blockSize; i++)
        if (d.readBlock(used + i).some(Boolean)) throw Error('The next blocks already contain data.')
    }
    for (let i = 0; i < packet.length; i += d.blockSize)
      d.writeBlock(used + i / d.blockSize, packet.subarray(i, i + d.blockSize))
    d.seek(fresh ? 0 : Math.min(d.length ?? d.capacity - 1, used + packet.length / d.blockSize))
    if (fresh) this.saved()
    return used
  }
}
