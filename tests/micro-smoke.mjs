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
    if (id === 'c64') {
      // A short tap moves one cell. The same button becomes a cursor key in the letter editor.
      const arrow = name => bench.locator('[data-joy=' + name + ']')
      const stitches = async () => (await text.textContent()).split('♦').length - 1
      await page.goto(base + '#c64/program=loom')
      await bench.locator('.try-state').filter({ hasText: 'Ready' }).waitFor()
      await click('go')
      await read('♦')
      await page.waitForTimeout(400) // the first stitch ends with a pause
      for (const name of ['right', 'right', 'down']) {
        const before = await stitches()
        await arrow(name).tap()
        for (let i = 0; i < 50 && await stitches() === before; i++) await page.waitForTimeout(100)
        await page.waitForTimeout(300)
        assert.equal(await stitches(), before + 4, 'one stitch per tap')
      }
      await page.goto(base + '#c64/program=post')
      await bench.locator('.try-state').filter({ hasText: 'Ready' }).waitFor()
      await click('go')
      // Space and Return reach the machine after the view button was used.
      if (noGL) await video.focus()
      else await click('keys')
      await page.keyboard.type('hi you')
      await page.keyboard.press('Enter')
      await page.keyboard.type('abc')
      await arrow('left').tap()
      await arrow('left').tap()
      await page.keyboard.type('q')
      await read(/HI YOU\s+AQC/)
    }
    await click('gallery')
  }
  await page.close()
}
// Controls that belong to one computer: paddle dials, the Osborne's CTRL
// chords and ALPHA LOCK, and the labels that go with them.
async function portable() {
  const page = await browser.newPage({ viewport: { width: 1260, height: 850 }, reducedMotion: 'reduce' })
  page.setDefaultTimeout(20000)
  page.on('pageerror', e => errors.push(e.stack))
  const bench = page.locator('.workbench[open]')
  const cmd = name => bench.locator('[data-cmd="' + name + '"]')
  const text = bench.locator('.micro-transcript pre')
  const canvas = bench.locator('[data-el=canvas]')
  const tip = bench.locator('[data-el=tip]')
  // Find a 3D control by its hover tip.
  async function find(label) {
    await page.waitForTimeout(250)
    const spot = await canvas.evaluate((canvas, label) => {
      const tip = canvas.closest('.workbench').querySelector('[data-el=tip]')
      const b = canvas.getBoundingClientRect()
      for (let y = b.top + 20; y < b.bottom - 20; y += 11) for (let x = b.left + 20; x < b.right - 20; x += 11) {
        canvas.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, pointerType: 'mouse', bubbles: true }))
        if (!tip.hidden && tip.textContent === label) return [x + 2, y + 2]
      }
    }, label)
    assert.ok(spot, 'No 3D control named ' + label)
    return spot
  }
  const tap = async label => page.mouse.click(...await find(label))

  await page.goto(base + '#apple-ii')
  await cmd('peripherals').click()
  await bench.locator('[data-peripheral=controller]').click()
  const dial = await find('paddle')
  const slider = bench.getByLabel('Paddle position', { exact: true })
  for (const [move, value] of [[400, '255'], [-400, '0']]) {
    await page.mouse.move(...dial)
    await page.mouse.down()
    await page.mouse.move(dial[0] + move, dial[1], { steps: 8 })
    await page.mouse.up()
    assert.equal(await slider.inputValue(), value, 'the dial stops at each end')
  }
  await page.mouse.move(...dial)
  assert.equal(await tip.textContent(), 'paddle', 'turning a dial does not orbit the camera')

  await page.goto(base + '#osborne-1/basic')
  await cmd('keys').click()
  const input = bench.locator('[data-el=key]')
  await input.fill('PRINT "ABCDEF"')
  await input.press('Enter')
  await text.filter({ hasText: /^ABCDEF/m }).waitFor({ state: 'attached' })
  const first = () => text.textContent().then(t => t.split('\n')[0].trimEnd())
  const top = await first()
  await tap('ctrl')
  await tap('Right')
  await page.waitForFunction(top => document.querySelector('.workbench[open] .micro-transcript pre').textContent.split('\n')[0].trimEnd() === top.slice(1), top)
  await input.press('Control+ArrowLeft')
  assert.equal(await first(), top)
  await input.press('Control+ArrowRight')
  await input.press('Control+]')
  assert.equal(await first(), top)
  await tap('Alpha lock')
  await bench.locator('[data-el=notice]').filter({ hasText: 'Alpha lock on' }).waitFor()
  await tap('1')
  assert.equal(await input.inputValue(), '1', 'ALPHA LOCK leaves digits alone')

  await cmd('peripherals').click()
  await bench.locator('[data-peripheral=cable]').click()
  assert.match(await bench.locator('.equipment-detail').textContent(), /Power and handle.*front panel/)
  await page.goto(base + '#osborne-1/program=pouch')
  await cmd('go').click()
  assert.ok(await bench.getByRole('button', { name: 'Backspace' }).isVisible())
  await page.close()
}
async function newPage(options) {
  const page = await browser.newPage({ reducedMotion: 'reduce', ...options })
  page.setDefaultTimeout(20000)
  page.on('pageerror', e => errors.push(e.stack))
  const bench = page.locator('.workbench[open]')
  const open = async hash => {
    await page.goto(base + '#gallery')
    await page.evaluate(hash => { location.hash = hash }, hash)
    await bench.waitFor()
  }
  return { page, bench, open, click: name => bench.locator('[data-cmd="' + name + '"]').click() }
}
async function keyboard() {
  const { page, bench, open, click } = await newPage({ viewport: { width: 1260, height: 850 } })
  // No click on the screen: the exhibit itself must already hold the keyboard.
  await open('#apple-ii/basic')
  await page.keyboard.type('PRINT 2+3')
  await page.keyboard.press('Enter')
  await bench.locator('.micro-transcript pre').filter({ hasText: /^\s*5\s*$/m }).waitFor({ state: 'attached' })
  // ESC is a key on the Apple II, so it belongs to the computer while it is in use.
  await bench.locator('[data-el=key]').focus()
  await page.keyboard.press('Escape')
  assert.ok(await bench.isVisible(), 'Escape from the key field')
  await open('#apple-ii/program=train')
  await click('go')
  await bench.evaluate(el => el.focus())
  await page.keyboard.press('Escape')
  assert.ok(await bench.isVisible(), 'Escape while a program runs')
  await click('go')
  // The display goes back to its place below the button row.
  const order = () => bench.locator('.try-printer').evaluate(el => [...el.children].map(c => c.classList[0]).join())
  const before = await order()
  await click('enlarge')
  await click('shrink')
  assert.equal(await order(), before)
  await page.close()
}
async function enlarged(width, height) {
  const { page, bench, open, click } = await newPage({ viewport: { width, height }, hasTouch: height < 600 })
  for (const [id] of systems) for (const mode of ['', '/basic']) {
    await open('#' + id + mode)
    await click('enlarge')
    const dialog = bench.locator('.micro-expanded[open]')
    await dialog.waitFor()
    const at = id + mode + ' at ' + width + 'x' + height
    const fit = await dialog.evaluate(el => ({
      hidden: Math.max(el.scrollHeight - el.clientHeight, el.scrollWidth - el.clientWidth),
      screen: el.querySelector('canvas').getBoundingClientRect().height,
      field: el.querySelector('form').getBoundingClientRect().bottom,
    }))
    assert.ok(fit.hidden <= 1, at + ' · scrolls by ' + fit.hidden)
    assert.ok(fit.field <= height, at + ' · input is cut off')
    assert.ok(fit.screen >= Math.min(190, height * .55), at + ' · screen is only ' + fit.screen)
    await click('shrink')
  }
  await page.close()
}
try {
  await portable()
  await visit(1260)
  await visit(320, true)
  await keyboard()
  for (const size of [[1440, 900], [1180, 720], [390, 844], [844, 390], [667, 375]]) await enlarged(...size)
  assert.deepEqual(errors, [])
  console.log('All four personal computers passed · history, displays, input, transfers, programs, workbench and 320px fallback')
} finally { await browser.close() }
