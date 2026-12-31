import assert from 'node:assert/strict'
import test from 'node:test'
import { H316, assemble, disassemble, oct } from '../src/cpu'

function machine(source: string) {
  const cpu = new H316()
  cpu.load(assemble(source))
  return cpu
}

function run(cpu: H316, max = 1000) {
  do {
    cpu.step()
    assert.equal(cpu.error, null)
    assert.ok(--max > 0, 'Did not halt')
  } while (!cpu.halted)
}

test('BX47 instruction encodings, sectors, and decimal shift counts', () => {
  const source = [
    'ORG 1210',
    'LDA 1200',
    'STA* 77,X',
    'LDX 1234',
    'STX 70',
    'JST 1211',
    'SS1',
    'SZE',
    'SKP',
    'NOP',
    'CRA',
    'IAB',
    'OTK',
    'OTA 4',
    'LGL 8',
    'ALR 1',
    'HLT',
  ]
  const words = [
    0o005200, 0o150077, 0o073234, 0o032070, 0o021211, 0o101020, 0o100040, 0o100000, 0o101000, 0o140040,
    0o000201, 0o171020, 0o170004, 0o041470, 0o041677, 0,
  ]
  const image = assemble(source.join('\n'))
  assert.deepEqual([...image.words.values()], words)
  for (const [address, word] of image.words) {
    const line = disassemble(word, address)
    assert.equal(assemble('ORG ' + oct(address) + '\n' + line).words.get(address), word)
  }
  assert.equal(disassemble(0o105123, 0o3777), 'LDA* 3123')
  assert.equal(disassemble(0o141777, 0), 'OCT 141777')
  assert.equal(oct(-1), '177777')
  assert.equal(oct(8, 4), '0010')
})

test('every 16-bit word disassembles and reassembles losslessly outside sector zero', () => {
  // Sector one keeps current-sector and zero-sector references distinct.
  for (let word = 0; word <= 0xffff; word++) {
    const line = disassemble(word, 0o1200)
    const back = assemble('ORG 1200\n' + line).words.get(0o1200)
    assert.equal(back, word, line)
  }
})

test('step executes raw words and resumes after HLT. Load clears all old state', () => {
  const cpu = new H316()
  cpu.pc = 0o100
  cpu.memory.set([0o004105, 0o014106, 0, 0o141206, 0, 20, 22], cpu.pc)
  assert.equal(cpu.halted, true)
  cpu.step()
  assert.equal(cpu.a, 20)
  assert.equal(cpu.halted, false)
  run(cpu)
  assert.deepEqual([cpu.pc, cpu.steps, cpu.a], [0o103, 3, 42])
  run(cpu)
  assert.deepEqual([cpu.pc, cpu.steps, cpu.a], [0o105, 5, 43])
  cpu.input = cpu.output = 'OLD'
  cpu.senses = cpu.b = cpu.x = 9
  cpu.carry = true
  cpu.load(assemble('ORG 7777\nAOA'))
  assert.deepEqual(cpu, machine('ORG 7777\nAOA'))
  cpu.step()
  assert.equal(cpu.pc, 0)
  assert.equal(cpu.a, 1)
})

test('C reports signed overflow. A and memory wrap to 16 bits', () => {
  for (const [a, op, b, result, c] of [
    [32767, 'ADD', 1, 0x8000, true],
    [-1, 'ADD', 1, 0, false],
    [-32768, 'SUB', 1, 32767, true],
    [0, 'SUB', -32768, 0x8000, true],
    [32767, 'SUB', -1, 0x8000, true],
    [-1, 'SUB', 1, 0xfffe, false],
  ] as const) {
    const cpu = machine('LDA N\n' + op + ' K\nHLT\nN: DEC ' + a + '\nK: DEC ' + b)
    run(cpu)
    assert.deepEqual([cpu.a, cpu.carry], [result, c])
  }
  const cpu = machine('LDA N\nSCB\nACA\nSSC\nCRA\nHLT\nN: OCT 77777')
  run(cpu)
  assert.equal(cpu.a, 0x8000)
})

test('CAS performs three-way signed comparison, IRS wraps and skips, JST returns through its link', () => {
  const source = [
    'CAS ZERO',
    'JMP BIG',
    'JMP SAME',
    'JMP SMALL',
    'BIG: LDA CODE',
    'HLT',
    'SAME: LDA CODE+1',
    'HLT',
    'SMALL: LDA CODE+2',
    'HLT',
    'ZERO: DEC 0',
    'CODE: DEC 10, 20, 30',
  ]
  for (const [input, result] of [
    [1, 10],
    [0, 20],
    [0x8000, 30],
  ]) {
    const cpu = machine(source.join('\n'))
    cpu.a = input
    run(cpu)
    assert.equal(cpu.a, result)
  }
  const cpu = machine('TOP: JST INC\nIRS CNT\nJMP TOP\nHLT\nINC: OCT 0\nAOA\nJMP* INC\nCNT: DEC -4')
  run(cpu)
  assert.equal(cpu.a, 4)
  assert.equal(cpu.memory[0o104], 0o101)
  assert.equal(cpu.memory[0o107], 0)
})

