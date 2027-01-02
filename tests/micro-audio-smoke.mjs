import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { openBrowser } from '../scripts/browser.mjs'

// Observe real Web Audio buffers and oscillators on the gallery's touch
// surface. The 3D renderer is intentionally absent from this test.
const site = process.env.MUSEUM_SITE || pathToFileURL('dist/gallery/index.html').href
const browser = await openBrowser()
try {
  const errors = []
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce',
  })
  page.setDefaultTimeout(10500)
  page.on('pageerror', e => errors.push(e.message))
  if (!process.env.MUSEUM_SITE) await page.context().setOffline(true)
  await page.addInitScript(() => {
    const context = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      if (type.startsWith('webgl')) return null
      return context.call(this, type, ...args)
    }
    const buffers = new WeakSet()
    const load = AudioContext.prototype.decodeAudioData
    AudioContext.prototype.decodeAudioData = function (...args) {
      const result = load.apply(this, args)
      result.then(buffer => buffers.add(buffer))
      return result
    }
    window.events = []
    const sample = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      const pcm = this.buffer.getChannelData(0)
      const start = pcm.findIndex(x => Math.abs(x) > .001)
      const signature = pcm.slice(start, start + 24).join(',')
      events.push({ type: buffers.has(this.buffer) ? 'recording' : 'mechanical', signature })
      return sample.apply(this, args)
    }
    const tone = OscillatorNode.prototype.start
    OscillatorNode.prototype.start = function (...args) {
      events.push({ type: 'oscillator', hz: this.frequency.value })
      return tone.apply(this, args)
    }
  })
  const reset = () => page.evaluate(() => { window.events.length = 0 })
  const sounds = () => page.evaluate(() => window.events)
  const signatures = new Set(), drives = new Set()
  async function effect(fn) {
    await reset()
    await fn()
    await page.waitForFunction(() => window.events.length > 0)
    const result = await sounds()
    assert.ok(result.every(voice => voice.type === 'mechanical'))
    assert.ok(result[0].signature.split(',').some(Number))
    return result[0].signature
  }
  await page.goto(site + '#gallery')
  for (const id of ['pet-2001', 'apple-ii', 'osborne-1', 'c64']) {
    // Evaluating a script counts as a gesture, so leave the first visit alone.
    if (id !== 'pet-2001') await reset()
    await page.goto(site + '#' + id + '/basic')
    const host = page.locator('.workbench[open].basic-mode[data-computer="' + id + '"]')
    const cmd = name => host.locator('[data-cmd="' + name + '"]').tap()
    const keys = host.locator('[data-el=key]')
    await keys.waitFor()
    // A gesture on an earlier exhibit unlocked audio. The tube warms up once.
    assert.equal((await sounds()).length, id === 'pet-2001' ? 0 : 1, id + ' picture tube')
    await reset()
    signatures.add(await effect(() => keys.fill('SOUND 720,2')))
    await keys.press('Enter')
    await page.waitForFunction(() => window.events.some(voice => voice.type === 'oscillator' && voice.hz === 720))
    assert.ok((await sounds()).every(voice => voice.type !== 'recording'), id + ' should not start a Teletype')

    await cmd('drive')
    await page.locator('#drive-inspect summary').tap()
    await page.fill('#drive-address', '35')
    await effect(() => page.tap('#drive-seek button'))
    await effect(() => page.tap('#drive-eject'))
    drives.add(await effect(() => page.tap('#drive-new')))
    await page.keyboard.press('Escape')

    if (id === 'apple-ii') {
      const horizontal = host.locator('.paddles input').first()
      const previous = await horizontal.inputValue()
      await effect(() => horizontal.press('ArrowRight'))
      assert.notEqual(await horizontal.inputValue(), previous)
      await effect(() => host.locator('[data-joy=fire2]').tap())
    }
    if (id === 'c64') {
      await effect(() => host.locator('[data-joy=up]').tap())
      await effect(() => host.locator('[data-joy=fire]').tap())
    }
    await cmd('audio')
    await reset()
    await keys.fill('BEEP')
    await keys.press('Enter')
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    assert.deepEqual(await sounds(), [], id + ' ignored mute')
    await cmd('audio')
    await cmd('gallery')
  }
  assert.equal(signatures.size, 4, 'One keyboard profile per computer')
  assert.equal(drives.size, 4, 'One transport profile per computer')
  assert.deepEqual(errors, [])
  console.log('Micro audio passed · four keyboards, disk and cassette activity, BASIC SOUND, paddle, joystick, fire and mute')
} finally { await browser.close() }
