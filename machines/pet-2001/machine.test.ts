import assert from 'node:assert/strict'
import test from 'node:test'
import { Pet, createMachine } from './index'
import { glyph, character } from './video'
import { screenCode } from '../../src/petscii'

const cell = (row: number, col: number) => 0x8000 + row * 40 + col
function execute(p: Pet, keys = '', budget = 10000) {
  for (const ch of keys) assert.equal(p.input(ch.charCodeAt(0)), true)
  p.running = true
  while (p.running && budget-- > 0) p.step()
}
function machine(id: string) {
  const p = new Pet()
  const program = p.programs.find(program => program.id === id)!
  p.load(p.assemble(program.source))
  execute(p)
  return p
}
function listing(source: string) {
  const p = new Pet()
  p.load(p.assemble('.org $0400\n' + source + '\nBRK'))
  return p
}

test('PET · all programs assemble in 8K, replace the title card and use editable native code', () => {
  const p = createMachine()
  assert.equal(p.programs.length, 8)
  assert.equal(new Set(p.programs.map(program => program.id)).size, p.programs.length)
  for (const prog of p.programs) {
    const image = p.assemble(prog.source)
    assert.equal(image.start, 0x400)
    assert.ok([...image.words.keys()].every(n => n >= 0x400 && n < 0x1d00))
    p.load(image)
    assert.match(p.text(), /READY/)
    assert.equal(p.running, false)
    p.running = true
    for (let i = 0; i < 50000; i++) p.step()
    assert.equal(p.running, true, prog.name)
    assert.doesNotMatch(p.text(), /READY/)
    assert.ok(p.text().length > 60)
  }
})

test('PET · 6502 steps, video boundary, write protection and validation before reset', () => {
  const p = listing('LDA #65\nSTA $8000\nSTA $2000\nSTA $FFD2')
  assert.match(p.disassemble(0x0400), /LDA/)
  p.step()
  assert.equal(p.registers().A, 65)
  assert.equal(p.pc, 0x402)
  p.step()
  assert.equal(p.text()[0], '♠')
  execute(p)
  assert.equal(p.running, false)
  assert.equal(p.memory[0x2000], 0)
  assert.equal(p.memory[0xffd2], 0x8d)
  assert.equal(p.deposit(0x8000, 1), true)
  assert.equal(p.text()[0], 'A')
  assert.equal(p.deposit(0x83e7, 26), true)
  assert.equal(p.text().at(-1), 'Z')
  assert.equal(p.deposit(0x83ff, 88), true)
  assert.equal(p.deposit(0x8400, 88), false)
  assert.equal(p.deposit(0x1fff, 17), true)
  assert.equal(p.deposit(0x2000, 17), false)
  assert.equal(p.deposit(0x0400, 256), false)
  assert.throws(() => p.load(p.assemble('.org $1FFF\n.byte 1,2')), /outside PET RAM/)
  assert.equal(p.memory[0x1fff],17)
  p.running = true
  assert.equal(p.deposit(0, 1), false)
})

test('PET · all 256 graphics codes, drawing joins, inverse attributes and case switching', () => {
  for (const lower of [true,false]) for (let i = 0; i < 128; i++) {
    const marks = glyph(i, lower)
    assert.equal(marks.length, 8)
    assert.deepEqual(glyph(i | 128, lower), marks.map(b => 255 - b))
    assert.equal([...character(i, lower)].length, 1)
    if (i !== 32 && i !== 96) assert.ok(marks.some(b => b !== 0))
  }
  assert.equal(glyph(64, false)[4], 255)
  // The alternate set has a checkerboard, two sets of stripes and a check mark.
  assert.deepEqual([94, 95, 105, 122].map(n => character(n, true).codePointAt(0)), [0x1fb95, 0x1fb98, 0x1fb99, 0x2713])
  assert.notDeepEqual(glyph(94, true), glyph(94, false))
  const p = listing('LDA #65\nSTA $8000\nLDA #14\nSTA $E84C\nLDA #52\nSTA $E811\nBRK\nLDA #61\nSTA $E811')
  execute(p, '', 4)
  assert.equal(p.text()[0], 'a')
  execute(p)
  assert.equal(p.text(), '')
  execute(p)
  assert.equal(p.text()[0], 'a')
})

test('PET · screen editor and keyboard calls return through the stack', () => {
  const p = machine('bulletin')
  execute(p, 'museum\r#ASXZ#\rAAB\bC')
  assert.match(p.text(), /MUSEUM\n♠♥♣♦\nAAC/)
  execute(p, '@D')
  assert.equal(p.memory[cell(6,3)], 132)
  execute(p, '\rE')
  assert.equal(p.memory[cell(7,0)], 5)
  p.load(p.assemble('.org $0400\nJSR $FFE4\nBRK'))
  execute(p, 'y')
  assert.equal(p.registers().A, 89)
  assert.equal(p.registers().SP, 0xfd)
})

test('PET · keyboard matrix row selection and active-low column inputs', () => {
  const p = listing('LDA #2\nSTA $E810\nLDX $E812\nLDA #4\nSTA $E810\nLDY $E812\nLDA $E812')
  execute(p,'A')
  assert.equal(p.registers().X, 255)
  assert.equal(p.registers().Y, 254)
  assert.equal(p.registers().A, 255)
  const plot = machine('matrix')
  execute(plot, '|A')
  assert.equal(plot.memory[cell(12,13)], 81)
  execute(plot, '9')
  assert.equal(plot.memory[cell(12,13)], 46)
  assert.equal(plot.memory[cell(10,27)], 81)
  execute(plot, '\r')
  assert.equal(plot.memory[cell(14,23)], 81)
})

