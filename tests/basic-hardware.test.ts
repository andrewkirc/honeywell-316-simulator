import assert from 'node:assert/strict'
import { test } from 'node:test'
import { makeDisplay } from '../src/basic/host'
import { Basic } from '../src/basic/engine'
import { createMachine as pet } from '../machines/pet-2001'
import { createMachine as apple } from '../machines/apple-ii'
import { createMachine as osborne } from '../machines/osborne-1'
import { createMachine as commodore } from '../machines/c64'
import { hiresRow, textRow } from '../machines/apple-ii/video'
import { C64 } from '../machines/c64'
import type { Micro } from '../src/micro'

const machines = { 'pet-2001': pet, 'apple-ii': apple, 'osborne-1': osborne, c64: commodore }
function enter(id: keyof typeof machines) {
  const m: Micro = machines[id]()
  const display = makeDisplay(id, m)
  display.reset()
  function run(source: string) {
    const b = new Basic(display, id)
    b.load(source)
    b.submit('RUN')
    for (let n = 0; n < 10 && b.state === 'running'; n++) b.tick(300)
    assert.equal(b.error, '')
    assert.equal(b.state, 'ready')
  }
  return { m, display, run }
}

for (const id of Object.keys(machines) as Array<keyof typeof machines>) {
  test(id + ' BASIC · opening a display preserves state, reset is explicit and assembly can reclaim the machine', () => {
    const m = machines[id]()
    const first = m.assemble(m.programs[0].source)
    m.load(first)
    const before = m.memory.slice(), title = m.text(), start = m.pc
    const io = makeDisplay(id, m)
    assert.equal(m.pc, start)
    assert.deepEqual(m.memory, before)
    io.reset()
    io.print('HELLO')
    assert.match(m.text(), /^HELLO/)
    const visible = m.memory.slice()
    const n = m.revision!
    io.cursor(true)
    assert.ok(m.revision! > n)
    assert.deepEqual(m.memory, visible)
    assert.match(m.text(), /^HELLO/)
    io.cursor(false)
    m.load(first)
    assert.equal(m.pc, start)
    assert.deepEqual(m.memory, before)
    assert.equal(m.text(), title)
  })

  test(id + ' BASIC · entry, line wrap, scrolling and an erasable prompt on screen RAM', () => {
    const { m, display: io } = enter(id)
    const width = id === 'osborne-1' ? 52 : 40
    io.print('A'.repeat(width) + 'YX\b')
    assert.equal(io.column(), 1)
    assert.equal(io.device('POS', [0]), 1)
    assert.match(m.text(), /\nY/)
    io.print('\r\nREADY')
    assert.equal(io.column(), 5)
    io.device('CLS', [])
    io.print('GONE\n' + 'ROW\n'.repeat(28) + 'LAST')
    assert.doesNotMatch(m.text(), /GONE/)
    assert.ok(m.text().trimEnd().endsWith('LAST'))
    io.key(65)
    io.key(13)
    assert.equal(io.getKey(), 'A')
    assert.equal(io.getKey(), '\r')
    assert.equal(io.getKey(), '')
    io.key(90)
    io.reset()
    assert.equal(io.getKey(), '')
    assert.equal(m.text().trim(), '')
    assert.equal(io.column(), 0)
  })

  test(id + ' BASIC · checked PEEK, POKE, and direct screen addressing', () => {
    const { m, display: io } = enter(id)
    io.poke(512.6, 42.8)
    assert.equal(io.peek(512), 42)
    assert.throws(() => io.poke(512, 256), /ILLEGAL/)
    assert.throws(() => io.peek(65536), /ILLEGAL/)
    assert.throws(() => io.poke(-32769, 3), /ILLEGAL/)
    assert.throws(() => io.poke(NaN, 3), /ILLEGAL/)
    assert.equal(io.peek(512), 42)
    io.device('LOCATE', [3, 7])
    io.print('HI')
    const start = { 'pet-2001': 32768 + 80, 'apple-ii': textRow(2), 'osborne-1': 0xf000 + 256, c64: 1024 + 80 }
    const code = { 'pet-2001': 8, 'apple-ii': 200, 'osborne-1': 72, c64: 8 }
    assert.equal(io.peek(start[id] + 6), code[id])
    assert.match(m.text(), /HI/)
    assert.throws(() => io.device('LOCATE', [-1, 40]), /ILLEGAL/)
    assert.throws(() => io.device('NOTACOMMAND', []), /UNSUPPORTED/)
  })
}

