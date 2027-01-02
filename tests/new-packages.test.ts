import assert from 'node:assert/strict'
import { test } from 'node:test'
import { programs as altair } from '../machines/altair-8800/programs'
import { programs as apple } from '../machines/apple-ii/programs'
import { programs as c64 } from '../machines/c64/programs'
import { programs as imsai } from '../machines/imsai-8080/programs'
import { programs as osborne } from '../machines/osborne-1/programs'
import { programs as pdp } from '../machines/pdp8e/programs'
import { programs as pet } from '../machines/pet-2001/programs'
import { basicExamples } from '../src/basic/examples'
import { catalog } from '../src/catalog'
import { illustration } from '../src/jackets'

const shelves = { 'apple-ii': apple, 'osborne-1': osborne, c64, 'pet-2001': pet }

test('A machine’s program art takes precedence over reused IDs and legacy icon names', () => {
  const printer = illustration('hello')
  const balloon = illustration('hello', 'apple-ii')
  const harbor = illustration('hello', 'c64')
  assert.notDeepEqual(balloon, printer)
  assert.notDeepEqual(harbor, printer)
  assert.notDeepEqual(balloon, harbor)
  assert.notDeepEqual(illustration('ferry', 'osborne-1', 'sonar'), illustration('sonar'))
  assert.deepEqual(illustration('different-id', 'imsai-8080', 'echo'), illustration('echo'))
})

test('Each new shelf has distinct local covers and a machine-specific fallback', () => {
  const blank = illustration()
  const fallbacks = new Set<string>()
  for (const [machine, programs] of Object.entries(shelves)) {
    const fallback = illustration('<unrecognized>', machine)
    assert.notDeepEqual(fallback, blank)
    assert.doesNotMatch(fallback[2], /unrecognized/)
    fallbacks.add(fallback[2])
    const covers = new Set<string>()
    for (const p of programs) {
      const jacket = illustration(p.id, machine, p.art)
      assert.notDeepEqual(jacket, blank, p.name)
      assert.doesNotMatch(jacket[2], /<script|<image|<foreignObject|\bhref=|\bid=/i)
      assert.ok(!covers.has(jacket[2]), machine + ' repeats a cover for ' + p.name)
      covers.add(jacket[2])
    }
  }
  assert.equal(fallbacks.size, Object.keys(shelves).length)
  assert.deepEqual(illustration('unknown', 'altair-8800'), blank)
})

test('The twelve BASIC jackets use distinct local drawings, including across machines and legacy shelves', () => {
  // A colour change or a new caption alone does not count as a new drawing.
  const drawing = (svg: string) => svg.replace(/\s+(?:fill|stroke)="[^"]*"|<text\b[^>]*>.*?<\/text>|\s+/gs, '')
  const seen = new Set([drawing(illustration()[2])])
  const legacy = { ...shelves, 'altair-8800': altair, 'imsai-8080': imsai, pdp8e: pdp, h316: catalog }
  for (const [machine, programs] of Object.entries(legacy)) {
    seen.add(drawing(illustration(undefined, machine)[2]))
    for (const p of programs) {
      if (p.language !== 'basic') seen.add(drawing(illustration(p.id, machine, p.art)[2]))
    }
  }
  for (const machine of Object.keys(shelves)) {
    const listings = basicExamples(machine)
    assert.equal(listings.length, 3, machine)
    for (const p of listings) {
      const [, , svg] = illustration(p.id, machine, p.art)
      assert.match(svg, /<path\b/, p.name)
      assert.doesNotMatch(svg, /<script|<image|<foreignObject|<use\b|\b(?:href|id|on\w+)\s*=|url\(|NaN|undefined/i, p.name)
      const shape = drawing(svg)
      assert.ok(!seen.has(shape), p.name + ' reuses another drawing or fallback')
      seen.add(shape)
    }
  }
})
