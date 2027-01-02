import assert from 'node:assert/strict'
import { test } from 'node:test'
import { micros } from '../src/micros'
import { basicExamples } from '../src/basic/examples'
import { mediaFor } from '../src/micro-drive'
import { microIds } from '../src/exhibits-registry'
import { galleryData } from '../scripts/machines'
import type { Exhibit } from '../src/exhibits-registry'

const entries: Exhibit[] = JSON.parse(galleryData())
for (const id of microIds) {
  const def = micros[id]
  test(id + ' · exhibit, artwork, programs and references are complete', () => {
    const entry = entries.find(e => e.id === id)!
    assert.ok(entry.collection && entry.keywords && entry.intro)
    assert.ok(entry.poster?.startsWith('data:image/webp'))
    assert.deepEqual(entry.tools, ['programs', 'tapes'])
    for (const { view } of def.equipment) {
      assert.ok(entry.history!.some(h => h.view === view), 'Missing history for ' + view)
    }
    const m = def.createMachine()
    assert.ok(m.programs.length >= 7)
    assert.ok(m.programs.some(p => p.category === 'Games'))
    assert.equal(new Set(m.programs.map(p => p.id)).size, m.programs.length)
    for (const p of m.programs) {
      assert.ok(p.instructions && p.source && p.brief && p.description)
      const image = m.assemble(p.source)
      assert.ok(image.words.has(image.start), p.name)
    }
  })
  test(id + ' · the operating controls and processor share a removable, protected image', () => {
    const machine = def.createMachine()
    const [first, second] = mediaFor(id, def, machine)
    const v = first.volume
    const catalog = v.catalog()
    assert.equal(catalog.error, '')
    assert.deepEqual(catalog.files.map(f => f.source), [...machine.programs, ...basicExamples(id)].map(p => p.source))
    assert.equal(catalog.files.filter(f => f.language === 'basic').length, 3)
    assert.equal(first.position, 0)
    assert.equal(v.dirty, false)
    assert.equal(new TextDecoder().decode(machine.readBlock!(0, 0)!.slice(0,4)), 'MC01')
    assert.equal(machine.readBlock!(0, -1), undefined)
    assert.equal(machine.writeBlock!(0, first.capacity, new Uint8Array(256)), false)
    assert.equal(machine.writeBlock!(0, 0, new Uint8Array(2)), false)
    assert.equal(v.dirty, false)
    const file = first.exportImage()
    const sample = new Uint8Array(256).fill(42)
    assert.ok(machine.writeBlock!(0, first.capacity - 1, sample))
    assert.equal(first.position, first.capacity - 1)
    assert.equal(v.dirty, true)
    assert.deepEqual(machine.readBlock!(0, first.capacity - 1), sample)
    first.eject()
    assert.equal(machine.readBlock!(0, 0), undefined)
    v.mount('Recovered', file)
    assert.equal(machine.writeBlock!(0, 0, sample), false)
    const other = file.slice()
    other[9] ^= 1
    assert.throws(() => first.mount(other))
    assert.throws(() => first.mount(file.slice(1)))
    assert.equal(v.read(0).title, machine.programs[0].name)
    machine.load(machine.assemble(machine.programs[0].source))
    assert.equal(v.read(0).source, machine.programs[0].source)
    assert.ok(first.example.source)
    if (id === 'osborne-1') {
      assert.ok(second.mounted)
      assert.deepEqual(second.volume.catalog(), { files: [], used: 0, error: '' })
      second.volume.write(catalog.files[0])
      assert.equal(second.volume.read(0).title, machine.programs[0].name)
      assert.equal(machine.writeBlock!(1, 0, sample), true)
      assert.equal(machine.readBlock!(1, 0)![0], 42)
      assert.equal(machine.readBlock!(0, 0)![0], 77)
    } else assert.equal(machine.readBlock!(1, 0), undefined)
  })
}
