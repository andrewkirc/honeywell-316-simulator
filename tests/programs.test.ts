import assert from 'node:assert/strict'
import { test } from 'node:test'
import { H316, assemble } from '../src/cpu'
import { menuForCode, menus, programs, type ProgramId } from '../machines/h316/programs/lessons'

function load(id: ProgramId) {
  const image = assemble(programs[id].source)
  const cpu = new H316()
  cpu.load(image)
  return { cpu, labels: image.labels }
}

// One press of START, including when the preceding call ended at HLT.
function runToHalt(cpu: H316) {
  for (let i = 0; i < 32; i++) {
    cpu.step()
    assert.equal(cpu.error, null)
    if (cpu.halted) return cpu.a
  }
  assert.fail('No halt within 32 instructions')
}

test('Light chaser makes a complete circuit and reverses with sense switch 1', () => {
  const { cpu } = load('chase')
  cpu.step()
  const seed = cpu.a
  assert.notEqual(seed, 0)
  const seen = new Set<number>()
  for (let i = 0; i < 16; i++) {
    const prev = cpu.a
    seen.add(prev)
    for (let j = 0; j < 4; j++) cpu.step()
    assert.equal(cpu.a, ((prev << 1) | (prev >>> 15)) & 0xffff)
  }
  assert.equal(seen.size, 16)
  assert.equal(cpu.a, seed)
  cpu.senses = 1
  for (let j = 0; j < 4; j++) cpu.step()
  assert.equal(cpu.a, (seed >>> 1) | ((seed & 1) << 15))
  assert.equal(cpu.halted, false)
  assert.equal(cpu.error, null)
})

test('Fibonacci halts at every positive signed term and restarts cleanly', () => {
  const { cpu } = load('fibonacci')
  for (let lap = 0; lap < 2; lap++) {
    for (let a = 1, b = 1; a <= 32767; [a, b] = [b, a + b]) {
      assert.equal(runToHalt(cpu), a)
    }
  }
})

test('Number game compares every valid guess and target, rejecting out-of-range words', () => {
  const { cpu, labels } = load('game')
  for (let target = 1; target <= 63; target++) {
    cpu.memory[labels.TARGET] = target
    for (let input = 1; input <= 63; input++) {
      cpu.memory[labels.INPUT] = input
      assert.equal(runToHalt(cpu), input < target ? 1 : input > target ? 2 : 3)
    }
  }
  for (const input of [0, 64, 65, 0x8000, 0xffff]) {
    cpu.memory[labels.INPUT] = input
    assert.equal(runToHalt(cpu), 0)
  }
})

test('Kitchen Computer retrieves a packed menu word for each card, using the index register', () => {
  const { cpu, labels } = load('kitchen')
  for (const [i, meal] of menus.entries()) {
    assert.equal(meal.id, i + 1)
    cpu.memory[labels.INPUT] = meal.id
    assert.equal(runToHalt(cpu), meal.code)
    assert.equal(cpu.x, meal.id)
    assert.equal(menuForCode(cpu.a), meal)
    assert.ok(meal.starter && meal.main && meal.side && meal.dessert && meal.recipe)
  }
  for (const input of [0, menus.length + 1, 32767, 0x8000, 0xffff]) {
    cpu.memory[labels.INPUT] = input
    assert.equal(runToHalt(cpu), 0)
    assert.equal(menuForCode(cpu.a), undefined)
  }
  // Editing the table in core must change the answer on the next start.
  cpu.memory[labels.INPUT] = 1
  cpu.memory[labels.BOOK + 1] = menus[1].code
  assert.equal(runToHalt(cpu), menus[1].code)
})
