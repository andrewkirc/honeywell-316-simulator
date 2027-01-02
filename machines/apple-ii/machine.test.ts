import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createMachine } from './index'
import { AppleVideo, hiresRow, textRow } from './video'
import { programs } from './programs'
import type { Micro } from '../../src/micro'

function boot(id: string) {
  const m = createMachine()
  const program = m.programs.find(p => p.id === id)!
  m.load(m.assemble(program.source))
  m.running = true
  return m
}

function run(m: Micro, budget = 20000) {
  while (m.running && budget-- > 0) m.step()
}

function type(m: Micro, keys: string, budget = 20000) {
  for (const key of keys) assert.equal(m.input(key.charCodeAt(0)), true)
  run(m, budget)
}

function execute(source: string, before?: (m: Micro) => void) {
  const m = createMachine()
  m.load(m.assemble('.org $0800\n' + source + '\nBRK'))
  before?.(m)
  m.running = true
  run(m)
  assert.equal(m.running, false)
  return m
}

test('Apple II programs have unique routes and fit the museum disk', () => {
  assert.equal(new Set(programs.map(p => p.id)).size, programs.length)
  assert.ok(programs.length >= 7)
  let blocks = 0
  const m = createMachine()
  for (const p of programs) {
    const image = m.assemble(p.source)
    m.load(image)
    assert.ok(image.words.size > 0)
    assert.equal(m.pc, 0x800)
    assert.equal(m.running, false)
    assert.match(m.text(), /READY TO RUN/)
    assert.ok(p.instructions.length <= 600)
    blocks += Math.ceil(new TextEncoder().encode(JSON.stringify(p)).length / 256)
  }
  assert.ok(blocks < 455)
})

test('Apple II reserves space above 48 KB and rejects invalid loads before clear', () => {
  const m = createMachine()
  assert.throws(() => m.assemble('.org $C000\nBRK'), /RAM/)
  assert.equal(m.deposit?.(0xbfff, 0xfa), true)
  assert.equal(m.deposit?.(0xc000, 1), false)
  assert.throws(() => m.load({ start: 0, words: new Map([[0xfffa, 1]]) }))
  assert.equal(m.memory[0xbfff], 0xfa)
  const image = m.assemble('.org $0800\nLDA #$C1\nSTA $0400\nBRK')
  m.load(image)
  assert.equal(m.disassemble(m.pc), 'LDA #$C1')
  m.step()
  assert.equal(m.registers().A, 0xc1)
  m.step()
  assert.equal(m.text(), 'A')
  assert.equal(m.running, false)
})

test('Apple II keyboard strobe stays set until $C010 and retains low seven bits', () => {
  const m = execute([
    'LDA $C000', 'STA $10', 'LDA $C000', 'STA $11',
    'BIT $C010', 'LDA $C000', 'STA $12', 'STA $C010',
    'LDA $C000', 'STA $13',
  ].join('\n'), cpu => { cpu.input(97); cpu.input(13) })
  assert.deepEqual([...m.memory.slice(0x10, 0x14)], [0xc1, 0xc1, 0x8d, 13])
})

test('Apple II second display page and the interleaved row boundaries', () => {
  assert.deepEqual([0, 1, 7, 8, 16, 23].map(y => textRow(y)), [0x400, 0x480, 0x780, 0x428, 0x450, 0x7d0])
  assert.deepEqual([0, 1, 7, 8, 64, 128, 191].map(y => hiresRow(y)), [0x2000, 0x2400, 0x3c00, 0x2080, 0x2028, 0x2050, 0x3fd0])
  // Execute outside page 2, which starts at $0800.
  const m = createMachine()
  m.load(m.assemble('.org $1000\nLDA #$C2\nSTA $0800\nBIT $C055\nBRK'))
  m.running = true
  run(m)
  assert.ok(m.text().startsWith('B'))
})

