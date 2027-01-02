import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { openBrowser } from '../scripts/browser.mjs'

const base = process.env.MUSEUM_SITE || pathToFileURL('dist/index.html').href
const browser = await openBrowser()
const errors = []
try {
  for (const [route, title, extension] of [
    ['#h316/library', 'Lunar landing', '.tap'],
    ['#pdp8e/library', 'Vault 8', '.dt'],
    ['#altair-8800/library', 'Dock 9', '.dsk'],
  ]) {
    const page = await browser.newPage({ viewport: { width: 1320, height: 900 }, reducedMotion: 'reduce' })
    page.setDefaultTimeout(20000)
    page.on('pageerror', error => errors.push(error.message))
    if (!process.env.MUSEUM_SITE) {
      page.on('request', request => { if (/^https?:/.test(request.url())) errors.push(request.url()) })
      await page.context().setOffline(true)
    }
    const honeywell = route === '#h316/library'
    const bench = page.locator('.workbench[open]')
    const drive = page.locator('#drive-dialog[open]')
    const files = page.locator('#drive-files')
    const openDrive = honeywell ? page.locator('#open-drive') : bench.locator('[data-cmd=drive]')
    async function checkWidth(locator) {
      await locator.waitFor()
      const width = await locator.evaluate(el => {
        const rect = el.getBoundingClientRect()
        return Math.max(el.scrollWidth - el.clientWidth, -rect.left, rect.right - innerWidth)
      })
      assert.ok(width <= 1, title + ' overflows by ' + width + 'px')
    }

    await page.goto(base + route)
    await page.locator('#entries').getByRole('button', { name: title, exact: true }).click()
    if (extension === '.dsk') {
      await page.click('#sleeve')
      await page.click('#package-mount')
    } else await page.click('#library-mount')
    await checkWidth(drive)
    await files.filter({ hasText: title }).waitFor()
    const download = page.waitForEvent('download')
    await page.click('#drive-save')
    const image = await download
    assert.ok(image.suggestedFilename().endsWith(extension))
    const buffer = await readFile(await image.path())
    // On DECtape the four characters occupy four little-endian 12-bit words.
    // On a magnetic reel the first data record follows its length word.
    if (extension === '.dt') {
      assert.equal(buffer.length, 1474 * 129 * 2)
      assert.equal(buffer.toString('utf16le', 0, 8), 'MC01')
    } else if (honeywell) {
      assert.equal(buffer.toString('ascii', 4, 8), 'MC01')
    } else {
      assert.equal(buffer.length, 77 * 32 * 137)
      assert.equal(buffer.toString('ascii', 0, 4), 'MC01')
    }
    await page.click('#drive-eject')
    await page.locator('#drive-save:disabled').waitFor({ state: 'attached' })
    await page.locator('#drive-file').setInputFiles({
      name: image.suggestedFilename(), mimeType: 'application/octet-stream', buffer,
    })
    await page.locator('#drive-protect:checked').waitFor()
    await files.filter({ hasText: title }).waitFor()
    assert.equal(await page.isEnabled('#drive-write'), false)
    // A malformed replacement cannot eject the known-good image.
    await page.locator('#drive-file').setInputFiles({
      name: 'truncated' + extension, mimeType: 'application/octet-stream', buffer: buffer.subarray(0, -1),
    })
    await page.locator('#drive-message.warning').waitFor()
    assert.equal(await page.textContent('#drive-name'), image.suggestedFilename())
    assert.ok(await page.isChecked('#drive-protect'))
    await page.click('#drive-load')
    await drive.waitFor({ state: 'hidden' })
    const current = honeywell ? page.locator('#title') : bench.locator('[data-el=title]')
    assert.equal(await current.textContent(), title)

    await page.setViewportSize({ width: 320, height: 740 })
    await checkWidth(openDrive)
    await openDrive.click()
    if (!await page.locator('#drive-inspect').evaluate(el => el.open))
      await page.click('#drive-inspect summary')
    await checkWidth(drive)
    await checkWidth(page.locator('#drive-example'))
    await page.fill('#drive-address', '1')
    await page.click('#drive-seek button')
    const second = await page.textContent('#drive-bytes')
    assert.ok(second.trim())
    await page.click('#drive-home')
    await page.waitForFunction(() => document.querySelector('#drive-address').value === '0')
    const first = await page.textContent('#drive-bytes')
    assert.notEqual(first, second)
    assert.match(first, extension === '.dt' ? /^0115 0103 0060 0061/ : /^4D 43 30 31/)
    await page.click('#drive-example')
    await drive.waitFor({ state: 'hidden' })
    if (honeywell) {
      await page.click('#run')
      await page.locator('#status[data-status=halted]').waitFor({ state: 'attached' })
      assert.equal(await page.textContent('#r0'), '046503')
    } else {
      await bench.locator('[data-cmd=go]').click()
      await bench.locator('[data-el=status]').filter({ hasText: 'Halted' }).waitFor({ state: 'attached' })
      await bench.locator('[data-cmd=workbench]').click()
      await bench.locator('[data-work-tool=debugger]').click()
      await bench.locator('[data-el=status]').filter({ hasText: 'Halted' }).waitFor()
      const expected = extension === '.dt' ? /^AC\s*0115$/ : /^A\s*4D$/
      await bench.locator('[data-el=registers] span').filter({ hasText: expected }).waitFor()
      await bench.locator('[data-cmd=console]').click()
    }

    // A new medium is writable. Cancelling an eject keeps the unsaved listing.
    await openDrive.click()
    await page.click('#drive-new')
    assert.equal(await page.isChecked('#drive-protect'), false)
    await page.click('#drive-write')
    await files.waitFor()
    const written = await files.textContent()
    assert.match(written, /Drive read test/)
    const confirm = page.waitForEvent('dialog').then(async dialog => {
      await dialog.dismiss()
      return dialog.type()
    })
    await page.click('#drive-eject')
    assert.equal(await confirm, 'confirm')
    assert.equal(await files.textContent(), written)
    assert.ok(await page.isEnabled('#drive-save'))
    await page.keyboard.press('Escape')
    await page.goto(base + '#gallery')
    await page.locator('#gallery[open]').waitFor()
    await page.goto(base + route.replace('library', 'drive'))
    await drive.waitFor()
    assert.equal(await files.textContent(), written)
    await page.click('#drive-source')
    const editor = honeywell ? page.locator('#source') : bench.locator('[data-el=source]')
    await editor.waitFor()
    assert.match(await editor.inputValue(), honeywell ? /OCP 1410/ : extension === '.dt' ? /DTSF/ : /OUT 08H/)
    await page.close()
    console.log(title + ' passed · mount, image round trip, protection, phone layout, CPU read and dirty eject')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
