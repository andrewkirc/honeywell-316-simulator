import assert from 'node:assert/strict'
import test from 'node:test'
import { Machine, library } from '../src/machine'
import { assemble } from '../src/cpu'
import {
  bootstrapDemo,
  checkBootstrap,
  keyInLoader,
  tapeShelf,
  printerTest,
  identifyListing,
  importedTape,
  sourceFrames,
  tapeSource,
} from '../machines/h316/tapes'
import { maxFrames } from '../src/paper-tape'

test('H316 reels belong to one console and retain the original listings and raw bytes', () => {
  const shelf = tapeShelf(printerTest())
  const other = tapeShelf(printerTest())
  assert.deepEqual(shelf, other)
  assert.equal(shelf.length, 3 + Object.keys(library).length)
  for (const reel of shelf.filter((r) => r.destination === 'load')) {
    const id = identifyListing(tapeSource(reel.bytes))
    assert.ok(id)
    assert.equal(library[id].title, reel.name)
  }
  shelf[1].bytes[0] = 255
  assert.equal(other[1].bytes[0], 0)
  const raw = [0, 0xc1, 0x07, 0xff]
  assert.deepEqual(importedTape('raw.tap', raw), { name: 'raw.tap', destination: 'list', bytes: raw })
  assert.equal(importedTape('demo.tap', other[1].bytes).destination, 'boot')
  assert.equal(identifyListing('SET 14\nADD 4'), undefined)
})

test('BX48 marked source records have two blank leaders and stop codes', () => {
  const blank = Array(10).fill(0)
  assert.deepEqual(sourceFrames('A\nB'), [
    ...blank,
    0o212,
    0o301,
    0o215,
    0o223,
    0o377,
    0o212,
    0o302,
    0o215,
    0o223,
    0o377,
    ...blank,
  ])
  assert.equal(tapeSource([65, 13, 10, 66, 10]), 'A\nB\n')
  assert.equal(tapeSource(sourceFrames('\n\nHLT\n')), '\n\nHLT\n')
  for (const { source } of Object.values(library)) {
    assert.deepEqual(assemble(tapeSource(sourceFrames(source))), assemble(source))
  }
  assert.throws(() => sourceFrames(''), /some assembly/)
  assert.throws(() => sourceFrames('HLT ; 🧁'), /ASCII/)
  assert.throws(() => sourceFrames('TEXT "café"'), /ASCII/)
  assert.throws(() => sourceFrames('A'.repeat(maxFrames)), /65,536/)
  assert.throws(() => tapeSource(sourceFrames('LDA 123\nHLT').slice(0, -11)), /Incomplete/)
})

test('source punch advances one frame per tick and recovery preserves all holes', () => {
  const m = new Machine(),
    t = m.tape
  const frames = sourceFrames('ORG 100\nLDA 102\nHLT\nDEC 316')
  t.punch('Example', frames, 'load')
  assert.equal(t.bytes.length, 0)
  t.advance(m, 13)
  assert.deepEqual(t.bytes, frames.slice(0, 13))
  assert.throws(() => t.mount(bootstrapDemo()), /Stop/)
  t.jammed = true
  assert.ok(!t.advance(m, 80))
  t.jammed = false
  t.paused = true
  assert.ok(!t.advance(m, 80))
  t.paused = false
  m.ttyMode = 'off'
  assert.ok(!t.advance(m, 80))
  assert.equal(t.position, 13)
  m.ttyMode = 'local'
  assert.ok(t.advance(m, 80))
  assert.equal(t.active, false)
  assert.deepEqual(t.bytes, frames)
  t.read('load')
  assert.ok(!t.advance(m, 5))
  assert.equal(t.position, 0)
  m.ttyMode = 'line'
  t.advance(m, 4)
  t.rewind()
  assert.equal(t.position, 0)
  t.read('load')
  assert.ok(t.advance(m, Infinity))
  m.load('custom', tapeSource(t.bytes))
  m.run()
  m.tick(2)
  assert.equal(m.cpu.a, 316)
})

test('punch captures impressions, including channel eight and nonprinting controls, then lists locally', () => {
  const m = new Machine(),
    t = m.tape
  m.load('custom', 'LDA CHAR\nOTA 4\nHLT\nCHAR: OCT 301')
  t.punch('Capture')
  m.run()
  m.tick(5)
  assert.equal(t.bytes.length, 0)
  m.ttyMode = 'local'
  m.ttyKey('B')
  m.paper.enqueue('\x07\n')
  m.paper.advance(5)
  assert.deepEqual(t.bytes, [0o301, 66, 7, 10])
  t.stop()
  m.paper.clear()
  t.read('list')
  assert.ok(t.advance(m, 4))
  m.paper.advance(4)
  assert.equal(m.paper.text, 'AB\n')
  assert.equal(m.cpu.input, '')
  assert.deepEqual(t.bytes, [0o301, 66, 7, 10])
})

test('reader stalls between INA instructions and preserves all eight bits in raw mode', () => {
  for (const destination of ['raw', 'input'] as const) {
    const m = new Machine(),
      t = m.tape
    m.load('custom', 'OCP 4\nINA 1004\nJMP 101\nHLT')
    t.mount({ name: 'Test', bytes: [0x81, 65], destination })
    t.read(destination)
    assert.equal(t.advance(m, 7), false)
    m.run()
    t.advance(m, 7)
    assert.equal(t.position, 0)
    m.tick(1)
    t.advance(m, 7)
    t.advance(m, 7)
    assert.equal(t.position, 1)
    m.tick(8)
    assert.equal(m.cpu.a, destination === 'raw' ? 0x81 : 1)
    t.advance(m, 7)
    assert.equal(m.cpu.input.length, 0)
    m.reset()
    assert.equal(t.active, false)
  }
})

test('binary loader checks the address, loop word and word-aligned end marker before touching core', () => {
  assert.throws(() => checkBootstrap([0, 0, 0]), /020/)
  assert.throws(() => checkBootstrap([0o20, 0, 0, 0, 0]), /jump/)
  assert.throws(() => checkBootstrap([0o20, 4, 8, 2, 0, 0, 3, 0]), /zero word/)
  assert.throws(() => checkBootstrap(bootstrapDemo().bytes.slice(0, -1)), /zero word/)
  assert.doesNotThrow(() => checkBootstrap(bootstrapDemo().bytes))
})

test('BX47 key-in loader executes from 0001, packs real tape pairs and transfers to 0021', () => {
  const m = new Machine(),
    t = m.tape
  m.load('custom', keyInLoader)
  assert.equal(m.cpu.pc, 1)
  assert.deepEqual(
    [...m.cpu.memory.slice(1, 0o20)],
    [
      0o010057, 0o030004, 0o131004, 0o002003, 0o101040, 0o002003, 0o010000, 0o131004, 0o002010, 0o041470,
      0o130004, 0o002013, 0o110000, 0o024000, 0o100040,
    ],
  )
  t.mount(bootstrapDemo())
  t.read('boot')
  m.run()
  for (let i = 0; i < 250 && m.running; i++) {
    m.tick(3)
    t.advance(m, 1)
  }
  assert.equal(m.cpu.error, null)
  assert.equal(m.running, false)
  assert.equal(t.active, false)
  assert.equal(m.cpu.pc, 0o25)
  assert.equal(m.cpu.a, 316)
  assert.equal(m.cpu.memory[0o23], 316)
})
