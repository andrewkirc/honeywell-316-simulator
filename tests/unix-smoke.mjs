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
      // Compose words as a phone keyboard does, with the last one still open at Return.
      const ime = await page.context().newCDPSession(page)
      const compose = async word => {
        for (let n = 1; n <= word.length; n++)
          await ime.send('Input.imeSetComposition', { text: word.slice(0, n), selectionStart: n, selectionEnd: n })
      }
      await field.focus()
      await compose('echo')
      await ime.send('Input.insertText', { text: 'echo' })
      assert.equal(await field.inputValue(), '', 'A committed word must leave the field')
      await page.keyboard.type(' ')
      await compose('composed')
      await field.press('Enter')
      await expect(/# echo composed\s+composed\s*#$/)
      // Backspace shows and sends the erase character.
      await page.keyboard.type('echo lx')
      await field.press('Backspace')
      await page.keyboard.type('s')
      await field.press('Enter')
      await expect(/# echo lx#s\s+ls\s*#$/)
      const press = name => guide.getByRole('button', { name })
      await command('cat > note')
      await command('kept')
      await press('End input (Ctrl-D)').tap()
      await expect(/kept\s+#\s*$/)
      const paste = text => field.evaluate((node, text) => {
        const clipboardData = new DataTransfer()
        clipboardData.setData('text/plain', text)
        node.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }))
      }, text)
      // Longer than the 256 characters V6 can hold, with its own erase characters.
      const lines = Array.from({ length: 24 }, (_, i) => 'line ' + i + ' keeps # and @').join('\n')
      await paste('cat note\r\ncat > long\n' + lines + '\n')
      await expect(/line 23 keeps[^\n]*@$/)
      await press('End input (Ctrl-D)').tap()
      await expect(/@\s+#$/)
      await command('wc long')
      await expect(/\s24\s+144\s+long\s+#$/)
      // Commands that print or sleep must not cost the lines pasted after them.
      const rows = tag => Array.from({ length: 12 }, (_, i) => 'echo ' + tag + i + ' abcdefghijklmnopq >>rows').join('\n') + '\n'
      await paste('ls -l /bin\n' + rows('a') + 'sleep 4\n' + rows('b') + 'wc rows\n')
      await expect(/\s24\s+48\s+rows\s+#$/)
      await command('sleep 50')
      // The shell itself ignores DEL until the command has started.
      await page.waitForTimeout(600)
      await press('Interrupt').tap()
      await expect(/sleep 50\s+#$/)
      await bench.locator('.crt-clear').tap()
      await guide.filter({ hasText: 'Press Return for a new prompt.' }).waitFor()
      assert.ok(await press('Interrupt').isVisible())
      await field.press('Enter')
      await expect(/^\s*#$/)
      // The enlarged screen takes typing at once and keeps the same controls.
      await bench.locator('.crt-expand').click()
      const large = bench.locator('dialog.crt-pop[open]')
      await large.getByRole('button', { name: 'Interrupt' }).waitFor()
      if (mobile) await large.locator('.crt-glass').click()
      await page.keyboard.type('echo a line that runs well beyond column forty here')
      await expect(/column forty here$/)
      if (mobile) {
        assert.ok(await large.locator('.crt-swipe').isVisible())
        await page.waitForFunction(() => document.querySelector('.crt-pop[open] .crt-glass').scrollLeft > 20)
      }
      await page.keyboard.press('Enter')
      await expect(/forty here\s+a line[^#]*#$/)
      assert.equal(await large.locator('.crt-glass').evaluate(node => node.scrollLeft), 0)
      await page.keyboard.press('Escape')
      await bench.locator('.try-page .command-guide').waitFor()
      // Looking at the drive must not leave the system paused.
      await click('drive')
      await page.locator('#drive-dialog[open]').waitFor()
      await page.keyboard.press('Escape')
      await bench.locator('.try-state.active').waitFor()
      await command('echo awake')
      await expect(/\nawake\s*#$/)
      await bench.locator('[data-terminal=printer]').tap()
      await guide.filter({ hasText: 'capitals only' }).waitFor()
      await bench.locator('[data-terminal=crt]').tap()
      await menu.selectOption({ label: 'Run BASIC · print 6*7' })
      await expect(/\n42\s*#$/)
      // The console address is separate from the program counter. Restarting
      // UNIX from it needs a fresh bootstrap, and the page says so.
      const control = id => bench.locator('[data-control=' + id + ']').click()
      await bench.locator('.panel-more').evaluate(node => { node.open = true })
      await control('start')
      await bench.locator('[data-el=notice]').filter({ hasText: 'no effect' }).waitFor()
      for (const id of ['enable', 'load', 'exam', 'enable', 'cont']) await control(id)
      await command('echo still here')
      await expect(/\nstill here\s*#$/)
      await control('reset')
      await guide.getByText('Press Restart to boot again').waitFor()
      await click('restart')
      await guide.waitFor({ state: 'hidden' })
      // Loading a listing switches the computer back on.
      await click('power')
      await click('programs')
      await page.locator('#entries button').filter({ hasText: 'Sixth Edition UNIX' }).click()
      await page.click('#library-load')
      await bench.locator('[data-cmd=power][aria-pressed=true]').waitFor()
      await click('go')
      await expect(/@$/)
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
