import assert from 'node:assert/strict'
import test from 'node:test'
import { tapePageCount, tapeSvg } from '../src/tape-print'

test('printed strips preserve every raw frame across strip and sheet boundaries', () => {
  const bytes = Uint8Array.from({ length: 513 }, (_, i) => i)
  const svg = tapeSvg(bytes, 'Octets')
  assert.match(svg, /width="7in" height="19.2in" viewBox="0 0 7000 19200"/)
  assert.equal(tapePageCount(448), 1)
  assert.equal(tapePageCount(449), 2)
  assert.match(svg, /SHEET 2 OF 2/)
  assert.match(svg, /FRAMES 449–512/)
  assert.equal(svg.match(/<rect width="6400" height="1000"/g)?.length, 8)
  assert.match(svg, /<rect width="100" height="1000"/)

  // Decode the actual vector circles. A small hole starts each frame.
  // Distances are in thousandths of an inch from the top of the strip.
  const tracks = [908, 808, 708, 508, 408, 308, 208, 108]
  const frames: number[] = []
  let center = 0
  for (const [, x, y, r] of svg.matchAll(/M(\d+) (\d+)a(\d+) \3 0 1 0 /g)) {
    if (Number(r) === 23) {
      assert.equal(Number(y), 608)
      center = (frames.length % 64) * 100 + 50
      frames.push(0)
    } else {
      assert.equal(Number(r), 36)
      const bit = tracks.indexOf(Number(y))
      assert.ok(bit >= 0)
      frames[frames.length - 1] |= 1 << bit
    }
    assert.equal(Number(x) + Number(r), center)
  }
  assert.deepEqual(frames, [...bytes])
})

test('an imported tape name remains plain text in HTML and standalone SVG', () => {
  const svg = tapeSvg([255], 'A&B</text><script>\0\ud800')
  assert.match(svg, /A&amp;B&lt;\/text&gt;&lt;script&gt;/)
  assert.doesNotMatch(svg, /<script>|\0|\ud800/)
})
