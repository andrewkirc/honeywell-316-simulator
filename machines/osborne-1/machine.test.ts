import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildRegistry } from '../../src/exhibits-registry'
import type { Micro } from '../../src/micro'
import { mediaFor } from '../../src/micro-drive'
import { createMachine } from './index'

function tick(m: Micro, steps = 5_000) {
  for (let n = 0; n < steps && m.running; n++) m.step()
}

function run(m: Micro, id: string, steps = 5_000) {
  const p = m.programs.find(p => p.id === id)!
  m.load(m.assemble(p.source))
  assert.equal(m.running, false)
  m.running = true
  tick(m, steps)
  assert.ok(m.running)
}

function type(m: Micro, text: string, steps = 5_000) {
  for (const c of text) assert.ok(m.input(c.charCodeAt(0)))
  tick(m, steps)
}

function sample(source: string, keys = '') {
  const m = createMachine()
  m.load(m.assemble('ORG 4000H\n' + source + '\nHALT'))
  m.running = true
  type(m, keys)
  assert.equal(m.running, false)
  return m
}

test('manifest, editor, debugger and loading share the native Z80 image', () => {
  const json = JSON.parse(readFileSync(new URL('./machine.json', import.meta.url), 'utf8'))
  const [entry] = buildRegistry({ '../machines/osborne-1/machine.json': json }, {}, {})
  assert.equal(entry.memory, '64 KB')
  assert.deepEqual(entry.history?.slice(1).map(p => p.view), ['crt', 'keyboard', 'transport', 'media1', 'packed', 'cable'])
  const m = createMachine()
  assert.equal(m.memory.length, 65536)
  assert.ok(m.programs.length >= 8)
  assert.equal(new Set(m.programs.map(p => p.id)).size, m.programs.length)
  for (const p of m.programs) {
    assert.ok(p.medium && p.instructions && p.keys && p.brief)
    run(m, p.id, 40_000)
    const lines = m.text().split('\n')
    assert.equal(lines.length, 24)
    assert.ok(lines.every(line => line.length === 52))
    assert.ok(m.text().trim())
  }
  m.load(m.assemble("ORG 100H\nLD A,'Z'\nLD (0F000H),A\nHALT"))
  assert.equal(m.pc, 0x100)
  assert.match(m.disassemble(m.pc), /LD A,5AH/)
  m.step()
  assert.equal(m.registers().A, 90)
  assert.equal(m.running, false)
  assert.ok(!m.text().trim())
  m.step()
  assert.equal(m.text()[0], 'Z')
  assert.ok(m.deposit!(0xf000, 65))
  assert.equal(m.text()[0], 'A')
  assert.equal(m.deposit!(65536, 0), false)
})

test('independent RAM, shadow I/O, PIA directions and attribute banking', () => {
  const m = sample(`
    LD A,55
    LD (2C00H),A
    OUT (0),A
    LD A,0
    LD (2C01H),A
    LD A,254
    LD (2C00H),A
    LD A,(2C00H)
    LD (8000H),A
    LD A,4
    LD (2C01H),A
    LD A,232
    LD (2C00H),A
    LD A,31
    LD (2C02H),A
    LD A,'X'
    LD (0FFFFH),A
    LD A,'Y'
    LD (0FF80H),A
    LD A,'Z'
    LD (0F07FH),A
    OUT (2),A
    XOR A
    LD (0FFFFH),A
    LD A,(0FFFFH)
    LD (8001H),A
    OUT (3),A
    OUT (1),A
    LD A,(2C00H)`)
  assert.deepEqual([...m.memory.slice(0x8000, 0x8002)], [254, 127])
  assert.equal(m.registers().A, 55)
  assert.equal(m.registers().X, 127)
  assert.equal(m.registers().Y, 31)
  assert.ok(m.text().startsWith('XY'))
  assert.equal(m.text().split('\n')[1][0], 'Z')
})

