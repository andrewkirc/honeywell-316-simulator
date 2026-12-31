import assert from 'node:assert/strict'
import test from 'node:test'
import { createMachine as altair } from '../machines/altair-8800'
import { createMachine as pdp8 } from '../machines/pdp8e'
import { catalog, type Listing } from '../src/catalog'
import { H316, assemble } from '../src/cpu'
import { Volume } from '../src/storage'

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

  test(id + ' · the processor reads the MC01 header on the actual mounted device', () => {
    const { cpu, drive, volume, listing } = fixture()
    volume.write(listing, true)
    assert.equal(volume.name, listing.title)
    assert.equal(volume.dirty, false)
    assert.equal(drive.position, 0)
    assert.deepEqual([...drive.readBlock(0).slice(0, 4)], [0x4d, 0x43, 0x30, 0x31])
    drive.seek(1)
    drive.protected = true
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
