import test from 'node:test'
import assert from 'node:assert/strict'
import { Altair, createMachine } from './index'
import { Intel8080 } from './cpu'
import { assemble } from './assembler'
import { disassemble, opcodes } from './opcodes'
import { decodeTape, encodeTape } from './tapes'

function machine(source: string) {
  const m = new Altair()
  m.load(assemble(source))
  return m
}

function run(m: Altair, budget = 5000) {
  let printed = ''
  m.output = b => printed += String.fromCharCode(b)
  m.action('run')
  while (m.running && budget-- > 0) m.step()
  return printed
}

function demo(id: string) {
  const m = new Altair()
  m.load(assemble(m.programs.find(p => p.id === id)!.source))
  return m
}

test('8080 · all 244 documented encodings reassemble and all 256 bytes execute', () => {
  assert.equal(opcodes.filter(Boolean).length, 244)
  const memory = new Uint8Array(65536)
  for (let n = 0; n < 256; n++) {
    memory.set([n, 0xef, 0xcd])
    const line = disassemble(memory, 0)
    const encoded = [...assemble(line).words.values()]
    assert.deepEqual(encoded, [...memory.slice(0, opcodes[n]?.size ?? 1)], line)
    const cpu = new Intel8080(memory)
    cpu.step()
    assert.ok(cpu.cycles >= 4 && cpu.cycles <= 18, line)
    assert.equal(cpu.f & 0x2a, 2, line)
  }
})

test('8080 · full byte arithmetic, borrow, parity, comparison and logical flags', () => {
  const memory = new Uint8Array(2)
  const cpu = new Intel8080(memory)
  const szp = Array.from({ length: 256 }, (_, n) => 2 | (n & 128) | (n ? 0 : 64) |
    (n.toString(2).split('1').length % 2 ? 4 : 0))
  for (let op = 0; op < 8; op++) {
    memory[0] = 0xc6 + op * 8
    for (let a = 0; a < 256; a++) for (let b = 0; b < 256; b++) {
      memory[1] = b
      cpu.pc = 0
      cpu.a = a
      cpu.f = 0xd7
      cpu.step()
      const c = +(op === 1 || op === 3)
      let n: number, ac = false, cy = false
      if (op < 2) {
        n = a + b + c
        ac = (a & 15) + (b & 15) + c > 15
        cy = n > 255
      } else if (op < 4 || op === 7) {
        n = a - b - c
        ac = (a & 15) >= (b & 15) + c
        cy = n < 0
      } else {
        n = op === 4 ? a & b : op === 5 ? a ^ b : a | b
        ac = op === 4 && !!((a | b) & 8)
      }
      assert.equal(cpu.a, op === 7 ? a : n & 255)
      assert.equal(cpu.f, szp[n & 255] | (+ac << 4) | +cy)
    }
  }
})

test('8080 · every valid two-digit packed BCD sum including decimal carry', () => {
  const memory = Uint8Array.of(0xc6, 0, 0x27)
  const cpu = new Intel8080(memory)
  const bcd = (n: number) => (Math.floor(n / 10) << 4) | (n % 10)
  for (let a = 0; a < 100; a++) for (let b = 0; b < 100; b++) {
    cpu.pc = 0
    cpu.a = bcd(a)
    memory[1] = bcd(b)
    cpu.step()
    cpu.step()
    assert.equal(cpu.a, bcd((a + b) % 100))
    assert.equal(cpu.f & 1, +(a + b >= 100))
  }
})