test('current sector comes from fetched address. Both instruction and pointer can index', () => {
  const cpu = machine(
    [
      'ORG 1777',
      'LDA 1700',
      'ORG 1700',
      'DEC 77',
      'ORG 2000',
      'LDX ONE',
      'LDA* TABLE,X',
      'STX SAVE',
      'HLT',
      'ONE: DEC 1',
      'TABLE: OCT 0, 140040',
      'SAVE: OCT 0',
      'ORG 41',
      'WORD OTHER',
      'ORG 6000',
      'OTHER: DEC 403',
    ].join('\n'),
  )
  cpu.step()
  assert.equal(cpu.a, 77)
  run(cpu)
  assert.equal(cpu.a, 403)
  assert.equal(cpu.x, 1)
  assert.equal(cpu.memory[0o2007], 1)
  cpu.memory[0] = 567
  assert.equal(cpu.x, 567)
})

test('loader cells resist CPU stores. Zero is writable as the index register', () => {
  const cpu = machine('LDA DATA\nSTA 0\nSTA 1\nSTA 17\nSTA 20\nHLT\nDATA: DEC 99')
  run(cpu)
  assert.deepEqual([cpu.x, cpu.memory[1], cpu.memory[0o17], cpu.memory[0o20]], [99, 0, 0, 99])
})

test('OP lamps show sampled phases, C, PI and DP. MSTR CLEAR leaves core, X and switches intact', () => {
  const cpu = machine('LDA DATA\nLDA* LINK\nENB\nSCB\nDBL\nINH\nDATA: DEC 54\nLINK: WORD DATA')
  cpu.senses = 5
  cpu.x = 7
  cpu.output = 'Printed'
  const original = cpu.memory.slice()
  assert.equal(cpu.op, 0x8800)
  cpu.step()
  assert.equal(cpu.op, 0x1200)
  cpu.step()
  assert.equal(cpu.op, 0x2400)
  cpu.step()
  assert.equal(cpu.interruptsEnabled, false)
  cpu.step()
  assert.equal(cpu.op & 0x1ff, 0x180)
  cpu.step()
  assert.equal(cpu.op & 0x1ff, 0x188)
  cpu.step()
  assert.equal(cpu.op & 0x1ff, 0x108)
  cpu.masterClear()
  assert.deepEqual(cpu.memory, original)
  assert.deepEqual([cpu.a, cpu.b, cpu.pc, cpu.steps, cpu.halted, cpu.op], [0, 0, 0, 0, true, 0x8800])
  assert.deepEqual([cpu.x, cpu.output, cpu.senses], [7, 'Printed', 5])
})

test('sense switch bit order and paired skip conditions', () => {
  for (let switches = 0; switches < 16; switches++) {
    const checks: [string, boolean][] = [
      ['SSR', switches === 0],
      ['SSS', switches !== 0],
    ]
    for (let i = 0; i < 4; i++) {
      const on = Boolean(switches & (1 << i))
      checks.push(['SS' + (i + 1), on], ['SR' + (i + 1), !on])
    }
    for (const [op, skip] of checks) {
      const cpu = machine(op + '\nAOA\nHLT')
      cpu.senses = switches
      run(cpu)
      assert.equal(cpu.a, skip ? 0 : 1, op + ' with senses ' + switches)
    }
  }
})

test('rotates, shifts and long arithmetic respect C and the reserved high bit in B', () => {
  for (const [op, a, b, resultA, resultB, carry] of [
    ['ALR 1', 0x8001, 0, 3, 0, true],
    ['ARR 2', 1, 1, 0x4000, 1, false],
    ['ARS 20', 0xfffe, 0, 0xffff, 0, true],
    ['ALS 2', 0x4000, 0, 0, 0, true],
    ['LGL 16', 1, 0, 0, 0, true],
    ['LGR 63', 0xffff, 0, 0, 0, false],
    ['LRR 1', 1, 1, 0x8000, 0x8000, true],
    ['LLR 32', 0x4000, 7, 0x4000, 7, true],
    ['LRL 32', 0x8000, 0, 0, 0, true],
    ['LLL 16', 1, 0x8000, 0x8000, 0, true],
    ['LRS 1', 1, 0x8001, 0, 0xc000, true],
    ['LLS 1', 0x4000, 0xc000, 0x8001, 0x8000, true],
  ] as const) {
    const cpu = machine(op)
    cpu.a = a
    cpu.b = b
    cpu.step()
    assert.deepEqual([cpu.a, cpu.b, cpu.carry], [resultA, resultB, carry], op)
  }
})

