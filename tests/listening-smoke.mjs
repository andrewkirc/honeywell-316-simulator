import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { openBrowser } from '../scripts/browser.mjs'

const site = process.env.MUSEUM_SITE || pathToFileURL('dist/gallery/index.html').href
const browser = await openBrowser()
try {
  const errors = []
  const page = await browser.newPage({
    viewport: { width: 320, height: 740 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce',
  })
  page.on('pageerror', e => errors.push(e.message))
  page.setDefaultTimeout(8000)
  if (!process.env.MUSEUM_SITE) await page.context().setOffline(true)
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type.startsWith('webgl') ? null : get.call(this, type, ...args)
    }
    window.played = []
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      const samples = this.buffer.getChannelData(0)
      window.played.push(samples.reduce((peak,x) => Math.max(peak, Math.abs(x)), 0))
      return start.apply(this, args)
    }
  })
  await page.goto(site + '#gallery')
  // Open the 11/40 first so no earlier console can preload its ASR-33 samples.
  const exhibits = ['pdp-11','h316','pdp8e','altair-8800','imsai-8080','pet-2001','apple-ii','osborne-1','c64']
  for (const id of exhibits) {
    const panel = '.workbench[open][data-computer="' + id + '"] '
    const command = name => page.locator(id === 'h316' ? '#' + name : panel + '[data-cmd="' + name + '"]').tap()
    await page.goto(site + '#' + id + '/history')
    await page.locator(id === 'h316' ? '#guide' : panel + '[data-cmd=guide]').waitFor()
    await page.evaluate(() => { window.played = [] })
    await command('guide')
    const details = page.locator((id === 'h316' ? '#guide-dialog' : panel + '[data-el="guide"]') + '[open] .sound-guide')
    await details.locator('summary').tap()
    assert.deepEqual(await page.evaluate(() => window.played), [])
    assert.ok(await details.evaluate(el => el.scrollWidth <= el.clientWidth + 1))
    const examples = await details.locator('button').all()
    assert.equal(examples.length, 4)
    for (const [i, button] of examples.entries()) {
      await button.tap()
      await page.waitForFunction(n => window.played.length >= n, i + 1)
    }
    const levels = await page.evaluate(() => window.played)
    assert.ok(levels.length === 4 && levels.every(x => x > .001 && x <= 1), id + ' ' + levels)
    assert.ok((await details.locator('a').getAttribute('href')).endsWith('/src/sounds/CREDITS.md'))
    await page.keyboard.press('Escape')
    if (id === 'pdp-11') {
      await command('console')
      await page.locator(panel + '[data-terminal=printer]').tap()
      await page.evaluate(() => { window.played = [] })
      await page.locator(panel + '[aria-label="ASR-33 keyboard"]').fill('A')
      await page.waitForFunction(() => window.played.length > 0)
      assert.ok(await page.evaluate(() => window.played[0] > .001), 'ASR-33 key on the PDP-11')
    }
    if (id === 'c64') {
      await command('audio')
      await command('guide')
      await examples[0].tap()
      await details.getByRole('status').filter({hasText: 'muted'}).waitFor()
      assert.deepEqual(await page.evaluate(() => window.played), levels)
    }
  }
  assert.deepEqual(errors, [])
  console.log(4 * exhibits.length + ' hardware previews passed at 320px, including ASR-33, mute and silent guide entry')
} finally { await browser.close() }
