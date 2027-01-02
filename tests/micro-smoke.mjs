import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { openBrowser } from '../scripts/browser.mjs'
import { readFile } from 'node:fs/promises'

const base = process.env.MUSEUM_SITE || pathToFileURL('dist/gallery/index.html').href
const browser = await openBrowser()
const errors = []
const systems = [
  ['pet-2001', 'Moonlit lagoon', 'cassette', 'till', '7545', /01\.20/],
  ['apple-ii', 'Last light', 'sector', 'train', 'ADS', /MATCHED/],
  ['osborne-1', 'Night ferry', 'disk-loupe', 'longhand', 'MUSEUM', /MUSEUM/i],
  ['c64', 'Harbor lights', 'disk', 'post', 'MUSEUM', /MUSEUM/i],
]
async function visit(width, noGL = false) {
  const page = await browser.newPage({ viewport: { width, height: width < 600 ? 740 : 850 }, hasTouch: true, reducedMotion: 'reduce' })
  page.setDefaultTimeout(20000)
  page.on('pageerror', e => errors.push(e.stack))
  if (!process.env.MUSEUM_SITE) {
    page.on('request', r => { if (/^https?:/.test(r.url())) errors.push(r.url()) })
    await page.context().setOffline(true)
  }
  if (noGL) await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function(type, ...args) {
      return type.startsWith('webgl') ? null : original.call(this, type, ...args)
    }
  })
  const bench = page.locator('.workbench[open]')
  const cmd = name => bench.locator('[data-cmd="' + name + '"]')
  const click = name => cmd(name).click()
  const text = bench.locator('.micro-transcript pre')
  const read = value => text.filter({ hasText: value }).waitFor({ state: 'attached' })
  const video = bench.locator('[data-el=video]')
  const wide = async () => {
    const overflow = await bench.evaluate(root => Math.max(root.scrollWidth - innerWidth,
      ...[...root.querySelectorAll('.wb-stage,.wb-page:not([hidden]),.wb-tabs')].map(el => el.scrollWidth - el.clientWidth)))
    assert.ok(overflow <= 1, width + 'px · overflow of ' + overflow)
  }
  await page.goto(base + '#gallery')
  for (const [id, title, sector, activity, keys, answer] of systems) {
    console.log(width, id)
    await page.locator('[data-machine="' + id + '"] .gallery-action').tap()
    await bench.locator('.history-name').waitFor()
    assert.equal(await bench.getAttribute('data-computer'), id)
    assert.equal(await cmd('history').getAttribute('aria-pressed'), 'true')
    assert.equal(await bench.locator('[data-el=canvas]').isVisible(), !noGL)
    assert.ok(await bench.locator('.machine-history a[href^="https:"]').count() >= 6)
    await wide()
    if (!noGL) {
      await bench.locator('[data-inspect=crt]').tap()
      assert.equal(await cmd('screen').getAttribute('aria-pressed'), 'true')
      await click('cabinet')
      if (id === 'pet-2001' || id === 'osborne-1') {
        await click('case')
        assert.match(await cmd('case').textContent(), /Close|Unpack/)
        await click('case')
      }
    }
    await click('console')
    assert.equal(await bench.locator('[data-el=title]').textContent(), title)
    const before = await video.evaluate(c => c.toDataURL())
    await click('go')
    await page.waitForFunction(before => document.querySelector('.workbench[open] [data-el=video]').toDataURL() !== before, before)
    assert.ok(await video.isVisible())
    await wide()
    await click('enlarge')
    await bench.locator('.micro-expanded[open] canvas').waitFor()
    await click('shrink')
    await click('go')
    await click('workbench')
    assert.ok((await bench.locator('[data-el=source]').inputValue()).length > 100)
    await bench.locator('[data-work-tool=memory]').click()
    await wide()
    await bench.locator('[data-work-tool=debugger]').click()
    await click('restart')
    await click('trace')
    await click('step')
    assert.ok((await bench.locator('[data-el=trace]').textContent()).trim().length > 3)
    await click('trace')
    await click('break-here')
    await click('breakpoint')
    await click('go')
    await bench.locator('[data-el=status]').filter({ hasText: 'Breakpoint' }).waitFor()
    await click('peripherals')
    await wide()
    const equipment = bench.locator('[data-peripheral]')
    assert.equal(await equipment.count(), id === 'osborne-1' ? 6 : 5)
    if (id === 'osborne-1') {
      await bench.locator('[data-peripheral=media1]').tap()
      await bench.locator('.equipment-detail .primary').click()
      assert.equal(await page.locator('#drive-write').isEnabled(), true)
      await page.click('#drive-write')
      assert.equal(await page.locator('#drive-files option').count(), 1)
      await page.keyboard.press('Escape')
      await bench.locator('.equipment-back').click()
    }
    await bench.locator('[data-peripheral=transport]').tap()
    await bench.locator('.equipment-detail .primary').click()
    await page.locator('#drive-dialog[open]').waitFor()
    assert.equal(await page.locator('#drive-files option').count(), 11)
    assert.equal(await page.locator('#drive-files option').filter({ hasText: 'BASIC' }).count(), 3)
    if (!noGL) assert.ok(await page.isVisible('#drive-canvas'))
    const pending = page.waitForEvent('download')
    await page.click('#drive-save')
    const download = await pending
    const buffer = await readFile(await download.path())
    assert.match(download.suggestedFilename(), /\.mcm$/)
    await page.click('#drive-eject')
    await page.setInputFiles('#drive-file', { name: 'Original.mcm', mimeType: 'application/octet-stream', buffer })
    await page.waitForFunction(() => document.querySelector('#drive-files').options.length === 11)
    assert.ok(await page.isChecked('#drive-protect'))
    await page.click('#drive-load')
    await click('programs')
    assert.equal(await page.locator('#entries button').count(), 11)
    assert.ok(await page.isHidden('#library-tape'))
    await page.keyboard.press('Escape')
    for (const [listing, input, output] of [[sector, '', /MC01/], [activity, keys, answer]]) {
      await page.goto(base + '#' + id + '/program=' + listing)
      await bench.locator('.try-state').filter({ hasText: 'Ready' }).waitFor()
      await click('go')
      if (input) {
        await page.waitForTimeout(440)
        await bench.locator('[data-el=key]').fill(input)
      }
      try { await read(output) } catch (e) { console.log((await text.textContent()).slice(0,500)); throw e }
    }
    await click('gallery')
  }
  await page.close()
}
try {
  await visit(1260)
  await visit(320, true)
  assert.deepEqual(errors, [])
  console.log('All four personal computers passed · history, displays, input, transfers, programs, workbench and 320px fallback')
} finally { await browser.close() }
