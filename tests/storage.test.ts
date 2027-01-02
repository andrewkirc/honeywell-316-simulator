import assert from 'node:assert/strict'
import test from 'node:test'
import { createMachine as altair } from '../machines/altair-8800'
import { FloppyDrive } from '../machines/altair-8800/floppy'
import { createMachine as pdp8 } from '../machines/pdp8e'
import { catalog, type Listing } from '../src/catalog'
import { H316, assemble } from '../src/cpu'
import { driveSound, mediaGesture } from '../src/media-sound'
import { mediaFor } from '../src/micro-drive'
import { micros } from '../src/micros'
import { Volume, type RemovableDrive } from '../src/storage'
import { driveMotion, driveControl, drivePosition } from '../src/drive-model'

function observeDrive(drive: RemovableDrive, unit = 0) {
  const events: [string, number, number][] = []
  const sample = driveSound(drive, {
    unlock() {},
    effect(name, distance = 0, driveNumber = 0) { events.push([name, distance, driveNumber]) },
  }, unit)
  return { sample, events }
}

test('88-DCDD sounds follow the head and transfers, never polling or rotation', () => {
  const d = new FloppyDrive()
  d.mount()
  const { events, sample } = observeDrive(d)
  d.output(8, 0)
  d.output(9, 0x14) // load head and enable sector interrupts
  sample()
  for (let i = 0; i < 70; i++) {
    d.input(9, false)
    sample()
  }
  d.tick(11_000)
  sample()
  assert.notEqual(d.position, 0)
  assert.equal(d.track, 0)
  d.input(10, false)
  sample()
  d.output(9, 1)
  sample()
  d.output(9, 2)
  sample()
  d.output(9, 8)
  sample()
  sample()
  assert.deepEqual(events, [
    ['head-load', 0, 0], ['read', 0, 0], ['seek', 1, 0], ['seek', -1, 0], ['head-release', 0, 0],
  ])
})

for (const [id, unit, sectors] of [['apple-ii', 0, 13], ['osborne-1', 1, 10], ['c64', 0, 21]] as const) {
  test(id + ' · a transfer across a track boundary plays one seek with the correct unit', () => {
    const spec = micros[id], machine = spec.createMachine()
    const drive = mediaFor(id, spec, machine)[unit]
    const { sample, events } = observeDrive(drive, unit)
    machine.readBlock!(unit, sectors - 1)
    sample()
    machine.readBlock!(unit, sectors)
    sample()
    machine.writeBlock!(unit, sectors + 2, new Uint8Array(256))
    sample()
    drive.seek(sectors)
    mediaGesture(drive, 'seek') // sector only
    drive.seek(0)
    mediaGesture(drive, 'seek')
    sample()
    drive.eject()
    sample()
    drive.mount()
    sample()
    assert.deepEqual(events, [
      ['read', 0, unit], ['seek', 1, unit], ['write', 0, unit], ['seek', -1, unit],
      ['eject', 0, unit], ['mount', 0, unit],
    ])
  })
}

test('1541 seeks respect all four sector zones and the innermost track', () => {
  const spec = micros.c64, machine = spec.createMachine()
  const [drive] = mediaFor('c64', spec, machine)
  const { sample, events } = observeDrive(drive)
  for (const block of [356, 357, 375, 489, 490, 507, 597, 598, 614, 682, 0]) {
    machine.readBlock!(0, block)
    sample()
  }
  assert.deepEqual(events, [
    ['seek', 16, 0], ['seek', 1, 0], ['read', 0, 0],
    ['seek', 6, 0], ['seek', 1, 0], ['read', 0, 0],
    ['seek', 5, 0], ['seek', 1, 0], ['read', 0, 0],
    ['seek', 4, 0], ['seek', -34, 0],
  ])
})