test('PET BASIC · screen codes, PETSCII, reverse video, buffered input and user-port audio', () => {
  const { m, display: io, run } = enter('pet-2001')
  run('10 PRINT CHR$(147)\n20 FOR I=0 TO 39:POKE 32768+I,65+I MOD 26:NEXT I')
  assert.equal(m.text()[0], '♠')
  assert.equal(io.peek(32768 + 25), 90)
  io.print('\x13\x12ABC\x92D')
  assert.deepEqual([...m.memory.slice(32768, 32772)], [129,130,131,4])
  io.print('\x93')
  assert.equal(io.peek(32768), 32)
  assert.equal(io.peek(515), 255)
  io.key(97)
  assert.equal(io.peek(515), 48)
  assert.equal(io.peek(525), 1)
  assert.equal(io.peek(527), 65)
  assert.equal(io.getKey(), 'A')
  assert.equal(io.peek(525), 0)
  const audio: number[] = []
  m.tone = f => audio.push(f)
  io.poke(59467, 16)
  io.poke(59464, 140)
  io.poke(59466, 15)
  assert.deepEqual(audio, [500000 / (142 * 8)])
})

test('Apple BASIC · GR, packed nibbles, color retrieval, reversed lines and protected text window', () => {
  const { m, display: io, run } = enter('apple-ii')
  m.control!('paddle', 31)
  m.control!('paddle2', 212)
  run('10 GR:FOR I=0 TO 39:COLOR=I MOD 16:VLIN 0,39 AT I:NEXT I\n20 PRINT PDL(0);",";PDL(1)')
  assert.match(m.text(), /31,212/)
  assert.equal(io.device('SCRN',[39,39]), 7)
  assert.equal(io.peek(textRow(19)+39), 0x77)
  io.device('COLOR',[13])
  io.device('HLIN',[35,30,2])
  assert.equal(io.peek(textRow(1)+35), 0x3d)
  io.device('PLOT',[35,3])
  assert.equal(io.peek(textRow(1)+35), 0xdd)
  io.device('HOME',[])
  io.print('SCROLL\n'.repeat(8))
  assert.equal(io.peek(textRow(1)+35), 0xdd)
  assert.throws(() => io.device('VLIN',[3,48,0]), /ILLEGAL/)
  assert.throws(() => io.device('COLOR',[-1]), /ILLEGAL/)
})

test('Apple BASIC · two interleaved high-resolution pages and pixel drawing in all directions', () => {
  const { m, display: io, run } = enter('apple-ii')
  run('10 HGR:HCOLOR=3:HPLOT 0,0 TO 279,159')
  assert.equal(io.peek(hiresRow(0)) & 1, 1)
  assert.equal(io.peek(hiresRow(159) + 39) & 64, 64)
  io.device('HGR2', [])
  assert.match(m.text(), /280 × 192/)
  io.device('HPLOT', [279,191])
  io.device('HPLOT TO', [0,191])
  assert.equal(io.peek(hiresRow(191,2)+10), 127)
  assert.equal(io.peek(hiresRow(0)), 1)
  assert.throws(() => io.device('HPLOT TO',[280,192]), /ILLEGAL/)
  io.device('TEXT', [])
  io.device('HOME', [])
  io.device('VTAB', [9])
  io.device('HTAB', [2])
  io.device('INVERSE', [])
  io.print('A')
  io.device('FLASH', [])
  io.print('B')
  io.device('NORMAL', [])
  io.print('C')
  assert.deepEqual([...m.memory.slice(1065,1068)], [1, 66, 195])
})

test('Apple BASIC · signed keyboard latch, strobe and individual controller switches', () => {
  const { m, display: io } = enter('apple-ii')
  io.key(65)
  assert.equal(io.peek(-16384), 193)
  io.poke(-16368,0)
  assert.equal(io.peek(0xc000),65)
  assert.equal(io.getKey(),'')
  m.control!('fire',1)
  m.control!('fire2',0)
  assert.equal(io.peek(0xc061),128)
  assert.equal(io.peek(0xc062),0)
  m.control!('paddle',5)
  io.poke(0xc070,0)
  assert.equal(io.peek(0xc064),128)
  for (let step = 0; step < 5; step++) io.peek(0xc064)
  assert.equal(io.peek(0xc064),0)
  const audio: number[] = []
  m.tone = f => audio.push(f)
  io.print('\x07')
  io.peek(-16336)
  io.peek(-16336)
  assert.deepEqual(audio, [1_023_000 / 1092,1023])
})

