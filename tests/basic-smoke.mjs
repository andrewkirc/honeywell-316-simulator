import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { openBrowser } from '../scripts/browser.mjs'
const browser = await openBrowser()
const site = process.env.MUSEUM_SITE || pathToFileURL('dist/gallery/index.html').href
const problems = []

async function run(width) {
  const phone = width < 600
  const page = await browser.newPage({ viewport: { width, height: phone ? 740 : 920 },
    hasTouch: true, isMobile: phone, reducedMotion: 'reduce' })
  page.on('pageerror', e => problems.push(e.message))
  page.setDefaultTimeout(15000)
  if (!process.env.MUSEUM_SITE) {
    await page.context().setOffline(true)
    page.on('request', r => { if (/^https?:/.test(r.url())) problems.push(r.url()) })
  }
  if (phone) await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function(t,...args) {
      return t.startsWith('webgl') ? null : getContext.call(this,t,...args)
    }
  })
  const desk = page.locator('.workbench[open]')
  const click = key => desk.locator('[data-cmd="' + key + '"]').tap()
  const key = desk.locator('[data-el=key]')
  const text = desk.locator('.micro-transcript pre')
  const read = async re => {
    try { await text.filter({ hasText: re }).waitFor({ state: 'attached' }) }
    catch (e) { console.error(await text.textContent(), problems); throw e }
  }
  const type = async value => { await key.fill(value); await key.press('Enter') }
  const editor = desk.locator('[data-el=basic-source]')
  const layout = async () => {
    const overflow = await desk.evaluate(root => Math.max(root.scrollWidth - innerWidth, ...Array.from(
      root.querySelectorAll('.wb-page:not([hidden]),.work-tools,.wb-tabs,.micro-station,.program-tools'),
      el => el.scrollWidth - el.clientWidth)))
    assert.ok(overflow <= 1, 'Unexpected overflow ' + overflow + 'px at ' + width)
  }
  for (const id of ['pet-2001','apple-ii','osborne-1','c64']) {
    await page.goto(site + '#' + id)
    await page.locator('[open][data-computer="' + id + '"]').waitFor()
    await click('workbench')
    const assembly = await desk.locator('[data-el=source]').inputValue()
    await click('console')
    await click('basic')
    await read('MUSEUM BASIC')
    assert.equal(await desk.locator('[data-el=canvas]').isVisible(), !phone)
    await layout()
    await type('PRINT 6*7')
    await read('42')
    // A phone keyboard composes a word, pauses while the cursor blinks, then commits.
    const ime = await page.context().newCDPSession(page)
    await key.focus()
    for (const text of ['pri', 'print'])
      await ime.send('Input.imeSetComposition', { text, selectionStart: text.length, selectionEnd: text.length })
    await page.waitForTimeout(600)
    assert.match(await key.inputValue(), /^print$/i)
    await ime.send('Input.insertText', { text: 'print' })
    await page.keyboard.type(' 9*9')
    await key.press('Enter')
    await read(/PRINT 9\*9\s+81\b/)
    await type('10 INPUT A$')
    await type('20 FOR I=1 TO 3')
    await type('30 PRINT "HI ";A$;I')
    await type('40 NEXT I')
    await click('basic-list')
    await read('40 NEXT I')
    await click('go')
    await desk.locator('.try-state').filter({ hasText: 'Input' }).waitFor()
    await type('ADA')
    await read(/HI ADA *3/i)
    await type('SAVE "DEMO"')
    await read('SAVED DEMO')
    await type('NEW')
    await type('LOAD "DEMO"')
    await read('TYPE RUN OR LIST')
    if (id === 'c64' || id === 'pet-2001') {
      await type('PRINT "♥─┐"')
      await read(/"\s+♥─┐\s+READY/)
    } else {
      await desk.locator('[data-el=video]').focus()
      await page.keyboard.type('PRINT 78')
      await page.keyboard.press('ArrowLeft')
      await page.keyboard.type('6')
      await page.keyboard.press('Enter')
      await read(/PRINT 76\s+76/)
    }
    await click('basic-edit')
    await editor.waitFor()
    await layout()
    const before = await editor.inputValue()
    assert.match(before, /10 INPUT A\$/)
    await editor.fill('10 PRINT "CHECK"\n20 GOTO 20')
    await click('basic-run')
    await read('CHECK')
    await click('go')
    await read('BREAK IN 20')
    await click('basic-edit')
    await editor.fill('10 PRINT "CROSSING"')
    await click('basic-save')
    await page.fill('#listing-name','My BASIC')
    await page.click('#save-listing button.primary')
    await click('basic-share')
    const link = new URL(await page.inputValue('#share-url'))
    assert.ok(link.hash.startsWith('#' + id + '/bas=1.'))
    const pending = page.waitForEvent('download')
    await page.click('#share-asm')
    const download = await pending
    assert.match(download.suggestedFilename(), /\.bas$/)
    const bytes = await readFile(await download.path())
    assert.equal(bytes.toString(), '10 PRINT "CROSSING"')
    await page.keyboard.press('Escape')
    await click('basic-new')
    await desk.locator('[data-el=basic-file]').setInputFiles({ name:'Example.bas', mimeType:'text/plain', buffer:bytes })
    await desk.locator('[data-el=basic-title]').evaluate(el => el.value)
    await page.waitForFunction(() => document.querySelector('.workbench[open] [data-el=basic-title]').value === 'Example')
    await click('basic-run')
    await read('CROSSING')
    await click('program-mode')
    await click('workbench')
    assert.equal(await desk.locator('[data-el=source]').inputValue(), assembly)
    await click('console')
    await click('programs')
    await page.fill('#find-program','BASIC')
    assert.ok(await page.locator('#entries button').count() >= 4)
    await page.keyboard.press('Escape')
    await page.goto(site + link.hash)
    await page.locator('#library-dialog[open]').waitFor()
    await page.click('#library-source')
    await editor.waitFor()
    assert.equal(await editor.inputValue(),'10 PRINT "CROSSING"')
    await click('basic-run')
    await read('CROSSING')
    await click('gallery')
    console.log(id, width, 'BASIC, direct mode, editing, input, interruption, media, file, save, share and assembly restore passed')
  }
  await page.close()
}

try {
  await run(1320)
  await run(320)
  assert.deepEqual(problems, [])
} finally { await browser.close() }
