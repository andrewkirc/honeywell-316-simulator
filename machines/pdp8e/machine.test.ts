import assert from 'node:assert/strict'
import { test } from 'node:test'
import { assemble, disassemble, MASK } from './assembler'
import { createMachine, PDP8E } from './index'
import { programs } from './programs'
import { decodeTape, encodeTape, tapes } from './tapes'

function boot(source: string) {
  const cpu = new PDP8E()
  cpu.load(assemble(source))
  const output: number[] = []
  cpu.output = byte => output.push(byte)
  return {
    cpu,
    text: () => String.fromCharCode(...output),
    run(limit = 10000) {
      cpu.action('run')
      for (let i = 0; i < limit && cpu.running; i++) cpu.step()
    },
  }
}

function demo(id: string) {
  return boot(programs.find(p => p.id === id)!.source)
}

test('8/E: assemble labels, data, expressions and PAL octal words', () => {
  const image = assemble(`*0010
PTR,    MESSAGE-1
*0200
START,  CLA CLL
        TAD I PTR
        JMS OUTPUT
        HLT
OUTPUT, 0
        TLS
        JMP I OUTPUT
MESSAGE, ASCIZ "Hi/!\\r\\n" / slash is part of message
        TEXT /AB/
        DECIMAL
        -3
        OCTAL
        WORD #10+2
$ START`)
  assert.equal(image.start, 0o200)
  assert.deepEqual([...image.words.values()], [
    0o206, 0o7300, 0o1410, 0o4204, 0o7402, 0, 0o6046, 0o5604,
    72, 105, 47, 33, 13, 10, 0, 0o102, 0, 0o7775, 12,
  ])
  assert.deepEqual([...assemble('tad .+1\n-1\nrrb rfc\nkcc krs\nCLA MQA').words.values()],
    [0o1201, 0o7777, 0o6016, 0o6036, 0o7701])
})

test('8/E: bad programs give line diagnostics and leave the current image alone', () => {
  const cpu = createMachine()
  const before = cpu.memory.slice()
  for (const bad of ['TAD 400', 'TAD UNKNOWN', '10000', 'HLT IAC', 'SMA SNA', 'RAL RAR',
    'ASCIZ "unfinished', '8', 'TAD 12 3', 'TLS NEXT', 'X, 7', 'IOT 1000']) {
    assert.throws(() => cpu.load(cpu.assemble('X, CLA\n' + bad)), /Line 2:/)
  }
  assert.throws(() => assemble('*7777\nCLA\nHLT'), /Line 3:/)
  assert.throws(() => assemble('CLA\n*200\nHLT'), /Overlapping/)
  assert.throws(() => assemble('/ empty'), /No words/)
  assert.deepEqual(cpu.memory, before)
})

test('8/E: PAL literal pools, inline statements, page control and reserved storage', () => {
  const image = assemble(`PAGE 2
    START, TAD (1; TAD (1); AND [7  / repeated literal shares a word
    JMS I (SUB)
    HLT
    PAGE
    SUB, ZBLOCK 3
    TEXT /A;B/
    $ START`)
  assert.equal(image.start, 0o400)
  assert.equal(image.words.get(0o400), 0o1377)
  assert.equal(image.words.get(0o401), 0o1377)
  assert.equal(image.words.get(0o402), 0o0177)
  assert.equal(image.words.get(0o403), 0o4776)
  assert.equal(image.words.get(0o177), 7)
  assert.equal(image.words.get(0o577), 1)
  assert.equal(image.words.get(0o576), 0o600)
  assert.equal(image.words.get(0o602), 0)
  assert.equal(image.words.get(0o603), 0o173)
  assert.throws(() => assemble('TAD (1\n*377\n0'), /Line 3/)
  assert.throws(() => assemble('PAGE 40'), /outside/)
})

test('8/E: all 4096 instruction words disassemble into valid source', () => {
  // 7400 / 7401 are alternate NOPs, 7600 / 7601 alternate CLAs.
  const equivalent = new Map([[0o7400, 0o7000], [0o7401, 0o7000], [0o7600, 0o7200], [0o7601, 0o7200]])
  for (let word = 0; word <= MASK; word++) {
    const line = disassemble(word, 0o200)
    assert.equal(assemble(line).words.get(0o200), equivalent.get(word) ?? word, line)
  }
})

