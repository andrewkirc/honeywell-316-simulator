import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

// Exercise the exact CPU and example embedded in the downloadable HTML.
const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8')
const script = html.match(/<script id="cpu">([\s\S]*?)<\/script>/)[1]
const example = html.match(/<textarea id="source"[^>]*>([\s\S]*?)<\/textarea>/)[1]
const { assemble, initialState, step } = runInNewContext(script + '\n({ assemble, initialState, step })')
const listings = new Map(Array.from(
  html.matchAll(/<pre>([^<]+)<\/pre>\s*<button data-program="([^"]+)"/g),
  ([, source, id]) => [id, source],
))

test('the demo counts through all four-bit values and wraps to zero', () => {
  assert.equal(listings.get('counter'), example)
  const cpu = initialState()
  const program = assemble(example)
  for (let i = 1; i <= 16; i++) {
    step(cpu, program)
    assert.equal(cpu.a, i % 16)
    assert.equal(cpu.pc, 1)
    step(cpu, program)
    assert.equal(cpu.pc, 0)
  }
})

test('alternating lights loops over the two complementary patterns', () => {
  const cpu = initialState()
  const program = assemble(listings.get('blink'))
  for (const expected of [5, 10, 10, 5, 5, 10]) {
    step(cpu, program)
    assert.equal(cpu.a, expected)
    assert.equal(cpu.halted, false)
  }
})

test('the overflow listing keeps the low four bits and stops', () => {
  const cpu = initialState()
  const program = assemble(listings.get('wrap'))
  for (const expected of [14, 2, 2]) {
    step(cpu, program)
    assert.equal(cpu.a, expected)
  }
  assert.equal(cpu.halted, true)
})

test('bit operations, overflow and explicit halt', () => {
  const cpu = initialState()
  const program = assemble('set 13\nADD 5\nXOR 3\nHLT\nSET 7')
  for (const expected of [13, 2, 1, 1, 1]) {
    step(cpu, program)
    assert.equal(cpu.a, expected)
  }
  assert.equal(cpu.halted, true)
  assert.equal(cpu.pc, 4)
})

test('the end of a program also halts', () => {
  const cpu = initialState()
  step(cpu, assemble('ADD 1'))
  assert.equal(cpu.halted, true)
})

test('invalid instructions and missing jump targets are rejected before execution', () => {
  for (const text of ['', 'ADD 16', 'SET -1', 'ADD', 'HALT', 'HLT 2', 'JMP 1', 'ADD 1 extra', 'HLT\n'.repeat(17)]) {
    assert.throws(() => assemble(text))
  }
})
