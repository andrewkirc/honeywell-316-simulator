import assert from 'node:assert/strict'
import { test } from 'node:test'
import { assemble, H316 } from '../src/cpu'
import { primes, sonar } from '../machines/h316/programs/exhibits'

function load(source: string) {
  const image = assemble(source)
  const cpu = new H316()
  cpu.load(image)
  return { cpu, labels: image.labels }
}

function run(cpu: H316, input = '') {
  cpu.input = input
  for (let i = 0; i < 100_000; i++) {
    cpu.step()
    if (cpu.halted) {
      assert.equal(cpu.error, null)
      return cpu.output
    }
  }
  assert.fail('Program did not halt')
}

test('Sonar patrol retries busy I/O and invalid digits without spending a charge', () => {
  const { cpu } = load(sonar.source)
  cpu.senses = 1
  cpu.teletypeIdle = () => cpu.steps % 5 === 0
  const text = run(cpu, '04X4667262')
  assert.match(text, /4 LEFT  ROW\? \[1-8\]\? 4 COL\? \[1-8\]\? 4  SW  RANGE 4\n/)
  assert.match(text, /3 LEFT  ROW\? 6 COL\? 6  W  RANGE 4\n/)
  assert.match(text, /2 LEFT  ROW\? 7 COL\? 2  N  RANGE 1\n/)
  assert.match(text, /1 LEFT  ROW\? 6 COL\? 2  DIRECT HIT! SUB SURFACES\.\n$/)
  assert.equal(cpu.input, '')
})

test('Sonar patrol prints a two-digit range and reveals the contact after four misses', () => {
  const { cpu, labels } = load(sonar.source)
  cpu.senses = 1
  cpu.memory[labels.COURSE] = 0o77
  const text = run(cpu, '1118275688')
  assert.match(text, /SE  RANGE 14\n/)
  assert.match(text, /S  RANGE 7\n/)
  assert.match(text, /CONTACT LOST\. SUB AT 88\n$/)
  assert.equal(cpu.input, '88')
})

test('Sonar patrol samples the timing loop once and keeps the target after the first key', () => {
  const { cpu, labels } = load(sonar.source)
  const { SEED, PLAN, SUBROW, SUBCOL } = labels
  for (let i = 0; i < 2000 && cpu.pc !== labels.SPIN; i++) cpu.step()
  assert.equal(cpu.pc, labels.SPIN)
  const next = (5 * cpu.memory[SEED] + 1) & 0xffff
  const row = (next >> 13) + 1
  const col = ((next >> 10) & 7) + 1
  cpu.input = String(row)
  for (let i = 0; i < 2000; i++) cpu.step()
  assert.equal(cpu.memory[PLAN], next >> 10)
  assert.equal(cpu.memory[SUBROW], row)
  assert.equal(cpu.memory[SUBCOL], col)
  assert.match(run(cpu, String(col)), /DIRECT HIT!/)
})

test('Prime numbers prints five columns and leaves the count in A on every run', () => {
  const { cpu } = load(primes.source)
  const table = [
    'PRIMES THROUGH 100',
    '   2   3   5   7  11',
    '  13  17  19  23  29',
    '  31  37  41  43  47',
    '  53  59  61  67  71',
    '  73  79  83  89  97',
    'COUNT  25',
    '',
  ].join('\n')
  assert.equal(run(cpu), table)
  assert.equal(cpu.a, 25)
  assert.equal(run(cpu), table + table)
  assert.equal(cpu.a, 25)
})

test('Editing the upper bound recomputes primes and finishes partial rows', () => {
  for (const limit of [2, 49, 101, 999]) {
    const { cpu } = load(primes.source.replace('DEC 100', 'DEC ' + limit))
    const expected: number[] = []
    for (let n = 2; n <= limit; n++) {
      if (!expected.some((p) => n % p === 0)) expected.push(n)
    }
    const lines = run(cpu).trimEnd().split('\n')
    assert.equal(lines.shift(), 'PRIMES THROUGH' + String(limit).padStart(4))
    assert.equal(lines.pop(), 'COUNT' + String(expected.length).padStart(4))
    assert.deepEqual(lines.join(' ').trim().split(/\s+/).map(Number), expected)
    assert.equal(cpu.a, expected.length)
  }
})
