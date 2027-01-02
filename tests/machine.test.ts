import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Machine, library } from '../src/machine'
import { menuPrintout } from '../src/paper'
import { menus } from '../machines/h316/programs/lessons'

// Use the action names emitted by the model's rocker, selector and toggle meshes.
function press(machine: Machine, ...keys: string[]) {
  for (const key of keys) machine.action(key)
}

function keyIn(machine: Machine, register: number, value: number) {
  press(machine, 'reg' + register, 'clear')
  for (let i = 0; i < 16; i++) {
    if (value & (0x8000 >>> i)) machine.action('bit' + i)
  }
  assert.equal(machine.panel.word, value)
}

function finish(machine: Machine) {
  machine.tick(512)
  assert.equal(machine.cpu.error, null)
  assert.equal(machine.running, false)
  assert.equal(machine.phase, 'halted')
  assert.equal(machine.cpu.halted, true)
}

function printed(machine: Machine) {
  machine.paper.advance(Infinity)
  return machine.paper.text
}

test('breakpoints stop before execution and resume or step through the stopped instruction once', () => {
  const m = new Machine()
  m.load('custom', 'ORG 100\nJMP 100')
  m.breakpoints.add(0o100)
  m.tracing = true
  m.run()
  m.tick(100)
  assert.ok(m.atBreakpoint)
  assert.equal(m.cpu.steps, 0)
  assert.deepEqual(m.trace, [])
  press(m, 'start')
  m.tick(100)
  assert.ok(m.atBreakpoint)
  assert.equal(m.cpu.steps, 1)
  assert.deepEqual(m.trace, ['0100  JMP 0100'])
  m.step()
  assert.equal(m.cpu.steps, 2)
  assert.equal(m.atBreakpoint, false)
  m.run()
  m.tick(100)
  assert.equal(m.cpu.steps, 2)
  assert.ok(m.atBreakpoint)
  m.reset()
  assert.equal(m.atBreakpoint, false)
  assert.deepEqual(m.trace, [])
  assert.ok(m.breakpoints.has(0o100))
  m.load('custom', 'ORG 100\nJMP 101\nJMP 100')
  assert.equal(m.breakpoints.size, 0)
  m.run()
  m.tick(51)
  assert.equal(m.trace.length, 24)
  assert.deepEqual(m.trace.slice(0, 2), ['0100  JMP 0101', '0101  JMP 0100'])
  m.tracing = false
  m.tick(1)
  assert.equal(m.trace[0], '0100  JMP 0101')
})

test('the live panel and guided controls share a processor, registers and switches', () => {
  const m = new Machine()
  const cpu = m.cpu
  assert.equal(m.program, 'chase')
  assert.equal(m.source, library.chase.source)
  assert.equal(m.phase, 'ready')
  assert.equal(m.panel.word, cpu.memory[m.image.labels.LIGHTS])
  assert.equal(cpu.pc, m.image.entry)

  press(m, 'clear', 'bit0', 'bit15', 'sense0', 'sense3')
  assert.equal(cpu.a, 0x8001)
  assert.equal(m.panel.senses, 9)
  press(m, 'reg1', 'bit1', 'bit14')
  assert.equal(cpu.b, 0x4002)
  assert.equal(m.panel.word, cpu.b)
  press(m, 'reg2', 'clear', 'bit0')
  assert.equal(m.panel.word, cpu.op)
  assert.equal(m.panel.word, 0x8800)
  press(m, 'reg3', 'clear', 'bit0', 'bit3', 'bit4', 'bit15')
  assert.equal(cpu.pc, 0x801, 'P/Y uses the 12 installed address bits')
  press(m, 'reg0')
  assert.equal(m.panel.word, 0x8001)

  m.load('fibonacci')
  assert.equal(m.cpu, cpu, 'the UI retains a reference to the same CPU')
  assert.equal(m.panel.senses, 0)
  assert.equal(cpu.b, 0)
  assert.equal(m.panel.running, false)
  assert.equal(m.buffer, cpu.memory[m.image.entry])
})