test('Apple II low-resolution nibbles, mixed text and white across a high-resolution byte boundary', () => {
  const memory = new Uint8Array(0x10000).fill(0xa0, 0x400, 0x800)
  const video = new AppleVideo(memory)
  const pixels = new Map<number, string>()
  const context = {
    fillStyle: '',
    fillRect(x: number, y: number) { pixels.set(y * 560 + x, this.fillStyle) },
  }
  const draw = () => video.draw(context as unknown as CanvasRenderingContext2D)
  video.switch(0xc050)
  video.switch(0xc053)
  memory[0x400] = 0x93
  memory[textRow(20)] = 0xc1
  draw()
  assert.equal(pixels.get(0), '#b741df')
  assert.equal(pixels.get(560 * 8), '#ff7323')
  assert.match(video.text(), /40 × 40.*\nA/)
  video.switch(0xc057)
  memory[0x2000] = 0x41
  memory[0x2001] = 0x01
  draw()
  assert.equal(pixels.get(0), '#b741df')
  assert.equal(pixels.get(12), '#fff9ea')
  assert.equal(pixels.get(14), '#fff9ea')
  video.switch(0xc052)
  assert.match(video.text(), /280 × 192/)
})

test('Last light draws a sunset, hovers, then changes course', () => {
  const m = boot('hello')
  run(m, 7500)
  assert.match(m.text(), /L A S T   L I G H T/)
  assert.equal(m.memory[0x10], 4)
  assert.equal(m.memory[textRow(7) + 26], 0xdd)
  type(m, 'H')
  const held = m.memory.slice(0x400, 0x800)
  run(m, 30000)
  assert.deepEqual(m.memory.slice(0x400, 0x800), held)
  type(m, 'D', 30000)
  assert.ok(m.memory[0x10] > 4)
  const x = m.memory[0x10]
  type(m, 'A')
  assert.ok(m.memory[0x10] < x)
})

test('Orchard catch measures paddle, handles a miss and catches all five with button or keyboard', () => {
  const m = boot('game')
  const sounds: number[] = []
  m.tone = hz => sounds.push(hz)
  m.control?.('paddle', 255)
  run(m)
  assert.equal(m.memory[0x11], 35)
  type(m, 'G', 150000)
  assert.equal(m.memory[0x14], 0)
  type(m, 'A')
  assert.equal(m.memory[0x11], 34)
  for (const x of [8, 27, 13, 32, 18]) {
    m.control?.('paddle', (x - 4) * 8)
    run(m, 5000)
    assert.equal(m.memory[0x11], x)
    if (x === 8) {
      m.control?.('fire', 1)
      run(m, 5000)
      m.control?.('fire', 0)
      run(m, 150000)
    } else type(m, 'G', 150000)
  }
  assert.equal(m.running, false)
  assert.match(m.text(), /ALL FIVE IN THE BASKET/)
  assert.ok(sounds.length >= 5 && sounds.every(hz => hz > 600 && hz < 1000))
})

test('Paint train swaps just neighboring pairs and detects a match', () => {
  const m = boot('train')
  type(m, 'AD')
  assert.equal(m.running, true)
  type(m, 'S')
  assert.equal(m.running, false)
  assert.match(m.text(), /MATCHED!/)
})

test('Market math uses the decimal flag to recalculate all three totals', () => {
  const m = boot('ledger')
  run(m)
  assert.match(m.text(), /WEEKEND SALES +\$34/)
  type(m, 'A9S4D4')
  assert.match(m.text(), /WEEKEND SALES +\$50/)
  type(m, 'S9D9')
  assert.match(m.text(), /WEEKEND SALES +\$90/)
})

test('Letterpress prints normal and inverse text and erases a letter', () => {
  const m = boot('echo')
  type(m, 'Typo\bE!\r')
  assert.equal(m.running, false)
  assert.equal(m.text().split('TYPE!').length, 3)
  assert.equal(m.memory[textRow(12) + 4], m.memory[textRow(7) + 4] & 63)
})

test('Tile studio stamps two blocks of the selected color and clears', () => {
  const m = boot('paint')
  type(m, 'KCI')
  assert.equal(m.memory[textRow(10) + 20], 0xdd)
  assert.equal(m.memory[textRow(9) + 21], 0xee)
  type(m, 'X')
  assert.equal(m.memory[textRow(9) + 21], 0)
  assert.equal(m.memory[textRow(10) + 20], 0xee)
})