test('8080 · each conditional jump, call and return both taken and skipped', () => {
  for (const [i, flag] of [64, 64, 1, 1, 4, 4, 128, 128].entries()) {
    for (const set of [false, true]) for (const instruction of [0xc0, 0xc2, 0xc4]) {
      const mem = new Uint8Array(512)
      mem.set([instruction + 8 * i, 0xab, 1])
      mem.set([0xab, 1], 0x100)
      const cpu = new Intel8080(mem)
      cpu.f = 2 | (set ? flag : 0)
      cpu.sp = 0x100
      cpu.step()
      const taken = set === !!(i & 1)
      assert.equal(cpu.pc, taken ? 0x1ab : instruction === 0xc0 ? 1 : 3)
      const saved = instruction === 0xc4, ret = instruction === 0xc0
      assert.equal(cpu.sp, !taken ? 0x100 : saved ? 0xfe : ret ? 0x102 : 0x100)
      assert.equal(cpu.cycles, ret ? taken ? 11 : 5 : saved ? taken ? 17 : 11 : 10)
      if (taken && saved) assert.deepEqual([...mem.slice(0xfe, 0x100)], [3, 0])
    }
  }
})

test('8080 · call/return, register pairs, direct/indirect memory and exchanges', () => {
  const m = machine(`LXI SP,1000H
LXI H,1234H
PUSH H
LXI H,2201H
XTHL
SHLD 200H
POP D
XCHG
DAD D
MOV B,H
MOV C,L
LHLD 200H
LXI D,202H
MVI A,88H
STAX D
INX D
MVI A,66H
STAX D
DCX D
LDAX D
CALL MORE
HLT
MORE: INR A
RET`)
  run(m)
  assert.equal(m.running, false)
  assert.equal(m.cpu.sp, 0x1000)
  assert.equal(m.cpu.hl, 0x1234)
  assert.equal(m.cpu.a, 0x89)
  assert.deepEqual([...m.cpu.r.slice(0, 4)], [0x34, 0x35, 2, 2])
  assert.deepEqual([...m.memory.slice(0x200, 0x204)], [0x34, 0x12, 0x88, 0x66])
})

test('8080 · wraparound, PSW reserved bits, rotations and preserved carry', () => {
  const mem = new Uint8Array(65536)
  const c = new Intel8080(mem)
  c.pc = 0xffff
  mem[0xffff] = 0x3e
  mem.set([0x81, 0x07, 0x17, 0x1f, 0x0f, 0x04, 0x05, 0xf1, 0xf5])
  c.step()
  assert.equal(c.pc, 1)
  for (const [a, carry] of [[3, 1], [7, 0], [3, 1], [0x81, 1]]) {
    c.step()
    assert.equal(c.a, a)
    assert.equal(c.f & 1, carry)
  }
  c.r[0] = 15
  c.step()
  assert.equal(c.f & 17, 17)
  c.step()
  assert.equal(c.f & 17, 1)
  c.sp = 0xffff
  mem[0xffff] = 0xff
  c.step()
  assert.equal(c.sp, 1)
  assert.equal(c.f, 0xd7)
  c.step()
  assert.equal(c.sp, 0xffff)
  assert.equal(mem[0xffff], 0xd7)
  assert.equal(mem[0], 0x81)
})

test('8080 · EI allows the next instruction before serial RST 7, DI cancels EI', () => {
  const m = machine(`LXI SP,1000H
MVI A,95H
OUT 10H
EI
INR B
HLT
ORG 38H
IN 11H
RET`)
  m.input(65)
  for (let i = 0; i < 5; i++) m.step()
  assert.equal(m.registers().B, 1)
  assert.equal(m.pc, 9)
  m.step()
  assert.equal(m.pc, 0x38)
  assert.equal(m.panel().lights.INT, 1)
  assert.equal(m.cpu.sp, 0xffe)
  run(m)
  assert.equal(m.cpu.a, 65)
  assert.equal(m.cpu.sp, 0x1000)
  assert.equal(m.cpu.halted, true)
  const c = new Intel8080(Uint8Array.of(0xfb, 0xf3, 0x76))
  for (let i = 0; i < 3; i++) c.step(7)
  assert.ok(c.halted && !c.interrupts)
})

