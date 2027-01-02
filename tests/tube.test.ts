import assert from 'node:assert/strict'
import { test } from 'node:test'
import { beam, color, mono } from '../src/tube'

test('Picture tubes warm to an exact full-size picture and collapse to nothing', () => {
  for (const glass of [mono('#ffffff'), color(.5), color(0)]) {
    assert.equal(beam(glass, true, 0).light, 0, 'The cathode is cold')
    assert.equal(beam(glass, true, glass.dark).light, 0)
    const steady = beam(glass, true, glass.warm)
    assert.deepEqual(steady, { width: 1, height: 1, light: 1, soft: 0, sway: 0, spot: 0, glow: 1 })
    let light = 0
    for (let t = 0; t <= glass.warm; t += .05) {
      const b = beam(glass, true, t)
      assert.ok(b.light >= light && b.width >= 1 && b.height >= 1, 'Brightens once, without a flash')
      light = b.light
    }
    const last = .52 + glass.spot + .3
    let height = 2
    for (let t = 0; t <= last; t += .02) {
      const b = beam(glass, false, t)
      assert.ok(b.height <= height && b.height <= b.width, 'A line first, then a spot')
      height = b.height
    }
    const dark = beam(glass, false, last)
    assert.ok(dark.light === 0 && dark.spot === 0 && dark.glow < .001)
  }
})
