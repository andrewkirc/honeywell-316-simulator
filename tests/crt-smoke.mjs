import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { openBrowser } from '../scripts/browser.mjs'

const site = process.env.MUSEUM_SITE || pathToFileURL('dist/gallery/index.html').href
const browser = await openBrowser()
const errors = []
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 850 }, reducedMotion: 'reduce', hasTouch: true })
  const page = await context.newPage()
  page.setDefaultTimeout(35000)
  page.on('pageerror', e => errors.push(e.message))
  if (!process.env.MUSEUM_SITE) {
    page.on('request', r => { if (/^https?:/.test(r.url())) errors.push(r.url()) })
    await page.context().setOffline(true)
  }
  const bench = page.locator('.workbench[open]')
  const click = name => bench.locator('[data-cmd=' + name + ']').click()
  const read = (root, text) => root.locator('.crt-text').filter({ hasText: text }).waitFor({ state: 'attached' })
  const home = () => click('gallery')
  await page.goto(site + '#gallery')
  const imsai = page.locator('[data-machine="imsai-8080"]')
  await imsai.locator('.gallery-action').tap()
  assert.equal(await bench.locator('.history-name').innerText(), 'IMSAI 8080')
  await bench.locator('[data-inspect=crt]').click()
  assert.equal(await bench.locator('[data-cmd=crt]').getAttribute('aria-pressed'), 'true')
  await click('console')
  assert.ok(await bench.locator('[data-cmd=drive]').isHidden())
  assert.equal(await bench.locator('[data-terminal=crt]').getAttribute('aria-pressed'), 'true')
  const pixels = () => bench.locator('.crt-glass canvas').evaluate(c => {
    const bytes = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
    let count = 0
    for (let i = 1; i < bytes.length; i += 4) if (bytes[i] > 160) count++
    return count
  })
  const blank = await pixels()
  assert.ok(blank > 0 && blank < 900, 'Start with one reverse video cursor')
  await click('go')
  await read(bench, 'TRACKING PROBE')
  assert.ok(await pixels() > blank * 10)
  await read(bench, 'ORBIT COMPLETE')
  assert.equal(await bench.locator('.wb-po .lit').count(), 4)
  // Paddles are blue for A15-A12 and A7-A4, red for the other two groups of four.
  assert.equal(await bench.locator('[data-bit]').evaluateAll(all => all.map(b =>
    getComputedStyle(b).getPropertyValue('--paddle').trim() === '#307bb4' ? 'b' : 'r').join('')), 'bbbbrrrrbbbbrrrr')
  assert.equal(await bench.locator('[data-el=roll]').textContent(), '')
  await bench.locator('.crt-expand').tap()
  await bench.locator('dialog.crt-pop[open] canvas').waitFor()
  await page.keyboard.press('Escape')
  await bench.locator('.try-printer .crt-glass canvas').waitFor()
  await click('programs')
  const library = page.locator('#library-dialog[open]')
  assert.equal(await library.locator('#entries button').count(), 7)
  await library.getByRole('button', { name: 'Field notes', exact: true }).click()
  await page.click('#library-load')
  await click('peripherals')
  assert.ok(await bench.locator('.equipment-row img').evaluateAll(list => list.length === 4 &&
    list.every(img => img.naturalWidth === 256)))
  await bench.locator('[data-peripheral=tape]').tap()
  await click('device')
  await click('console')
  await click('go')
  const keys = bench.getByLabel('CRT keyboard')
  await keys.fill('stars')
  await keys.press('Enter')
  await read(bench, /\bstars\b/)
  await click('peripherals')
  await bench.locator('[data-peripheral=tape]').click()
  await click('stopTape')
  await click('rewind')
  assert.equal(await bench.locator('[data-el=counter]').innerText(), '0 / 8')
  await click('console')
  await click('choose')
  await bench.locator('[data-el=quick-list]').getByText('Readback', { exact: true }).click()
  await click('go')
  await read(bench, /\bstars\b/)
  // A text reel explains itself, and the Teletype records only what it prints.
  await click('peripherals')
  await bench.locator('[data-peripheral=tape]').click()
  assert.ok(await bench.locator('[data-cmd=read]').isDisabled())
  assert.match(await bench.locator('[data-el=format]').textContent(), /^Text/)
  assert.match(await bench.locator('[data-el=tapeNotes]').textContent(), /Load Readback/)
  await click('asr')
  await bench.locator('[data-el=notice]').filter({ hasText: 'Choose ASR-33' }).waitFor()
  assert.equal(await bench.locator('[data-el=activity]').textContent(), 'Mounted')
  await bench.locator('[data-el=reel]').selectOption('0')
  assert.ok(await bench.locator('[data-cmd=read]').isEnabled())
  await click('workbench')
  await bench.locator('[data-work-tool=debugger]').tap()
  await click('restart')
  await click('step')
  await bench.locator('.debug-current').waitFor()
  await home()
  await page.setViewportSize({ width: 320, height: 740 })
  await page.goto(site + '#imsai-8080/program=game')
  await click('go')
  await read(bench, 'ROUND 1')
  for (const k of '1423423') await bench.locator('.play-keys button').getByText(k, { exact: true }).tap()
  await read(bench, 'YOU WIN!')
  assert.equal(await bench.locator('.wb-po .lit').count(), 8)
  assert.ok(await bench.locator('.crt-glass').evaluate(e => {
    const { top, bottom } = e.getBoundingClientRect()
    return bottom > 0 && top < innerHeight
  }), 'The answer to a key pad press stays in view')
  assert.ok(await bench.locator('.try-page').evaluate(e => e.scrollWidth <= e.clientWidth + 1))
  await bench.locator('[data-terminal=printer]').tap()
  await bench.getByLabel('ASR-33 keyboard').waitFor()
  await home()
  for (const [id, text] of [['altair-8800','8080 READY'], ['pdp8e','HELLO FROM THE PDP-8/E!'], ['h316','HELLO FROM THE H316!']]) {
    const h = id === 'h316'
    const root = h ? page.locator('aside') : bench
    await page.goto(site + (h ? '#program=tty' : '#' + id + '/program=hello'))
    if (h) await page.click('#library-load')
    await root.locator(h ? '[data-tab=peripherals]' : '[data-cmd=peripherals]').tap()
    await root.locator('[data-peripheral=crt]').tap()
    await root.locator('.terminal-route').tap()
    await root.locator('.try-run .primary').tap()
    await read(root, text)
    assert.ok(await root.locator('.try-page').evaluate(el => el.scrollWidth <= el.clientWidth + 1))
    await root.locator('[data-terminal=printer]').tap()
    assert.ok(await root.locator('.crt-glass').isHidden())
    if (!h) await home()
  }
  // Running BASIC from the editor turns a switched-off computer back on.
  await page.goto(site + '#pet-2001/basic')
  await bench.getByRole('textbox', { name: 'BASIC command or input' }).fill('PRINT "BEFORE"')
  await page.keyboard.press('Enter')
  const transcript = bench.locator('.micro-transcript pre')
  await transcript.filter({ hasText: /\nBEFORE/ }).waitFor({ state: 'attached' })
  const power = bench.locator('[data-cmd=power]')
  await power.click()
  assert.equal(await power.getAttribute('aria-pressed'), 'false')
  await bench.getByRole('button', { name: 'Edit', exact: true }).click()
  await bench.getByLabel('BASIC source', { exact: true }).fill('10 PRINT "AFTER"')
  await bench.getByRole('button', { name: 'Run BASIC' }).click()
  await bench.locator('[data-cmd=power][aria-pressed=true]').waitFor()
  await transcript.filter({ hasText: /\nAFTER/ }).waitFor({ state: 'attached' })
  assert.doesNotMatch(await transcript.textContent(), /BEFORE/)
  // The terminal must also work on a browser with no WebGL.
  const fallback = await context.newPage()
  fallback.on('pageerror', e => errors.push(e.message))
  await fallback.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function(type, ...args) {
      return type.startsWith('webgl') ? null : get.call(this, type, ...args)
    }
  })
  await fallback.goto(site + '#imsai-8080/program=game')
  await fallback.click('.workbench[open] [data-cmd=go]')
  await read(fallback.locator('.workbench[open]'), 'ROUND 1')
  assert.ok(await fallback.isVisible('.workbench[open] [data-el=poster]'))
  assert.deepEqual(errors, [])
  console.log('CRT terminals, IMSAI programs, panel, tape round trip, keyboard, touch and WebGL fallback passed')
} finally {
  await browser.close()
}
