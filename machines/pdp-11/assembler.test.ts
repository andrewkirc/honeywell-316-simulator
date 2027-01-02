import assert from 'node:assert/strict'
import { test } from 'node:test'
import { assemble, disassemble } from './assembler'
import { PDP11 } from './core'
import { programs } from './programs'
import { decodeTape, encodeTape, tapes } from './tapes'

const words = (source: string) => [...assemble(source).words.values()]

test('11/40: UNIX starter exactly matches the ten words in the Sixth Edition setup guide', () => {
  const boot = programs[0]
  assert.equal(boot.id, 'unix')
  const image = assemble(boot.source)
  assert.equal(image.start, 0o100000)
  assert.deepEqual([...image.words.values()], [
    0o012700, 0o177414, 0o005040, 0o005040, 0o010040,
    0o012740, 0o000005, 0o105710, 0o002376, 0o005007,
  ])
  assert.deepEqual(decodeTape(tapes.find(t => t.name.startsWith(boot.name))!.bytes), image)
})

test('11/40: directives pack ASCII, bytes, octal and decimal constants at byte addresses', () => {
  const image = assemble(`count = 4
    .=400
    .ASCII /a;B/ ; punctuation
    .ASCIZ "c\\n"
    .byte -1,0
    .word .-400, entry, 10, 10., -1
    .blkb count-3
    .even
    .ORG 1000
entry: halt
    .end entry`)
  assert.equal(image.start, 0o1000)
  assert.deepEqual([...image.words.values()], [0x3b61, 0x6342, 0x000a, 255, 8, 0o1000, 8, 10, 65535, 0, 0])
  assert.deepEqual([...image.words.keys()], [256, 258, 260, 262, 264, 266, 268, 270, 272, 274, 512])
})

test('11/40: all eight operand modes and two independent PC displacements', () => {
  assert.deepEqual(words(`MOV R0,(R1)
    MOV (R2)+,@(R3)+
    MOV -(R4),@-(R5)
    MOV -2(SP),@4(R0)
    MOVB #101,@#177566`),
  [0o010011, 0o012233, 0o014455, 0o016670, 65534, 4, 0o112737, 0o101, 0o177566])
  const sample = assemble(`.ORG 1000
    MOV data,@other
    BR .
data: .WORD 1
other: .WORD data`)
  assert.deepEqual([...sample.words.values()], [0o016777, 4, 4, 0o777, 1, 0o1010])
  const peek = (address: number) => sample.words.get(address)!
  assert.equal(disassemble(0o1000, peek), 'MOV 001010,@001012')
  assert.equal(disassemble(0o1006, peek), 'BR 001006')
})

test('11/40: disassembled instructions reassemble with the same extensions', () => {
  for (const source of [
    'BR .+400', 'BLO .-376', 'BHIS .+4', 'SOB R4,.-174', 'MUL #13,R0', 'ASHC #-3,R4',
    'MARK 17', 'TRAP 377', 'EMT', 'SEC', 'SCC', 'CCC', 'RTI', 'RTT', 'SXT R3', 'RTS PC',
    'JSR R5,@-(SP)', 'XOR R4,@6(R1)', 'MOVB (R4)+,@#177566', 'SUB @#177570,1000',
    'ASR @R0', 'SWAB @(R0)+', 'NEG -(R1)', 'DIV R3,R0', 'TSTB 20(R0)', 'MFPI SP', '.WORD 177777',
  ]) {
    const prefix = '.ORG 1000\n'
    const image = assemble(prefix + source)
    const text = disassemble(image.start, at => image.words.get(at)!)
    assert.deepEqual(assemble(prefix + text), image, source + ' → ' + text)
  }
})

test('11/40: invalid operands, jumps, data and memory limits report the failing line', () => {
  for (const line of ['MOV #8,R3', 'JMP unknown', 'MOV R1,', 'RTS R8', 'HALT 0', 'BR .+1',
    'BR .+402', 'BR .-400', 'SOB R0,.+4', 'SOB R0,.-176', 'MARK 100', 'TRAP 400',
    '.ORG 160000', '.ORG -2', 'X: .WORD 1', 'R1: CLR R0', '.WORD 200000', '.BYTE 400',
    '.ASCIZ "open', '.ASCII /é/', '.BLKW -1', '.WORD', 'CLR #1,2', '.END 1000']) {
    assert.throws(() => assemble('X: HALT\n' + line), /Line 2:/, line)
  }
  assert.throws(() => assemble('HALT\n.ORG 1\n.BYTE 0'), /Line 3: Overlapping/)
  assert.throws(() => assemble('.BYTE 3\nCLR R1'), /Line 2: Odd word/)
  assert.throws(() => assemble('.ORG 157776\nMOV #1,R0'), /Line 2: Program reaches/)
  assert.throws(() => assemble('; hello'), /No words/)
})