test('active-low matrix, modifier keys, FIFO, shifted legends and type-ahead limit', () => {
  const m = sample(`
    OUT (0),A
    LD A,(2202H)
    LD (8000H),A
    LD A,(2208H)
    LD (8001H),A
    LD A,(2201H)
    LD (8002H),A
    LD A,(2202H)
    LD (8003H),A
    LD A,(2220H)
    LD (8004H),A
    IN A,(11H)
    LD (8005H),A
    IN A,(10H)
    LD (8006H),A
    IN A,(10H)
    LD (8007H),A`, 'a!\x1cZ')
  assert.deepEqual([...m.memory.slice(0x8000, 0x8008)], [255, 254, 239, 254, 253, 1, 90, 0])
  assert.equal(m.shifted!(49), 33)
  assert.equal(m.shifted!(91), 93)
  for (let i = 0; i < 256; i++) assert.ok(m.input(65))
  assert.equal(m.input(66), false)
  m.load(m.assemble('IN A,(11H)'))
  m.step()
  assert.equal(m.registers().A, 0)
})

test('the bitmap raster distinguishes brightness, block graphics and underlining', () => {
  const m = sample(`
    LD A,22
    LD (0F000H),A
    LD A,160
    LD (0F001H),A
    OUT (2),A
    XOR A
    LD (0F000H),A
    OUT (3),A`)
  const dots: string[] = []
  const context = {
    fillStyle: '', save() {}, restore() {},
    createRadialGradient: () => ({ addColorStop() {} }),
    fillRect(x: number, y: number, w: number) {
      if (w < m.width) dots.push([x, y, w, this.fillStyle].join('/'))
    },
  }
  m.draw(context as unknown as CanvasRenderingContext2D)
  assert.equal(dots.length, 11)
  assert.equal(dots[0], '48/24/24/#82a6b6')
  assert.equal(dots[10], '72/60/24/#edfaff')
  assert.ok(m.text().startsWith('█ '))
})

test('Night ferry starts with a full skyline, pans, pauses, reverses and sounds a horn', () => {
  const m = createMachine()
  const sounds: number[] = []
  m.tone = f => sounds.push(f)
  run(m, 'ferry', 0)
  const first = m.text()
  assert.match(first, /N I G H T   F E R R Y/)
  assert.match(first, /◢███◣/)
  tick(m, 125_000)
  assert.notEqual(m.text(), first)
  const pos = m.registers().X
  assert.ok(pos > 4)
  type(m, 'P', 40_000)
  assert.match(m.text(), /PAUSED/)
  assert.equal(m.registers().X, pos)
  type(m, 'H', 40_000)
  assert.deepEqual(sounds, [1562.5])
  type(m, 'A', 40_000)
  assert.ok(m.registers().X < pos)
  type(m, 'D', 40_000)
  assert.ok(m.registers().X >= pos - 1)
  tick(m, 1_360_000)
  assert.ok(m.registers().X > 40 && m.registers().X <= 76)
  assert.match(m.text(), /N I G H T +F E R R Y +\/ +BEACON/)
  assert.match(m.text().split('\n')[19], /={16}\/ +.*~/)
})

test('Dockside orders multiplies, sums beyond 8 bits and redraws each bar', () => {
  const m = createMachine()
  run(m, 'orders')
  assert.match(m.text(), /ORDER TOTAL +\$ 00311/)
  type(m, '5')
  assert.match(m.text(), /ROPE +00018 +5 +00090 +█████/)
  assert.match(m.text(), /ORDER TOTAL +\$ 00347/)
  type(m, '9999', 12_000)
  assert.match(m.text(), /ORDER TOTAL +\$ 01530/)
  type(m, '0000', 12_000)
  assert.match(m.text(), /ORDER TOTAL +\$ 00000/)
  assert.ok(!m.text().includes('█'))
  type(m, 'RW')
  assert.match(m.text(), /> RADIOS/)
})

test('Pier lights can reset, solve all three circuits and wrap around', () => {
  const m = createMachine()
  run(m, 'pier')
  const start = m.text()
  type(m, 'Z48')
  assert.equal(m.text(), start)
  for (const solution of ['26', '246', '345']) {
    type(m, solution)
    assert.match(m.text(), /All lit!/)
    type(m, '1')
  }
  assert.equal(m.text(), start)
})

