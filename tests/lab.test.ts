import assert from 'node:assert/strict'
import { test } from 'node:test'
import { assemble, H316 } from '../src/cpu'
import { lab } from '../machines/h316/programs/lab'

const image = assemble(lab.source)
const { WAIT, REELS, LOADED } = image.labels

function start() {
  const cpu = new H316()
  cpu.load(image)
  return cpu
}

// Stop at the input poll only after the last digit has been processed.
function play(cpu: H316, keys = '') {
  const offset = cpu.output.length
  cpu.input += keys
  for (let i = 0; i < 15000; i++) {
    cpu.step()
    assert.equal(cpu.error, null)
    if (cpu.halted || (cpu.receiving && cpu.pc === WAIT && !cpu.input)) {
      assert.equal(cpu.input, '')
      const printed = cpu.output.slice(offset)
      assert.ok(printed.split('\n').every((line) => line.length <= 64))
      return printed
    }
  }
  assert.fail('No prompt or halt')
}

test('Midnight relay prints the clues and echoes single keys through device 04', () => {
  const cpu = start()
  assert.match(play(cpu), /\x0700:01.*\n.*\n1 LOG   2 TAPE   3 PATCH > $/)
  assert.match(play(cpu, '1'), /^1\n.*CALL \.-\./)
  assert.match(play(cpu, '2'), /WEIGHT  1 2 4\n TAPE   \. O O\n/)
  assert.match(play(cpu, '3'), /2 \.-\./)
  assert.match(play(cpu, '2'), /LIFT CODE/)
  assert.match(play(cpu, '3'), /RESCUE COMPLETE/)
  assert.equal(cpu.halted, true)
  assert.equal(cpu.a, 3)
})

test('The operator can investigate every line, load the strip and ask Ward for help', () => {
  const cpu = start()
  assert.match(play(cpu, '32'), /LOAD KEY TAPE/)
  assert.match(play(cpu, '33'), /LINE LOOPS BACK/)
  assert.match(play(cpu, '312'), /WEIGHTS AT THE HOLES/)
  assert.match(play(cpu, '313'), /1 LOG/)
  assert.match(play(cpu, '2'), /YOU THREAD/)
  assert.doesNotMatch(play(cpu, '2'), /YOU THREAD/)
  assert.match(play(cpu, '323'), /RESCUE COMPLETE/)
})

test('Invalid characters cannot bypass the patch panel or set off the fuse', () => {
  const cpu = start()
  const result = play(cpu, '23x0\r42')
  assert.equal(result.match(/PRESS 1, 2 OR 3/g)?.length, 4)
  assert.match(result, /LIFT CODE/)
  assert.match(play(cpu, '93'), /RESCUE COMPLETE/)
})

test('The two bad endings latch distinct scores and Run starts a fresh shift', () => {
  const cpu = start()
  assert.match(play(cpu, '2311'), /CALL FILED/)
  assert.equal(cpu.halted, true)
  assert.equal(cpu.a, 1)
  play(cpu)
  assert.equal(cpu.memory[LOADED], 0)
  assert.match(play(cpu, '2322'), /FUSE BLOWS/)
  assert.equal(cpu.halted, true)
  assert.equal(cpu.a, 2)
})

test('SS1 selects an alternate call and punched key only at the start of the shift', () => {
  const cpu = start()
  cpu.senses = 1
  play(cpu)
  cpu.senses = 0
  assert.match(play(cpu, '1'), /CALL -\.\./)
  assert.match(play(cpu, '2'), /TAPE   O O \./)
  assert.match(play(cpu, '331'), /RESCUE COMPLETE/)
})

test('Changing the reel word in core changes both the printed bits and the solution', () => {
  const cpu = start()
  cpu.memory[REELS] = 5
  assert.match(play(cpu, '2'), /TAPE   O \. O/)
  assert.match(play(cpu, '322'), /RESCUE COMPLETE/)
})