test('8/E: current page at the boundary, auto-index, carry, indirect return, ISZ and wrap', () => {
  const { cpu, run } = boot(`*10
        7777
*0
        1
*200
ADD,    -1
*377
FIRST,  TAD ADD
        TAD I 10
        SNL SZA
        HLT
        JMS SUB
        DCA OUT
        ISZ LIMIT
        CLA
        JMP I LAST
SUB,    0
        TAD LIMIT
        AND MASK
        JMP I SUB
MASK,   7
LIMIT,  -1
OUT,    0
LAST,   7777
*7777
        HLT
$ FIRST`)
  run()
  assert.equal(cpu.running, false)
  assert.equal(cpu.memory[0o10], 0)
  assert.equal(cpu.memory[0o410], 0o404)
  assert.equal(cpu.memory[0o415], 0)
  assert.equal(cpu.memory[0o416], 7)
  assert.equal(cpu.ac, 0)
  assert.equal(cpu.link, 1)
  assert.equal(cpu.pc, 0)
})

test('8/E: Group 1 applies clear, complement, increment and 13-bit rotation in order', () => {
  const { cpu } = boot('CLA CLL CMA IAC\nRAL\nRTR\nRTL\nBSW\nRAR\nCML CMA')
  cpu.link = 1
  cpu.ac = 0o1111
  for (const pair of [0o10000, 0o00001, 0o04000, 0o00001, 0o00100, 0o00040, 0o17737]) {
    cpu.step()
    assert.equal((cpu.link << 12) | cpu.ac, pair)
  }
})

test('8/E: Group 2 skips on a union or its complement before clearing or reading switches', () => {
  const { cpu } = boot('HLT')
  for (const word of [0o7540, 0o7550, 0o7560, 0o7570, 0o7410, 0o7644]) {
    for (const ac of [0, 1, 0o4000]) {
      for (const link of [0,1]) {
        cpu.pc = 0
        cpu.memory[0] = word
        cpu.ac = ac
        cpu.link = link
        cpu.switches = 0o1234
        cpu.step()
        const skip = word === 0o7644 ? ac === 0 : word === 0o7410 ||
          ((ac !== 1 || ((word & 0o20) !== 0 && link === 1)) !== !!(word & 0o10))
        assert.equal(cpu.pc, skip ? 2 : 1)
        assert.equal(cpu.ac, word === 0o7644 ? 0o1234 : ac)
      }
    }
  }
})

test('8/E: base Group 3 permits transfers and simultaneous exchange without EAE', () => {
  const { cpu } = boot('MQL\nIAC\nSWP\nMQA\nCLA MQA\nCAM')
  cpu.ac = 0o2000
  for (const pair of [[0, 0o2000], [1, 0o2000], [0o2000, 1], [0o2001, 1], [1, 1], [0, 0]]) {
    cpu.step()
    assert.deepEqual([cpu.ac, cpu.mq], pair)
  }
})

test('8/E: ION defers interrupt entry one instruction and JMP I 0 restores PC', () => {
  const { cpu } = boot(`*1
        KRB
        DCA 7
        ION
        JMP I 0
*200
BEGIN,  ION
        IAC
        SKON
        IAC
        HLT
$ BEGIN`)
  cpu.input(65)
  cpu.step()
  cpu.step()
  assert.equal(cpu.ac, 1)
  assert.equal(cpu.pc, 0o202)
  cpu.step()
  assert.equal(cpu.memory[0], 0o202)
  assert.equal(cpu.pc, 2)
  assert.equal(cpu.ac, 0o301)
  assert.equal(cpu.registers().IE, 0)
  cpu.step()
  cpu.step()
  cpu.step()
  assert.equal(cpu.memory[7], 0o301)
  assert.equal(cpu.pc, 0o202)
  cpu.step()
  assert.equal(cpu.pc, 0o204)
  assert.equal(cpu.registers().IE, 0)
})