test('Altair assembler · literals, expressions, forward references and little-endian data', () => {
  const image = assemble(`base EQU 100H
org base
TABLE: dw goal, 1234h
DB 'x;y,z',101B,10Q,0xAA,-1
DS 2
goal: lxi h,table+2
mvi a, ('a' - 1) | (1 << 2)
jmp $
END goal`)
  assert.equal(image.start, 0x10f)
  assert.deepEqual([...image.words.values()], [
    0x0f, 1, 0x34, 0x12, 120, 59, 121, 44, 122, 5, 8, 170, 255, 0, 0,
    0x21, 2, 1, 0x3e, 100, 0xc3, 0x14, 1,
  ])
})

test('Altair assembler · malformed or oversized listings include a source line', () => {
  for (const text of ['ADD Q', 'MOV M,M', 'MVI A,256', 'JMP 65536', 'RST 8', 'DB -129', 'ORG 1000H',
    'LXI H,MISSING', 'DB 1/0', 'DW 4+', 'DB "unterminated', 'MVI A,,1', 'NOP 3', 'DW 0FFG',
    'DS 4097', 'NOP\nORG 0\nDB 0', 'X: NOP\nX: HLT', 'ORG 0FFFH\nLXI SP,1000H', 'ORG 0\nEND']) {
    assert.throws(() => assemble(text), /Line \d+/, text)
  }
})

test('Altair · panel hand entry, protect, single step and reset preserving RAM', () => {
  const m = new Altair()
  m.action('bit8')
  m.action('examine')
  assert.equal(m.pc, 0x100)
  m.switches = 0x3e
  m.action('deposit')
  m.switches = 0xa5
  m.action('depositNext')
  m.switches = 0x76
  m.action('depositNext')
  assert.equal(m.pc, 0x102)
  m.action('protect')
  assert.equal(m.panel().lights.PROT, 1)
  m.switches = 0xff
  m.action('deposit')
  assert.equal(m.deposit(0x102, 0x00), false)
  assert.equal(m.panel().data, 0x76)
  m.switches = 0x100
  m.action('examine')
  m.action('next')
  assert.equal(m.panel().data, 0xa5)
  m.action('examine')
  m.action('step')
  assert.equal(m.cpu.a, 0xa5)
  assert.equal(m.running, false)
  run(m)
  assert.equal(m.panel().lights.HLTA, 1)
  m.action('reset')
  assert.equal(m.pc, 0)
  assert.equal(m.panel().lights.HLTA, 0)
  assert.equal(m.memory[0x100], 0x3e)
  m.action('unprotect')
  assert.equal(m.deposit(0x100, 0), true)
  m.switches = 0xffff
  m.action('examine')
  assert.equal(m.panel().data, 255)
  assert.equal(m.deposit(0xffff, 123), false)
  m.action('next')
  assert.equal(m.pc, 0)
  m.action('power')
  m.action('run')
  assert.equal(m.running, false)
  assert.equal(m.input(65), false)
  m.action('power')
  assert.equal(m.memory[0x102], 0x76)
})

test('Altair · protect also inhibits CPU writes, floating bus reads FFH', () => {
  const m = machine('MVI A,42\nSTA 80H\nLDA 1000H\nHLT')
  m.action('protect')
  run(m)
  assert.equal(m.memory[0x80], 0)
  assert.equal(m.cpu.a, 255)
  m.action('unprotect')
  m.action('reset')
  run(m)
  assert.equal(m.memory[0x80], 42)
})

test('Altair · serial polling, type-ahead, clear and non-destructive tape status reads', () => {
  const m = machine('IN 10H\nIN 10H\nIN 11H\nIN 10H\nIN 12H\nIN 12H\nIN 13H\nIN 12H')
  m.step()
  assert.equal(m.cpu.a, 2)
  for (let i = 0; i < 128; i++) assert.ok(m.input(i + 1))
  assert.equal(m.input(0), false)
  m.step()
  assert.equal(m.cpu.a, 3)
  m.step()
  assert.equal(m.cpu.a, 1)
  m.action('clear')
  m.step()
  assert.equal(m.cpu.a, 2)
  const bytes = [0xa5]
  m.reader = () => bytes.shift()
  for (const expected of [3, 3, 0xa5, 2]) {
    m.step()
    assert.equal(m.cpu.a, expected)
  }
})