test('MA store and P+1 can enter a complete program through the 3D keys, fetch it and run it', () => {
  const m = new Machine()
  m.load('custom', 'ORG 100\nHLT')
  press(m, 'mode', 'mode', 'store')
  assert.equal(m.panel.mode, 2)
  assert.equal(m.panel.store, true)
  keyIn(m, 3, 0o100)

  // LDA 0104, ADD 0105, HLT, JMP 0100, DEC 30, DEC 12.
  const words = [0o004104, 0o014105, 0, 0o002100, 30, 12]
  for (const [index, word] of words.entries()) {
    if (index === 1) press(m, 'increment')
    keyIn(m, 4, word)
    assert.equal(m.cpu.memory[0o100 + index], 0, 'the keys change only M until START')
    press(m, 'start')
    assert.equal(m.cpu.pc, 0o100 + index)
    assert.equal(m.cpu.memory[m.cpu.pc], word)
    assert.equal(m.panel.register, 4)
    assert.equal(m.cpu.steps, 0)
  }
  assert.deepEqual([...m.cpu.memory.slice(0o100, 0o106)], words)

  press(m, 'fetch', 'increment')
  assert.equal(m.panel.store, false)
  assert.equal(m.panel.increment, false)
  keyIn(m, 3, 0o100)
  press(m, 'reg4', 'clear', 'start')
  assert.equal(m.panel.word, words[0])
  press(m, 'increment', 'start')
  assert.equal(m.panel.word, words[1])
  assert.equal(m.cpu.pc, 0o101)
  press(m, 'increment')
  keyIn(m, 3, 0o100)
  press(m, 'reg0', 'mode', 'start')
  assert.equal(m.panel.running, true)
  finish(m)
  assert.equal(m.panel.word, 42)
  assert.equal(m.cpu.steps, 3, 'a large tick stops at the first HLT')
  assert.equal(m.cpu.pc, 0o103)
  assert.equal(m.buffer, words[3])
  press(m, 'start')
  finish(m)
  assert.equal(m.cpu.steps, 7)
})

test('P+1 wraps at the end of core. MA edits X and the protected loader area', () => {
  const m = new Machine()
  press(m, 'store', 'increment')
  keyIn(m, 3, 0o7777)
  keyIn(m, 4, 0xabcd)
  press(m, 'start')
  assert.equal(m.cpu.pc, 0)
  assert.equal(m.cpu.x, 0xabcd)
  keyIn(m, 4, 0o123456)
  press(m, 'start')
  assert.equal(m.cpu.pc, 1)
  assert.equal(m.cpu.memory[1], 0o123456)
  press(m, 'sense2', 'master')
  assert.equal(m.cpu.pc, 0)
  assert.equal(m.cpu.x, 0xabcd)
  assert.equal(m.cpu.memory[1], 0o123456)
  assert.equal(m.panel.mode, 2)
  assert.equal(m.panel.senses, 4)
  assert.equal(m.cpu.a, 0)
  assert.equal(m.buffer, m.cpu.x)
  m.reset()
  assert.equal(m.cpu.memory[1], 0)
  assert.equal(m.cpu.x, 0)
  assert.equal(m.panel.mode, 0)
  assert.equal(m.panel.increment, false)
  assert.equal(m.panel.store, false)
})

test('RUN permits live sense changes and register inspection, blocks writes and pauses on START', () => {
  const m = new Machine()
  const seed = m.cpu.a
  press(m, 'start')
  m.tick(5)
  assert.equal(m.panel.word, ((seed << 1) | (seed >>> 15)) & 0xffff)
  const oldA = m.cpu.a
  press(m, 'clear', 'bit1', 'master', 'store')
  m.deposit(0, 99)
  assert.equal(m.cpu.x, 0)
  assert.equal(m.cpu.a, oldA)
  assert.equal(m.cpu.steps, 5)
  assert.equal(m.paper.pending, 0, 'the light chaser has no printed output')
  assert.equal(m.mode, 0)
  press(m, 'sense0', 'reg3')
  m.tick(4)
  assert.equal(m.panel.word, m.cpu.pc)
  assert.equal(m.cpu.a, seed)
  press(m, 'start')
  assert.equal(m.phase, 'paused')
  m.tick(100)
  assert.equal(m.cpu.steps, 9)

  m.run()
  press(m, 'mode')
  assert.equal(m.running, false)
  assert.equal(m.panel.mode, 1)
  press(m, 'start', 'reg4')
  assert.equal(m.cpu.steps, 10)
  assert.equal(m.panel.word, m.cpu.memory[m.cpu.pc])
  m.tick(100)
  assert.equal(m.cpu.steps, 10)
})

