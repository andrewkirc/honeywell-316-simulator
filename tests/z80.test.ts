import assert from 'node:assert/strict'
import test from 'node:test'
import { assemble, disassemble, Z80 } from '../src/z80'

function machine(source?: string, input: number[] = []) {
  const memory = new Uint8Array(65536)
  const reads: number[] = []
  const writes: [number, number][] = []
  const cpu = new Z80(
    a => memory[a],
    (a, n) => { memory[a] = n },
    port => { reads.push(port); return input.shift() ?? 255 },
    (port, n) => writes.push([port, n]),
  )
  if (source) {
    const { words, start } = assemble(source)
    for (const [address, n] of words) memory[address] = n
    cpu.reset(start)
  }
  function run(limit = 1000) {
    cpu.running = true
    while (cpu.running && limit-- > 0) cpu.step()
    assert.ok(cpu.halted, 'Did not halt at ' + cpu.pc.toString(16))
  }
  return { cpu, memory, reads, writes, run }
}

test('Z80 assembly preserves sparse origins, quoted data, expression case and forward references', () => {
  const image = assemble(`
    base EQU 0100h
    count EQU after - text
    org base
    jp Start
text: db "A,b;", 'x', 'a'+1, "It's", '"', -1 ; this comma, is a comment
after: dw count, text + (2-1), $
    org 0fff0H
Start: ld a,(Text+2)
    ld b,count
    djnz $-2
    halt
    end start
    not_an_instruction
  `)
  assert.equal(image.start, 0xfff0)
  assert.deepEqual([...image.words.values()], [
    0xc3, 0xf0, 0xff, 65, 44, 98, 59, 120, 98, 73, 116, 39, 115, 34, 255,
    12, 0, 4, 1, 0x13, 1, 0x3a, 5, 1, 6, 12, 0x10, 0xfc, 0x76,
  ])
  assert.equal(image.words.has(0x200), false)
  assert.equal(assemble('ORG 0100H\nNOP\nORG 0\nHALT').start, 0x100)
  assert.deepEqual([...assemble('L: DJNZ L\nDS 2\nJP C,L').words.values()], [0x10, 0xfe, 0, 0, 0xda, 0, 0])
})

test('Z80 rejects invalid operands, unresolved symbols, truncation, overlap and out-of-range branches', () => {
  for (const source of [
    'LD BC,DE', 'LD B,(1234H)', 'LD (HL),(HL)', 'LD (IX-129),A', 'LD A,(IY+128)',
    'LD IXH,IYL', 'JP (IX+1)', 'JR PO,$', 'JR $+130', 'JR $-127', 'RST 7',
    'BIT 8,B', 'SET -1,(IX)', 'IM 3', 'OUT (C),1', 'RLC', 'JP missing',
    'LD A,256', 'DB -129', 'DW 10000H', 'DB "abc', 'DB 2,', 'EQU 3',
    'DB 1 2', 'DW 2+', 'NOP 0', 'ORG 65536', 'ORG 0FFFFH\nDW 0',
    'ORG 100H\nDB 7', 'dup: NOP\nDUP: HALT', 'one EQU two\ntwo EQU one',
  ]) assert.throws(() => assemble('ORG 0100H\nNOP\n' + source), /Line [3-4]/, source)
  assert.throws(() => assemble('; empty'), /Line 1/)
  assert.deepEqual([...assemble('ORG 0FFFEH\nJR 1').words.values()], [0x18, 1])
  assert.deepEqual([...assemble('JR 0FF82H\nJR $+129').words.values()], [0x18, 128, 0x18, 127])
})

