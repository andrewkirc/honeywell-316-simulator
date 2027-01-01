import test from 'node:test'
import assert from 'node:assert/strict'
import { ADM3A } from '../../src/adm'
import type { Computer } from '../../src/computer'
import { createMachine, Imsai } from './index'

function listing(source: string) {
  const m = new Imsai()
  m.load(m.assemble(source))
  return m
}

function demo(id: string) {
  const m = new Imsai()
  m.load(m.assemble(m.programs.find(p => p.id === id)!.source))
  return m
}

function run(m: Computer, budget = 10000) {
  m.action('run')
  while (m.running && budget-- > 0) m.step()
}

test('IMSAI · hand entry, CP-A lamps, next address, reset, step and power retention', () => {
  const m = new Imsai()
  m.action('bit8')
  m.action('examine')
  assert.equal(m.pc, 0x100)
  for (const [index, byte] of [0x3e, 0x5a, 0xd3, 0xff, 0x76].entries()) {
    m.switches = byte
    m.action(index ? 'depositNext' : 'deposit')
    assert.equal(m.panel().address, 0x100 + index)
    assert.equal(m.panel().data, byte)
  }
  m.switches = 0x100
  m.action('examine')
  m.action('next')
  assert.equal(m.panel().data, 0x5a)
  m.action('examine')
  m.action('step')
  assert.equal(m.registers().A, 0x5a)
  assert.equal(m.panel().lights.WAIT, 1)
  m.action('run')
  m.step()
  assert.equal(m.panel().lights.RUN, 1)
  assert.equal(m.panel().lights.PO, 0xa5)
  assert.equal(m.panel().lights.OUT, 1)
  assert.equal(m.panel().address, 0xffff)
  assert.equal(m.deposit(0, 1), false)
  m.action('examine')
  assert.equal(m.pc, 0x104)
  m.step()
  assert.equal(m.running, false)
  assert.equal(m.panel().lights.HLTA, 1)
  m.action('reset')
  assert.equal(m.pc, 0)
  assert.equal(m.panel().lights.PO, 0)
  m.action('power')
  m.action('run')
  assert.equal(m.power, false)
  assert.equal(m.running, false)
  assert.equal(m.input(1), false)
  assert.equal(m.deposit(0, 1), false)
  m.action('power')
  assert.equal(m.memory[0x100], 0x3e)
  m.switches = 0xffff
  m.action('examine')
  assert.equal(m.panel().data, 255)
  assert.equal(m.deposit(0xffff, 1), false)
  m.action('next')
  assert.equal(m.pc, 0)
})

test('IMSAI · FFH reads the left paddles and writes an independent active-low latch', () => {
  const m = listing('IN 0FFH\nOUT 0FFH\nHLT')
  for (let i = 0; i < 256; i++) {
    m.switches = (i << 8) | (i ^ 0xff)
    m.action('reset')
    run(m)
    assert.equal(m.registers().A, i)
    assert.equal(m.panel().lights.PO, i ^ 0xff)
  }
  const s = demo('sense')
  let log = ''
  s.output = b => log += String.fromCharCode(b)
  s.action('bit15')
  s.action('bit8')
  run(s)
  assert.equal(s.panel().lights.PO, 0x81)
  s.action('bit15')
  run(s)
  assert.equal(s.panel().lights.PO, 1)
  assert.equal(log, 'A15          A8\r\n1 0 0 0 0 0 0 1 \r\n0 0 0 0 0 0 0 1 \r\n')
  const c = demo('chase')
  run(c, 17000)
  assert.equal(c.panel().lights.PO, 0x80)
  c.action('bit8')
  run(c, 17000)
  assert.equal(c.panel().lights.PO, 1)
})

test('IMSAI · SIO 2 separates status and data, polls each frame once and clears stale input', () => {
  const m = listing('IN 03H\nIN 03H\nIN 02H\nIN 03H\nIN 05H\nIN 05H\nIN 04H\nIN 05H\nIN 04H\nIN 05H')
  assert.ok(m.input(90))
  const tape = [0, 255, 13]
  m.reader = () => tape.shift()
  for (const expected of [0x87, 0x87, 90, 0x85, 0x87, 0x87, 0, 0x87]) {
    m.step()
    assert.equal(m.cpu.a, expected)
  }
  assert.deepEqual(tape, [13])
  m.clearReader()
  m.step()
  assert.equal(m.cpu.a, 13)
  m.step()
  assert.equal(m.cpu.a, 0x85)
  m.pc = 0
  for (let n = 0; n < 128; n++) assert.ok(m.input(n))
  assert.equal(m.input(128), false)
  m.step()
  assert.equal(m.cpu.a, 0x87)
  m.action('clear')
  m.step()
  assert.equal(m.cpu.a, 0x85)
})