test('Apple II shifted symbols follow the original keyboard legends', () => {
  const m = boot('echo')
  const typed = [...'1234567890:-P;N,./M'].map(c => String.fromCharCode(m.shifted!(c.charCodeAt(0)))).join('')
  assert.equal(typed, '!"#$%&\'()0*=@+^<>?]')
  type(m, typed + '\r')
  assert.ok(m.text().includes(typed))
})

test('Tile studio draws a connected line with two independent dials and buttons', () => {
  const m = boot('paint')
  run(m)
  function control(name: string, value: number) {
    m.control!(name, value)
    run(m)
  }
  control('paddle', 255)
  for (let x = 20; x <= 39; x++) assert.equal(m.memory[textRow(10) + x], 0xdd)
  control('paddle2', 255)
  for (let y = 10; y <= 16; y++) assert.equal(m.memory[textRow(y) + 39], 0xdd)
  control('fire', 1)
  control('fire', 0)
  assert.equal(m.memory[textRow(16) + 39], 0xee)
  control('fire2', 1)
  assert.equal(m.memory[textRow(16) + 39], 0)
  control('paddle2', 0)
  for (let y = 0; y <= 16; y++) assert.equal(m.memory[textRow(y) + 39], 0)
  control('fire2', 0)
  control('paddle', 0)
  assert.equal(m.memory[textRow(0)], 0xee)
})

test('Phase room switches dot parity and draws solid stripes', () => {
  const m = boot('phase')
  run(m, 120000)
  const initial = m.memory[0x2000]
  assert.ok([0x55, 0x2a].includes(initial))
  type(m, 'P', 120000)
  assert.equal(m.memory[0x2000], initial ^ 0x7f)
  type(m, 'W', 120000)
  assert.ok([0, 0x7f].includes(m.memory[0x2000]))
})

test('Sector lens reads both halves and wraps around the 455-sector museum image', () => {
  const m = boot('sector')
  const reads: number[] = []
  m.readBlock = (unit, block) => {
    assert.equal(unit, 0)
    reads.push(block)
    const result = new Uint8Array(256)
    result.set([77, 67, 48, 49])
    result.set([67, 79, 80, 89], 128)
    return result
  }
  run(m)
  assert.match(m.text(), /4D 43 30 31.*MC01/)
  type(m, 'F')
  assert.match(m.text(), /COPY/)
  type(m, 'P')
  assert.match(m.text(), /\$1C6/)
  type(m, 'NNR', 40000)
  assert.deepEqual(reads, [0, 454, 0, 1, 0])
  const empty = boot('sector')
  run(empty)
  assert.match(empty.text(), /INSERT A DISK/)
  assert.equal(empty.running, false)
})

test('Disk II teaching transfers reject absent or protected blocks', () => {
  const code = [
    'LDA #$41', 'STA $1000', 'LDA #$10', 'STA $C0F2',
    'LDA #2', 'STA $C0F3', 'LDA $C0F3',
  ].join('\n')
  assert.equal(execute(code).registers().A, 128)
  const protectedDisk = execute(code, cpu => { cpu.writeBlock = () => false })
  assert.equal(protectedDisk.registers().A, 128)
  const m = execute(code, cpu => {
    cpu.writeBlock = (unit, sector, data) =>
      unit === 0 && sector === 0 && data.length === 256 && data[0] === 65
  })
  assert.equal(m.registers().A, 0)
})

test('Last light steers with the arrows and ignores other keys', () => {
  const m = boot('hello')
  run(m, 20000)
  const wind = (code: number) => {
    assert.ok(m.input(code))
    m.deposit!(0x10, 16) // stay clear of the edges, where it turns back
    run(m, 30_000) // at least one whole frame
    return m.memory[0x11]
  }
  assert.equal(wind(72), 0) // H hovers
  for (const code of [32, 88, 13]) assert.equal(wind(code), 0, 'key ' + code)
  assert.equal(wind(28), 255) // the model's left arrow
  assert.equal(wind(88), 255)
  assert.equal(wind(29), 1)
  assert.equal(wind(65), 255)
  assert.equal(wind(68), 1)
})