test('high speed arithmetic uses 31-bit pairs. Divide by zero sets C', () => {
  const cpu = machine('LDA N\nMPY K\nHLT\nDIV D\nHLT\nDIV Z\nHLT\nN: DEC -200\nK: DEC 300\nD: DEC 7\nZ: DEC 0')
  run(cpu)
  assert.deepEqual([cpu.a, cpu.b], [0xfffe, 5536])
  run(cpu)
  assert.deepEqual([cpu.a, cpu.b, cpu.carry], [-8571 & 0xffff, 0xfffd, false])
  run(cpu)
  assert.equal(cpu.carry, true)
  cpu.load(assemble('DBL\nDLD 200\nDAD 202\nDST 204\nSGL\nHLT\nORG 200\nDEC 0, 32767, 0, 1'))
  run(cpu)
  assert.deepEqual([...cpu.memory.slice(0o204, 0o206)], [1, 0])
  assert.equal(cpu.doublePrecision, false)
})

test('normalization count and INK/OTK preserve the modeled status bits', () => {
  const cpu = machine('AOA\nNRM\nHLT\nSCA\nHLT\nLDA KEYS\nOTK\nCRA\nINK\nHLT\nKEYS: OCT 177777')
  run(cpu)
  assert.equal(cpu.a, 0x4000)
  run(cpu)
  assert.equal(cpu.a, 14)
  run(cpu)
  assert.deepEqual([cpu.a, cpu.carry, cpu.doublePrecision], [0o140037, true, true])
})

test('TTY transfers skip on success. TEXT preserves case, comments and escaped ASCII', () => {
  const cpu = machine(
    [
      'ORG 200',
      'msg: TEXT "Ok;\\n" ; comment',
      'DEC 0',
      'ptr: WORD msg',
      'start: LDA* PTR',
      'SNZ',
      'HLT',
      'send: OTA TTY',
      'JMP send',
      'IRS PTR',
      'JMP start',
      'END START',
    ].join('\n'),
  )
  run(cpu)
  assert.equal(cpu.output, 'Ok;\n')
  cpu.load(assemble('OCP 4\nINA 1004\nHLT\nOCP 104\nOTA 4\nCRA\nHLT'))
  cpu.input = 'X'
  run(cpu)
  assert.equal(cpu.input, '')
  assert.equal(cpu.output, 'X')
  assert.equal(cpu.a, 88)
})

test('bad words, unsupported devices and circular indirect chains fault at the instruction', () => {
  for (const source of ['OCT 141777', 'OTA 55', 'LDA* LOOP\nLOOP: WORD LOOP+100000']) {
    const cpu = machine(source)
    cpu.step()
    assert.ok(cpu.halted)
    assert.match(cpu.error ?? '', /at 0100/)
    cpu.memory[0o100] = 0
    cpu.step()
    assert.equal(cpu.pc, 0o101)
    assert.equal(cpu.error, null)
  }
})

test('assembler reports line numbers and rejects ambiguous or invalid sources', () => {
  for (const op of [
    'ADD MISSING',
    'FIRST: CRA',
    'ORG 10000',
    'OCT 8',
    'DEC 65536',
    'LDA 1000',
    'LLR 64',
    'LDX 1,X',
    'ORG 100\nHLT',
    'TEXT "☃"',
    'LDA',
    'JUNK',
    'HLT X',
  ])
    assert.throws(() => assemble('FIRST: NOP\n' + op), /Line [23]/, op)
  assert.throws(() => assemble('; nothing here'), /No instructions/)
  const image = assemble("WORD '17, 0d17, 0x17, 0o17, -1")
  assert.deepEqual([...image.words.values()], [15, 17, 23, 15, 65535])
})

test('H316 magnetic reel uses CPU word transfers, record commits and tape marks', () => {
  const cpu = machine(`OCP 510
        LDA DATA
        OTA 10
        HLT
        OCP 1710
        OCP 610
        OCP 1410
        OCP 110
        INA 1010
        CRA
        HLT
DATA:   OCT 46503`)
  const tape = cpu.drive
  tape.mount()
  run(cpu)
  assert.equal(cpu.a, 0x4d43)
  assert.equal(tape.position, 1)
  assert.deepEqual(tape.exportImage(), Uint8Array.of(2, 0, 0, 0, 77, 67, 2, 0, 0, 0, 0, 0, 0, 0))
  cpu.load(assemble('OCP 110\nSKS 610\nAOA\nOCP 110\nSKS 510\nAOA\nHLT'))
  run(cpu)
  assert.equal(cpu.a, 2) // Encountered the file mark, then end of medium.
  assert.equal(tape.position, 2)
  cpu.load(assemble(tape.example.source))
  run(cpu)
  assert.equal(cpu.a, 0o46503)
  assert.equal(tape.position, 1)
})