test('Longhand pans both ways, overwrites and bounds the 80 by 16 page', () => {
  const m = createMachine()
  run(m, 'longhand')
  type(m, 'X'.repeat(52) + 'TEST')
  assert.equal(m.registers().X, 28)
  assert.match(m.text(), /XXXXTEST/)
  type(m, '\bS\x1c!\x1e')
  assert.match(m.text(), /TES!/)
  type(m, '\rBAY')
  assert.equal(m.registers().X, 0)
  assert.equal(m.text().split('\n')[6].trim(), 'BAY')
  type(m, '\x1eQ')
  assert.equal(m.text().split('\n')[5][3], 'Q')
  type(m, '\r'.repeat(20) + 'Y'.repeat(80) + 'Z', 10_000)
  assert.equal(m.text().split('\n')[20], 'Y'.repeat(51) + 'Z')
  assert.equal(m.memory[0xf000 + 20 * 128 + 79], 90 | 128)
  assert.equal(m.text().split('\n')[21], '-'.repeat(52))
})

test('Wire service handles a missed key, a complete shift and a perfect retry', () => {
  const m = createMachine()
  run(m, 'wire')
  const copy = 'BAY FOG AT DAWNRECALL THE FERRY BY NOONDELIVER 18 CRATES TO PIER 39WIRE THE EAST OFFICE WHEN YOU ARRIVE'
  type(m, 'X' + copy, 12_000)
  assert.match(m.text(), /ERRORS +00001/)
  assert.match(m.text(), /Dispatch sent/)
  type(m, '\r' + copy, 12_000)
  assert.match(m.text(), /Perfect copy!/)
})

test('Buoy run detects collision, restarts and accepts a clean 12-gate run', () => {
  const m = createMachine()
  run(m, 'buoy', 40_000)
  type(m, 'G', 230_000)
  assert.match(m.text(), /Aground!/)
  type(m, 'R', 40_000)
  assert.match(m.text(), /Press G/)
  type(m, 'G', 0)
  let x = 26
  for (const [i, center] of [26,18,22,32,38,28,16,10,22,34,42,30].entries()) {
    type(m, (center > x ? 'D' : 'A').repeat(Math.abs(center - x) / 2), 0)
    x = center
    for (let limit = 0; limit < 200 && m.memory[0xf0a5] !== 48 + (i + 1) % 10; limit++) tick(m, 1000)
    assert.equal(m.memory[0xf0a5], 48 + (i + 1) % 10)
  }
  tick(m)
  assert.match(m.text(), /Clean run!/)
})

test('Disk loupe reads real MC01 programs and Mail pouch persists on the second volume', () => {
  const m = createMachine()
  const [a, b] = mediaFor('osborne-1', {
    createMachine, makeModel() { throw Error('no model in unit test') }, dialect: 'Zilog Z80',
    blocks: 400, equipment: [
      { view: 'transport', title: 'Drive A', caption: '' }, { view: 'media1', title: 'Drive B', caption: '' },
    ],
  }, m)
  const { files } = a.volume.catalog()
  assert.equal(files.filter(f => !f.language).length, m.programs.length)
  assert.equal(files.filter(f => f.language === 'basic').length, 3)
  const before = a.exportImage()
  run(m, 'disk-loupe', 25_000)
  assert.match(m.text(), /4D 43 30 31 .*MC01/)
  type(m, 'PT', 50_000)
  assert.equal(a.position, 399)
  assert.match(m.text(), /TRACK 39 +SECTOR 10 +HALF 2/)
  type(m, 'N', 25_000)
  assert.equal(a.position, 0)
  run(m, 'pouch')
  type(m, 'R')
  assert.match(m.text(), /No mail/)
  type(m, 'NQUAY 0\b3\r', 12_000)
  assert.match(m.text(), /verified/)
  assert.equal(b.position, 399)
  assert.equal(b.transfers, 4)
  assert.deepEqual(a.exportImage(), before)
  const saved = b.exportImage()
  assert.equal(new TextDecoder().decode(saved.slice(-256, -246)), 'PST1QUAY 3')
  b.eject()
  type(m, 'R')
  assert.match(m.text(), /Mount a work disk/)
  b.mount(saved)
  run(m, 'pouch')
  type(m, 'R')
  assert.match(m.text(), /QUAY 3/)
  type(m, 'NNO\r', 10_000)
  assert.match(m.text(), /Write failed/)
  assert.deepEqual(b.exportImage(), saved)
  run(m, 'disk-loupe', 25_000)
  type(m, 'BL', 50_000)
  assert.match(m.text(), /PST1QUAY/)
  b.eject()
  type(m, 'B', 10_000)
  assert.match(m.text(), /No disk/)
  assert.doesNotMatch(m.text(), /PST1QUAY/)
})

