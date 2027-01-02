import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Basic } from '../src/basic/engine'
import { basicExamples } from '../src/basic/examples'
import { makeDisplay } from '../src/basic/host'
import { microIds } from '../src/exhibits-registry'
import { micros } from '../src/micros'

// Use the exhibit's real display, including screen RAM and buffered keys.
function run(id: keyof typeof micros, index: number) {
  const machine = micros[id].createMachine()
  const io = makeDisplay(id, machine)
  io.reset()
  const basic = new Basic(io, id)
  const program = basicExamples(id)[index]
  basic.load(program.source)
  assert.equal(basic.source(), program.source)
  function advance(budget = 3000) {
    for (let left = budget; left > 0 && basic.state === 'running'; left -= 25)
      basic.tick(Math.min(left, 25))
    assert.equal(basic.error, '', program.name + ' ' + basic.error)
  }
  function enter(value: number) {
    assert.equal(basic.state, 'input')
    io.print(value + '\n')
    basic.submit(String(value))
    advance()
  }
  function press(key: string) {
    assert.equal(basic.state, 'running')
    io.key(key.charCodeAt(0))
    advance(1000)
  }
  basic.submit('RUN')
  advance()
  return { basic, io, enter, press, advance, memory: machine.memory, screen: () => machine.text() }
}

test('each BASIC shelf offers a short picture, a game and an experiment', () => {
  const ids = new Set<string>()
  for (const id of microIds) {
    const programs = basicExamples(id)
    assert.deepEqual(programs.map(p => p.category), ['Demos', 'Games', 'Demos'])
    for (const p of programs) {
      assert.equal(p.language, 'basic')
      assert.match(p.id, /^basic-/)
      assert.ok(!ids.has(p.id))
      ids.add(p.id)
      assert.ok(p.name && p.instructions && p.description && p.brief && p.medium)
      for (const line of p.source.split('\n')) {
        assert.match(line, /^\d+ /)
        assert.ok(line.length <= (id === 'osborne-1' ? 52 : 40), line)
      }
    }
    assert.equal(run(id, 0).basic.state, 'ready')
    const game = run(id, 1)
    if (game.basic.state === 'input') game.enter(0)
    else game.press('Q')
    assert.equal(game.basic.state, 'ready')
  }
  assert.deepEqual(basicExamples('unknown'), [])
})

test('Apple II draws both resolutions and accepts the jump to the far pad', () => {
  const planet = run('apple-ii', 0)
  assert.equal(planet.io.device('SCRN', [20, 25]), 13)
  const game = run('apple-ii', 1)
  game.enter(18)
  const pad = Array.from({ length: 40 }, (_, x) => game.io.device('SCRN', [x, 34]))
  game.enter((pad.indexOf(12, 5) - 1) / 2)
  assert.equal(game.basic.state, 'ready')
  assert.match(game.screen(), /SAFE ON JUMP 1/)
  const orbit = run('apple-ii', 2)
  orbit.enter(2)
  assert.ok(orbit.memory.slice(0x2000, 0x4000).some(Boolean))
  orbit.enter(0)
  assert.equal(orbit.basic.state, 'ready')
})

test('PET mirrors the moth, plays the last diamond and shows the bits of a byte', () => {
  const moth = run('pet-2001', 0)
  const row = moth.memory.slice(32768 + 7 * 40, 32768 + 8 * 40)
  assert.ok(row.includes(87) && row.includes(160))
  assert.deepEqual(row, row.slice().reverse())
  const game = run('pet-2001', 1)
  game.enter(2)
  // Leave 17, 13, 9, 5 and finally one diamond for the PET.
  for (let i = 0; i < 4; i++) game.enter(4 - Number(game.screen().match(/PET TOOK\s+(\d)/)?.[1]))
  assert.equal(game.basic.state, 'ready')
  assert.match(game.screen(), /YOU WIN/)
  const lamps = run('pet-2001', 2)
  lamps.enter(42)
  assert.match(lamps.screen(), /0 +0 +1 +0 +1 +0 +1 +0/)
  // Each label starts over its lamp and 128 centers on it.
  const rows = lamps.screen().split('\n'), at = rows.findIndex(x => /[●○]/.test(x))
  const labels = rows.slice(0, at).filter(x => x.trim()).at(-1)!, lights = rows[at]
  const columns = Array.from(lights.matchAll(/[●○]/g), x => x.index)
  assert.deepEqual(Array.from(labels.matchAll(/\d+/g), x => x.index + Number(x[0] === '128')), columns)
  lamps.enter(-1)
  assert.equal(lamps.basic.state, 'ready')
})

test('C64 uses color RAM, scores five timed shots and edits shared sprite data', () => {
  const ribbons = run('c64', 0)
  assert.equal(ribbons.memory[1024 + 9 * 40], 160)
  assert.equal(ribbons.memory[55296 + 9 * 40], 4)
  const game = run('c64', 1)
  for (let shot = 0; shot < 5; shot++) {
    // Follow the visible comet until it is safely inside the green strip.
    for (let frame = 0; frame < 300; frame++) {
      const x = game.memory.subarray(1504, 1544).indexOf(81)
      if (x >= 0 && game.memory[1544 + x] === 160 && game.memory[1545 + x] === 160) break
      game.advance(25)
    }
    game.press(' ')
  }
  assert.equal(game.basic.state, 'ready')
  assert.match(game.screen(), /PHOTOS\s+5\s*\/ 5/)
  const sprites = run('c64', 2)
  sprites.enter(1)
  sprites.enter(129)
  assert.equal(sprites.memory[832], 129)
  assert.match(sprites.screen(), /#\.{6}#/)
  sprites.enter(0)
  assert.equal(sprites.basic.state, 'ready')
})

test('Osborne positions stars, brakes at the station and distinguishes leap centuries', () => {
  const bloom = run('osborne-1', 0)
  assert.ok(bloom.screen().split('*').length > 100)
  const game = run('osborne-1', 1)
  for (let i = 0; i < 14 && game.basic.state === 'running'; i++) {
    const [, miles, speed] = game.screen().match(/MILES LEFT\s+(\d+)\s+SPEED\s+(\d+)/)!
    // Allow enough track to brake by one on every remaining move.
    const v = Number(speed)
    game.press(Number(miles) >= (v + 1) * (v + 2) / 2 ? 'A' : Number(miles) >= v * (v + 1) / 2 ? 'C' : 'B')
  }
  assert.equal(game.basic.state, 'ready')
  assert.match(game.screen(), /RIGHT ON TIME/)
  const calendar = run('osborne-1', 2)
  calendar.enter(2000)
  calendar.enter(2)
  assert.match(calendar.screen(), /27 +28 +29/)
  calendar.enter(1900)
  calendar.enter(2)
  assert.doesNotMatch(calendar.screen(), /29/)
  calendar.enter(0)
  assert.equal(calendar.basic.state, 'ready')
})