test('PET · Shift selects graphic characters and reverses the two cursor keys', () => {
  const p = machine('bulletin')
  for (const key of [65,83,88,90]) p.input(p.shifted(key))
  execute(p)
  assert.match(p.text(), /♠♥♣♦/)
  p.input(p.shifted(29))
  execute(p, 'A')
  assert.match(p.text(), /♠♥♣A/)
  p.input(p.shifted(19))
  execute(p)
  assert.equal(p.text(), '')
})

test('PET · a pellet falls, fish move and wrapping leaves no extra sprites', () => {
  const p = machine('lagoon')
  const early = p.memory.slice(cell(8,0),cell(9,0))
  execute(p, 'F')
  assert.notDeepEqual(p.memory.slice(cell(8,0),cell(9,0)),early)
  assert.ok(p.memory.slice(cell(3,0),cell(7,0)).includes(42))
  execute(p, 'FFS',400000)
  assert.ok(!p.memory.slice(cell(3,0),cell(19,0)).includes(42))
  assert.equal(p.memory.slice(cell(8,0),cell(9,0)).filter(b=>b===209).length, 1)
})

test('PET · walls block the player and the lighthouse is reachable', () => {
  const p = machine('lighthouse')
  execute(p,'AW')
  assert.equal(p.memory[cell(6,10)],81)
  execute(p,'DDSSAASSDDDDWWWWDDDDSSDDWWDDDDSSDDWWDDSSSSSSSSSS')
  assert.match(p.text(),/BEACON LIT/)
  assert.equal(p.running, false)
})

test('PET · pairs rejects duplicate flips, hides mismatches and remembers matches', () => {
  const p = machine('pairs')
  execute(p, '112')
  assert.equal(p.memory[cell(18,19)],48)
  execute(p,'17')
  assert.equal(p.memory[cell(18,19)],49)
  assert.equal(p.memory[cell(8,16)],128 + 50)
  execute(p,'17253846')
  assert.match(p.text(),/TABLE CLEAR/)
  assert.equal(p.running, false)
})

test('PET · decimal addition carries dollars and clear cancels a half-entered price', () => {
  const p = machine('till')
  execute(p,'7545')
  assert.match(p.text(),/\$01\.20/)
  assert.deepEqual([...p.memory.slice(0xf0,0xf2)],[0x20,0x01])
  execute(p,'7C')
  assert.match(p.text(),/\$00\.00/)
  execute(p,'09')
  assert.match(p.text(),/\$00\.09/)
})

test('PET · Paper lace follows exclusive OR and takes a fresh seed', () => {
  const p = machine('pattern')
  execute(p,'',200000)
  for (let row = 4; row <= 22; row++) for (let x = 1; x < 39; x++) {
    const left = p.memory[cell(row-1,x-1)], right = p.memory[cell(row-1,x+1)]
    assert.equal(p.memory[cell(row,x)], left === right ? 32 : 81)
  }
  execute(p,'3',200000)
  assert.equal(p.memory.slice(cell(3,0),cell(4,0)).filter(b => b === 81).length, 5)
})

test('PET · cassette inspector handles a missing cassette, two reads and rewind', () => {
  const p = machine('cassette')
  assert.match(p.text(), /INSERT A TAPE/)
  const seen: number[] = []
  p.readBlock = (unit, block) => {
    assert.equal(unit,0)
    seen.push(block)
    const bytes = new Uint8Array(256)
    bytes.set(new TextEncoder().encode(block ? 'data' : 'MC01......Moonlit lagoon'))
    return bytes
  }
  execute(p, 'R')
  assert.match(p.text(), /MC01......MOONLIT LAGOON/)
  assert.match(p.text(), /256 BYTES READ/)
  assert.equal(p.memory[0xe813], 61)
  execute(p, 'N')
  assert.match(p.text(), /DATA\.\.\./)
  assert.match(p.text(), /BLOCK 01/)
  execute(p,'R')
  assert.deepEqual(seen,[0,1,0])
})

test('PET · block writes use a private 256-byte copy and report write protection', () => {
  const p = listing('LDA #42\nSTA $1D00\nLDX #9\nSTX $E902\nLDA #2\nSTA $E901\nBRK\nSTA $E901')
  let copy: Uint8Array | undefined
  p.writeBlock = (unit, block, bytes) => {
    assert.deepEqual([unit,block,bytes.length,bytes[0]],[0,9,256,42])
    copy = bytes
    return true
  }
  execute(p)
  assert.equal(p.memory[0xe901], 0)
  assert.equal(p.deposit(0x1d00, 0), true)
  assert.equal(copy?.[0],42)
  p.writeBlock = () => false
  execute(p)
  assert.equal(p.memory[0xe901], 255)
})

test('PET · every Shift code types the graphic printed above its key', () => {
  const p = new Pet()
  const io = p.basicDisplay()
  for (const key of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ!"#$%\'&\\()^:,;?@[]<>0123456789/*+.-=') {
    const byte = key.charCodeAt(0)
    // The keycap drawing uses these screen codes, with π and ← spelled out.
    const printed = byte < 64 ? byte + 64 : byte
    assert.equal(screenCode(p.shifted(byte)), printed, key)
    io.reset()
    io.print(String.fromCharCode(p.shifted(byte)))
    assert.equal(p.memory[0x8000], printed)
    assert.equal(p.text(), character(printed, false).trimEnd())
  }
  assert.equal(character(screenCode(p.shifted(94)), false), 'π')
})
