import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { openBrowser } from '../scripts/browser.mjs'

const browser = await openBrowser()
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1320, height: 900 }, reducedMotion: 'reduce' })
  page.setDefaultTimeout(15000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    if (/^https?:/.test(r.url()) && !r.isNavigationRequest()) errors.push('Remote load ' + r.url())
  })
  const base = process.env.MUSEUM_SITE || pathToFileURL('dist/index.html').href
  const click = (selector) => page.locator(selector).click()
  const text = (selector) => page.locator(selector).textContent()
  const entry = (name) => page.locator('#entries').getByRole('button', { name, exact: true })
  const status = (state) => page.locator('#status[data-status="' + state + '"]').waitFor({ state: 'attached' })

  // Start with a fresh document, including when the simulator is running from disk.
  async function followShare(pattern) {
    const url = new URL(await page.inputValue('#share-url'))
    assert.equal(url.origin + url.pathname, 'https://andrewkirc.github.io/3d-museum-of-computing/')
    assert.match(url.hash, pattern)
    await page.goto('about:blank')
    await page.goto(new URL(url.hash, base).href)
  }

  async function play(keys, ending) {
    await click('#run')
    for (const [i, key] of [...keys].entries()) {
      await page.locator('.choice-keys button:enabled').first().waitFor()
      if (i % 2) await page.keyboard.press(key)
      else await page.locator('.choice-keys').getByRole('button', { name: key, exact: true }).click()
    }
    await status('halted')
    assert.match(await text('#result'), ending)
    assert.equal(await text('#run'), 'Replay')
    assert.equal(await page.locator('.choice-keys button:enabled').count(), 0)
  }

  await page.goto(base + '#h316')
  await click('#browse')
  await click('#sleeve')
  await page.locator('#package-dialog[open] [data-medium=reel] .artifact').waitFor()
  assert.equal(await text('#package-heading'), 'Lunar landing')
  await page.keyboard.press('Escape')
  await entry('Kitchen Computer').click()
  await page.locator('#sleeve [data-medium=magazine] .masthead').waitFor()
  await entry('Fibonacci sequence').click()
  await page.locator('#sleeve [data-medium=listing] .excerpt').waitFor()
  await page.locator('#categories').getByText('Games').click()
  assert.equal(await entry('Light chaser').count(), 0)
  assert.ok(await entry('The midnight relay').isVisible())
  await page.fill('#find-program', 'no such program')
  assert.ok(await page.isHidden('#details'))
  await page.fill('#find-program', 'LuNaR')
  assert.equal(await page.locator('#entries button').count(), 1)
  await entry('Lunar landing').click()
  await click('#library-load')
  await play('003555', /SAFE LANDING/)
  await click('#share')
  await followShare(/^#h316\/program=lunar$/)
  assert.equal(await text('#title'), 'Lunar landing')
  await status('ready')
  assert.doesNotMatch(await text('#result'), /SAFE LANDING/)

  await click('#browse')
  await entry('Sonar patrol').click()
  await click('#library-load')
  await click('[data-action="sense0"]')
  await play('4462', /SW  RANGE 4[\s\S]*DIRECT HIT/)
  await click('#read-paper')
  await page.waitForFunction(() => document.querySelector('#paper-text').textContent.includes('DIRECT HIT'))
  await page.keyboard.press('Escape')
  await click('#browse')
  await entry('Prime numbers').click()
  await click('#library-load')
  await click('#run')
  await status('halted')
  assert.match(await text('#result'), /97\s+COUNT\s+25/)
  assert.equal(await text('#r0'), '000031')

  await page.setViewportSize({ width: 390, height: 844 })
  await click('#browse')
  await entry('The midnight relay').click()
  await click('#back-to-shelf')
  await entry('The midnight relay').click()
  await click('#library-load')
  await play('12323', /RESCUE COMPLETE/)
  assert.equal(await text('#r0'), '000003')

  const source = 'ORG 100\nLDA VALUE\nHLT\nVALUE: DEC 42'
  const name = 'Bench <42>'
  await click('[data-tab=workbench]')
  await page.fill('#source', source)
  await click('#browse-saved')
  await page.locator('#categories').getByText('All').click()
  await entry('Lunar landing').click()
  await click('#library-source')
  assert.match(await page.inputValue('#source'), /LUNAR LANDING/)
  await click('#recover')
  assert.equal(await page.inputValue('#source'), source)
  await click('#keep')
  await page.fill('#listing-name', name)
  await page.fill('#listing-author', 'Renée')
  await page.fill('#listing-notes', 'Check A in decimal.')
  await click('#store-listing')
  await click('#share-editor')
  await followShare(/^#h316\/asm=1\./)
  await page.locator('#library-dialog[open]').waitFor()
  assert.equal(await text('#entry-title'), name)
  assert.equal(await text('.box-title'), name)
  assert.equal(await page.locator('.box-title *').count(), 0)
  assert.equal(await text('#entry-credit'), 'By Renée')
  assert.equal(await text('#instructions'), 'Check A in decimal.')
  assert.equal(await text('#title'), 'Light chaser')
  await click('#library-source')
  assert.equal(await page.inputValue('#source'), source)

  // Use the saved copy after navigation, then run its exported tape through the reader.
  await click('#browse-saved')
  await entry(name).click()
  const downloaded = page.waitForEvent('download')
  await click('#library-tape')
  const tape = await downloaded
  assert.match(tape.suggestedFilename(), /\.tap$/)
  await page.keyboard.press('Escape')
  await click('[data-tab=peripherals]')
  await click('aside [data-peripheral=tape]')
  await page.locator('#tape-file').setInputFiles(await tape.path())
  await page.waitForFunction(() => document.querySelector('#tape-route').value === 'load')
  await click('#tape-speed')
  await click('#tape-read')
  await click('#run')
  await status('halted')
  assert.equal(await text('#r0'), '000052')
  assert.deepEqual(errors, [])
  console.log('Library passed · all new programs, links, draft recovery, saved listings and tape readback')
} finally {
  await browser.close()
}