test('Altair · all listings round-trip through actual Intel HEX bytes', () => {
  const m = createMachine()
  for (const p of m.programs) {
    const image = m.assemble(p.source)
    assert.deepEqual(m.decodeTape(m.encodeTape(image)), image, p.name)
  }
  const sparse = assemble('ORG 400H\nENTRY: HLT\nORG 1\nDB 1\nEND ENTRY')
  assert.deepEqual(decodeTape(encodeTape(sparse)), sparse)
  const known = new TextEncoder().encode(':030000003E417608\r\n:00000001FF\r\n')
  assert.deepEqual(decodeTape(known), assemble("MVI A,'A'\nHLT"))
  assert.deepEqual(encodeTape(assemble("MVI A,'A'\nHLT")), known)
})

test('Altair · tape checksums, truncation, malformed records and memory range checks', () => {
  const m = demo('hello')
  const before = m.memory.slice()
  const good = ':010000007689\n'
  const eof = ':00000001FF\n'
  for (const bad of [good, eof, good + eof + good, good + good + eof, ':010000007688\n' + eof,
    ':011000007679\n' + eof, ':020000007689\n' + eof, 'hello', ':GG1122']) {
    assert.throws(() => m.load(decodeTape(new TextEncoder().encode(bad))))
  }
  assert.throws(() => m.load({ words: new Map([[0, 0], [4096, 1]]), start: 0 }))
  assert.deepEqual(m.memory, before)
})

test('Altair · startup message, lamp pattern and two Dock 9 outcomes', () => {
  const hello = demo('hello')
  assert.equal(run(hello), 'ALTAIR 8800\r\n8080 READY\r\n')
  assert.equal(hello.panel().data, 0x55)
  assert.equal(hello.running, false)
  const game = demo('game')
  for (const key of 'x1\r22') game.input(key.charCodeAt(0))
  assert.match(run(game), /TRY AGAIN[\s\S]*YOU WIN/)
  assert.equal(game.running, false)
  const other = demo('game')
  for (const key of '211') other.input(key.charCodeAt(0))
  assert.match(run(other), /ALTAIR WINS/)
})

test('Altair · moving lights, switch input and BCD program', () => {
  const m = demo('lights')
  run(m, 100)
  assert.equal(m.panel().data, 0x80)
  run(m, 13400)
  assert.equal(m.memory[0x100], 0x40)
  const s = demo('sense')
  assert.equal(run(s, 500), '00\r\n')
  s.action('bit15')
  s.action('bit8')
  assert.equal(run(s, 500), '81\r\n')
  const d = demo('add')
  run(d)
  assert.equal(d.memory[0x80], 0x75)
})

test('Altair · type a line, punch the device stream, read it back and halt on EOT', () => {
  const m = demo('echo')
  const bytes: number[] = []
  m.punch = b => bytes.push(b)
  for (const ch of 'DOCK\r') m.input(ch.charCodeAt(0))
  assert.equal(run(m), 'DOCK\r\n')
  assert.deepEqual(bytes, [68, 79, 67, 75, 13, 10, 4])
  const reader = demo('reader')
  reader.reader = () => bytes.shift()
  assert.equal(run(reader), 'DOCK\r\n')
  assert.equal(reader.running, false)
  reader.action('reset')
  bytes.push(...reader.tapes[2].bytes)
  assert.match(run(reader), /HARBOR REPORT/)
  assert.equal(reader.running, false)
})