test('DECtape seeks retain signed block distances and rewind at the start', () => {
  const drive = pdp8().drive!
  drive.mount()
  const { sample, events } = observeDrive(drive)
  drive.seek(35)
  sample()
  drive.seek(8)
  mediaGesture(drive, 'seek')
  sample()
  drive.seek(0)
  sample()
  assert.deepEqual(events, [['seek', 35, 0], ['seek', -27, 0], ['rewind', 0, 0]])
})

const computers = { h316: () => new H316(), pdp8e: pdp8, 'altair-8800': altair }

for (const [id, create] of Object.entries(computers)) {
  function fixture() {
    const cpu = create()
    const drive = cpu.drive!
    const volume = new Volume(drive, id)
    let listing: Listing
    if (cpu instanceof H316) {
      listing = catalog.find(p => p.medium === 'reel')!
    } else {
      const p = cpu.programs.find(p => p.medium === drive.kind)!
      listing = { title: p.name, source: p.source, author: p.author ?? '', instructions: p.instructions }
    }
    return { cpu, drive, volume, listing }
  }

  test(id + ' · append to a blank volume, export, remount and recover UTF-8 listings', () => {
    const { drive, volume, listing } = fixture()
    assert.throws(() => volume.write(listing))
    volume.mount('Workshop')
    assert.equal(volume.dirty, false)
    assert.deepEqual(volume.catalog(), { files: [], used: 0, error: '' })
    assert.equal(volume.write(listing), 0)
    assert.equal(volume.dirty, true)
    const first = volume.read(0)
    assert.ok(first.blocks > 1)
    assert.equal(first.source, listing.source)
    assert.equal(first.title, listing.title)
    assert.equal('id' in first, false)
    volume.saved()
    const next = { title: 'Lumière 🌙', author: 'あ', instructions: 'Číst', source: '🐝'.repeat(300) }
    assert.equal(volume.write(next), first.blocks)
    assert.equal(volume.dirty, true)
    const position = drive.position
    const { files, used, error } = volume.catalog()
    assert.equal(error, '')
    assert.equal(used, first.blocks + files[1].blocks)
    assert.deepEqual(files, [first, { ...next, start: first.blocks, blocks: used - first.blocks }])
    assert.equal(drive.position, position)
    const bytes = drive.exportImage()
    const restored = fixture().volume
    restored.mount('Copy', bytes)
    assert.ok(restored.drive.protected)
    assert.throws(() => restored.write(listing))
    assert.throws(() => restored.drive.writeBlock(0, new Uint8Array(drive.blockSize)))
    assert.equal(restored.dirty, false)
    assert.deepEqual(restored.drive.exportImage(), bytes)
    bytes.fill(0)
    assert.deepEqual(restored.catalog().files, files)
    restored.drive.protected = false
    assert.equal(restored.write(listing), used)
    assert.equal(restored.dirty, true)
    assert.equal(volume.catalog().files.length, 2)
    restored.drive.eject()
    assert.equal(restored.dirty, false)
    assert.deepEqual(restored.catalog().files, [])
  })

  test(id + ' · 3D controls and movement follow media without altering it', () => {
    const { drive, volume, listing } = fixture()
    const motion = driveMotion(drive, false)
    let pauses = 0
    const operate = (name: string) => driveControl(drive, name, () => pauses++)
    assert.equal(operate('drive-protect'), false)
    assert.equal(drivePosition(drive), 'Empty')
    volume.write(listing, true)
    const saved = drive.exportImage()
    assert.ok(motion.sample())
    assert.ok(motion.advance(.03).mounted)
    assert.equal(motion.advance(1).active, false)
    drive.seek(drive.length ?? drive.capacity - 1)
    assert.ok(motion.sample())
    assert.equal(motion.advance(.05).fraction, 1)
    assert.ok(operate('drive-home'))
    assert.ok(motion.sample())
    assert.equal(motion.advance(.05).motion, -1)
    assert.equal(drive.position, 0)
    assert.ok(operate('drive-protect'))
    assert.ok(motion.sample())
    assert.ok(motion.advance(1).protected)
    assert.equal(pauses, 2)
    assert.equal(motion.sample(), false)
    assert.deepEqual(drive.exportImage(), saved)
    assert.equal(volume.dirty, false)
    const reduced = driveMotion(drive, true)
    reduced.sample()
    assert.equal(reduced.advance(0).active, false)
    drive.eject()
    motion.sample()
    assert.equal(motion.advance(.1).mounted, false)
  })

  test(id + ' · the processor reads the MC01 header on the actual mounted device', () => {
    const { cpu, drive, volume, listing } = fixture()
    volume.write(listing, true)
    assert.equal(volume.name, listing.title)
    assert.equal(volume.dirty, false)
    assert.equal(drive.position, 0)
    assert.deepEqual([...drive.readBlock(0).slice(0, 4)], [0x4d, 0x43, 0x30, 0x31])
    drive.seek(1)
    drive.protected = true
    const motion = driveMotion(drive, false)
    motion.sample()
    motion.advance(1)
    const before = drive.transfers!
    if (cpu instanceof H316) {
      cpu.load(assemble(drive.example.source))
      for (let i = 0; i < 100; i++) {
        cpu.step()
        if (cpu.halted) break
      }
      assert.equal(cpu.error, null)
      assert.equal(cpu.halted, true)
      assert.equal(cpu.a, 0x4d43)
    } else {
      cpu.load(cpu.assemble(drive.example.source))
      cpu.action('run')
      for (let i = 0; cpu.running && i < 2000; i++) cpu.step()
      assert.equal(cpu.running, false)
      assert.equal(cpu.registers()[id === 'pdp8e' ? 'AC' : 'A'], 0x4d)
    }
    assert.ok(drive.transfers! > before)
    assert.ok(motion.sample())
    assert.ok(motion.advance(.03).active)
    assert.equal(volume.dirty, false)
    assert.equal(volume.read(0).source, listing.source)
  })

  test(id + ' · invalid replacement preserves the previous medium, position and dirty flag', () => {
    const { drive, volume, listing } = fixture()
    volume.mount('Original')
    volume.write(listing)
    drive.protected = true
    const image = drive.exportImage(), revision = drive.revision, pos = drive.position
    assert.throws(() => volume.mount('Truncated', image.slice(0, -1)))
    assert.throws(() => volume.write({ ...listing, source: '' }, true))
    // Each NUL is escaped into six bytes of JSON. This passes the listing
    // character limit, but cannot fit on the selected medium.
    const oversized = '\0'.repeat(Math.ceil(drive.blockSize * drive.capacity / 6))
    assert.throws(() => volume.write({ ...listing, source: oversized }, true), /will not fit/)
    assert.equal(volume.name, 'Original')
    assert.ok(drive.mounted && drive.protected && volume.dirty)
    assert.equal(drive.revision, revision)
    assert.equal(drive.position, pos)
    assert.deepEqual(drive.exportImage(), image)
    const wrong = new Volume(drive, id === 'h316' ? 'pdp8e' : 'h316')
    assert.throws(() => wrong.read(0), /another computer/)
    assert.match(wrong.catalog().error, /another computer/)
  })

  test(id + ' · damaged headers and data remain accessible as raw blocks only', () => {
    const { drive, volume, listing } = fixture()
    volume.write(listing, true)
    const image = drive.exportImage()
    for (const offset of [0, 4, 7, 8, 15]) {
      volume.mount('Copy', image)
      drive.protected = false
      const bytes = drive.readBlock(0)
      if (offset === 4) bytes.fill(0, 4, 8)
      else bytes[offset] ^= 0x80
      drive.writeBlock(0, bytes)
      assert.ok(volume.dirty)
      assert.throws(() => volume.read(0), /damaged/)
      assert.match(volume.catalog().error, /damaged/)
      assert.throws(() => volume.write(listing), /damaged/)
      assert.deepEqual(drive.readBlock(0), bytes)
    }
  })
}