test('8/E: console interrupt mask, flags, RTF, IOF and CAF', () => {
  const { cpu } = boot('TFL\nKIE\nSRQ\nIAC\nKIE\nSRQ\nHLT\nCML\nGTF\nCML\nRTF\nIOF\nCAF')
  for (let i = 0; i < 8; i++) cpu.step()
  assert.equal(cpu.ac, 0o5000)
  cpu.step()
  cpu.step()
  assert.equal(cpu.link, 1)
  cpu.step()
  assert.equal(cpu.registers().IE, 0)
  cpu.step()
  assert.equal(cpu.ac | cpu.link | cpu.registers().IRQ, 0)
})

test('8/E: panel deposit, examine, step and master clear preserve core', () => {
  const cpu = new PDP8E()
  cpu.action('bit11')
  cpu.action('bit0')
  cpu.action('load')
  assert.equal(cpu.panel().address, 0o4001)
  cpu.switches = 0o7201
  cpu.action('dep')
  cpu.switches = 0o7402
  cpu.action('dep')
  assert.equal(cpu.pc, 0o4003)
  cpu.switches = 0o4001
  cpu.action('load')
  cpu.action('exam')
  assert.equal(cpu.panel().data, 0o7201)
  assert.equal(cpu.pc, 0o4002)
  cpu.action('load')
  cpu.action('step')
  assert.equal(cpu.ac, 1)
  cpu.action('reset')
  assert.equal(cpu.pc, 0o4002)
  assert.equal(cpu.ac, 0)
  cpu.action('run')
  cpu.action('dep')
  cpu.step()
  assert.equal(cpu.running, false)
  cpu.action('power')
  cpu.action('step')
  assert.equal(cpu.pc, 0o4003)
  cpu.action('power')
  assert.equal(cpu.memory[0o4002], 0o7402)
  cpu.action('select')
  cpu.action('select')
  cpu.action('sw')
  cpu.action('select')
  assert.equal(cpu.panel().lights.select, 0)
  assert.equal(cpu.panel().data & 8, 8)
})

test('8/E: HALT stays down until the operator resumes and CLEAR waits for a stop', () => {
  const { cpu } = boot('CLA IAC\nHLT\nIAC\nJMP .-1')
  const halt = () => cpu.panel().lights.halt
  assert.equal(halt(), 0)
  cpu.action('run')
  cpu.step()
  cpu.step()
  assert.equal(cpu.running, false)
  assert.equal(halt(), 0) // HLT stops the processor. The key stays up.
  cpu.action('run')
  cpu.step()
  cpu.action('reset')
  assert.equal(cpu.running, true)
  assert.equal(cpu.ac, 2)
  cpu.action('stop')
  assert.equal(halt(), 1)
  cpu.action('reset')
  assert.equal(cpu.ac, 0)
  assert.equal(halt(), 1)
  cpu.action('run')
  assert.equal(halt(), 0)
  cpu.action('stop')
  cpu.action('power')
  cpu.action('power')
  assert.equal(halt(), 0)
})

test('8/E: the panel names the register on the data lamps', () => {
  const { cpu } = boot('HLT')
  const names = ['AC', 'MD', 'MQ', 'BUS', 'STATE', 'STATUS', 'AC']
  for (const name of names) {
    assert.equal(cpu.panel().display, name)
    cpu.action('select')
  }
  cpu.action('exam')
  assert.equal(cpu.panel().display, 'MD')
})

test('8/E: every bundled listing can be punched and reloaded, including sparse origins', () => {
  for (const program of programs) {
    const image = assemble(program.source)
    assert.deepEqual(decodeTape(encodeTape(image)), image)
  }
  const test = assemble('*0010\nSTART, 7654\n*1234\nMAIN, 4321\n$ MAIN')
  const encoded = encodeTape(test)
  assert.deepEqual([...encoded.slice(16, 24)], [0o112, 0o34, 0o43, 0o21, 0o100, 0o10, 0o76, 0o54])
  assert.deepEqual(decodeTape(encoded), test)
  for (const invalid of [[0o200], [0o100, 7], [0o100, 0, 0o200, 0], [0, 0, 0, 0]])
    assert.throws(() => decodeTape(Uint8Array.from(invalid)), /RIM/)
  assert.throws(() => decodeTape(tapes[2].bytes), /RIM/)
  assert.throws(() => encodeTape(assemble('HLT\n$ 100')), /entry/)
})