test('11/40: absolute tape frames include header, little-endian data and transfer record', () => {
  const image = assemble('.ORG 1000\n.WORD 1234')
  const encoded = encodeTape(image)
  assert.deepEqual([...encoded.slice(16, -16)], [
    1, 0, 8, 0, 0, 2, 0x9c, 2, 87,
    1, 0, 6, 0, 0, 2, 247,
  ])
  // Independently loaded odd and even bytes compose one word. Odd transfer
  // means halt, so select the first word for inspection.
  assert.deepEqual(decodeTape(Uint8Array.from([
    1, 0, 7, 0, 1, 2, 2, 243,
    1, 0, 7, 0, 0, 2, 0x9c, 90,
    1, 0, 6, 0, 1, 0, 248,
  ])), image)
})

test('11/40: sparse and multiblock tapes round-trip, corrupt blocks and tails fail', () => {
  for (const p of programs) {
    const image = assemble(p.source)
    assert.deepEqual(decodeTape(encodeTape(image)), image, p.name)
  }
  const original = encodeTape(assemble('.ORG 1000\n.WORD 1'))
  for (const position of [16, 17, 18, 22, 24, 29, 31]) {
    const corrupt = original.slice()
    corrupt[position] ^= 1
    assert.throws(() => decodeTape(corrupt))
  }
  assert.throws(() => decodeTape(original.slice(0, 25)), /transfer/)
  assert.throws(() => decodeTape(Uint8Array.from([...original, 1])), /after/)
  assert.throws(() => decodeTape(Uint8Array.of(1, 0, 7, 0, 0, 224, 1, 23)), /outside/)
  assert.throws(() => decodeTape(tapes.at(-1)!.bytes), /absolute binary/)
  assert.throws(() => encodeTape({ start: 1, words: new Map([[1, 0]]) }), /even/)
})

// Exercise the same CPU as the exhibit, including the transmitter-ready
// delay, the keyboard interrupt and the paced lamp counters in R0.
function demo(id: string) {
  const image = assemble(programs.find(p => p.id === id)!.source)
  const cpu = new PDP11(new Uint8Array(4872 * 512))
  cpu.reset()
  for (const [at, word] of image.words) cpu.ram[at >> 1] = word
  cpu.r[7] = image.start
  let text = ''
  cpu.output = code => { text += String.fromCharCode(code & 127) }
  return {
    cpu,
    run(steps = 100000, keys = '') {
      for (const key of keys) cpu.input(key.charCodeAt(0))
      while (steps-- && !cpu.halted) cpu.step()
      return text
    },
  }
}

test('11/40: console, text tape, switch display and pattern listings execute on the KD11', () => {
  assert.equal(demo('hello').run(), 'HELLO FROM THE PDP-11/40!\r\n')
  const line = new TextDecoder().decode(tapes.at(-1)!.bytes)
  assert.equal(demo('echo').run(500000, line), line + '\n')
  const switches = demo('switches')
  switches.cpu.switches = 0o752376
  assert.equal(switches.run(), '152376\r\n')
  const lace = demo('weave').run()
  assert.equal(lace.split('\r\n').length - 1, 16)
  assert.equal(lace.match(/\*/g)?.length, 81)
})

test('11/40: Last stone accepts only valid moves and can be won or lost', () => {
  assert.match(demo('match').run(100000, '043333'), /YOU WIN!/)
  assert.match(demo('match').run(100000, '1111'), /PDP-11 WINS/)
})

test('11/40: chase wraps through carry and a receiver interrupt catches a key', () => {
  const chase = demo('chase')
  const lap = 5 * 16386 + 4
  chase.run(10)
  assert.equal(chase.cpu.r[0], 1)
  chase.run(lap)
  assert.equal(chase.cpu.r[0], 2)
  chase.run(14 * lap)
  assert.equal(chase.cpu.r[0], 0x8000)
  chase.run(lap)
  assert.equal(chase.cpu.r[0], 1)
  const count = demo('interrupt')
  count.run(8 * lap + 20)
  assert.equal(count.cpu.r[0], 0o10)
  count.run(100000, '!')
  assert.equal(count.cpu.halted, true)
  assert.equal(count.cpu.r[2] & 127, 33)
})
