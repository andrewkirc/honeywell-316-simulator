import assert from 'node:assert/strict'
import test from 'node:test'
import { Session } from '../src/session'
import { createMachine as pdp8 } from '../machines/pdp8e'
import { createMachine as altair } from '../machines/altair-8800'
import { readLink, readShelf, shareSource, updateShelf } from '../src/catalog'
import { tapeSvg } from '../src/tape-print'

function drain(s: Session) {
  for (let i = 0; s.awake && i < 500; i++) s.advance(.05)
  assert.ok(!s.awake, 'machine should settle')
}

test('manual reader, leader and punch use the CPU channels without consuming each other’s bytes', () => {
  for (const create of [pdp8, altair]) {
    const s = new Session(create())
    s.addReel({ bytes: Uint8Array.of(44, 62), name: 'Data', description: 'Manual feed' })
    s.readerEnabled = false
    assert.equal(s.cpu.reader!(), undefined)
    assert.equal(s.position, 0)
    s.feedReader()
    s.readerEnabled = true
    assert.equal(s.cpu.reader!(), 62)
    assert.throws(() => s.feedReader(), /End of tape/)
    assert.throws(() => s.punchLeader(), /record/)
    s.record('device')
    s.punchLeader()
    s.cpu.punch!(67)
    s.stopTransfer()
    assert.deepEqual(s.tape.bytes, Uint8Array.of(0,0,0,0,0,0,0,0,0,0,67))
    s.mount(s.reel)
    s.start('print')
    assert.throws(() => s.feedReader(), /Stop/)
  }
})

for (const [name, create] of [['PDP-8/E', pdp8], ['Altair', altair]] as const) {
  test(name + ' stops before a breakpoint, steps, resumes, traces and restarts', () => {
    const s = new Session(create())
    s.tracing = true
    const start = s.cpu.pc
    s.breakpoints.add(start)
    s.action('run')
    s.advance(.02)
    assert.equal(s.status, 'Breakpoint')
    assert.equal(s.executed, 0)
    s.action('run')
    drain(s)
    assert.equal(s.status, 'Halted')
    assert.match(s.paper.text, name === 'Altair' ? /8080 READY/ : /HELLO FROM THE PDP-8/)
    assert.equal(s.trace.length, 24)
    s.restart()
    assert.equal(s.executed, 0)
    assert.equal(s.cpu.pc, start)
    assert.equal(s.paper.text, '')
    s.action('step')
    assert.equal(s.executed, 1)
    assert.notEqual(s.cpu.pc, start)
    assert.equal(s.cpu.running, false)
  })

  test(name + ' pauses and resumes the punch and loads the same image without running it', () => {
    const s = new Session(create())
    const orig = s.cpu.memory.slice()
    s.start('punch', s.program)
    s.advance(.05)
    s.pause()
    const pos = s.cursor
    assert.ok(pos > 0)
    s.advance(.05)
    assert.equal(s.cursor, pos)
    s.paused = false
    drain(s)
    assert.deepEqual(s.tape.bytes, s.cpu.encodeTape(s.image))
    s.cpu.memory.fill(0)
    s.start('load')
    s.advance(.05)
    assert.throws(() => s.action('run'))
    s.stopTransfer()
    assert.ok(s.cpu.memory.every(n => n === 0))
    s.start('load')
    drain(s)
    assert.deepEqual(s.cpu.memory, orig)
    assert.equal(s.cpu.running, false)
    assert.equal(s.executed, 0)
    s.addReel({ name: 'Bad', description: '', bytes: Uint8Array.of(255) })
    assert.throws(() => s.start('load'))
    assert.deepEqual(s.cpu.memory, orig)
  })

  test(name + ' captures exact terminal bytes and keeps local typing off the input port', () => {
    const s = new Session(create())
    s.mode = 'local'
    s.record('asr')
    s.key(193)
    s.key(13)
    s.key(10)
    drain(s)
    s.stopTransfer()
    assert.deepEqual(s.tape.bytes, Uint8Array.of(193, 13, 10))
    assert.equal(s.paper.text, 'A\n')
    s.mode = 'off'
    assert.throws(() => s.key(65))
    s.mode = 'line'
    s.start('print')
    drain(s)
    assert.equal(s.paper.text, 'A\nA\n')
    s.mount(0)
    assert.throws(() => s.addReel({ name: 'Empty', bytes: new Uint8Array(), description: '' }))
    assert.equal(s.reel, 0)
  })
}