test('power off pauses execution and blocks operations until power is restored', () => {
  const m = new Machine()
  m.load('kitchen')
  m.inputWord(3)
  m.run()
  m.tick(2)
  press(m, 'power')
  assert.equal(m.panel.power, false)
  assert.equal(m.running, false)
  const state = m.panel
  const pc = m.cpu.pc
  press(m, 'start', 'reg3', 'sense1', 'mode', 'store', 'master', 'clear', 'bit0')
  m.inputWord(4)
  m.deposit(m.image.labels.INPUT, 5)
  m.step()
  m.run()
  m.tick(100)
  assert.deepEqual(m.panel, state)
  assert.equal(m.cpu.pc, pc)
  assert.equal(m.cpu.steps, 2)
  assert.equal(m.input, 3)
  press(m, 'power')
  assert.equal(m.running, false)
  m.run()
  finish(m)
  assert.equal(m.menu?.id, 3)
})

test('Fibonacci halts once per term, keeps the seven latest values and resets with the image', () => {
  const m = new Machine()
  m.load('fibonacci')
  m.step()
  assert.equal(m.mode, 1)
  assert.equal(m.terms.length, 0)
  press(m, 'start')
  assert.deepEqual(m.terms, [1])
  for (const term of [1, 2, 3, 5, 8, 13, 21, 34]) {
    m.run()
    finish(m)
    assert.equal(m.cpu.a, term)
  }
  assert.deepEqual(m.terms, [2, 3, 5, 8, 13, 21, 34])
  assert.equal(printed(m), [1, 1, 2, 3, 5, 8, 13, 21, 34].map((n) => 'FIBONACCI    ' + n + '\n').join(''))
  assert.equal(m.cpu.output, '')
  m.reset()
  assert.deepEqual(m.terms, [])
  assert.equal(m.cpu.steps, 0)
  m.run()
  finish(m)
  assert.deepEqual(m.terms, [1])
})

test('the guessing game locks a submitted input, records actual HLT results and ends on a win', () => {
  const m = new Machine()
  m.load('game')
  const { TARGET, INPUT } = m.image.labels
  assert.ok(m.cpu.memory[TARGET] >= 1 && m.cpu.memory[TARGET] <= 63)
  m.deposit(TARGET, 42)
  m.inputWord(31)
  assert.equal(m.cpu.memory[INPUT], 31)
  assert.equal(m.panel.word, 31)
  m.step()
  assert.equal(m.submitted, 31)
  m.inputWord(42)
  assert.equal(m.deposit(INPUT, 42), false)
  assert.equal(m.input, 31)
  assert.equal(m.attempts.length, 0)
  m.run()
  finish(m)
  assert.equal(m.submitted, undefined)
  assert.deepEqual(m.attempts, [{ value: 31, result: 1 }])

  // After a halt, the first data key starts a new guess from zero.
  press(m, 'bit10', 'bit11')
  assert.equal(m.input, 48)
  press(m, 'start')
  finish(m)
  assert.equal(m.attempts.at(-1)?.result, 2)
  m.inputWord(42)
  m.run()
  finish(m)
  assert.equal(m.won, true)
  assert.equal(m.panel.word, 3)
  assert.equal(m.attempts.length, 3)
  assert.equal(printed(m), 'GUESS 31    TRY HIGHER\nGUESS 48    TRY LOWER\nGUESS 42    CORRECT\n')
  const steps = m.cpu.steps
  m.inputWord(15)
  m.run()
  m.tick(40)
  m.step()
  assert.equal(m.cpu.steps, steps)
  assert.equal(m.input, 42)
  m.reset()
  assert.equal(m.won, false)
  assert.equal(m.attempts.length, 0)
  assert.ok(m.cpu.memory[TARGET] >= 1 && m.cpu.memory[TARGET] <= 63)
})

