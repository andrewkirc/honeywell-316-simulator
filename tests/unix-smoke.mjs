import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { openBrowser } from '../scripts/browser.mjs'

const browser = await openBrowser()
const base = process.env.MUSEUM_SITE || pathToFileURL('dist/gallery/index.html').href
try {
  for (const mobile of [false, true]) {
    const errors = []
    const page = await browser.newPage({
      viewport: mobile ? { width: 360, height: 800 } : { width: 1420, height: 920 },
      reducedMotion: 'reduce', isMobile: mobile, hasTouch: true,
    })
    page.on('pageerror', e => errors.push(e.message))
    page.setDefaultTimeout(20000)
    if (!process.env.MUSEUM_SITE) {
      await page.context().setOffline(true)
      page.on('request', r => { if (/^https?:/.test(r.url())) errors.push(r.url()) })
    }
    if (mobile) await page.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function(type, ...opts) {
        return type.startsWith('webgl') ? null : get.call(this, type, ...opts)
      }
    })
    await page.goto(base + '#pdp-11/history')
    const bench = page.locator('.workbench[open][data-computer="pdp-11"]')
    const click = name => bench.locator('[data-cmd="' + name + '"]').tap()
    const terminal = bench.locator('.crt-text')
    const expect = text => terminal.filter({ hasText: text }).waitFor({ state: 'attached' })
    const field = bench.getByRole('textbox', { name: 'CRT keyboard' })
    const command = async text => {
      await field.fill(text)
      await field.press('Enter')
    }
    const guide = bench.locator('.command-guide')
    const menu = guide.getByRole('combobox')
    try {
      await bench.locator('.history-name').waitFor()
      assert.equal(await bench.locator('.history-name').textContent(), 'DEC PDP-11/40')
      assert.equal(await bench.locator('canvas[data-el=canvas]').isVisible(), !mobile)
      assert.ok((await page.locator('#licenses').textContent()).includes('Copyright(C) Caldera'))
      await click('console')
      await click('go')
      await expect(/@$/)
      if (mobile) await command('rkunix')
      else await guide.getByRole('button', { name: /rkunix/ }).tap()
      await expect(/login:$/)
      if (mobile) await command('root')
      else await guide.getByRole('button', { name: /root/ }).tap()
      await expect(/root\s+#$/)
      await menu.selectOption('ls /bin | wc')
      await expect(/\s+63\s+63\s*#$/)
      await command('echo MixedCase')
      await expect(/\nMixedCase\s*#$/)
      await menu.selectOption({ label: 'Run BASIC · print 6*7' })
      await expect(/\n42\s*#$/)
      const textView = bench.locator('.crt-head').getByRole('button', { name: 'Text' })
      await textView.tap()
      assert.ok(await terminal.evaluate(node => node.offsetWidth > 200))
      await textView.tap()
      assert.ok(await bench.locator('.try-page').evaluate(el => el.scrollWidth <= el.clientWidth + 1))
      await click('drive')
      await page.locator('#drive-dialog[open]').waitFor()
      assert.match(await page.textContent('#drive-name'), /Sixth Edition/)
      assert.equal(await page.isVisible('#drive-write'), false)
      assert.equal(await page.isVisible('#drive-restore'), true)
      const dl = page.waitForEvent('download')
      await page.click('#drive-save')
      const image = await dl
      assert.ok(image.suggestedFilename().endsWith('.dsk'))
      await page.click('#drive-eject')
      await page.keyboard.press('Escape')
      await bench.locator('[data-cmd=go]:disabled').waitFor()
      await click('drive')
      await page.click('#drive-restore')
      assert.equal(await page.textContent('#drive-state'), 'Mounted')
      await page.keyboard.press('Escape')
      await bench.getByRole('button', { name: 'Run program', exact: true }).waitFor()
      await click('workbench')
      await bench.locator('[data-work-tool="memory"]').click()
      assert.equal(await bench.locator('[data-el=address]').inputValue(), '100000')
      assert.equal(await bench.locator('[data-el=word]').inputValue(), '012700')
      assert.match(await bench.locator('[data-el=memory] button.at-pc + button').innerText(), /100002\s+177414/)
      await click('console')
      await click('programs')
      assert.ok(await page.locator('#entries button').count() >= 8)
      await page.locator('#library-dialog [data-medium="cartridge"]').waitFor({ state: 'attached' })
      await page.locator('#entries button').filter({ hasText: 'Hello from the 11/40' }).click()
      await page.click('#library-load')
      await click('go')
      await expect(/HELLO FROM THE PDP-11\/40!/)
      assert.equal(await guide.isVisible(), false)
      assert.deepEqual(errors, [])
      console.log('PDP-11/40 · UNIX V6 boot, shell, BASIC, disk, memory and library · ' + (mobile ? 'phone fallback' : 'desktop 3D'))
    } catch (error) {
      console.error(errors, await terminal.textContent({ timeout: 1000 }).catch(() => 'No terminal'))
      throw error
    } finally { await page.close() }
  }
} finally { await browser.close() }
