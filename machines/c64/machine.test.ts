import test from 'node:test'
import assert from 'node:assert/strict'
import { C64 } from './index'
import { capitals, width } from './video'
import { columns, contact, fronts, logoKey, shifted } from './keys'
import { graphics, petscii, screenCode, sign } from '../../src/petscii'
import type { SIDGate } from '../../src/acoustics'

function program(id: string) {
  const m = new C64()
  const p = m.programs.find(p => p.id === id)
  assert.ok(p)
  m.load(m.assemble(p.source))
  return m
}
function execute(m: C64, budget = 25000) {
  m.running = true
  while (budget-- > 0 && m.running) m.step()
}
function type(m: C64, keys: string, budget = 25000) {
  for (const key of keys) assert.equal(m.input(key.charCodeAt(0)), true)
  execute(m, budget)
}
function pixel(m: C64, x: number, y: number) {
  return m.video.pixels[(24 + y) * width + 32 + x]
}

test('C64 · all eight assembly listings are self-contained and start at $0801', () => {
  const m = new C64()
  assert.equal(new Set(m.programs.map(p => p.id)).size, 8)
  for (const listing of m.programs) {
    const image = m.assemble(listing.source)
    assert.equal(image.start, 0x801)
    assert.ok(image.words.size > 30)
    assert.ok(listing.source.length < 24000)
    assert.ok(listing.instructions.length <= 600)
    m.load(image)
    assert.equal(m.running, false)
    assert.equal(m.pc, 0x801)
    assert.ok(m.disassemble(m.pc))
    execute(m, 16000)
    assert.equal(m.running, true, listing.id)
    assert.ok(m.text().trim(), listing.id)
  }
})

test('C64 · debugger, screen codes, loader validation and power-on defaults', () => {
  const m = new C64()
  m.load(m.assemble('.org $0801\nLDA #1\nSTA $0400\nBRK'))
  m.step()
  assert.equal(m.registers().A, 1)
  assert.equal(m.running, false)
  execute(m)
  assert.equal(m.text(), 'A')
  assert.equal(m.running, false)
  m.deposit(0xd800, 254)
  assert.equal(m.memory[0xd800], 14)
  assert.equal(m.deposit(0x10000, 42), false)
  assert.equal(m.deposit(0xffff, 256), false)
  const before = m.memory.slice()
  assert.throws(() => m.load({ start: 0, words: new Map([[1, 0], [65536, 1]]) }))
  assert.throws(() => m.load({ start: -1, words: new Map() }))
  assert.deepEqual(m.memory, before)
  m.load(m.assemble('.org $0801\nBRK'))
  assert.equal(m.text(), '')
  assert.equal(m.memory[0xd021], 6)
})

test('C64 · Harbor lights uses RAM tiles, a moving double-size sprite and a gated beacon', () => {
  const m = program('hello')
  const calls: number[] = []
  m.tone = f => calls.push(f)
  assert.match(m.text(), /HARBOR LIGHTS/)
  assert.match(m.text(), /FIRE  SEND SIGNAL/)
  const scene = m.memory.slice(0x400, 0x7e8)
  const x = m.memory[0xd000]
  m.video.render(m.memory)
  assert.equal(pixel(m, 221, 36), 7)
  assert.equal(pixel(m, x - 24 + 20, 122), 10)
  execute(m, 20000)
  assert.ok(m.memory[0xd000] > x)
  assert.deepEqual(m.memory.slice(0x400, 0x7e8), scene)
  m.control('joystick', 16)
  execute(m, 9000)
  assert.equal(m.memory[0xd021], 6)
  assert.equal(calls.length, 1)
  m.control('joystick', 0)
  execute(m, 310000)
  assert.equal(m.memory[0xd010], 1)
  assert.equal(m.memory[0xd021], 0)
  type(m, 'Q')
  assert.equal(m.running, false)
})

test('C64 · sprite priority, x high bit, VIC bank and video page selection', () => {
  const m = new C64(), ram = m.memory
  ram[0xdd00] = 2
  ram[0xd018] = 0x20
  ram[0x4800 + 31] = 1
  ram[0x4008] = 128
  ram[0xd800 + 31] = 3
  ram[0x4bf8] = 2
  ram[0x4080] = 128
  ram.set([16, 50], 0xd000)
  ram[0xd010] = ram[0xd015] = 1
  ram[0xd027] = 7
  m.video.render(ram)
  assert.equal(pixel(m, 248, 0), 7)
  assert.equal(pixel(m, 249, 0), 6)
  ram[0xd01b] = 1
  m.video.render(ram)
  assert.equal(pixel(m, 248, 0), 3)
  const revision = m.revision
  m.deposit(0x4080, 1)
  assert.equal(m.revision, revision + 1)
  m.deposit(0x0002, 1)
  assert.equal(m.revision, revision + 1)
  m.video.render(ram)
  assert.equal(pixel(m, 255, 0), 7)
})