test('H316 reel reads preserve all 16 bits, skip only for transfers, and OR into A', () => {
  const cpu = machine('OCP 110\nSKS 10\nHLT\nINA 1010\nHLT\nHLT\nINA 10\nHLT\nSKS 110\nHLT\nINA 10\nAOA\nHLT')
  const tape = cpu.drive
  tape.mount()
  tape.writeBlock(0, Uint8Array.of(0x80, 0x11, 0x42))
  tape.seek(0)
  run(cpu)
  assert.equal(cpu.a, 0x8011)
  assert.equal(tape.position, 1)
  assert.deepEqual(tape.readBlock(0), Uint8Array.of(0x80, 0x11, 0x42))
  run(cpu)
  assert.equal(cpu.a, 0xc212)
  cpu.load(assemble('OCP 1010\nLDA N\nOTA 10\nHLT\nOCP 1710\nOCP 1510\nOCP 210\nINA 1010\nCRA\nHLT\nN: OCT 177777'))
  run(cpu)
  assert.deepEqual(tape.readBlock(1), Uint8Array.of(63, 63, 15))
  assert.equal(cpu.a, 0xffff)
})

test('H316 BCD mode writes two six-bit characters and translates zero in both directions', () => {
  const cpu = machine('OCP 410\nLDA N\nOTA 10\nHLT\nOCP 1710\nOCP 1410\nOCP 10\nINA 1010\nCRA\nHLT\nN: OCT 157')
  cpu.drive.mount()
  run(cpu)
  assert.deepEqual(cpu.drive.readBlock(0), Uint8Array.of(0o12, 6))
  assert.equal(cpu.a, 0o140)
})

test('H316 rewind, backspace and file spacing stop at marks and physical limits', () => {
  const cpu = machine('OCP 1410\nOCP 1510\nSKS 310\nAOA\nHLT\nOCP 1210\nHLT\nOCP 1110\nHLT\nOCP 1610\nHLT\nOCP 1510\nHLT')
  const tape = cpu.drive
  tape.mount()
  for (const data of [[1], [2], [], [3], [4]]) tape.writeBlock(tape.length, Uint8Array.from(data))
  for (const expected of [0, 3, 4, 2, 1]) {
    run(cpu)
    assert.equal(tape.position, expected)
  }
  assert.equal(cpu.a, 1)
  tape.writeBlock(1, Uint8Array.of(42))
  assert.equal(tape.length, 2)
  assert.throws(() => tape.readBlock(2), /End/)
})

test('H316 mounting validates all SIMH record framing before changing media', () => {
  const tape = new H316().drive
  const image = Uint8Array.of(1, 0, 0, 0, 42, 9, 1, 0, 0, 0, 0, 0, 0, 0, 255, 255, 255, 255)
  tape.mount(image)
  assert.deepEqual(tape.exportImage(), image)
  assert.equal(tape.length, 2)
  const revision = tape.revision
  tape.readBlock(0)[0] = 99
  tape.seek(1)
  for (const bad of [image.slice(0, -1), image.slice(0, 9), image.slice(2), image.map((n, i) => i === 6 ? 2 : n),
    new Uint8Array(4 * (tape.capacity + 1)), new Uint8Array(8 * 1024 * 1024 + 1)])
    assert.throws(() => tape.mount(bad))
  assert.equal(tape.position, 1)
  assert.equal(tape.revision, revision)
  assert.deepEqual(tape.exportImage(), image)
  assert.throws(() => tape.seek(-1))
  assert.throws(() => tape.seek(0.5))
  assert.throws(() => tape.writeBlock(3, Uint8Array.of(0)))
  assert.throws(() => tape.writeBlock(1, new Uint8Array(65537)))
})

test('H316 no media, protection and master clear prevent accidental reel writes', () => {
  const cpu = machine('SKS 1110\nAOA\nHLT')
  const tape = cpu.drive
  run(cpu)
  assert.equal(cpu.a, 1)
  tape.mount()
  tape.protected = true
  assert.throws(() => tape.writeBlock(0, Uint8Array.of(7)), /protected/)
  cpu.load(assemble('SKS 710\nAOA\nOCP 510\nOTA 10\nAOA\nOCP 1710\nSKS 210\nAOA\nOCP 610\nHLT'))
  run(cpu)
  assert.equal(cpu.a, 3)
  assert.equal(tape.length, 0)
  tape.protected = false
  cpu.load(assemble('OCP 510\nOTA 10\nCRA\nHLT'))
  run(cpu)
  cpu.masterClear()
  cpu.memory[0] = 0o31710
  cpu.memory[1] = 0
  run(cpu)
  assert.equal(tape.length, 0)
  tape.eject()
  assert.equal(tape.mounted, false)
  assert.throws(() => tape.exportImage())
})