test('Osborne BASIC · virtual display stride, ESC addressing, scrolling, attributes and bell', () => {
  const { m, display: io, run } = enter('osborne-1')
  run('10 PRINT CHR$(26);CHR$(27);"=";CHR$(37);CHR$(42);"AHOY"')
  assert.equal(io.peek(0xf000 + 128 * 5 + 10),65)
  io.poke(-4096, 65)
  assert.equal(m.text()[0], 'A')
  io.print('\x1e\x1bLZ\x1bM')
  assert.equal(io.peek(0xf000), 218)
  io.print('\x1aABCD\x1e\x1bW')
  assert.equal(m.text().slice(0,4), 'BCD ')
  io.print('\x1bQ')
  assert.equal(m.text().slice(0,4), ' BCD')
  const audio: number[] = []
  m.tone = f => audio.push(f)
  io.print('\x07')
  assert.deepEqual(audio,[1562.5])
})

test('Osborne BASIC · ESC S moves the window without moving the text or its address', () => {
  const { m, display: io } = enter('osborne-1')
  io.print('HOME\n\x1bS' + String.fromCharCode(33, 42))
  io.cursor(true)
  io.print('FAR')
  io.cursor(false)
  assert.equal(io.peek(0xf000 + 128), 70)
  assert.equal(io.peek(0xf000 + 128 + 10), 32)
  assert.equal(m.text().trim(), '')
  io.print('\x1b[')
  assert.match(m.text(), /^HOME +\nFAR/)
})

test('C64 BASIC · screen and color RAM, joystick, keyboard queue and SID register parameters', () => {
  const { m, display: io, run } = enter('c64')
  run('10 PRINT CHR$(147):POKE 53280,2:POKE 53281,0\n20 PRINT CHR$(5);"WHITE ON BLACK"')
  assert.equal(io.peek(53280),2)
  assert.equal(io.peek(53281),0)
  assert.equal(io.peek(1064),23)
  assert.equal(io.peek(55296+40),1)
  assert.match(m.text(), /WHITE ON BLACK/)
  m.control!('joystick',24)
  assert.equal(io.peek(56320),231)
  assert.equal(io.peek(197),64)
  io.key(65)
  assert.equal(io.peek(197),10)
  assert.equal(io.peek(203),10)
  assert.equal(io.peek(198),1)
  assert.equal(io.peek(631),65)
  io.poke(198,0)
  assert.equal(io.getKey(),'')
  const calls: Parameters<NonNullable<Micro['tone']>>[] = []
  m.tone = (...params) => calls.push(params)
  io.poke(54296,12)
  io.poke(54273,30)
  io.poke(54277,48)
  io.poke(54278,114)
  io.poke(54276,129)
  assert.equal(calls.length,1)
  assert.deepEqual(calls[0][3],{ voice:0, attackDecay:48, sustainRelease:114, volume:12, pulseWidth:0, noise:true })
})

test('C64 BASIC · caret inverts raster pixels only', () => {
  const m = new C64()
  const io = makeDisplay('c64',m)
  io.reset()
  const pixel = 24 * m.width + 32
  io.cursor(true)
  m.video.render(m.memory)
  assert.equal(m.video.pixels[pixel],14)
  io.cursor(false)
  m.video.render(m.memory)
  assert.equal(m.video.pixels[pixel],6)
  assert.equal(io.peek(1024),32)
})

test('BASIC memory writes cannot issue museum assembly-only raw write commands', () => {
  for (const [id, address] of [['pet-2001',0xe901], ['apple-ii',0xc0f3], ['c64',0xdf00]] as const) {
    const { m, display: io } = enter(id)
    let writes = 0
    m.writeBlock = () => { writes++; return true }
    assert.throws(() => io.poke(address, 2), /USE SAVE/)
    assert.equal(writes,0)
  }
})
