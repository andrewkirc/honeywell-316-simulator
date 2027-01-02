import test from 'node:test'
import assert from 'node:assert/strict'
import { MOS6502, assemble, disassemble } from '../src/mos6502'

type Access = number | [number, number] // read address or [write address, value]
const N = 128, V = 64, U = 32, B = 16, D = 8, I = 4, Z = 2, C = 1
const nz = (n: number) => (n & 128) | ((n & 255) ? 0 : Z)

function machine(source?: string) {
  const memory = new Uint8Array(65536)
  const bus: Access[] = []
  const cpu = new MOS6502(
    a => { bus.push(a); return memory[a] },
    (a, b) => { bus.push([a, b]); memory[a] = b },
  )
  if (source) {
    const image = assemble(source)
    for (const [a, b] of image.words) memory[a] = b
    cpu.reset(image.start)
  }
  function step() {
    bus.length = 0
    cpu.step()
    return bus
  }
  return { cpu, memory, step }
}

function bytes(source: string) {
  return [...assemble(source).words.values()]
}

test('6502 · reset leaves the bus alone, step works stopped and BRK is a one-byte halt', () => {
  const bus: Access[] = []
  const cpu = new MOS6502(a => { bus.push(a); return a === 0xffff ? 0xe8 : 0 }, (a,b) => bus.push([a,b]))
  cpu.running = true
  cpu.a = cpu.x = cpu.y = cpu.sp = cpu.p = 0xff
  cpu.reset(0x1ffff)
  assert.deepEqual([cpu.a, cpu.x, cpu.y, cpu.sp, cpu.pc, cpu.p, cpu.running], [0, 0, 0, 0xfd, 0xffff, U | I, false])
  assert.deepEqual(bus, [])
  cpu.step()
  assert.deepEqual([cpu.x, cpu.pc, cpu.running], [1, 0, false])
  cpu.running = true
  cpu.step()
  assert.deepEqual([cpu.pc, cpu.sp, cpu.p, cpu.running], [1, 0xfd, U | I, false])
  assert.deepEqual(bus, [0xffff, 0, 0])
})

test('6502 · all 151 documented encodings round trip and use the expected bus cycles', () => {
  // Hex rows and columns, no indexing carry, initial P=$24 (BPL/BVC/BCC/BNE taken).
  // One fetch for the museum BRK. A dot denotes an unsupported byte.
  const cycles = [
    '16...35.322..46.', '35...46.24...47.', '66..335.422.446.', '25...46.24...47.',
    '66...35.322.346.', '35...46.24...47.', '66...35.422.546.', '25...46.24...47.',
    '.6..333.2.2.444.', '36..444.252..5..', '262.333.222.444.', '25..444.242.444.',
    '26..335.222.446.', '35...46.24...47.', '26..335.222.446.', '25...46.24...47.',
  ].join('')
  assert.equal(cycles.length, 256)
  let documented = 0
  for (let op = 0; op < 256; op++) {
    const { memory, cpu, step } = machine()
    const known = cycles[op] !== '.'
    if (known) documented++
    for (const high of [0, 0x12]) {
      memory.set([op, 0x44, high], 0x800)
      const line = disassemble(memory, 0x800)
      assert.equal(line.startsWith('.byte '), !known, line)
      const encoded = bytes('.org $0800\n' + line)
      assert.deepEqual(encoded, [...memory.slice(0x800, 0x800 + encoded.length)], line)
      cpu.reset(0x800)
      cpu.running = true
      assert.equal(step().length, known ? Number(cycles[op]) : 1, line)
      assert.equal(cpu.running, known && op !== 0, line)
      if (!known) assert.equal(cpu.pc, 0x801)
    }
  }
  assert.equal(documented, 151)
})