test('C64 · joystick port 2, CIA matrix and released switches read active low', () => {
  const m = new C64()
  m.load(m.assemble(`.org $0801
    LDA $DC00
    STA $0200
    LDA #$FD
    STA $DC00
    LDA $DC01
    STA $0201
    LDA #$FF
    STA $DC00
    BRK`))
  m.control('joystick', 24)
  m.input(65)
  execute(m)
  assert.deepEqual([...m.memory.slice(0x200, 0x202)], [0xe7, 0xfb])
  m.control('joystick', 0)
  m.pc = 0x801
  execute(m)
  assert.equal(m.memory[0x200], 255)
})

test('C64 · 6510 port switches the D000 page between registers, characters and RAM', () => {
  const m = new C64()
  m.load(m.assemble(`.org $0801
    LDA #$33
    STA $01
    LDA $D008
    STA $0200
    LDA #$A5
    STA $D020
    LDA #$30
    STA $01
    LDA $D020
    STA $0201
    LDA #$37
    STA $01
    LDA $D020
    STA $0202
    BRK`))
  execute(m)
  assert.ok(m.memory[0x200] > 0)
  assert.equal(m.memory[0x201], 0xa5)
  assert.equal(m.memory[0x202], 14)
  m.load(m.assemble('.org $0801\nBRK'))
  assert.equal(m.video.underIO[32], 0)
})

test('C64 · Pocket courier rejects walls and accepts a route to delivery', () => {
  const m = program('game')
  type(m, 'W')
  assert.equal(m.memory[0xfb], 41)
  m.control('joystick', 8)
  execute(m, 1000)
  m.control('joystick', 0)
  assert.equal(m.memory[0xfb], 42)
  type(m, 'DSSSDDDWWWDDDDSSSDDWWWDDDDDSSDSD', 720000)
  assert.match(m.text(), /DELIVERED/)
  assert.equal(m.memory[0xd020], 5)
  assert.equal(m.running, false)
})

test('C64 · Signal lock reports both sides of the timing window', () => {
  const m = program('signal')
  type(m, ' ')
  assert.match(m.text(), /MISSED TARGET/)
  const ok = program('signal')
  execute(ok, 44800)
  ok.control('joystick', 16)
  execute(ok, 2000)
  assert.match(ok.text(), /SIGNAL LOCKED/)
  assert.equal(ok.running, false)
})

test('C64 · Mirror loom changes ink and paints four reflections from one key', () => {
  const m = program('loom')
  type(m, ' DQ', 95000)
  assert.equal(m.running, false)
  for (const x of [5, 26]) for (const y of [4, 9]) {
    assert.equal(m.memory[0x04cc + y * 40 + x], 90)
    assert.equal(m.memory[0xd8cc + y * 40 + x], 4)
  }
})

test('C64 · SID test pulses follow waveform, frequency and master mute', () => {
  const m = program('sid')
  const pulses: [number, string | undefined][] = []
  const gates: SIDGate[] = []
  m.tone = (f, _, wave, gate) => {
    pulses.push([f, wave])
    if (gate) gates.push(gate)
  }
  for (const key of '123+') type(m, key, 4000)
  assert.deepEqual(gates[2], { voice: 0, attackDecay: 0x12, sustainRelease: 0xb8, volume: 15, pulseWidth: 2048, noise: false })
  assert.deepEqual(pulses.map(p => p[1]), ['triangle', 'sawtooth', 'square', 'square'])
  assert.ok(pulses[3][0] > pulses[2][0])
  m.deposit(0xd418, 0)
  type(m, '1')
  assert.equal(pulses.length, 4)
})

test('C64 · independent noise gate and pulse width come from the selected SID voice', () => {
  const m = new C64()
  const gates: SIDGate[] = []
  m.tone = (_, __, ___, gate) => { if (gate) gates.push(gate) }
  m.deposit(0xd418, 0xf5)
  for (const voice of [0, 1, 2]) {
    const data = 0xd400 + 7 * voice
    m.deposit(data + 1, 4)
    m.deposit(data + 2, 255)
    m.deposit(data + 3, 0xf4)
    m.deposit(data + 5, 0x18)
    m.deposit(data + 6, 0x96)
    m.deposit(data + 4, voice === 1 ? 0x81 : 0x41)
    assert.deepEqual(gates[voice], {
      voice, attackDecay: 0x18, sustainRelease: 0x96, volume: 5, pulseWidth: 0x4ff, noise: voice === 1,
    })
  }
})