test('IMSAI · software resets the 8251, selects 7 data bits and enables each direction', () => {
  const m = listing(`XRA A
OUT 03H
OUT 03H
OUT 03H
MVI A,40H
OUT 03H
MVI A,4AH
OUT 03H
MVI A,4
OUT 03H
IN 02H
MOV B,A
OUT 02H
MVI A,1
OUT 03H
IN 03H
MOV C,A
MVI A,0C2H
OUT 02H
OUT 04H
HLT`)
  m.input(0xc1)
  m.input(0xc3)
  const screen: number[] = [], tape: number[] = []
  m.output = b => screen.push(b)
  m.punch = b => tape.push(b)
  run(m)
  assert.equal(m.registers().B, 65)
  assert.equal(m.registers().C & 2, 0)
  assert.deepEqual(screen, [66])
  assert.deepEqual(tape, [0xc2])
})

test('IMSAI · all listings and mounted HEX tapes round-trip, invalid images leave RAM alone', () => {
  const m = createMachine()
  for (const p of m.programs) {
    const image = m.assemble(p.source)
    assert.deepEqual(m.decodeTape(m.encodeTape(image)), image, p.name)
    const tape = m.tapes.find(t => t.name === p.name)
    if (tape) assert.deepEqual(m.decodeTape(tape.bytes), image)
  }
  const saved = m.memory.slice()
  const bad = m.tapes[0].bytes.slice()
  bad[9] = bad[9] === 48 ? 49 : 48
  assert.throws(() => m.load(m.decodeTape(bad)), /checksum/i)
  assert.throws(() => m.load({ start: 0, words: new Map([[1, 4], [0x1000, 1]]) }), /4 KB/)
  assert.throws(() => m.assemble('ORG 1000H\nHLT'), /Line 1/)
  assert.deepEqual(m.memory, saved)
})

test('IMSAI · Orbital station draws and moves the probe on the actual ADM-3A, then halts', () => {
  const m = createMachine()
  const screen = new ADM3A()
  m.output = b => screen.write(b)
  assert.equal(m.running, false)
  run(m, 15000)
  assert.match(screen.text, /TRACKING PROBE/)
  assert.equal(screen.text.split('\n')[4].indexOf('[-O-]'), 37)
  run(m, 100000)
  assert.ok(!screen.text.split('\n')[4].includes('[-O-]'))
  run(m, 400000)
  assert.equal(m.running, false)
  assert.equal(m.panel().lights.PO, 0xa5)
  assert.equal(screen.text.match(/\[-O-\]/g)?.length, 1)
  assert.match(screen.text, /ORBIT COMPLETE/)
  assert.ok(!screen.text.includes('TRACKING'))
})

test('IMSAI · Night shift redraws just the lamps, ignores invalid keys and solves all three rounds', () => {
  const m = demo('game')
  const screen = new ADM3A()
  m.output = b => screen.write(b)
  const play = (keys: string) => {
    for (const k of keys) m.input(k.charCodeAt(0))
    run(m)
  }
  play('x91')
  assert.equal(m.panel().lights.PO, 0xcc)
  assert.match(screen.text, /\[######\] +\[######\] +\[      \] +\[      \]/)
  play('4')
  assert.match(screen.text, /ROUND 2/)
  play('234')
  assert.match(screen.text, /ROUND 3/)
  play('23')
  assert.match(screen.text, /YOU WIN!/)
  assert.equal(m.running, false)
  assert.equal(m.panel().lights.PO, 255)
})

test('IMSAI · Field notes punches an exact line and Readback halts at the end marker', () => {
  const m = demo('echo')
  const tape: number[] = []
  let output = ''
  m.output = b => output += String.fromCharCode(b)
  m.punch = b => tape.push(b)
  for (const key of 'RINGS\r') m.input(key.charCodeAt(0))
  run(m)
  assert.equal(output, 'RINGS\r\n')
  assert.deepEqual(tape, [82, 73, 78, 71, 83, 13, 10, 4])
  const r = demo('reader')
  r.reader = () => tape.shift()
  r.output = b => output += String.fromCharCode(b)
  run(r)
  assert.equal(output, 'RINGS\r\nRINGS\r\n')
  assert.equal(r.running, false)
  tape.push(...r.tapes[2].bytes)
  run(r)
  assert.match(output, /END OF WATCH\r\n$/)
  assert.equal(r.running, false)
})

test('IMSAI · Pascal in lights plots 16 centered rows of odd binomial coefficients', () => {
  const m = demo('triangle')
  let output = ''
  m.output = b => output += String.fromCharCode(b)
  run(m, 20000)
  const rows = output.trimEnd().split('\r\n')
  assert.equal(rows.length, 16)
  assert.equal(rows[0].trim(), '***')
  assert.equal(rows[8].trim(), '***' + ' '.repeat(29) + '***')
  assert.equal(rows[15].trim(), '*** '.repeat(16).trim())
  assert.equal(m.running, false)
})