test('6502 · exhaustive binary ADC and SBC with both carry inputs and signed overflow', () => {
  const memory = new Uint8Array(2)
  const cpu = new MOS6502(a => memory[a], assert.fail)
  const signed = (n: number) => n < 128 ? n : n - 256
  for (const add of [true, false]) for (const carry of [0, 1]) {
    memory[0] = add ? 0x69 : 0xe9
    for (let a = 0; a < 256; a++) for (let b = 0; b < 256; b++) {
      memory[1] = b
      cpu.pc = 0
      cpu.p = N | V | U | I | Z | carry
      cpu.a = a
      cpu.step()
      const n = add ? a + b + carry : a - b - 1 + carry
      const s = add ? signed(a) + signed(b) + carry : signed(a) - signed(b) - 1 + carry
      const overflow = s > 127 || s < -128
      assert.equal(cpu.a, n & 255)
      assert.equal(cpu.p, U | I | nz(n) | (overflow ? V : 0) | +(add ? n > 255 : n >= 0))
    }
  }
})

test('6502 · every two-digit BCD sum and difference, NMOS flag timing and non-BCD digits', () => {
  const memory = new Uint8Array(2)
  const cpu = new MOS6502(a => memory[a], assert.fail)
  const bcd = (n: number) => parseInt(String(n), 16)
  function decimal(op: number, a: number, b: number, carry: number) {
    memory.set([op, b])
    cpu.pc = 0
    cpu.p = U | D | I | carry
    cpu.a = a
    cpu.step()
  }
  for (const carry of [0, 1]) for (let a = 0; a < 100; a++) for (let b = 0; b < 100; b++) {
    const sum = a + b + carry
    const diff = a - b - 1 + carry
    decimal(0x69, bcd(a), bcd(b), carry)
    assert.equal(cpu.a, bcd(sum % 100))
    assert.equal(cpu.p & (U | D | I | C), U | D | I | +(sum >= 100))
    decimal(0xe9, bcd(a), bcd(b), carry)
    assert.equal(cpu.a, bcd((diff + 100) % 100))
    assert.equal(cpu.p & (U | D | I | C), U | D | I | +(diff >= 0))
  }
  // In particular, a decimal result of $00 need not set Z, and vice versa.
  for (const [op, a, b, carry, result, flags] of [
    [0x69, 0x79, 0, 1, 0x80, N | V], [0x69, 0x50, 0x50, 0, 0, N | V | C],
    [0x69, 0x89, 0x76, 1, 0x66, Z | C], [0x69, 0x2f, 0x4f, 0, 0x74, 0],
    [0x69, 0x80, 0xfa, 0, 0xe0, N | C], [0xe9, 0x80, 1, 1, 0x79, V | C],
    [0xe9, 0, 0, 0, 0x99, N], [0xe9, 0x10, 0x0f, 1, 0x0b, C],
  ]) {
    decimal(op, a, b, carry)
    assert.deepEqual([cpu.a, cpu.p], [result, U | D | I | flags])
  }
})

test('6502 · compare, logic and BIT set only their documented flags', () => {
  const { cpu, memory, step } = machine()
  for (const [op, a, b, result, flags] of [
    [0x09, 1, 0x80, 0x81, N | V | C], [0x29, 1, 2, 0, V | Z | C],
    [0x49, 0xfe, 0xff, 1, V | C], [0xc9, 0, 1, 0, N | V],
    [0xe0, 12, 12, 12, V | Z | C], [0xc0, 0xff, 1, 0xff, N | V | C],
    [0x24, 0x0f, 0xc0, 0x0f, N | V | Z | C], [0x2c, 1, 1, 1, C],
  ]) {
    cpu.pc = 0
    cpu.p = N | V | U | D | I | Z | C
    cpu.a = a
    cpu.x = op === 0xe0 ? a : 23
    cpu.y = op === 0xc0 ? a : 42
    memory.set([op, b, 0])
    if (op === 0x24 || op === 0x2c) {
      memory[1] = 0x80
      memory[0x80] = b
    }
    step()
    assert.deepEqual([cpu.a, cpu.p], [result, U | D | I | flags])
  }
})

test('6502 · shifts and rotates propagate bit 0, bit 7 and carry in accumulator and memory', () => {
  const { cpu, memory, step } = machine()
  for (let old = 0; old < 256; old++) for (const c of [0, 1]) {
    for (const [op, result, carry] of [
      [0x0a, old * 2, old >> 7], [0x2a, old * 2 + c, old >> 7],
      [0x4a, old >> 1, old & 1], [0x6a, (old >> 1) + 128 * c, old & 1],
    ]) {
      for (const acc of [true, false]) {
        cpu.pc = 0
        cpu.p = U | D | V | c
        cpu.a = acc ? old : 42
        memory.set([acc ? op : op - 4, 0x11])
        memory[0x11] = old
        step()
        assert.equal(cpu.a, acc ? result & 255 : 42)
        assert.equal(memory[0x11], acc ? old : result & 255)
        assert.equal(cpu.p, U | D | V | nz(result) | carry)
      }
    }
  }
})

