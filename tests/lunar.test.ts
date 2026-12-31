import assert from 'node:assert/strict'
import { test } from 'node:test'
import { assemble, H316 } from '../src/cpu'
import { lunar } from '../machines/h316/programs/lunar'

const image = assemble(lunar.source)

// Run the standalone listing up to a halt or an empty input register.
function fly(keys: string, senses = 0) {
  const cpu = new H316()
  cpu.load(image)
  cpu.senses = senses
  cpu.input = keys
  for (let i = 0; i < 10000; i++) {
    cpu.step()
    assert.equal(cpu.error, null)
    if (cpu.halted || (cpu.receiving && !cpu.input && cpu.pc === image.labels.READ)) return cpu
  }
  assert.fail('Lander did not halt or request a burn')
}

test('Lunar landing prints telemetry and echoes one burn per key without Return', () => {
  const cpu = fly('003555')
  assert.ok(cpu.halted)
  assert.equal(cpu.input, '')
  assert.ok(cpu.output.includes(' 42   07   20  ? 0\n 33   09   20  ? 0\n 22   11   20  ? 3\n'))
  assert.ok(cpu.output.endsWith(' 00   01   02  SAFE LANDING\n'))
  assert.equal(fly('00\r\n3555').output, cpu.output)
})

test('Lunar landing allows 2 m/s but crashes at 3 m/s or in free fall', () => {
  assert.ok(fly('003554').output.endsWith(' 00   02   03  SAFE LANDING\n'))
  assert.ok(fly('003553').output.endsWith(' 00   03   04  CRASH\n'))
  const fall = fly('0000')
  assert.ok(fall.halted)
  assert.ok(fall.output.endsWith(' 00   15   20  CRASH\n'))
})

test('Invalid and unaffordable burns do not spend fuel or advance time', () => {
  const cpu = fly('55545')
  assert.ok(cpu.receiving)
  assert.ok(cpu.output.endsWith(' 43  -04   01  ? 5 LOW FUEL\n 43  -04   01  ? '))
  assert.equal(cpu.memory[image.labels.FUEL], 1)
  for (const key of ['/', '6', 'A']) {
    assert.ok(fly(key).output.endsWith(' 42   07   20  ? USE 0-5\n 42   07   20  ? '))
  }
})

test('Lunar landing coasts on an empty tank and accepts the last fuel at touchdown', () => {
  const dry = fly('5555')
  assert.ok(dry.halted)
  assert.ok(dry.output.includes(' 44  -05   00  COAST\n'))
  assert.ok(dry.output.endsWith(' 00   13   00  CRASH\n'))
  const shortTank = fly('003555', 1)
  assert.ok(shortTank.output.includes(' 42   07   18  ? '))
  assert.ok(shortTank.output.endsWith(' 00   01   00  SAFE LANDING\n'))
})