test('C64 · Seaside post types, edits, advances lines, clears and idles without repainting', () => {
  const m = program('post')
  assert.equal(m.shifted(50), 34)
  assert.equal(m.shifted(31), 30)
  m.input(m.shifted(81))
  execute(m)
  assert.match(m.text(), /●/)
  type(m, 'HELLO!\b\r*SEA')
  assert.match(m.text(), /HELLO\nSEA/)
  const revision = m.revision
  execute(m, 4000)
  assert.equal(m.revision, revision)
  type(m, '@')
  assert.doesNotMatch(m.text(), /HELLO/)
  assert.ok(m.input(65))
  m.load(m.assemble('.org $0801\nJSR $FFE4\nBRK'))
  execute(m)
  assert.equal(m.registers().A, 0)
})

test('C64 · the key-front color legends select both ink banks without moving the cursor', () => {
  const m = program('post')
  m.input(m.controlled(51)) // CTRL+3, red
  m.input(65)
  m.input(18) // Commodore+1, orange
  m.input(49)
  m.input(66)
  m.input(m.controlled(57)) // reverse on
  m.input(67)
  m.input(m.controlled(48)) // reverse off
  m.input(68)
  execute(m)
  const at = m.memory.indexOf(1, 0x400 + 120)
  assert.ok(at >= 0x400 && at < 0x7e8)
  assert.deepEqual([...m.memory.slice(at, at + 4)], [1, 2, 131, 4])
  assert.deepEqual([...m.memory.slice(at + 0xd400, at + 0xd404)], [2, 8, 8, 8])
})

test('C64 · Disk lens and museum block access handle missing media, reads and writes', () => {
  const m = program('disk')
  execute(m)
  assert.match(m.text(), /CHECK DISK/)
  const sector = new Uint8Array(256)
  sector.set(new TextEncoder().encode('MC01 Harbor lights'))
  m.readBlock = (unit, block) => !unit && !block ? sector : undefined
  type(m, 'R')
  assert.match(m.text(), /MC01 HARBOR LIGHTS/)
  assert.equal(m.memory[0xd020], 5)
  type(m, 'N')
  assert.match(m.text(), /CHECK DISK/)
  assert.match(m.text(), /MC01/)
  let saved: Uint8Array | undefined
  m.writeBlock = (_, block, bytes) => { saved = bytes; return block === 260 }
  m.load(m.assemble(`.org $0801
  LDA #88
  STA $C000
  LDA #4
  STA $DF01
  LDA #1
  STA $DF02
  LDA #2
  STA $DF00
  BRK`))
  assert.equal(saved, undefined)
  execute(m)
  assert.equal(m.memory[0xdf00], 0)
  assert.equal((saved as Uint8Array | undefined)?.[0], 88)
  m.writeBlock = () => false
  m.deposit(0xdf00, 2)
  assert.equal(m.memory[0xdf00], 1)
})

test('C64 · Prism switches bitmap interpretation without changing pixel data', () => {
  const m = program('prism')
  execute(m, 50000)
  const before = m.memory.slice(0x2000, 0x3f40)
  assert.match(m.text(), /Bitmap, 320/)
  type(m, ' ')
  assert.match(m.text(), /Multicolor bitmap, 160/)
  assert.deepEqual(m.memory.slice(0x2000, 0x3f40), before)
  m.video.render(m.memory)
  assert.equal(pixel(m, 0, 0), pixel(m, 1, 0))
  type(m, 'Q')
  assert.equal(m.running, false)
})

// Strokes meet the middle dots (3 and 4) of an edge when they reach it.
const edges = (code: number) => {
  const row = Array.from(capitals.slice(code * 8, code * 8 + 8))
  return (row[0] === 24 ? 'N' : '') + (row[7] === 24 ? 'S' : '') +
    ((row[3] & row[4] & 128) ? 'W' : '') + ((row[3] & row[4] & 1) ? 'E' : '')
}

