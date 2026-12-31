import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { openBrowser } from '../scripts/browser.mjs'

const base = process.env.MUSEUM_SITE || pathToFileURL('dist/index.html').href
const browser = await openBrowser()
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1360, height: 860 }, reducedMotion: 'reduce' })
  page.setDefaultTimeout(25000)
  page.on('pageerror', e => errors.push(e.message))
  if (!process.env.MUSEUM_SITE) {
    page.on('request', r => { if (/^https?:/.test(r.url())) errors.push(r.url()) })
    await page.context().setOffline(true)
  }
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async value => { window.copied = value } } })
  })
  const root = page.locator('.workbench[open]')
  const el = name => root.locator('[data-el="' + name + '"]')
  const button = name => root.locator('[data-cmd="' + name + '"]')
  const click = name => button(name).click()
  const status = text => el('status').filter({ hasText: text }).waitFor()
  const tool = (id, name) => page.locator('[data-machine="' + id + '"] [data-tool="' + name + '"]').click()
  const assertWidth = async locator => {
    assert.ok(await locator.evaluate(e => e.scrollWidth <= e.clientWidth + 1), 'horizontal overflow')
  }
  const links = []
  await page.goto(base + '#gallery')
  for (const [id, greeting, lamps, game, win, input] of [
    ['pdp8e', 'HELLO FROM THE PDP-8/E!', '5252', 'Vault 8', 'UNLOCKED!', '01234567'],
    ['altair-8800', '8080 READY', '55', 'Dock 9', 'YOU WIN', '122'],
  ]) {
    await page.locator('[data-machine="' + id + '"] .gallery-action').click()
    await el('canvas').waitFor()
    assert.equal(await root.getAttribute('data-computer'), id)
    await click('desk')
    assert.ok((await el('hint').textContent()).includes((id === 'pdp8e' ? '19' : '17') + '″ wide · ASR-33 22″ wide'))
    await click('go')
    await status('Halted')
    await el('roll').filter({ hasText: greeting }).waitFor()
    assert.ok((await el('values').innerText()).includes('DATA ' + lamps))
    await click('paper')
    assert.ok((await page.locator('#paper-text').innerText()).includes(greeting))
    await page.keyboard.press('Escape')
    await click('panel')
    const bit = root.locator('[data-bit="0"]')
    // Tap the physical rightmost switch. The HTML control must reflect it.
    const box = await el('canvas').boundingBox()
    const [x, y] = id === 'pdp8e' ? [.586, .693] : [.851, .529]
    await el('canvas').click({ position: { x: box.width * x, y: box.height * y } })
    assert.equal(await bit.getAttribute('aria-pressed'), 'true')
    await bit.click()
    assert.equal(await bit.getAttribute('aria-pressed'), 'false')
    await click('power')
    assert.equal(await button('go').isDisabled(), true)
    await click('power')
    await click('restart')
    await click('debug')
    await click('breakpoint')
    await click('go')
    await status('Breakpoint')
    await click('trace')
    await click('step')
    await status('Stepped')
    assert.ok((await el('trace').textContent()).trim())
    await el('address').fill('0100')
    await click('goto')
    await el('word').fill('12')
    await click('deposit')
    await click('setpc')
    await status('0100')
    assert.match(await el('memory').innerText(), /0100\s+0*12/)
    await click('editor')
    const source = await el('source').inputValue()
    await el('source').fill('NO_SUCH_OPCODE')
    await click('assemble')
    await el('error').waitFor()
    await status('0100')
    const edited = source.replace(id === 'pdp8e' ? 'HELLO FROM THE PDP-8/E!' : '8080 READY', 'PRINT TEST')
    await el('source').fill(edited)
    await el('label').fill('Test listing')
    await click('save')
    await click('share')
    const link = await page.evaluate(() => window.copied)
    assert.ok(link.includes('#' + id + '/asm=1.'))
    links.push(link.slice(link.indexOf('#')))
    await click('assemble')
    await click('go')
    await el('roll').filter({ hasText: 'PRINT TEST' }).waitFor()
    await click('gallery')
    await tool(id, 'tapes')
    await click('punch')
    await click('pauseTape')
    await el('activity').filter({ hasText: 'Paused' }).waitFor()
    const count = await el('counter').textContent()
    await click('gallery')
    await tool(id, 'tapes')
    assert.equal(await el('counter').textContent(), count)
    await click('pauseTape')
    await el('activity').filter({ hasText: 'Mounted' }).waitFor()
    await click('read')
    await status('Ready')
    await click('console')
    await click('go')
    await el('roll').filter({ hasText: 'PRINT TEST' }).waitFor()
    await click('gallery')
    await tool(id, 'programs')
    await el('find').fill(game)
    const card = el('list').locator('article').filter({ hasText: game })
    await card.getByText('Share', { exact: true }).click()
    assert.ok((await page.evaluate(() => window.copied)).includes('#' + id + '/program='))
    await card.getByText('Load', { exact: true }).click()
    await click('go')
    await el('key').fill(input)
    await el('roll').filter({ hasText: win }).waitFor()
    await status('Halted')
    await click('gallery')
    console.log(id + ' passed · greeting, console, debugger, sharing, game, tape and suspended transfer')
  }
  for (const link of links) {
    await page.goto('about:blank')
    await page.goto(base + link)
    await el('source').waitFor()
    assert.match(await el('source').inputValue(), /PRINT TEST/)
    await status('Ready')
    await page.setViewportSize({ width: 320, height: 740 })
    for (const tab of ['console','debug','editor','tapes']) {
      await click(tab)
      await assertWidth(root)
      await assertWidth(root.locator('[data-page=' + tab + ']'))
    }
    await click('gallery')
  }
  // No WebGL required to single-step a program, use the reader or type.
  const fallback = await browser.newPage({ viewport: { width: 390, height: 844 } })
  fallback.on('pageerror', e => errors.push(e.message))
  await fallback.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type.startsWith('webgl') ? null : orig.call(this, type, ...args)
    }
  })
  await fallback.goto(base + '#altair-8800/program=game')
  await fallback.locator('.workbench [data-el=poster]').waitFor()
  assert.equal(await fallback.locator('.workbench [data-el=title]').textContent(), 'Dock 9')
  await fallback.locator('.workbench [data-cmd=step]').click()
  await fallback.locator('.workbench [data-el=status]').filter({ hasText: 'Stepped' }).waitFor()
  assert.deepEqual(errors, [])
  console.log('Both direct links, shared source review, 320 px and no-WebGL checks passed')
} finally { await browser.close() }
