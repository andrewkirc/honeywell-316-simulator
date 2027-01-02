import { gunzipSync } from 'fflate'
import { Volume, type RemovableDrive } from '../../src/storage'
import type { PDP11 } from './core'
import { packSize } from './cpu-rk'

const size = 512
const sectors = packSize / size
const rootBytes = 4000 * size
const length = packSize

// Preserve the archive byte-for-byte. The Dennis_v6 root image starts with
// a second copy of the superblock. Install its own /usr/mdec/rkuboot, minus
// the a.out header, in sector zero and leave space for the swap area.
export function systemPack(gz: Uint8Array) {
  const root = gunzipSync(gz)
  if (root.length !== rootBytes) throw Error('Expected the 4,000-block Sixth Edition root image.')
  const disk = new Uint8Array(length)
  disk.set(root)
  const view = new DataView(disk.buffer)
  const word = (at: number) => view.getUint16(at, true)
  const inode = 2 * size + 32 * (403 - 1)
  const start = word(inode + 8) * size
  if (word(size + 2) !== 4000 || word(inode + 6) !== 462 || word(start) !== 0o407 || word(start + 2) !== 446)
    throw Error('Expected the RK05 bootstrap in the Dennis_v6 archive.')
  disk.fill(0, 0, size)
  disk.set(root.subarray(start + 16, start + 462))
  return disk
}

export class RK05 implements RemovableDrive {
  readonly kind = 'cartridge'
  readonly format = { label: 'RK05 disk drive', unit: 'Block', ext: '.dsk', format: 'Raw RK05 · 4,872 blocks × 512 bytes' }
  readonly example = { source: '', result: 'Block 0 contains the disk bootstrap. Block 1 describes the UNIX filesystem.' }
  readonly capacity = sectors
  readonly blockSize = size
  readonly volume: Volume = new Volume(this, 'pdp-11')
  readonly system = {
    label: 'UNIX Sixth Edition',
    program: 'unix',
    ready: () => this.mounted && !this.protected && this.data.subarray(0, size).some(Boolean),
    restore: () => {
      this.mount(this.original)
      this.volume.name = this.system.label
      this.volume.saved()
    },
  }
  mounts = 0
  private edits = 0
  constructor(private cpu: PDP11, private data: Uint8Array, private original: Uint8Array) {
    this.system.restore()
  }
  get position() { return this.cpu.sector }
  get track() { return Math.floor(this.position / 24) }
  get mounted() { return this.cpu.mounted }
  get protected() { return this.cpu.protected }
  set protected(value: boolean) { this.cpu.protected = value }
  get revision() { return this.edits + this.cpu.writes }
  get transfers() { return this.cpu.reads + this.cpu.writes }
  mount(image?: Uint8Array) {
    if (image && image.length !== length) throw Error('Choose a raw RK05 image of 2,494,464 bytes.')
    if (image) this.data.set(image)
    else this.data.fill(0)
    this.cpu.mounted = true
    this.protected = false
    this.cpu.sector = 0
    this.mounts++
    this.edits++
  }
  eject() {
    this.cpu.mounted = false
    this.cpu.sector = 0
    this.mounts++
  }
  exportImage() {
    if (!this.mounted) throw Error('Mount a disk pack first.')
    return this.data.slice()
  }
  private offset(block: number) {
    if (!this.mounted) throw Error('Mount a disk pack first.')
    if (!Number.isInteger(block) || block < 0 || block >= sectors) throw Error('Select block 0 to 4871.')
    return block * size
  }
  seek(block: number) {
    this.offset(block)
    this.cpu.sector = block
  }
  readBlock(block: number) {
    const offset = this.offset(block)
    return this.data.slice(offset, offset + size)
  }
  writeBlock(block: number, bytes: Uint8Array) {
    if (this.protected) throw Error('Disk is write protected.')
    if (bytes.length !== size) throw Error('An RK05 block holds 512 bytes.')
    this.data.set(bytes, this.offset(block))
    this.edits++
  }
}