test('Mail pouch refuses occupied sectors and detects a failed comparison', () => {
  const m = createMachine()
  const bytes = new Uint8Array(256)
  bytes[255] = 1
  m.readBlock = () => bytes
  let writes = 0
  m.writeBlock = () => { writes++; return true }
  run(m, 'pouch')
  type(m, 'NQ\r', 12_000)
  assert.equal(writes, 0)
  assert.match(m.text(), /Sector in use/)
  bytes.fill(0)
  type(m, 'NQ\r', 12_000)
  assert.equal(writes, 1)
  assert.match(m.text(), /Read-back error/)
})

test('the controller rejects out-of-range sectors and never commits a partial transfer', () => {
  const m = createMachine()
  m.writeBlock = () => assert.fail('incomplete sector')
  m.load(m.assemble(`ORG 4000H
    OUT (0),A
    LD A,64
    LD (2C02H),A
    LD A,11
    LD (2102H),A
    LD A,80H
    LD (2100H),A
    LD A,(2100H)
    LD (8000H),A
    LD A,1
    LD (2102H),A
    LD A,0A0H
    LD (2100H),A
    LD B,255
MORE: LD (2103H),A
    DJNZ MORE
    LD A,(2100H)
    LD (8001H),A
    LD A,0D0H
    LD (2100H),A
    LD (2103H),A
    LD A,(2100H)
    HALT`))
  m.running = true
  tick(m)
  assert.equal(m.memory[0x8000], 16)
  assert.equal(m.memory[0x8001], 3)
  assert.equal(m.registers().A, 0)
})

test('CTRL chords slide the window over display memory and send nothing', () => {
  const m = createMachine()
  m.load(m.assemble("ORG 4000H\nIN A,(11H)\nLD (8000H),A\nHALT\nORG 0F000H\nDB 'A'\nORG 0F001H\nDB 'B'\nORG 0F080H\nDB 'C'"))
  assert.equal(m.pan!(65), false)
  assert.equal(m.pan!(29), true)
  assert.equal(m.text()[0], 'B')
  assert.deepEqual([m.registers().X, m.registers().Y], [1, 0])
  m.pan!(28); m.pan!(31)
  assert.equal(m.text()[0], 'C')
  m.pan!(30); m.pan!(28); m.pan!(30)
  assert.deepEqual([m.registers().X, m.registers().Y], [127, 31])
  assert.equal(m.pan!(93), true)
  assert.equal(m.text().slice(0, 2), 'AB')
  m.pan!(29)
  assert.equal(m.pan!(91), true)
  assert.equal(m.registers().X, 0)
  m.running = true
  tick(m)
  assert.equal(m.memory[0x8000], 0)
})

test('BASIC text keeps its memory address when the window moves', () => {
  const m = createMachine()
  const io = m.basicDisplay!()
  io.reset()
  io.print('HOME')
  io.cursor(true)
  const address = (text: string) => Buffer.from(m.memory.slice(0xf000, 0x10000)).indexOf(text)
  for (let n = 0; n < 10; n++) m.pan!(29)
  io.print('\nNEXT')
  assert.equal(address('HOME'), 0)
  assert.equal(address('NEXT'), 128)
  io.print('\x1bS' + String.fromCharCode(32, 42))
  io.print('\nMORE')
  assert.equal(address('MORE'), 256)
})