test('6502 · all branch polarities, discarded reads and signed page crossings', () => {
  const { cpu, memory, step } = machine()
  for (const [i, mnemonic] of ['BPL', 'BMI', 'BVC', 'BVS', 'BCC', 'BCS', 'BNE', 'BEQ'].entries()) {
    const mask = [N, V, C, Z][i >> 1]
    const op = 0x10 + i * 0x20
    memory.set([op, 0x80], 0x100)
    assert.equal(disassemble(memory, 0x100), mnemonic + ' $0082')
    for (const set of [0, 1]) {
      cpu.pc = 0x100
      cpu.p = U | (set * mask)
      const taken = set === (i & 1)
      assert.deepEqual(step(), taken ? [0x100, 0x101, 0x102, 0x182] : [0x100, 0x101])
      assert.equal(cpu.pc, taken ? 0x82 : 0x102)
      assert.equal(cpu.p, U | (set * mask))
    }
  }
  cpu.reset(0xfffd)
  memory.set([0xd0, 0x7f], 0xfffd)
  assert.deepEqual(step(), [0xfffd, 0xfffe, 0xffff, 0xff7e])
  assert.equal(cpu.pc, 0x7e)
})

test('6502 · memory-mapped I/O sees the tentative page, indexed-store read and both RMW writes', () => {
  const { cpu, memory, step } = machine(`
    LDA $40FF,X
    STA $42FF,Y
    INC $4100,X
    DEC $4100
    STA $4100
    LDA $4100,X`)
  cpu.x = 2
  cpu.y = 1
  cpu.p = U | D | V | C
  memory[0x4001] = 42
  memory[0x4101] = 99
  memory[0x4102] = 255
  assert.deepEqual(step(), [0x800, 0x801, 0x802, 0x4001, 0x4101])
  assert.deepEqual(step(), [0x803, 0x804, 0x805, 0x4200, [0x4300, 99]])
  assert.deepEqual(step(), [0x806, 0x807, 0x808, 0x4102, 0x4102, [0x4102, 255], [0x4102, 0]])
  assert.equal(cpu.p, U | D | Z | V | C)
  assert.deepEqual(step(), [0x809, 0x80a, 0x80b, 0x4100, [0x4100, 0], [0x4100, 255]])
  assert.equal(cpu.p, U | D | N | V | C)
  assert.deepEqual(step(), [0x80c, 0x80d, 0x80e, [0x4100, 99]])
  assert.deepEqual(step(), [0x80f, 0x810, 0x811, 0x4102])
})

test('6502 · zero-page indexing and indirect pointers wrap, including JMP through $xxFF', () => {
  const { cpu, memory, step } = machine(`
    LDA ($FF),Y
    STA ($FD,X)
    STY $FF,X
    STX $FF,Y
    JMP ($12FF)`)
  cpu.x = 2
  cpu.y = 1
  memory[0xff] = memory[0] = 0xff
  memory[0x100] = 0x44
  memory[0x12ff] = 0xcd
  memory[0x1200] = 0xab
  memory[0x1300] = 0xee
  assert.deepEqual(step(), [0x800, 0x801, 255, 0, 0xff00, 0])
  assert.deepEqual(step(), [0x802, 0x803, 253, 255, 0, [0xffff, 255]])
  assert.deepEqual(step(), [0x804, 0x805, 255, [1, 1]])
  assert.deepEqual(step(), [0x806, 0x807, 255, [0, 2]])
  assert.deepEqual(step(), [0x808, 0x809, 0x80a, 0x12ff, 0x1200])
  assert.equal(cpu.pc, 0xabcd)
})