test('Kitchen Computer maps the returned lamp word to the cookbook, including live edits to the table', () => {
  const m = new Machine()
  m.load('kitchen')
  const { BOOK, INPUT } = m.image.labels
  assert.equal(m.input, 1)
  assert.equal(m.menu, undefined)
  m.inputWord(8)
  press(m, 'reg3', 'start')
  finish(m)
  assert.equal(m.menu, menus[7])
  assert.equal(m.panel.register, 0)
  assert.equal(m.panel.word, menus[7].code)
  m.deposit(BOOK + 3, menus[4].code)
  keyIn(m, 0, 3)
  assert.equal(m.menu, undefined)
  assert.equal(m.cpu.memory[INPUT], 3)
  m.run()
  finish(m)
  assert.equal(m.cpu.x, 3)
  assert.equal(m.menu, menus[4])
  m.deposit(INPUT, 2)
  assert.equal(m.phase, 'ready')
  press(m, 'bit15')
  assert.equal(m.input, 3)
  m.inputWord(0)
  m.step()
  assert.equal(m.submitted, 0)
  assert.equal(m.deposit(INPUT, 4), false)
  const next = m.cpu.pc
  press(m, 'store')
  keyIn(m, 3, INPUT)
  keyIn(m, 4, 4)
  press(m, 'start')
  assert.equal(m.input, 0, 'MA cannot overwrite a pending input, including a zero word')
  keyIn(m, 3, next)
  m.run()
  finish(m)
  assert.equal(m.menu, undefined)
  assert.equal(m.panel.word, 0)
  assert.equal(
    printed(m),
    menuPrintout(menus[7]) + menuPrintout(menus[4]) + 'KITCHEN COMPUTER    INVALID MENU NUMBER\n',
  )
  assert.equal(m.cpu.output, '')
  m.reset()
  assert.equal(m.input, 1)
  assert.equal(m.cpu.memory[BOOK + 3], menus[2].code)
})

test('teletype output arrives incrementally and a restart re-reads the stored message', () => {
  const m = new Machine()
  m.load('tty')
  m.run()
  for (let i = 0; i < 16 && !m.cpu.output; i++) m.tick(1)
  assert.match(m.cpu.output, /^H$/)
  assert.equal(m.paper.pending, 1)
  assert.equal(printed(m), 'H')
  m.pause()
  m.tick(100)
  assert.match(m.cpu.output, /^H$/)
  m.run()
  finish(m)
  const greeting = 'HELLO FROM THE H316!\n'
  assert.equal(m.cpu.output, greeting)
  m.deposit(m.image.labels.MSG, 74)
  m.run()
  finish(m)
  assert.equal(m.cpu.output, greeting + 'J' + greeting.slice(1))
  press(m, 'master')
  assert.equal(m.cpu.output.length, greeting.length * 2)
  m.reset()
  assert.equal(m.cpu.output, '')
  assert.equal(printed(m), greeting + 'J' + greeting.slice(1), 'reset preserves printed and queued output')
})

test('timed OTA retries wait for the previous character without duplicating raw output', () => {
  const m = new Machine()
  assert.equal(m.ttyMode, 'line')
  assert.equal(m.timedTeletype, false)
  m.timedTeletype = true
  m.load('tty')
  m.run()
  let accepted = ''
  for (const char of 'HELLO FROM THE H316!\n') {
    m.tick(100)
    assert.equal(m.paper.text, accepted)
    assert.equal(m.paper.pending, 1)
    accepted += char
    assert.equal(m.cpu.output, accepted)
    m.paper.advance(1)
  }
  assert.equal(m.phase, 'halted')
  assert.equal(m.paper.text, accepted)
})