test('8/E: DEC BIN loads consecutive words, origins and field zero only after checksum validation', () => {
  // Two words at 200, then one at 7777. Diagnostic text and field code are excluded.
  const body = [0o102, 0, 0o72, 1, 0o74, 2, 0o177, 0o77, 0o12, 0o34]
  const sum = body.reduce((n, f) => n + f)
  const bytes = Uint8Array.from([0o200, 0o377, 0o200, 65, 0o377, 0o300,
    ...body, sum >>> 6, sum & 63, 0o200])
  assert.deepEqual(decodeTape(bytes), assemble('*200\nCLA IAC\nHLT\n*7777\n1234'))
  bytes[9] ^= 1
  assert.throws(() => decodeTape(bytes), /checksum/)
  bytes[5] = 0o310
  assert.throws(() => decodeTape(bytes), /field-zero/)
  assert.throws(() => decodeTape(bytes.slice(0, 3)), /Incomplete/)
})

test('8/E: hello, switches, walking light and diamond execute from their real machine words', () => {
  const greeting = demo('hello')
  greeting.run()
  assert.equal(greeting.text(), 'HELLO FROM THE PDP-8/E!\r\n')
  assert.equal(greeting.cpu.panel().data, 0o5252)
  assert.equal(greeting.cpu.running, false)
  const switches = demo('switches')
  switches.cpu.switches = 0o7341
  switches.run()
  switches.cpu.switches = 1
  switches.run()
  assert.equal(switches.text(), '7341\r\n0001\r\n')
  const chase = demo('chase')
  chase.run(8193)
  assert.equal(chase.cpu.ac, 2)
  assert.ok(chase.cpu.running)
  const diamond = demo('stars')
  diamond.cpu.load(decodeTape(tapes[0].bytes))
  diamond.run()
  assert.equal(diamond.text(), [1,3,5,7,9,7,5,3,1].map(n =>
    ' '.repeat((9-n)/2) + '*'.repeat(n) + '\r\n').join(''))
})

test('8/E: Vault 8 gives hints, rejects invalid guesses and can be unlocked', () => {
  const game = demo('vault')
  game.run()
  assert.equal(game.text(), 'VAULT 8 - DIGIT 0 TO 7? ')
  assert.ok(game.cpu.running)
  for (const key of 'X\r01234567') game.cpu.input(key.charCodeAt(0))
  game.run()
  assert.match(game.text(), /HIGHER/)
  assert.match(game.text(), /UNLOCKED!\r\n$/)
  assert.equal(game.cpu.running, false)
})

test('8/E: keyboard interrupt demonstration can resume, freeze and start over', () => {
  const counter = demo('interrupt')
  counter.run(10000)
  assert.equal(counter.cpu.ac, 1)
  counter.cpu.input(65)
  counter.run(10000)
  assert.equal(counter.cpu.ac, 2)
  counter.cpu.input(13)
  counter.run()
  assert.equal(counter.cpu.running, false)
  assert.equal(counter.cpu.ac, 2)
  counter.run(10000)
  assert.equal(counter.cpu.ac, 1)
})

test('8/E: teletype accepts type-ahead, applies mark parity and drains on KRB', () => {
  const tty = demo('echo')
  for (const key of 'ABC\r') assert.ok(tty.cpu.input(key.charCodeAt(0)))
  tty.run()
  assert.equal(tty.text(), 'ABC\r\n')
  assert.equal(tty.cpu.running, false)
  const { cpu } = boot('KRS\nKCF\nKRB\nKCC')
  for (let i = 0; i < 4096; i++) assert.ok(cpu.input(i))
  assert.ok(!cpu.input(42))
  cpu.ac = 0o4000
  cpu.step()
  assert.equal(cpu.ac, 0o4200)
  cpu.step()
  assert.ok(cpu.input(42))
  cpu.step()
  assert.equal(cpu.ac, 0o201)
  cpu.step()
  assert.equal(cpu.ac, 0)
})