test('88-DCDD · disk geometry, checked replacement, protection and independent snapshots', () => {
  const { drive } = new Altair()
  assert.equal(drive.mounted, false)
  assert.throws(() => drive.readBlock(0))
  assert.throws(() => drive.exportImage())
  const image = new Uint8Array(337568)
  image[0] = 0x4d
  drive.mount(image)
  image.fill(0)
  assert.equal(drive.readBlock(0)[0], 0x4d)
  const last = drive.capacity - 1
  drive.seek(last)
  drive.writeBlock(last, new Uint8Array(137).fill(0xab))
  const snap = drive.exportImage()
  assert.equal(snap.length, 77 * 32 * 137)
  assert.equal(snap.at(-1), 0xab)
  snap.fill(0)
  drive.readBlock(last).fill(0)
  drive.protected = true
  const revision = drive.revision
  assert.throws(() => drive.mount(new Uint8Array(337569)))
  assert.throws(() => drive.writeBlock(last, new Uint8Array(137)))
  assert.ok(drive.protected)
  assert.equal(drive.position, last)
  assert.equal(drive.revision, revision)
  assert.equal(drive.readBlock(last)[0], 0xab)
  drive.protected = false
  assert.throws(() => drive.writeBlock(last, new Uint8Array(138)))
  for (const n of [NaN, 1.5, -1, last + 1]) {
    assert.throws(() => drive.seek(n))
    assert.throws(() => drive.readBlock(n))
    assert.throws(() => drive.writeBlock(n, new Uint8Array(137)))
  }
  drive.eject()
  assert.ok(!drive.mounted && drive.revision > revision)
  assert.throws(() => drive.seek(0))
  drive.mount()
  assert.deepEqual(drive.exportImage(), new Uint8Array(337568))
})

test('88-DCDD · the drive example homes from the innermost track and reads byte zero', () => {
  const m = new Altair()
  const disk = new Uint8Array(337568)
  disk[0] = 0x4d
  m.drive.mount(disk)
  m.drive.seek(m.drive.capacity - 1)
  m.drive.protected = true
  const revision = m.drive.revision
  m.load(assemble(m.drive.example.source))
  assert.equal(run(m), 'M')
  assert.equal(m.cpu.a, 0x4d)
  assert.ok(!m.running && m.drive.protected)
  assert.equal(m.drive.position, 0)
  assert.equal(m.drive.revision, revision)
  m.drive.eject()
  m.action('reset')
  assert.equal(run(m), '')
  assert.equal(m.running, false)
})

test('88-DCDD · select, step, load, unload, sector gap and active-low status', () => {
  const m = machine(`MVI A,1
OUT 08H
IN 08H
XRA A
OUT 08H
IN 08H
IN 09H
MVI A,5
OUT 09H
IN 08H
IN 09H
IN 09H
IN 09H
MVI A,8
OUT 09H
IN 08H
IN 0AH
MVI A,80H
OUT 08H
IN 08H
HLT`)
  m.drive.mount()
  const values = []
  m.action('run')
  for (let i = 0; i < 32 && m.running; i++) {
    const input = m.memory[m.pc] === 0xdb
    m.step()
    if (input) values.push(m.cpu.a)
  }
  assert.deepEqual(values, [255, 0xa5, 255, 0x61, 0, 1, 2, 0xe5, 255, 255])
  assert.equal(m.drive.position, 33)
})

test('88-DCDD · 8080 writes a sector, skips padding, then reads it from a remounted image', () => {
  const setup = `XRA A
OUT 08H
MVI A,5
OUT 09H
WAIT: IN 09H
ANI 3FH
CPI 62
JNZ WAIT`
  const m = machine(setup + `
MVI A,80H
OUT 09H
MVI B,137
WRITE: IN 08H
ANI 1
JNZ WRITE
MOV A,B
OUT 0AH
DCR B
JNZ WRITE
XRA A
OUT 0AH
HLT`)
  m.drive.mount()
  const revision = m.drive.revision
  run(m)
  assert.equal(m.running, false)
  assert.ok(m.drive.revision > revision)
  const expected = Uint8Array.from({ length: 137 }, (_, i) => 137 - i)
  assert.deepEqual(m.drive.readBlock(63), expected)
  const image = m.drive.exportImage()
  assert.ok(image.slice(0, 63 * 137).every(n => n === 0))
  assert.ok(image.slice(64 * 137).every(n => n === 0))
  m.drive.mount(image)
  m.load(assemble(setup + `
LXI H,200H
MVI B,137
READ: IN 08H
ANI 80H
JNZ READ
IN 0AH
MOV M,A
INX H
DCR B
JNZ READ
IN 08H
HLT`))
  run(m)
  assert.equal(m.running, false)
  assert.deepEqual(m.memory.slice(0x200, 0x200 + 137), expected)
  assert.equal(m.cpu.a & 128, 128)
})