test('SKS 4, OTA and SKS 104 retry until the teletype is online and idle', () => {
  const m = new Machine()
  m.timedTeletype = true
  m.ttyMode = 'off'
  m.load(
    'custom',
    [
      'OCP 104',
      'LDA LETTER',
      'READY: SKS 4',
      'JMP READY',
      'SEND: OTA 4',
      'JMP SEND',
      'IDLE: SKS 104',
      'JMP IDLE',
      'HLT',
      'LETTER: DEC 193',
    ].join('\n'),
  )
  const { READY, SEND, IDLE } = m.image.labels
  m.run()
  m.ttyKey('X')
  m.tick(10)
  assert.equal(m.cpu.pc, READY)
  assert.equal(m.paper.pending, 0)
  m.ttyMode = 'local'
  m.tick(10)
  assert.equal(m.cpu.pc, READY)
  m.ttyKey('L')
  m.ttyMode = 'line'
  m.tick(10)
  assert.equal(m.cpu.pc, READY, 'local stroke still in flight')
  assert.equal(printed(m), 'L')
  m.tick(1)
  assert.equal(m.cpu.pc, SEND)
  m.ttyMode = 'off'
  m.tick(10)
  assert.equal(m.cpu.pc, SEND)
  assert.equal(m.cpu.output, '')
  m.ttyMode = 'line'
  m.tick(11)
  assert.equal(m.cpu.pc, IDLE)
  assert.equal(m.cpu.output, 'A', 'OTA transfers the low seven bits')
  assert.equal(m.paper.pending, 1)
  assert.equal(printed(m), 'LA')
  m.ttyMode = 'local'
  m.tick(10)
  assert.equal(m.cpu.pc, IDLE)
  m.ttyMode = 'line'
  finish(m)
})

test('input polling and both INA forms preserve queued keys while disconnected or printing', () => {
  for (const device of ['4', '1004']) {
    const m = new Machine()
    m.timedTeletype = true
    m.load('custom', 'OCP 4\nSKS 104\nHLT\nPOLL: SKS 4\nJMP POLL\nREAD: INA ' + device + '\nJMP READ\nHLT')
    m.cpu.a = 0x100
    m.run()
    m.tick(10)
    assert.equal(m.cpu.pc, m.image.labels.POLL, 'idle in receive mode but no key ready')
    m.ttyKey('A')
    m.tick(1)
    assert.equal(m.cpu.pc, m.image.labels.READ)
    m.ttyMode = 'off'
    m.ttyKey('B')
    m.tick(10)
    assert.equal(m.cpu.input, 'A')
    assert.equal(m.paper.pending, 0)
    m.ttyMode = 'local'
    m.tick(10)
    assert.equal(m.cpu.input, 'A')
    m.ttyKey('C')
    m.ttyKey('\r')
    m.ttyMode = 'line'
    m.tick(10)
    assert.equal(m.cpu.input, 'A')
    assert.equal(printed(m), 'C\n')
    finish(m)
    assert.equal(m.cpu.input, '')
    assert.equal(m.cpu.a, device === '4' ? 0x141 : 0x41)
  }
})

test('offline programs still return results on the lamps without printing guided reports', () => {
  const m = new Machine()
  for (const mode of ['off', 'local'] as const) {
    m.ttyMode = mode
    m.load('kitchen')
    m.run()
    finish(m)
    assert.equal(m.panel.word, menus[0].code)
    assert.equal(m.paper.pending, 0)
  }
})

test('custom code can wait for a queued byte, echo it and survive changing programs', () => {
  const m = new Machine()
  const source = 'OCP 4\nOTA 4\nREAD: INA 1004\nJMP READ\nOCP 104\nSEND: OTA TTY\nJMP SEND\nHLT'
  m.load('custom', source)
  m.run()
  m.tick(20)
  assert.equal(m.running, true)
  assert.equal(m.cpu.receiving, true)
  assert.equal(m.cpu.output, '')
  m.ttyKey('A')
  m.ttyKey('B')
  assert.equal(m.paper.pending, 0, 'neither rejected OTA nor incoming keys produce local echoes')
  finish(m)
  assert.equal(m.cpu.output, 'A')
  assert.equal(m.cpu.input, 'B')
  assert.equal(m.cpu.receiving, false)
  assert.equal(m.paper.pending, 1)
  m.load('chase')
  m.load('custom')
  assert.equal(m.source, source)
  assert.equal(m.cpu.output, '')
  assert.equal(m.cpu.input, '')
  m.load('fibonacci')
  m.run()
  finish(m)
  assert.equal(printed(m), 'A\nFIBONACCI    1\n')
})