test('8/E: PC8-E waits for media, reads and punches exact frames through EOT', () => {
  const copy = demo('tape')
  copy.run()
  assert.ok(copy.cpu.running)
  const bytes = tapes[2].bytes.slice()
  bytes[0] |= 128
  const punched: number[] = []
  let pos = 0
  copy.cpu.reader = () => bytes[pos++]
  copy.cpu.punch = byte => punched.push(byte)
  copy.run()
  assert.equal(pos, bytes.length)
  assert.deepEqual(punched, [...bytes])
  assert.match(copy.text(), /^NIGHT LOG/)
  assert.equal(copy.cpu.running, false)
})

test('8/E: remounting a reel discards a prefetched byte and preserves a pending read', () => {
  const { cpu } = boot('RFC\nNOP\nRRB RFC\nNOP\nCLA\nRRB\nHLT')
  cpu.reader = () => 17
  cpu.step()
  cpu.step()
  assert.equal(cpu.registers().IRQ, 1)
  cpu.clearReader()
  assert.equal(cpu.registers().IRQ, 0)
  let n = 23
  cpu.reader = () => n++
  cpu.step()
  assert.equal(cpu.ac, 23)
  cpu.step()
  cpu.step()
  cpu.step()
  assert.equal(cpu.ac, 24)
})

test('TC08: operator images validate atomically and retain all twelve bits', () => {
  const d = new PDP8E().drive
  assert.equal(d.mounted, false)
  assert.throws(() => d.exportImage(), /Mount/)
  const bytes = new Uint8Array(380292)
  bytes.set([0xbc, 0x0a], bytes.length - 2)
  d.mount(bytes)
  d.seek(42)
  assert.equal(d.readWords(1473)[128], 0xabc)
  assert.throws(() => d.readBlock(1473), /12-bit/)
  assert.throws(() => d.seek(1474), /range/)
  assert.throws(() => d.writeBlock(0, new Uint8Array(128)), /129/)
  d.protected = true
  assert.throws(() => d.writeBlock(0, new Uint8Array(129)), /protected/)
  assert.throws(() => d.mount(bytes.slice(0, -1)), /380,292/)
  bytes[1] = 16
  assert.throws(() => d.mount(bytes), /12 bits/)
  bytes[1] = 0
  assert.deepEqual(d.exportImage(), bytes)
  assert.equal(d.position, 42)
  assert.ok(d.protected)
  d.eject()
  assert.throws(() => d.readBlock(0), /Mount/)
})

const writeTwo = `*0200
        TAD (-2
        DCA I (7754
        TAD (0377
        DCA I (7755
        TAD (0340
        DTLA
        DTSF
        JMP .-1
        DTCA
        DTRB
        HLT
*0400
        1234
        7654
$ 0200`

test('TC08: write data, pad to a full block, rewind and read back through the CPU', () => {
  const {cpu, run} = boot(writeTwo)
  const d = cpu.drive
  d.mount()
  d.writeBlock(0, new Uint8Array(129).fill(42))
  const revision = d.revision
  run()
  assert.equal(cpu.running, false)
  assert.equal(cpu.ac, 1)
  assert.equal(cpu.memory[0o7754], 0)
  assert.equal(cpu.memory[0o7755], 0o401)
  assert.equal(d.revision, revision + 1)
  assert.deepEqual(d.readWords(0), Uint16Array.of(0o1234, 0o7654, ...Array(127).fill(0)))
  const raw = d.exportImage()
  assert.deepEqual([...raw.slice(0, 4)], [0x9c, 2, 0xac, 15])
  d.eject()
  d.mount(raw)
  d.seek(122)
  cpu.load(assemble(d.example.source))
  run()
  assert.equal(cpu.ac, 0o1234)
  assert.equal(cpu.memory[0o401], 0) // only the first word was requested
  assert.equal(d.position, 0)
  cpu.action('reset')
  const block = new Uint8Array(129)
  block.set([77, 67, 48, 49])
  d.writeBlock(0, block)
  d.protected = true
  cpu.load(assemble(d.example.source))
  run()
  assert.equal(cpu.ac, 0o115)
  assert.equal(cpu.running, false)
})