test('Z80 debugger uses Zilog operands, signed offsets, absolute branch targets and wrapped reads', () => {
  const examples: [number[], string][] = [
    [[0x3a, 0x34, 0x12], 'LD A,(1234H)'],
    [[0x32, 0, 0xfe], 'LD (0FE00H),A'],
    [[0x08], "EX AF,AF'"],
    [[0x10, 0xfc], 'DJNZ 00FEH'],
    [[0x20, 0x7f], 'JR NZ,0181H'],
    [[0x38, 0x80], 'JR C,0082H'],
    [[0xef], 'RST 28H'],
    [[0xed, 0x73, 1, 0], 'LD (0001H),SP'],
    [[0xdd, 0x36, 0xfe, 0xf0], 'LD (IX-2),0F0H'],
    [[0xfd, 0xcb, 0x80, 0x7e], 'BIT 7,(IY-128)'],
    [[0xdd, 0xcb, 0xff, 0x1e], 'RR (IX-1)'],
    [[0xfd, 0xcb, 0x7f, 0xfc], 'SET 7,(IY+127),H'],
    [[0xfd, 0xe9], 'JP (IY)'],
    [[0xed, 0x00], 'DB 0EDH,00H'],
  ]
  const memory = new Uint8Array(65536)
  for (const [bytes, text] of examples) {
    memory.set(bytes, 0x100)
    assert.equal(disassemble(memory, 0x100), text)
    assert.deepEqual([...assemble('ORG 0100H\n' + text).words.values()], bytes)
  }
  memory[65535] = 0x18
  memory[0] = 0xfd
  assert.equal(disassemble(memory, 65535), 'JR 0FFFEH')
})

test('Z80 every opcode page executes and every canonical form reassembles byte for byte', () => {
  const { cpu, memory } = machine()
  const pages = [[], [0xcb], [0xed], [0xdd], [0xfd], [0xdd, 0xcb, 0x80], [0xfd, 0xcb, 0x7f]]
  const counts = pages.map(prefix => {
    let canonical = 0
    for (let op = 0; op <= 255; op++) {
      // The prefix slots lead to other pages, tested separately.
      if (!prefix.length && [0xdd, 0xfd, 0xcb, 0xed].includes(op)) continue
      if (prefix.length === 1 && (prefix[0] === 0xdd || prefix[0] === 0xfd) && op === 0xcb) continue
      const bytes = [...prefix, op, 0xb5, 0xef, 0x55]
      memory.set(bytes, 0x100)
      const text = disassemble(memory, 0x100)
      const encoded = [...assemble('ORG 0100H\n' + text).words.values()]
      if (!text.startsWith('DB ')) canonical++
      assert.deepEqual(encoded, bytes.slice(0, encoded.length), text)
      cpu.reset(0x100)
      cpu.step()
      assert.ok(cpu.cycles >= 4 && cpu.cycles <= 27, text)
    }
    return canonical
  })
  assert.deepEqual(counts, [252, 256, 58, 85, 85, 200, 200])
})

test('Z80 exhausts 8-bit arithmetic, logic and comparison operands, including both carry inputs', () => {
  const { cpu, memory } = machine()
  const parity = Array.from({ length: 256 }, (_, n) => n.toString(2).split('1').length % 2 === 1)
  const signed = (n: number) => n >= 128 ? n - 256 : n
  for (let op = 0; op < 8; op++) {
    memory[0] = 0xc6 + 8 * op
    const sub = op === 2 || op === 3 || op === 7
    const logic = op >= 4 && op <= 6
    for (let carry = 0; carry <= 1; carry++) {
      const c = op === 1 || op === 3 ? carry : 0
      for (let a = 0; a < 256; a++) for (let b = 0; b < 256; b++) {
        cpu.a = a
        cpu.f = 0xfe | carry
        cpu.pc = 0
        memory[1] = b
        cpu.step()
        const full = sub ? a - b - c : a + b + c
        const result = op === 4 ? a & b : op === 5 ? a ^ b : op === 6 ? a | b : full & 255
        const half = logic ? op === 4 : sub ? (a & 15) < (b & 15) + c : (a & 15) + (b & 15) + c > 15
        const total = sub ? signed(a) - signed(b) - c : signed(a) + signed(b) + c
        const pv = logic ? parity[result] : total < -128 || total > 127
        const flags = (result & 0x80) | (result ? 0 : 0x40) | ((op === 7 ? b : result) & 0x28)
          | (half ? 16 : 0) | (pv ? 4 : 0) | (sub ? 2 : 0) | +(!logic && (full < 0 || full > 255))
        assert.equal(cpu.a, op === 7 ? a : result)
        assert.equal(cpu.f, flags)
      }
    }
  }
})

