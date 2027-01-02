import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { openBrowser } from '../scripts/browser.mjs'

const browser = await openBrowser()
const problems = []
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 940 }, reducedMotion: 'reduce' })
  page.setDefaultTimeout(12000)
  page.on('pageerror', (e) => problems.push(e.message))
  page.on('request', (r) => {
    if (/^https?:/.test(r.url()) && !r.isNavigationRequest()) problems.push('Remote load ' + r.url())
  })
  // Observe real Web Audio decoding and playback without sound hardware.
  await page.addInitScript(() => {
    window.samples = []
    window.decoded = 0
    const decode = AudioContext.prototype.decodeAudioData
    AudioContext.prototype.decodeAudioData = function (...args) {
      const result = decode.apply(this, args)
      result.then((buffer) => {
        if (buffer.length > 0) window.decoded++
      })
      return result
    }
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      window.samples.push(Math.round(this.buffer.duration * 1000))
      return start.apply(this, args)
    }
  })
  const click = (s) => page.locator(s).click()
  const text = (s) => page.locator(s).textContent()
  const wait = (s, value) =>
    page.waitForFunction(([id, v]) => document.querySelector(id)?.textContent.includes(v), [s, value])
  const download = async (id) => {
    const done = page.waitForEvent('download')
    await click(id)
    return readFile(await (await done).path())
  }
  async function tape() {
    await click('[data-tab=peripherals]')
    await click('aside [data-peripheral=tape]')
  }
  const select = (label) => page.selectOption('#tape-reel', { label })
  await page.goto((process.env.MUSEUM_SITE || pathToFileURL('dist/index.html').href) + '#h316')
  await tape()
  assert.ok(await page.isVisible('#model'))
  const stage = await page.locator('#model').boundingBox()
  const hit = async (x, y, title) => {
    await page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
    )
    const coords = [
      stage.x + stage.width / 2 + ((x - 520) * stage.height) / 840,
      stage.y + (y * stage.height) / 840,
    ]
    await page.mouse.move(...coords)
    await page.locator('#tip').waitFor()
    assert.equal(await text('#tip'), title)
    await page.mouse.click(...coords)
  }
  await hit(505, 532, 'Start reader')
  await page.waitForFunction(() => window.decoded === 19)
  await page.waitForFunction(() => parseInt(document.getElementById('tape-counter').textContent) >= 3)
  await hit(510, 553, 'Stop reader')
  await wait('#tape-state', 'Paused')
  const at = await text('#tape-counter')
  await page.waitForTimeout(180)
  assert.equal(await text('#tape-counter'), at)
  await click('#tape-pause')
  await click('#tape-jam')
  await wait('#tape-state', 'Tape jam')
  assert.equal(await page.isDisabled('#tape-finish'), true)
  await click('#tape-jam')
  await page.selectOption('#tty-mode', 'off')
  await wait('#tape-state', 'Teletype off')
  await page.selectOption('#tty-mode', 'line')
  await click('#tape-speed')
  await wait('#tape-state', 'End of tape')
  await click('#read-paper')
  assert.equal(await text('#paper-text'), 'THE QUICK BROWN FOX JUMPS OVER THE LAZY DOG.\n0123456789\n')
  await click('#paper-new')
  await click('#paper-close')
  await page.waitForFunction(() => window.samples.includes(1500))
  await click('#audio')
  const muted = await page.evaluate(() => window.samples.length)
  await click('#tape-rewind')
  await click('#tape-read')
  await wait('#tape-state', 'End of tape')
  assert.equal(await page.evaluate(() => window.samples.length), muted)
  await click('#audio')
  await select('Key-in loader · 316')
  await click('#tape-read')
  await wait('#tape-message', '316 decimal')
  assert.equal(await text('#r0'), '000474')
  await click('[data-tab=workbench]')
  await page.fill('#source', 'ORG 100\nLDA VALUE\nHLT\nVALUE: DEC 42')
  await tape()
  await page.selectOption('#tape-from', 'editor')
  await click('#tape-punch')
  await wait('#tape-state', 'End of tape')
  const frames = await download('#tape-save')
  assert.deepEqual([...frames.slice(10, 14)], [0o212, 0o317, 0o322, 0o307])
  const svg = (await download('#tape-svg')).toString()
  assert.match(svg, /width="7in" height="9.6in"/)
  assert.ok(svg.includes(frames.length + ' FRAMES'))
  await page
    .locator('#tape-file')
    .setInputFiles({ name: 'test.tap', mimeType: 'application/octet-stream', buffer: frames })
  await wait('#tape-reel', 'test.tap')
  assert.deepEqual(await download('#tape-save'), frames)
  await click('#tape-read')
  await page.locator('#run').waitFor()
  await click('#run')
  await wait('#status', 'halted')
  assert.equal(await text('#r0'), '000052')
  await tape()
  await page.selectOption('#tty-mode', 'local')
  await hit(505, 246, 'Punch on · record printout')
  await page.keyboard.type('H316')
  await wait('#tape-counter', '4 frames')
  await hit(485, 182, 'Punch off · keep tape')
  assert.equal((await download('#tape-save')).toString(), 'H316')
  await page.selectOption('#tty-mode', 'line')
  await click('[data-tab="console"]')
  await click('#pick')
  await page.locator('#list').getByText('Teletype echo').click()
  await click('[data-tab=workbench]')
  await click('aside [data-work-tool=debugger]')
  await page.locator('#speed').press('End')
  await tape()
  await select('Line test · HELLO 316')
  await click('#tape-read')
  await click('#tape-cpu')
  await wait('#status', 'halted')
  assert.equal(await text('#result'), 'HELLO 316\n')
  await page
    .locator('#tape-file')
    .setInputFiles({ name: 'bad.asm', mimeType: 'text/plain', buffer: Buffer.from('LDA MISSING') })
  await wait('#tape-reel', 'bad.asm')
  await click('#tape-read')
  await wait('#tape-message', 'Unknown label')
  assert.equal(await text('#title'), 'Teletype echo')
  assert.deepEqual(problems, [])
  console.log(
    'ASR-33 passed · 3D reader and punch, jam, sound, mute, binary boot, source round trip, SVG, echo and errors',
  )
} finally {
  await browser.close()
}