test('local keys print directly, guided results start on fresh lines and clear only affects paper', () => {
  const m = new Machine()
  m.ttyKey('a')
  m.ttyKey('\r')
  m.ttyKey('b')
  assert.equal(printed(m), 'A\nB')
  assert.equal(m.cpu.input, '')
  assert.equal(m.cpu.output, '')
  m.load('fibonacci')
  m.run()
  finish(m)
  m.ttyKey('c')
  m.ttyKey('\r')
  m.run()
  finish(m)
  assert.equal(printed(m), 'A\nB\nFIBONACCI    1\nC\nFIBONACCI    1\n')

  m.load('tty')
  m.run()
  finish(m)
  m.paper.clear()
  assert.equal(m.cpu.output, 'HELLO FROM THE H316!\n')
  assert.equal(printed(m), '')
  m.load('game')
  m.inputWord(0)
  m.run()
  finish(m)
  assert.equal(printed(m), 'GUESS 0    INVALID - USE 1 TO 63\n')
})

test('echo reads real keyboard bytes, reverses the line and waits for each impression', () => {
  const m = new Machine()
  m.load('echo')
  m.timedTeletype = true
  m.run()
  m.tick(90)
  assert.equal(m.cpu.receiving, true)
  for (const char of 'H 316\r') m.ttyKey(char)
  for (let i = 0; i < 6; i++) {
    m.tick(64)
    assert.equal(m.paper.pending, 1)
    m.paper.advance(1)
  }
  assert.equal(m.phase, 'halted')
  assert.equal(m.cpu.input, '')
  assert.equal(m.cpu.output, 'H 316\n')
  assert.equal(m.paper.text, m.cpu.output)
  m.ttyKey('\n')
  m.run()
  finish(m)
  assert.equal(printed(m), 'H 316\n\n')
})

test('assembly fails atomically. Runtime faults stop at the bad word for repair', () => {
  const m = new Machine()
  m.load('custom', 'ORG 234\nOTA 55\nHLT')
  const current = m.image
  assert.throws(() => m.load('custom', 'LDA MISSING'), /Unknown label/)
  assert.equal(m.image, current)
  assert.equal(m.source, 'ORG 234\nOTA 55\nHLT')
  m.run()
  m.tick(100)
  assert.equal(m.running, false)
  assert.match(m.cpu.error ?? '', /Unsupported I\/O/)
  assert.equal(m.paper.pending, 0)
  assert.equal(m.cpu.pc, 0o234)
  m.deposit(m.cpu.pc, 0o141206) // AOA
  press(m, 'reg4')
  assert.equal(m.panel.word, 0o141206)
  m.run()
  finish(m)
  assert.equal(m.cpu.a, 1)
  assert.equal(m.cpu.steps, 3)
})

test('a halt outside the program after master clear records no guess, term or menu', () => {
  const m = new Machine()
  for (const id of ['game', 'kitchen', 'fibonacci'] as const) {
    m.load(id)
    if (m.hasInput) m.inputWord(id === 'game' ? 32 : 3)
    assert.match(m.action('master'), /P is 0000.*Restart/)
    assert.equal(m.cpu.pc, 0)
    for (let i = 0; i < 2; i++) {
      m.run()
      m.tick(100)
      assert.equal(m.phase, 'halted')
      assert.ok(m.stoppedOutside)
    }
    assert.deepEqual([m.attempts, m.terms, m.menu], [[], [], undefined])
    assert.equal(printed(m), '')
    m.reset()
    assert.equal(m.stoppedOutside, false)
    if (m.hasInput) m.inputWord(id === 'game' ? 32 : 3)
    m.run()
    finish(m)
    assert.equal(m.stoppedOutside, false)
    assert.equal(m.attempts.length + m.terms.length + (m.menu ? 1 : 0), 1)
    m.paper.clear()
  }
})