test('Z80 DAA converts every packed two-digit BCD sum and difference', () => {
  const { cpu, memory } = machine()
  const bcd = (n: number) => Math.floor(n / 10) * 16 + n % 10
  for (const sub of [false, true]) {
    memory.set([sub ? 0xd6 : 0xc6, 0, 0x27])
    for (let a = 0; a < 100; a++) for (let b = 0; b < 100; b++) {
      cpu.pc = 0
      cpu.a = bcd(a)
      memory[1] = bcd(b)
      cpu.step()
      cpu.step()
      const n = sub ? a - b : a + b
      assert.equal(cpu.a, bcd((n + 100) % 100))
      assert.equal(cpu.f & 3, (sub ? 2 : 0) | +(n < 0 || n > 99))
    }
  }
})

test('Z80 reset is deterministic, leaves the bus alone and permits single-stepping across HALT', () => {
  const { cpu, memory } = machine('ORG 100H\nLD A,42\nEX AF,AF\'\nEI\nHALT\nINC B')
  cpu.step()
  assert.deepEqual([cpu.a, cpu.pc, cpu.running], [42, 0x102, false])
  cpu.running = true
  cpu.step()
  cpu.step()
  cpu.step()
  assert.deepEqual([cpu.halted, cpu.running, cpu.pc, cpu.a], [true, false, 0x105, 0])
  cpu.step()
  assert.deepEqual([cpu.b, cpu.running, cpu.halted], [1, false, false])
  cpu.running = true
  cpu.ix = cpu.iy = cpu.sp = 123
  cpu.reset(0x10102)
  assert.deepEqual([cpu.pc, cpu.sp, cpu.bc, cpu.de, cpu.hl, cpu.ix, cpu.iy, cpu.a, cpu.f, cpu.r, cpu.i, cpu.cycles],
    [0x102, 0xffff, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
  assert.ok(!cpu.running && !cpu.iff1 && !cpu.iff2)
  assert.equal(memory[0x101], 42)
  cpu.step()
  assert.equal(cpu.a, 0)
})

test('Z80 console loop uses full port addresses and preserves flags across immediate input', () => {
  const { cpu, writes, reads, run } = machine(`
    ORG 4000H
    LD SP,0EFFFH
    OUT (0),A
    LD HL,0F000H
loop: CALL key
    CP 13
    JR Z,done
    LD (HL),A
    INC HL
    OUT (11H),A
    JR loop
done: HALT
key: IN A,(10H)
    OR A
    JR Z,key
    RET
  `, [0, 65, 66, 13])
  run()
  assert.deepEqual(reads, [16, 16, 0x4110, 0x4210])
  assert.deepEqual(writes, [[0, 0], [0x4111, 65], [0x4211, 66]])
  assert.deepEqual([cpu.hl, cpu.sp], [0xf002, 0xefff])
  const m = machine('IN A,(1)\nIN D,(C)\nOUT (C),D', [0x100, 0x81])
  m.cpu.bc = 0xbefe
  m.cpu.f = 0xff
  m.cpu.step()
  assert.deepEqual([m.cpu.a, m.cpu.f], [0, 255])
  m.cpu.step()
  m.cpu.step()
  assert.deepEqual([m.cpu.f, ...m.reads, ...m.writes], [0x85, 1, 0xbefe, [0xbefe, 0x81]])
})

test('Z80 wraparound keeps opcode fetch, stack, indirect word and index bus accesses in range', () => {
  const memory = new Uint8Array(65536)
  const accesses: number[] = []
  const cpu = new Z80(
    a => { accesses.push(a); return memory[a] },
    (a, v) => { accesses.push(a); assert.equal(v & 255, v); memory[a] = v },
    () => 0, () => {},
  )
  cpu.pc = 0xffff
  memory[65535] = 0x21
  memory.set([0x34, 0x12, 0xe5, 0xd1, 0x22, 0xff, 0xff, 0xfd, 0x7e, 0xff])
  cpu.sp = 1
  cpu.step()
  assert.deepEqual([cpu.pc, cpu.hl], [2, 0x1234])
  for (let i = 0; i < 4; i++) cpu.step()
  assert.deepEqual([cpu.de, cpu.sp, cpu.a, cpu.pc], [0x1234, 1, 0x34, 10])
  assert.deepEqual(accesses, [65535, 0, 1, 2, 0, 65535, 3, 65535, 0, 4, 5, 6, 65535, 0, 7, 8, 9, 65535])
})

test('Z80 condition codes select both outcomes for JP, CALL and RET with correct timings', () => {
  const { cpu, memory } = machine()
  for (const [cc, mask] of [64, 64, 1, 1, 4, 4, 128, 128].entries()) {
    for (const taken of [false, true]) {
      for (const op of [0xc0, 0xc2, 0xc4]) {
        cpu.reset(0)
        cpu.sp = 0x200
        cpu.f = taken === !!(cc & 1) ? mask : 0
        memory.set([op + 8 * cc, 0x34, 0x12])
        memory.set([0x34, 0x12], 0x200)
        cpu.step()
        assert.equal(cpu.pc, taken ? 0x1234 : op === 0xc0 ? 1 : 3)
        assert.equal(cpu.cycles, op === 0xc0 ? taken ? 11 : 5 : op === 0xc4 && taken ? 17 : 10)
        assert.equal(cpu.sp, 0x200 + (taken ? 0xc2 - op : 0))
        if (op === 0xc4 && taken) assert.deepEqual([...memory.slice(0x1fe, 0x200)], [3, 0])
      }
    }
  }
})

test('Z80 alternate banks, indexed PUSH/POP, EX (SP) and indirect JP', () => {
  const { cpu, run } = machine(`
    LD SP,9000H
    LD BC,1234H
    LD DE,5678H
    LD HL,9ABCH
    LD A,1
    SCF
    EXX
    EX AF,AF'
    LD BC,0FFFFH
    XOR A
    EXX
    EX AF,AF'
    LD IX,done
    PUSH IX
    LD IY,4321H
    EX (SP),IY
    POP IX
    JP (IY)
    INC A
done: HALT
  `)
  run()
  assert.deepEqual([cpu.bc, cpu.de, cpu.hl, cpu.a, cpu.f, cpu.ix, cpu.sp],
    [0x1234, 0x5678, 0x9abc, 1, 1, 0x4321, 0x9000])
  assert.equal(cpu.pc, cpu.iy + 1)
})

test('Z80 16-bit arithmetic and INC/DEC distinguish signed overflow, half carry and borrow', () => {
  const { cpu } = machine('ADC HL,BC\nSBC HL,DE\nADD IX,SP\nINC A\nDEC A\nNEG')
  cpu.hl = 0x7fff
  cpu.de = 0x8001
  cpu.ix = 0xffff
  cpu.sp = 1
  cpu.f = 1
  cpu.a = 127
  cpu.step()
  assert.deepEqual([cpu.hl, cpu.f], [0x8000, 0x94])
  cpu.step()
  assert.deepEqual([cpu.hl, cpu.f], [65535, 0xbb])
  cpu.step()
  assert.deepEqual([cpu.ix, cpu.f], [0, 0x91])
  cpu.step()
  assert.deepEqual([cpu.a, cpu.f], [128, 0x95])
  cpu.step()
  assert.deepEqual([cpu.a, cpu.f], [127, 0x3f])
  cpu.step()
  assert.deepEqual([cpu.a, cpu.f], [129, 0x93])
})

test('Z80 indexed memory keeps real H/L, handles CB register copies and accounts for refresh', () => {
  const { cpu, memory } = machine(`
    LD IX,2800H
    LD IY,2881H
    LD H,81H
    LD (IX+1),H
    LD L,(IY-128)
    RLC (IX+1),B
    BIT 7,(IY-128)
    SET 7,(IY-128)
    RES 0,(IX+1),D
    SRA (IX+1)
    LD IXH,0AAH
    LD A,IXH
  `)
  cpu.r = 0xfd
  for (let i = 0; i < 7; i++) cpu.step()
  assert.deepEqual([cpu.hl, cpu.ix, cpu.iy, cpu.b, memory[0x2801], cpu.f], [0x8181, 0x2800, 0x2881, 3, 3, 0x7d])
  assert.deepEqual([cpu.r, cpu.cycles], [0x8a, 116])
  for (let i = 0; i < 5; i++) cpu.step()
  assert.deepEqual([cpu.d, memory[0x2801], cpu.f, cpu.ix, cpu.a], [0x82, 0xc1, 0x80, 0xaa00, 0xaa])
})

test('Z80 repeating transfers and searches expose instruction boundaries and stop on a match', () => {
  const { cpu, memory } = machine('LDIR\nCPDR\nLDDR\nHALT')
  memory.set([5, 6, 7], 0x100)
  cpu.hl = 0x100
  cpu.de = 0x200
  cpu.bc = 3
  cpu.f = 0xff
  cpu.step()
  assert.deepEqual([cpu.pc, cpu.cycles, cpu.bc, cpu.f, memory[0x200], memory[0x201]], [0, 21, 2, 0xc5, 5, 0])
  cpu.step()
  cpu.step()
  assert.deepEqual([cpu.pc, cpu.cycles, cpu.hl, cpu.de, cpu.bc, cpu.r], [2, 58, 0x103, 0x203, 0, 6])
  cpu.hl = 0x202
  cpu.a = 6
  cpu.bc = 3
  cpu.step()
  cpu.step()
  assert.deepEqual([cpu.pc, cpu.hl, cpu.bc, cpu.f], [4, 0x200, 1, 0x47])
  cpu.step()
  assert.deepEqual([memory[0x203], cpu.hl, cpu.de, cpu.bc, cpu.f], [5, 0x1ff, 0x202, 0, 0x69])
})

test('Z80 block I/O uses pre-decrement B for input and post-decrement B for output', () => {
  const { cpu, memory, reads, writes, run } = machine(`
    LD BC,0310H
    LD HL,8000H
    INIR
    DEC HL
    LD B,3
    OTDR
    HALT
  `, [65, 66, 67])
  run()
  assert.deepEqual(reads, [0x310, 0x210, 0x110])
  assert.deepEqual([...memory.slice(0x8000, 0x8003)], [65, 66, 67])
  assert.deepEqual(writes, [[0x210, 67], [0x110, 66], [0x10, 65]])
  assert.deepEqual([cpu.b, cpu.hl, cpu.f], [0, 0x7fff, 0x55])
  const m = machine('INIR', [0x80])
  m.cpu.bc = 0x027f
  m.cpu.hl = 0x100
  m.cpu.step()
  assert.deepEqual([m.cpu.b, m.cpu.f, m.cpu.pc], [1, 3, 0])
})

test('Z80 rotate and shift variants distinguish carry input, sign extension and parity', () => {
  const { cpu, memory } = machine()
  // Each operation starts with D = 81H and carry clear.
  const expected = [3, 0xc0, 2, 0x40, 2, 0xc0, 3, 0x40]
  for (const [i, n] of expected.entries()) {
    cpu.reset(0)
    cpu.d = 0x81
    memory.set([0xcb, i * 8 + 2])
    cpu.step()
    assert.equal(cpu.d, n)
    assert.equal(cpu.f, (n & 128) | (n === 3 || n === 0xc0 ? 4 : 0) | 1)
  }
  const m = machine('RLD\nRRD\nRLA\nRRA')
  m.cpu.hl = 0x8000
  m.cpu.a = 0x12
  m.cpu.f = 1
  m.memory[0x8000] = 0x34
  m.cpu.step()
  assert.deepEqual([m.cpu.a, m.memory[0x8000], m.cpu.f], [0x13, 0x42, 1])
  m.cpu.step()
  assert.deepEqual([m.cpu.a, m.memory[0x8000], m.cpu.f], [0x12, 0x34, 5])
  m.cpu.step()
  assert.deepEqual([m.cpu.a, m.cpu.f], [0x25, 0x24])
  m.cpu.step()
  assert.deepEqual([m.cpu.a, m.cpu.f], [0x12, 5])
})

test('Z80 SCF and CCF preserve extra flag bits only after a non-ALU instruction', () => {
  const { cpu } = machine('CP 28H\nNOP\nSCF\nCCF\nCP 28H\nSCF')
  cpu.step()
  cpu.step()
  cpu.step()
  assert.equal(cpu.f, 0xa9)
  cpu.step()
  assert.equal(cpu.f, 0x90)
  cpu.step()
  cpu.step()
  assert.equal(cpu.f, 0x81)
})

test('Z80 redundant prefixes use the last index, ignore ED substitutions and terminate on a prefix-only bus', () => {
  const { cpu, memory } = machine()
  memory.set([0xdd, 0xfd, 0x21, 0x34, 0x12, 0xdd, 0xed, 0x6b, 0x03, 0, 0xfd, 0xeb, 0xdd, 0x76])
  cpu.step()
  assert.deepEqual([cpu.iy, cpu.ix, cpu.pc, cpu.r, cpu.cycles], [0x1234, 0, 5, 3, 18])
  cpu.step()
  assert.deepEqual([cpu.hl, cpu.ix, cpu.pc, cpu.r, cpu.cycles], [0x1234, 0, 10, 6, 42])
  cpu.step()
  assert.deepEqual([cpu.hl, cpu.de, cpu.iy], [0, 0x1234, 0x1234])
  cpu.step()
  assert.ok(cpu.halted)
  assert.equal(cpu.pc, 14)
  memory.fill(0xdd)
  cpu.reset(0)
  cpu.step()
  assert.deepEqual([cpu.cycles, cpu.pc], [4 * 65536, 0])
})

test('Z80 EI delay, HALT wakeup, IM 0 bus opcode, IM 1 restart and RETI', () => {
  const { cpu, memory } = machine('ORG 0100H\nEI\nHALT\nIM 1\nEI\nNOP\nDI\nORG 28H\nRETI\nORG 38H\nRETI')
  cpu.running = true
  assert.equal(cpu.interrupt(), false)
  cpu.step()
  assert.equal(cpu.interrupt(0xef), false)
  cpu.step()
  assert.equal(cpu.running, false)
  assert.equal(cpu.interrupt(0xef), true)
  assert.deepEqual([cpu.pc, cpu.running, cpu.iff1, cpu.iff2, cpu.cycles], [0x28, true, false, false, 21])
  assert.deepEqual([...memory.slice(0xfffd, 0xffff)], [2, 1])
  cpu.step()
  assert.equal(cpu.pc, 0x102)
  cpu.step()
  cpu.step()
  cpu.step()
  assert.ok(cpu.interrupt(0))
  assert.equal(cpu.pc, 0x38)
  cpu.step()
  cpu.step()
  assert.equal(cpu.pc, 0x107)
  assert.equal(cpu.interrupt(), false)
})

test('Z80 IM 2 reads a little-endian vector and NMI retains IFF2 until RETN', () => {
  const { cpu, memory } = machine(`
    ORG 8000H
    LD SP,7000H
    LD A,0FFH
    LD I,A
    LD R,A
    IM 2
    EI
    LD A,R
    ORG 66H
    LD A,I
    RETN
  `)
  memory[0xffff] = 0x78
  memory[0] = 0x56
  for (let i = 0; i < 7; i++) cpu.step()
  const pc = cpu.pc
  assert.deepEqual([cpu.a, cpu.r, cpu.f, cpu.i, cpu.im], [0x84, 0x84, 0x84, 255, 2])
  cpu.nmi()
  assert.deepEqual([cpu.pc, cpu.iff1, cpu.iff2], [0x66, false, true])
  assert.equal(cpu.interrupt(), false)
  cpu.step()
  assert.deepEqual([cpu.a, cpu.f], [0xff, 0xac])
  cpu.step()
  assert.deepEqual([cpu.pc, cpu.sp, cpu.iff1], [pc, 0x7000, true])
  assert.ok(cpu.interrupt(0xff))
  assert.deepEqual([cpu.pc, cpu.sp, cpu.iff1, cpu.iff2], [0x5678, 0x6ffe, false, false])
})