test('6502 · wrapping instruction fetch and debugger decode at the top of memory', () => {
  const { cpu, memory, step } = machine()
  memory[0xffff] = 0xad
  memory.set([0x34, 0x12])
  memory[0x1234] = 0x80
  cpu.reset(0xffff)
  assert.equal(disassemble(memory, cpu.pc), 'LDA $1234')
  assert.deepEqual(step(), [0xffff, 0, 1, 0x1234])
  assert.deepEqual([cpu.pc, cpu.a, cpu.p], [2, 0x80, N | U | I])
})

test('6502 · JSR/RTS preserve return addresses across stack and PC wraparound', () => {
  const { cpu, step } = machine('.org $FFFD\nJSR sub\n.org $1234\nsub: RTS')
  cpu.sp = 0
  assert.deepEqual(step(), [0xfffd, 0xfffe, 0x100, [0x100, 255], [0x1ff, 255], 0xffff])
  assert.deepEqual([cpu.pc, cpu.sp], [0x1234, 0xfe])
  assert.deepEqual(step(), [0x1234, 0x1235, 0x1fe, 0x1ff, 0x100, 0xffff])
  assert.deepEqual([cpu.pc, cpu.sp], [0, 0])
  // A subroutine call in the stack can overwrite its own high operand byte.
  const overlap = machine('.org $01FB\nJSR $4321')
  overlap.step()
  assert.equal(overlap.cpu.pc, 0x0121)
})

test('6502 · status stack images, RTI and accumulator pulls', () => {
  const { cpu, step, memory } = machine(`
    SEC
    SED
    CLI
    PHP
    SEI
    CLD
    CLC
    CLV
    PLP
    PHA
    LDA #0
    PLA
    RTI`)
  cpu.a = 0x89
  cpu.p = U | V | I
  const saved = U | V | D | C
  for (let i = 0; i < 3; i++) step()
  assert.deepEqual(step(), [0x803, 0x804, [0x1fd, saved | B]])
  assert.equal(cpu.p, saved)
  for (let i = 0; i < 4; i++) step()
  assert.equal(cpu.p, U | I)
  assert.deepEqual(step(), [0x808, 0x809, 0x1fc, 0x1fd])
  assert.equal(cpu.p, saved)
  step()
  step()
  assert.deepEqual([cpu.a, cpu.p], [0, saved | Z])
  step()
  assert.deepEqual([cpu.a, cpu.p, cpu.sp], [0x89, saved | N, 0xfd])
  memory[0x1fe] = B | Z
  memory[0x1ff] = 0x12
  memory[0x100] = 0x34
  assert.deepEqual(step(), [0x80d, 0x80e, 0x1fd, 0x1fe, 0x1ff, 0x100])
  assert.deepEqual([cpu.pc, cpu.sp, cpu.p], [0x3412, 0, U | Z])
})

test('6502 · register transfers, wraparound and TXS flag preservation', () => {
  const { cpu, step } = machine('LDA #$FF\nTAX\nINX\nTXA\nTAY\nDEY\nTYA\nTXS\nTSX\nDEX\nINY')
  for (const [a, x, y, sp, flag] of [
    [255, 0, 0, 253, N], [255, 255, 0, 253, N], [255, 0, 0, 253, Z],
    [0, 0, 0, 253, Z], [0, 0, 0, 253, Z], [0, 0, 255, 253, N],
    [255, 0, 255, 253, N], [255, 0, 255, 0, N], [255, 0, 255, 0, Z],
    [255, 255, 255, 0, N], [255, 255, 0, 0, Z],
  ]) {
    step()
    assert.deepEqual([cpu.a, cpu.x, cpu.y, cpu.sp, cpu.p], [a, x, y, sp, U | I | flag])
  }
})

test('6502 · a listing copies mixed-case text across a page boundary via a zero-page pointer', () => {
  const { cpu, memory, step } = machine(`
    .org $0800
    SRC = $FA
    dest = $0400
    lda #<message
    sta src
    lda #>message
    sta SRC + 1
    ldy #0
  loop:
    lda (src), y
    beq done
    sta dest,Y
    iny
    bne LOOP
  done: brk
    .org $08FE
  message: .text "a,;Z"  ; punctuation is data
    .byte 0`)
  cpu.running = true
  for (let i = 0; i < 100 && cpu.running; i++) step()
  assert.equal(cpu.running, false)
  assert.equal(cpu.y, 4)
  assert.deepEqual([...memory.slice(0xfa, 0xfc)], [0xfe, 8])
  assert.equal(String.fromCharCode(...memory.slice(0x400, 0x404)), 'a,;Z')
})

