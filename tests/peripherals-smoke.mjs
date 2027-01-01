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
    ['altair-8800', [254, 426], [[580, 545], [580, 585], [623, 543], [622, 582]]],
  ]) {
    const h = id === 'h316'
    const controls = h ? page.locator('.camera') : bench.locator('.wb-views')
    const menuButton = controls.locator('.peripheral-toggle')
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
      await menuButton.click()
      await cmd('tape').click()
      assert.equal(await cmd('peripherals').getAttribute('aria-pressed'), 'true')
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
      await menuButton.click()
      await cmd('transport').click()
    }
    await page.setViewportSize({ width: 320, height: 740 })
    assert.ok(await controls.evaluate(e => e.getBoundingClientRect().left >= 0 && e.getBoundingClientRect().right <= innerWidth))
    await status.click()
    await preview.waitFor()
    await page.keyboard.press('Escape')
    const media = h ? page.locator('#open-drive') : cmd('drive')
    await (h ? page.locator('[data-tab=console]') : cmd('console')).click()
    await media.evaluate(el => el.scrollIntoView({ block: 'start' }))
    await media.click()
    await page.click('#drive-expand')
    const stage = h ? page.locator('#model') : bench.locator('[data-el=canvas]')
    assert.ok(await stage.evaluate(el => el.getBoundingClientRect().top >= -1), 'Full view must reveal the device')
    // Inspection is independent of the emulated drive and TTY. Check the
    // specimen is fitted on small touchscreens, then reset that exact view.
    await menuButton.click()
    await (h ? page.locator('#printer') : cmd('printer')).click()
    await (h ? page.locator('#line-view') : cmd('cable')).click()
    const picker = h ? page.locator('#line-info') : bench.locator('.cable-picker')
    const menu = picker.locator('select')
    const specimen = h ? 'Plug and socket' : id === 'pdp8e' ? 'Mate-N-Lok' : 'DB-25 plug'
    const detail = h ? 2 : 1
    await ready()
    // Keep the hovered toolbar buttons out of the comparison.
    const box = await stage.boundingBox()
    const clip = { ...box, y: box.y + box.height * .28, height: box.height * .44 }
    const render = async () => (await page.screenshot({ clip, animations: 'disabled' })).toString('base64')
    const rear = await render()
    for (let i = 0; i < detail; i++) await picker.getByRole('button', { name: 'Next cable detail' }).click()
    await ready()
    assert.equal(await menu.inputValue(), specimen)
    assert.ok(await picker.locator('.cable-note').isVisible())
    assert.ok(await picker.evaluate(el => el.getBoundingClientRect().left >= 0 && el.getBoundingClientRect().right <= innerWidth))
    const sample = await render()
    assert.ok(sample !== rear && sample.length > 5000, id + ' missing plug')
    await (h ? page.locator('#in') : cmd('in')).click()
    await ready()
    assert.ok(await render() !== sample, id + ' plug zoom failed')
    await (h ? page.locator('#home') : cmd('home')).click()
    await ready()
    assert.equal(await menu.inputValue(), specimen)
    assert.ok(await render() === sample, id + ' reset left the plug view')
    await menu.selectOption({ index: 0 })
    await picker.getByRole('button', { name: 'Previous cable detail' }).click()
    assert.ok(await menu.evaluate(el => el.selectedIndex === el.options.length - 1))
    await (h ? page.locator('#line-view') : cmd('cabinet')).click()
    assert.ok(await picker.isHidden())
    await page.setViewportSize({ width: 1360, height: 850 })
    await page.goto(base + '#gallery')
    console.log(id + ' · 3D media, drag, physical controls, cable inspection and 320px layout passed')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