test('TC08: continuous search uses a fixed CA then reads the found block with incrementing CA', () => {
  const {cpu, run} = boot(`TAD (-3; DCA I (7754
    TAD (0040; DCA I (7755
    TAD (0310; DTCA DTXA
    DTSF; JMP .-1
    TAD (-2; DCA I (7754
    TAD (0030; DTXA
    DTSF; JMP .-1
    DTCA; DTRB; HLT`)
  cpu.drive.mount()
  const block = new Uint8Array(129)
  block.set([97, 101])
  cpu.drive.writeBlock(5, block)
  cpu.drive.seek(3)
  run(6)
  assert.equal(cpu.drive.readBlock(20)[0], 0) // operator inspection leaves DMA in flight
  run()
  assert.equal(cpu.ac, 1)
  assert.deepEqual([...cpu.memory.slice(0o40, 0o44)], [5, 97, 101, 0])
  assert.equal(cpu.memory[0o7754], 0)
  assert.equal(cpu.memory[0o7755], 0o42)
  assert.equal(cpu.drive.position, 5)
})

test('TC08: continuous transfer crosses a block and reverse read returns the obverse complement', () => {
  const {cpu, run} = boot(`TAD (-#130; DCA I (7754
    TAD (0377; DCA I (7755
    TAD (0320; DTLA; DTSF; JMP .-1
    DTCA; DTRB; HLT`)
  const d = cpu.drive
  d.mount()
  d.writeBlock(1, new Uint8Array(129).fill(0o42))
  d.writeBlock(0, new Uint8Array(129).fill(0o11))
  run()
  assert.equal(cpu.ac, 1)
  assert.equal(cpu.memory[0o400 + 128], 0o11)
  assert.equal(cpu.memory[0o400 + 129], 0o42)
  assert.equal(cpu.memory[0o400 + 130], 0)
  cpu.load(assemble('TAD (-1; DCA I (7754; TAD (0377; DCA I (7755; TAD (0720; DTLA; DTSF; JMP .-1; DTCA; HLT'))
  run()
  assert.equal(cpu.memory[0o400], 0o5377)
})

test('TC08: write lock, missing reel, wrong unit, unsupported function, field and end zones report errors', () => {
  const {cpu, run} = boot(writeTwo)
  const d = cpu.drive
  run()
  assert.equal(cpu.ac, 0o4400)
  d.mount()
  d.protected = true
  const before = d.revision
  cpu.load(assemble(writeTwo))
  run()
  assert.equal(cpu.ac, 0o4400)
  assert.equal(d.revision, before)
  for (const [command, expected] of [['1200', 0o4400], ['0270', 0o4400], ['0200', 0o5000],
    ['0600', 0o5000], ['0010; DTLB; TAD (0210', 0o4410]] as const) {
    cpu.load(assemble('TAD (' + command + '; DTLA; DTSF; JMP .-1; DTCA; DTRB; HLT'))
    run()
    assert.equal(cpu.ac, expected)
    assert.equal(cpu.running, false)
  }
})

test('TC08: controller interrupt enters at 1, DTCA preserves DONE, DTXA clears flags', () => {
  const {cpu, run} = boot(`*1
    DTCA; DTRB; DCA 40; DTXA; DTRB; HLT
    *200
    TAD (214; DTLA; DTRA; DCA 41; ION; JMP .
    *7755
    42
    $ 0200`)
  cpu.drive.mount()
  cpu.drive.seek(123)
  run()
  assert.equal(cpu.memory[0], 0o205)
  assert.deepEqual([...cpu.memory.slice(0o40, 0o43)], [1, 0o214, 123])
  assert.equal(cpu.ac, 0)
  assert.equal(cpu.registers().IRQ, 0)
  assert.equal(cpu.running, false)
})

test('TC08: unserviced normal-mode flag gives timing error, and CAF cancels pending DMA', () => {
  const {cpu, run} = boot('TAD (0210; DTLA; DTSF; JMP .-1; JMP .')
  cpu.drive.mount()
  cpu.memory[0o7755] = 0o40
  run(180)
  cpu.pc = 0o400
  cpu.memory[0o400] = 0o6772
  cpu.step()
  assert.equal(cpu.ac, 0o4101)
  cpu.load(assemble('TAD (0340; DTLA; CAF; JMP .'))
  const rev = cpu.drive.revision
  run(100)
  assert.equal(cpu.drive.revision, rev)
  assert.equal(cpu.memory[0o7754], 0)
})