test('C64 · lines, corners, tees and blocks match their screen codes and the transcript', () => {
  const joins: Record<string, string> = { '─': 'WE', '│': 'NS', '┌': 'SE', '┐': 'SW', '└': 'NE', '┘': 'NW',
    '├': 'NSE', '┤': 'NSW', '┬': 'SWE', '┴': 'NWE', '┼': 'NSWE' }
  const codes = { '─': 64, '│': 93, '┌': 112, '┐': 110, '└': 109, '┘': 125, '├': 107, '┤': 115, '┬': 114, '┴': 113, '┼': 91 }
  for (const [s, code] of Object.entries(codes)) {
    assert.equal(graphics[code - 64], s)
    assert.equal(edges(code), joins[s], s)
  }
  const shape = (code: number) => Buffer.from(capitals.slice(code * 8, code * 8 + 8)).toString('hex')
  assert.equal(shape(95), 'ff7f3f1f0f070301')
  assert.equal(shape(127), 'f0f0f0f00f0f0f0f')
  assert.equal(shape(108), '000000000f0f0f0f')
  for (let code = 64; code < 128; code++) if (code !== 96) assert.ok(/[1-9a-f]/.test(shape(code)), 'blank ' + code)
  // Every sign is distinct and survives the trip through a listing.
  assert.equal(new Set(graphics).size, 64)
  for (let byte = 161; byte < 224; byte++) assert.equal(petscii(sign(byte)), String.fromCharCode(byte))
  assert.equal(petscii('π and £'), '\xde AND \\')
  const m = new C64()
  const io = m.basicDisplay()
  io.print('\xb0\xc0\xae\xad\xbd')
  assert.equal(m.text(), '┌─┐└┘')
  assert.equal(m.memory[0x400], 112)
})

test('C64 · keycap fronts, both modifiers and the switch matrix share one table', () => {
  const legends: Record<string, string> = { A: '┌♠', S: '┐♥', Z: '└♦', X: '┘♣', Q: '├●', W: '┤○', E: '┴⎺', R: '┬⎽', D: '▗⎻', F: '▖⎼', C: '▝━', V: '▘╳',
    N: '┃╱', M: '▕╲', '@': '▁⎦', '+': '▒┼', '-': '░│', '\\': '▓◤', '*': '◥─' }
  for (const [key, pair] of Object.entries(legends)) {
    const byte = key.charCodeAt(0)
    assert.equal(fronts(byte)!.map(sign).join(''), pair, key)
    const m = program('post')
    m.input(18)
    m.input(byte)
    m.input(m.shifted(byte))
    execute(m)
    assert.ok(m.text().endsWith(pair), key + m.text().slice(-4))
  }
  assert.equal(fronts(49), undefined)
  assert.equal(shifted(94), 222)
  assert.equal(logoKey(94), 222)
  const used = columns.flat()
  for (const key of '+-*@\\^AZ') for (const [modifier, code] of [['shift', shifted(key.charCodeAt(0))], ['commodore', logoKey(key.charCodeAt(0))]] as const) {
    const at = contact(code)!
    assert.equal(at.key, key.charCodeAt(0))
    assert.ok(used.includes(at.key))
    if (key !== '^') assert.equal(at.modifier, modifier)
  }
  // A direct scan of $DC01 sees the base key with its modifier held down.
  const scan = (row: number, byte: number, logo = false) => {
    const m = new C64()
    m.load(m.assemble(`.org $0801\nLDA #$${(255 ^ (1 << row)).toString(16)}\nSTA $DC00\nLDA $DC01\nBRK`))
    if (logo) m.input(18)
    m.input(byte)
    execute(m)
    return m.registers().A
  }
  assert.equal(scan(5, shifted(43)), 254)
  assert.equal(scan(1, shifted(43)), 127)
  assert.equal(scan(5, 45, true), 247)
  assert.equal(scan(7, 45, true), 223)
  assert.equal(scan(6, 92), 254)
  assert.equal(screenCode(255), 94)
})

test('C64 · the arrows move a visible cursor in Seaside post without storing it on screen', () => {
  const m = program('post')
  assert.equal(m.programs.find(p => p.id === 'post')!.cursor, true)
  type(m, 'ABC\x1c\x1c')
  const at = m.memory.indexOf(1, 0x400 + 120) - 0x400
  assert.equal(m.memory[0xcc], 0)
  assert.equal(m.video.cursor, at + 1)
  assert.equal(m.memory[0x400 + at + 1], 2)
  const corner = (cell: number) => pixel(m, cell % 40 * 8, Math.floor(cell / 40) * 8)
  m.video.render(m.memory)
  assert.notEqual(corner(at + 1), 6)
  assert.equal(corner(at), 6)
  type(m, 'Q')
  assert.match(m.text(), /\nAQC$/)
  m.load(m.assemble('.org $0801\nBRK'))
  assert.equal(m.memory[0xcc], 1)
  assert.ok(m.repeats())
  m.input(65)
  assert.equal(m.repeats(), false)
})