test('the PDP-8/E copies a reel through the PC8-E without duplicating the teletype echo', () => {
  const s = new Session(pdp8())
  s.load(s.cpu.programs.find(p => p.id === 'tape')!)
  s.mount(2)
  const src = s.tape.bytes
  s.record('device')
  s.action('run')
  drain(s)
  s.stopTransfer()
  assert.deepEqual(s.tape.bytes, src)
  assert.match(s.paper.text, /NIGHT LOG/)
})

test('recording the teletype needs the console line, and an empty reel says so', () => {
  const s = new Session(altair())
  const notes: string[] = []
  s.onNotice = text => notes.push(text)
  const reels = s.reels.length
  s.crt.connected = true
  assert.throws(() => s.record('asr'), /Choose ASR-33/)
  s.crt.connected = false
  s.mode = 'off'
  assert.throws(() => s.record('asr'), /Turn the teletype on/)
  assert.equal(s.recording, false)
  s.mode = 'line'
  s.record('asr')
  s.stopTransfer()
  assert.deepEqual(notes, ['Nothing was recorded.'])
  assert.equal(s.reels.length, reels)
  s.stopTransfer()
  assert.equal(notes.length, 1)
})

test('isolated libraries and inert shared text, even with identical titles', () => {
  const store = new Map<string, string>()
  const storage = { getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value) }
  const listing = { title: 'Listing', instructions: '', author: '', source: 'HLT' }
  const custom = { ...listing, source: '*0200\nCLA\nHLT\n$' }
  updateShelf(storage, '', listing, 'altair-8800.library.v1')
  updateShelf(storage, '', custom, 'pdp8e.library.v1')
  assert.deepEqual(readShelf(storage), [])
  assert.deepEqual(readShelf(storage, 'pdp8e.library.v1'), [custom])
  assert.deepEqual(readShelf(storage, 'altair-8800.library.v1'), [listing])
  assert.equal(readLink('#' + shareSource(custom))?.source, custom.source)
  assert.doesNotMatch(tapeSvg([1], 'demo', 'Altair 8800'), /Honeywell/)
  assert.match(tapeSvg([2], 'demo', 'DEC PDP-8/E'), /DEC PDP-8\/E/)
})

test('Tape dispatch mounts the text reel, says when a tape ends and starts it again', () => {
  const s = new Session(altair())
  const notices: string[] = []
  s.onNotice = text => notices.push(text)
  const reader = s.cpu.programs.find(p => p.id === 'reader')!
  s.load(reader)
  assert.equal(s.tape.name, 'Harbor report')
  s.action('run')
  drain(s)
  assert.match(s.paper.text, /HARBOR REPORT/)
  assert.equal(s.position, s.tape.bytes.length)
  s.restart()
  s.rewindEnded()
  s.action('run')
  drain(s)
  assert.match(s.paper.text, /HARBOR REPORT/)
  // A reel with no end marker runs out, and the visitor is told once.
  s.mount(0)
  s.restart()
  s.action('run')
  for (let i = 0; i < 400; i++) s.advance(.05)
  assert.equal(notices.filter(text => /End of tape/.test(text)).length, 1)
  // A visitor's own text recording stays mounted.
  s.addReel({ name: 'Mine', description: 'Recorded output', bytes: Uint8Array.of(72, 73, 4) })
  s.load(reader)
  assert.equal(s.tape.name, 'Mine')
})

test('A processor waiting for an interrupt runs no instructions in the debugger', () => {
  const s = new Session(altair())
  s.load({ id: 'wait', name: 'Wait', description: '', instructions: '', source: 'EI\nHLT\nNOP' })
  s.tracing = true
  s.breakpoints.add(2)
  s.action('run')
  for (let i = 0; i < 20; i++) s.advance(.05)
  assert.equal(s.status, 'Running')
  assert.equal(s.executed, 2)
  assert.equal(s.trace.length, 2)
})
