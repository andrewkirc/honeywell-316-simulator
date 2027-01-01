import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { openBrowser } from '../scripts/browser.mjs'

const base = process.env.MUSEUM_SITE || pathToFileURL('dist/gallery/index.html').href
const browser = await openBrowser()
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1360, height: 850 }, reducedMotion: 'reduce' })
  page.setDefaultTimeout(12000)
  page.on('pageerror', e => errors.push(e.message))
  if (!process.env.MUSEUM_SITE) {
    page.on('request', req => { if (/^https?:/.test(req.url())) errors.push(req.url()) })
    await page.context().setOffline(true)
  }
  const bench = page.locator('.workbench[open]')
  const cmd = id => bench.locator('[data-cmd="' + id + '"]')
  const dialog = page.locator('#drive-dialog[open]')
  const preview = page.locator('#drive-canvas')
  const frame = () => preview.evaluate(c => c.toDataURL())
  const ready = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r()))))
  // Projected positions at the fixed desktop viewport. Check the actual pick
  // targets without invoking any scene callbacks or changing emulated memory.
  for (const [id, lock, reader] of [
    ['h316', [365, 236]],
    ['pdp8e', [169, 316], [[780, 506], [780, 545], [780, 405], [780, 445]]],
    ['altair-8800', [254, 426], [[334, 643], [415, 636], [528, 628], [606, 617]]],
  ]) {
    const h = id === 'h316'
    const status = page.locator((h ? '.stage' : '.workbench[open]') + ' [data-drive-status]')
    await page.goto(base + (h ? '#drive' : '#' + id + '/drive'))
    await dialog.waitFor()
    await preview.waitFor()
    await ready()
    const empty = await frame()
    assert.ok(empty.length > 15000, id + ' blank drive preview')
    await page.click('#drive-new')
    await ready()
    const loaded = await frame()
    assert.ok(loaded !== empty, id + ' mount left the model unchanged')
    const rect = await preview.boundingBox()
    await page.mouse.move(rect.x + 70, rect.y + 70)
    await page.mouse.down()
    await page.mouse.move(rect.x + 142, rect.y + 99, { steps: 3 })
    await page.mouse.up()
    await ready()
    assert.ok(await frame() !== loaded, id + ' preview did not rotate')
    await page.click('#drive-reset')
    await page.click('#drive-expand')
    await ready()
    await page.mouse.click(...lock)
    await status.filter({ hasText: 'Protected' }).waitFor()
    await page.mouse.click(446, 442)
    await dialog.waitFor()
    assert.ok(await page.isChecked('#drive-protect'))
    await page.click('#drive-eject')
    await page.keyboard.press('Escape')
    await status.filter({ hasText: 'Empty' }).waitFor()
    if (reader) {
      await cmd('tape').click()
      await ready()
      const [enable, feed, punch, leader] = reader
      await page.mouse.click(...enable)
      await cmd('reader-toggle').filter({ hasText: 'Reader off' }).waitFor()
      await page.mouse.click(...enable)
      await page.mouse.click(...feed)
      const counter = bench.locator('[data-el=counter]')
      await counter.filter({ hasText: /^1 \/ / }).waitFor()
      await page.mouse.click(...punch)
      assert.ok(await cmd('punch-feed').isEnabled())
      await page.mouse.click(...leader)
      assert.equal(await counter.textContent(), '10')
      await page.mouse.click(...punch)
      assert.equal(await counter.textContent(), '10 / 10')
      await cmd('asrTape').click()
      await cmd('transport').click()
    }
    await page.setViewportSize({ width: 320, height: 740 })
    const controls = h ? page.locator('.camera') : bench.locator('.wb-views')
    assert.ok(await controls.evaluate(e => e.getBoundingClientRect().left >= 0 && e.getBoundingClientRect().right <= innerWidth))
    await status.click()
    await preview.waitFor()
    await page.keyboard.press('Escape')
    const media = h ? page.locator('#open-drive') : cmd('drive')
    if (!h) await cmd('console').click()
    await media.evaluate(el => el.scrollIntoView({ block: 'start' }))
    await media.click()
    await page.click('#drive-expand')
    const stage = h ? page.locator('#model') : bench.locator('[data-el=canvas]')
    assert.ok(await stage.evaluate(el => el.getBoundingClientRect().top >= -1), 'Full view must reveal the device')
    await page.setViewportSize({ width: 1360, height: 850 })
    await page.goto(base + '#gallery')
    console.log(id + ' · 3D media, drag, physical controls and 320px layout passed')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
