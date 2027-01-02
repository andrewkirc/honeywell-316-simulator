import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { openBrowser } from '../scripts/browser.mjs'

const browser = await openBrowser()
const errors = []
try {
  const page = await browser.newPage({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
  })
  page.on('pageerror', (err) => errors.push(err.message))
  page.setDefaultTimeout(8000)
  const url = (process.env.MUSEUM_SITE || pathToFileURL('dist/index.html').href) + '#h316'
  // Keep Chromium's real decoding, clock and audio graph. Simulate only the
  // iOS policy controls that Chromium cannot exercise with a touch viewport.
  await page.addInitScript(() => {
    const p = { phase: 'load', type: 'auto', plays: 0, attempts: 0 }
    window.probe = p
    for (const event of ['pointerdown', 'touchstart', 'pointerup', 'touchend', 'click']) {
      window.addEventListener(
        event,
        () => {
          p.phase = event
        },
        true,
      )
    }
    const session = new (class extends EventTarget {
      get state() {
        return p.interrupted ? 'interrupted' : p.ctx ? 'active' : 'inactive'
      }
      get type() {
        return p.type
      }
      set type(value) {
        if (p.unsupported) throw new DOMException('Unavailable', 'NotSupportedError')
        p.type = value
      }
    })()
    Object.defineProperty(navigator, 'audioSession', { get: () => (p.missing ? undefined : session) })
    window.AudioContext = class extends AudioContext {
      constructor(...args) {
        super(...args)
        p.ctx = this
        p.first ??= p.phase
        p.initialType = p.type
      }
      get state() {
        return p.interrupted ? 'interrupted' : super.state
      }
      async resume() {
        p.attempts++
        if (p.blocked) throw new DOMException('Needs a gesture', 'NotAllowedError')
        p.interrupted = false
        await super.resume()
      }
    }
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer?.duration > 0.05) p.plays++
      return start.apply(this, args)
    }
  })
  await page.goto(url)
  assert.equal(await page.evaluate(() => probe.first), undefined)
  await page.tap('#guide')
  await page.tap('#guide-dialog .close')
  await page.tap('[data-tab=workbench]')
  await page.tap('aside [data-work-tool=debugger]')
  assert.deepEqual(await page.evaluate(() => [!!probe.ctx, probe.type]), [false, 'auto'])
  await page.tap('#step')
  const event = await page.evaluate(() => probe.first)
  assert.ok(
    ['pointerup', 'touchend', 'click'].includes(event),
    'Expected a completed tap to start audio, got ' + event,
  )
  assert.equal(await page.evaluate(() => probe.initialType), 'playback')
  await page.waitForFunction(() => probe.ctx.state === 'running' && probe.plays > 0)

  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')))
  await page.waitForFunction(() => probe.type === 'auto' && probe.ctx.state === 'suspended')
  await page.evaluate(() => window.dispatchEvent(new Event('pageshow')))
  await page.waitForFunction(() => probe.type === 'playback' && probe.ctx.state === 'running')

  // Restoring the page while another app owns audio can fail. The next tap
  // must still have a chance to resume the context.
  const restore = (blocked) =>
    page.evaluate(async (blocked) => {
      probe.interrupted = true
      probe.blocked = blocked
      probe.attempts = 0
      await probe.ctx.suspend()
      document.dispatchEvent(new Event('visibilitychange'))
    }, blocked)
  await restore(false)
  await page.waitForFunction(() => probe.attempts && probe.ctx.state === 'running')
  await restore(true)
  await page.waitForFunction(() => probe.attempts > 0)
  await page.evaluate(() => {
    probe.blocked = false
  })
  await page.tap('#step')
  await page.waitForFunction(() => probe.ctx.state === 'running')

  await page.tap('#audio')
  const plays = await page.evaluate(() => probe.plays)
  assert.equal(await page.evaluate(() => probe.type), 'auto')
  await restore(false)
  await page.tap('#step')
  assert.deepEqual(await page.evaluate(() => [probe.attempts, probe.plays]), [0, plays])
  await page.tap('#audio')
  await page.waitForFunction((n) => probe.ctx.state === 'running' && probe.plays > n, plays)
  assert.equal(await page.evaluate(() => probe.type), 'playback')

  for (const policy of ['missing', 'unsupported']) {
    await page.reload()
    await page.evaluate((policy) => {
      probe[policy] = true
    }, policy)
    await page.keyboard.press('s')
    await page.waitForFunction(() => probe.ctx.state === 'running' && probe.plays > 0)
  }
  assert.deepEqual(errors, [])
  console.log('Touch audio passed · playback request, interruption recovery, mute and fallback')
} finally {
  await browser.close()
}
