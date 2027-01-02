import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ADM3A } from '../src/adm'
import { Session } from '../src/session'
import { Machine } from '../src/machine'
import { createMachine as altair } from '../machines/altair-8800'
import { createMachine as dec } from '../machines/pdp8e'
import { createMachine as imsai } from '../machines/imsai-8080'
import { typedInput } from '../src/typing'

function write(terminal: ADM3A, text: string) {
  for (const ch of text) terminal.write(ch.charCodeAt(0))
}

test('keyboard field · composed words arrive once, in order and before Return', () => {
  const field = Object.assign(new EventTarget(), { value: '' }) as HTMLInputElement
  const event = (type: string, props = {}) => field.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), props))
  let sent = '', shown = '', erased = 0
  const typed = typedInput(field, value => { field.value = ''; sent += value },
    { erase: () => erased++, preview: value => { shown = value } })
  const compose = (...steps: string[]) => {
    event('compositionstart')
    for (const value of steps) {
      field.value = value
      event('input', { isComposing: true, inputType: 'insertCompositionText' })
    }
  }
  const insert = (text: string) => { field.value += text; event('input', { inputType: 'insertText' }) }
  insert('a')
  insert('b ')
  assert.equal(sent, 'ab ')
  // Chrome and Safari end with compositionend. Firefox adds an input event.
  compose('w', 'wh', 'who')
  assert.deepEqual([sent, shown], ['ab ', 'who'])
  event('compositionend')
  assert.equal(sent, 'ab who')
  event('input', { inputType: 'insertCompositionText' })
  insert(' ')
  assert.equal(sent, 'ab who ')
  // Return may arrive while the last word is still underlined.
  compose('am', 'am i')
  typed.flush()
  typed.flush()
  event('compositionend')
  assert.equal(sent, 'ab who am i')
  compose('x', '')
  event('compositionend')
  assert.equal(sent, 'ab who am i')
  // A touch keyboard can report Backspace as an edit of the empty field.
  assert.equal(event('beforeinput', { inputType: 'deleteContentBackward' }), false)
  assert.equal(erased, 1)
  compose('ls')
  assert.equal(event('beforeinput', { inputType: 'deleteContentBackward' }), true)
  assert.equal(erased, 1)
})

test('ADM-3A · 7-bit data, nondestructive movement, bare LF, CR, home and clear', () => {
  const t = new ADM3A()
  t.write(0xc1)
  write(t, 'BC\bX\nD\v\fE\rF')
  assert.equal(t.text, 'FBX  E\n   D')
  write(t, '\x1eZ\x7f')
  assert.equal(t.text, 'ZBX  E\n   D')
  t.write(26)
  assert.deepEqual([t.text, t.x, t.y], ['', 0, 0])
})

test('ADM-3A · cursor address, right edge wrap and scroll at row 24', () => {
  const t = new ADM3A()
  write(t, 'first\r\nsecond\x1b=7n!')
  assert.equal(t.cells[1918], 33)
  assert.deepEqual([t.x, t.y], [79, 23])
  write(t, '?')
  assert.deepEqual([t.x, t.y], [0, 23])
  assert.ok(t.text.startsWith('second') && t.text.endsWith('!?'))
  write(t, '\x1b=  A\x1b=8z!')
  assert.equal(t.x, 2)
  assert.equal(t.y, 0)
  assert.ok(t.text.startsWith('A!cond'))
})

test('ADM-3A · keyboard inhibit, audible bell, reset during escape', () => {
  const s = new Session(imsai())
  let bells = 0
  s.crt.connected = true
  s.crt.bell = () => bells++
  s.mode = 'off'
  s.cpu.output(7)
  assert.equal(bells, 1)
  s.cpu.output(15)
  assert.ok(!s.key(65))
  s.cpu.output(14)
  assert.ok(s.key(65))
  write(s.crt, '\x1b=!')
  s.restart()
  s.cpu.output(66)
  assert.equal(s.crt.text, 'B')
})

for (const [name, factory, signal] of [
  ['Altair', altair, '8080 READY'], ['PDP-8/E', dec, 'HELLO FROM THE PDP-8/E!'],
] as const) test(name + ' · reroute the console and keep serial output out of the paper queue', () => {
  const s = new Session(factory())
  s.crt.connected = true
  s.mode = 'off'
  s.action('run')
  s.advance(.1)
  assert.equal(s.status, 'Halted')
  assert.ok(s.crt.text.includes(signal))
  assert.equal(s.paper.pending, 0)
  s.mode = 'line'
  s.crt.connected = false
  s.cpu.output(70)
  s.advance(.1)
  assert.equal(s.paper.text, 'F')
  assert.ok(s.crt.text.endsWith(signal))
})

test('H316 · device 04 supports the adapted CRT with teletype off and returns to paper', () => {
  const m = new Machine()
  m.load('tty')
  m.timedTeletype = true
  m.ttyMode = 'off'
  m.crt.connected = true
  m.run()
  m.tick(5000)
  assert.equal(m.crt.text, 'HELLO FROM THE H316!')
  assert.equal(m.crt.x, 0)
  assert.equal(m.paper.pending, 0)
  m.load('echo')
  m.run()
  m.ttyKey('Q')
  m.ttyKey('\r')
  m.tick(500)
  assert.equal(m.crt.text, 'Q')
  assert.equal(m.phase, 'halted')
  m.crt.connected = false
  m.ttyMode = 'line'
  m.load('tty')
  m.run()
  m.tick(100)
  assert.equal(m.paper.pending, 1)
})

test('IMSAI · the second channel punches independently of the console and reads the recording', () => {
  const s = new Session(imsai())
  s.crt.connected = true
  s.load(s.cpu.programs.find(p => p.id === 'echo')!)
  s.record('device')
  s.action('run')
  for (const ch of 'HELLO\r') s.key(ch.charCodeAt(0))
  s.advance(.05)
  s.stopTransfer()
  assert.deepEqual(s.tape.bytes, new TextEncoder().encode('HELLO\r\n\x04'))
  s.mount(s.reel)
  s.load(s.cpu.programs.find(p => p.id === 'reader')!)
  s.action('run')
  s.advance(.05)
  assert.equal(s.crt.text, 'HELLO')
  assert.equal(s.status, 'Halted')
  assert.equal(s.position, 8)
  assert.equal(s.paper.pending, 0)
})