test('88-DCDD · protection and reset prevent stray CPU writes', () => {
  const m = machine(`XRA A
OUT 08H
MVI A,84H
OUT 09H
IN 08H
MVI A,42
OUT 0AH
HLT`)
  m.drive.mount()
  m.drive.protected = true
  const revision = m.drive.revision
  run(m)
  assert.equal(m.drive.revision, revision)
  m.drive.protected = false
  m.action('reset')
  for (let n = 0; n < 5; n++) m.step()
  assert.equal(m.cpu.a & 1, 0)
  const next = m.pc
  m.action('reset')
  m.pc = next
  run(m)
  assert.equal(m.drive.readBlock(0)[0], 0)
  assert.equal(m.drive.revision, revision)
})

test('88-DCDD · a sector interrupt wakes a polling 8080 via RST 7', () => {
  const m = machine(`LXI SP,1000H
XRA A
OUT 08H
MVI A,14H
OUT 09H
EI
JMP $
ORG 38H
IN 09H
HLT`)
  m.drive.mount()
  run(m)
  assert.ok(!m.running)
  assert.equal(m.cpu.sp, 0xffe)
  assert.equal(m.cpu.a, 2)
})

test('Altair · EI then HLT waits with HLTA lit until a serial key interrupts', () => {
  const m = machine(`LXI SP,1000H
MVI A,80H
OUT 10H
EI
HLT
JMP 0
ORG 38H
IN 11H
OUT 11H
HLT`)
  let printed = ''
  m.output = b => printed += String.fromCharCode(b)
  m.action('run')
  for (let i = 0; i < 100; i++) m.step()
  assert.ok(m.running && m.waiting)
  assert.equal(m.pc, 9)
  assert.equal(m.panel().lights.HLTA, 1)
  // Stop and Run keep waiting.
  m.action('stop')
  m.action('run')
  m.step()
  assert.equal(m.pc, 9)
  m.input(65)
  for (let i = 0; i < 5; i++) m.step()
  assert.equal(printed, 'A')
  assert.ok(!m.running)
})

test('Altair · Set PC ends the wait after EI and HLT', () => {
  const m = new Altair()
  m.load(m.assemble(' EI\n HLT\n ORG 10H\n MVI A,7\n STA 40H\n DI\n HLT'))
  m.action('run')
  for (let i = 0; i < 5; i++) m.step()
  assert.ok(m.waiting)
  m.action('stop')
  m.pc = 0x10
  m.action('run')
  for (let i = 0; i < 5; i++) m.step()
  assert.equal(m.memory[0x40], 7)
})

test('Altair · a waiting processor still turns the disk for its sector interrupt', () => {
  const m = machine(`LXI SP,1000H
XRA A
OUT 08H
MVI A,14H
OUT 09H
EI
HLT
ORG 38H
MVI A,7
HLT`)
  m.drive.mount()
  run(m, 20000)
  assert.ok(!m.running)
  assert.equal(m.cpu.a, 7)
})

test('Altair · RESET leaves a running program running from 0000 and a stopped one stopped', () => {
  const m = demo('lights')
  m.action('run')
  for (let i = 0; i < 20; i++) m.step()
  m.action('reset')
  assert.ok(m.running)
  assert.equal(m.pc, 0)
  m.action('stop')
  m.action('reset')
  assert.ok(!m.running)
  assert.equal(m.panel().address, 0)
  assert.equal(m.panel().lights.M1, 1)
})
