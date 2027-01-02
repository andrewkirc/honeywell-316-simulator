import { Volume, type RemovableDrive } from './storage'
import { basicExamples } from './basic/examples'
import type { Micro } from './micro'
import type { MicroDefinition } from './micros'

// MC01 listings and arbitrary data blocks live on the same medium. The
// machine-specific envelope prevents accidental interchange with raw images.
export class MicroDrive implements RemovableDrive {
  readonly blockSize = 256
  readonly volume: Volume
  readonly kind: 'cassette' | 'floppy'
  readonly format: { label: string, unit: string, ext: string, format: string }
  readonly example: { source: string, result: string }
  readonly capacity: number
  private readonly prefix: Uint8Array
  private bytes?: Uint8Array
  protected = false
  position = 0
  transfers = 0
  revision = 0
  mounts = 0
  constructor(id: string, spec: MicroDefinition, label: string, machine: Micro) {
    this.kind = spec.cassette ? 'cassette' : 'floppy'
    this.capacity = spec.blocks
    this.prefix = new TextEncoder().encode('MUSEUM-1/' + id + '\n')
    this.volume = new Volume(this, id)
    this.format = {
      label, unit: spec.cassette ? 'Block' : 'Sector', ext: '.mcm',
      format: 'Museum image · ' + this.capacity + ' × 256 bytes · MC01 listings and data',
    }
    const demo = machine.programs.find(p => /disk|block|sector|cassette|drive/i.test(p.id + ' ' + p.name))
    this.example = { source: demo?.source ?? '', result: demo?.instructions ?? '' }
  }
  get mounted() { return !!this.bytes }
  mount(image?: Uint8Array) {
    const length = this.capacity * this.blockSize
    if (image && (image.length !== this.prefix.length + length || this.prefix.some((n, i) => n !== image[i])))
      throw Error('Choose a museum image (.mcm) for this computer.')
    this.bytes = image ? image.slice(this.prefix.length) : new Uint8Array(length)
    this.position = 0
    this.protected = !!image
    this.mounts++
    this.revision++
  }
  eject() {
    this.bytes = undefined
    this.position = 0
    this.mounts++
    this.revision++
  }
  exportImage() {
    if (!this.bytes) throw Error('The drive is empty.')
    const image = new Uint8Array(this.prefix.length + this.bytes.length)
    image.set(this.prefix)
    image.set(this.bytes, this.prefix.length)
    return image
  }
  private checked(block: number) {
    if (!this.bytes) throw Error('The drive is empty.')
    if (!Number.isInteger(block) || block < 0 || block >= this.capacity) throw Error('Block outside the medium.')
    return this.bytes
  }
  seek(block: number) {
    this.checked(block)
    this.position = block
  }
  readBlock(block: number) {
    return this.checked(block).slice(block * this.blockSize, (block + 1) * this.blockSize)
  }
  writeBlock(block: number, bytes: Uint8Array) {
    const medium = this.checked(block)
    if (this.protected) throw Error('The medium is write protected.')
    if (bytes.length !== this.blockSize) throw Error('Write one 256-byte block at a time.')
    medium.set(bytes, block * this.blockSize)
    this.revision++
  }
}

export function mediaFor(id: string, spec: MicroDefinition, machine: Micro) {
  const drives = spec.equipment.filter(d => d.view === 'transport' || d.view === 'media1')
    .map(d => new MicroDrive(id, spec, d.title, machine))
  const first = drives[0].volume
  for (const p of [...machine.programs, ...basicExamples(id)]) {
    first.write({ language: p.language, title: p.name, source: p.source, author: p.author ?? '3D Museum of Computing', instructions: p.instructions },
      p === machine.programs[0])
  }
  first.name = 'Museum programs'
  first.drive.seek(0)
  first.saved()
  if (drives[1]) drives[1].volume.mount('Work disk')
  machine.readBlock = (unit, block) => {
    const d = drives[unit]
    if (!d) return
    try {
      d.seek(block)
      d.transfers++
      return d.readBlock(block)
    } catch { return }
  }
  machine.writeBlock = (unit, block, bytes) => {
    const d = drives[unit]
    if (!d) return false
    try {
      d.writeBlock(block, bytes)
      d.seek(block)
      d.transfers++
      return true
    } catch { return false }
  }
  return drives
}