test('6502 assembler · constants, sparse origins, byte selection, quote handling and little-endian data', () => {
  const image = assemble(`
    .org BASE
    .byte 'a'-'A', ';', ",", %1011, -128, -1, <(tail+1), >tail+1
    .word tail, $FFFF, -32768, -1, 7-(2+1)
    BASE = $1000 + OFFSET
    OFFSET = 2
    .org $00FF
    tail: .text "a'b", '"'
    .byte "Hi", 0`.replaceAll('\n', '\r\n'))
  assert.equal(image.start, 0x1002)
  assert.deepEqual([...image.words.values()], [
    32, 59, 44, 11, 128, 255, 0, 1, 255, 0, 255, 255, 0, 128, 255, 255, 4, 0,
    97, 39, 98, 34, 72, 105, 0,
  ])
  assert.equal(image.words.get(0xff), 97)
  assert.equal(image.words.has(0x200), false)
  assert.equal(assemble('nop').start, 0x800)
})

test('6502 assembler · forward labels can widen repeatedly at the zero-page boundary', () => {
  // Initially near is at $FF. Widening the second load pushes it into page 1.
  assert.deepEqual(bytes(`
    .org $FB
    LDA near
    LDA far
    near: BRK
    .org $1234
    far: BRK`), [0xad, 1, 1, 0xad, 0x34, 0x12, 0, 0])
  assert.deepEqual(bytes('.org $F9\nlda label,X\nldx label,y\nlabel: .byte 1'), [0xb5, 0xfd, 0xb6, 0xfd, 1])
  assert.deepEqual(bytes('LDA $34\nLDA $0034\nLDA $34,Y\nASL\nLSR A\nJMP ($FF)'),
    [0xa5, 0x34, 0xad, 0x34, 0, 0xb9, 0x34, 0, 0x0a, 0x4a, 0x6c, 0xff, 0])
})

test('6502 assembler · branch distances use the address after the operand, modulo 65536', () => {
  assert.deepEqual(bytes('bne *\nbeq *+129\nbpl *-126'), [0xd0, 254, 0xf0, 127, 0x10, 128])
  assert.deepEqual(bytes('.org $fffe\nbne $0002\n.org 0\nbcc $ffff'), [0xd0, 2, 0x90, 253])
  assert.throws(() => assemble('bne *+130'), /Branch out of range/)
  assert.throws(() => assemble('bne *-127'), /Branch out of range/)
})

test('6502 assembler · bad operands, names, data and layout report the offending line', () => {
  for (const invalid of [
    'LDA', 'STA #1', 'LDX $10,X', 'STX $1234,Y', 'ASL #1', 'JMP ($22,X)', 'LDA ($22)',
    'BNE #1', 'NOP 1', 'BRK 2', 'BRA *', 'STZ $00', 'LDA $20,Z', 'LDA ($100),Y',
    'LDY #-129', 'LDY #256', 'LDY #', 'LDA #$12z', 'LDA #%012', 'JSR -1', 'JMP $10000',
    '.org -1', '.org $10000', '.byte 256', '.word -32769', '.word 65536', '.byte 2,',
    '.byte', '.text 3', '.text "λ"', '.text "open', '.byte (2+1', '.byte 2 1',
    'here = 4', 'HERE:', 'LDA missing', 'LDA #9007199254740992', 'loop = loop + 1',
  ]) {
    assert.throws(() => assemble('Here: nop\n' + invalid), /^Error: Line 2 · /, invalid)
  }
  assert.throws(() => assemble(' ; just a comment'), /at least one/)
  assert.throws(() => assemble('.org $ffff\n.word 1'), /Line 2 .*past \$FFFF/)
  assert.throws(() => assemble('.org 1\n.byte 2\n.org 0\n.word 1'), /Line 4 .*Overlapping.*\$0001/)
  assert.throws(() => assemble('a = b\nb = a\nNOP'), /Circular/)
})
