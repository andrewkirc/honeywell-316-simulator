import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { openBrowser } from '../scripts/browser.mjs'

const browser = await openBrowser()
const problems = []
try {
  const page = await browser.newPage({ viewport: { width: 1360, height: 860 }, reducedMotion: 'reduce' })
  page.setDefaultTimeout(15000)
  page.on('pageerror', (e) => problems.push(e.message))
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) problems.push('Remote load ' + r.url())
  })
  await page.context().setOffline(true)
  const base = pathToFileURL('dist/index.html').href
  const click = (s) => page.locator(s).click()
  const visible = (s) => page.locator(s).waitFor()
  const hidden = (s) => page.locator(s).waitFor({ state: 'hidden' })
  const machine = (id) => click(`#gallery [data-machine="${id}"]`)
  const tool = (name) => click(`[data-machine="h316"] [data-tool="${name}"]`)

  async function checkWidth(selector) {
    await visible(selector)
    const overflow = await page.locator(selector).evaluate(async (el) => {
      await document.fonts.ready
      const box = el.getBoundingClientRect()
      return Math.max(el.scrollWidth - el.clientWidth, -box.left, box.right - innerWidth)
    })
    assert.ok(overflow <= 1, `${selector} overflows by ${overflow}px at ${page.viewportSize().width}px`)
  }

  async function layout(mode) {
    await click('#gallery-' + mode)
    for (const view of ['list', 'grid']) {
      assert.equal(await page.getAttribute('#gallery-' + view, 'aria-pressed'), String(view === mode))
    }
    await checkWidth('html')
    await checkWidth('#gallery')
    for (const intro of await page.locator('.gallery-intro').all()) assert.ok(await intro.isVisible())
  }

  async function details(id, name) {
    await machine(id)
    await checkWidth('.workbench[open]')
    assert.match(await page.locator('.workbench[open] [data-el=name]').innerText(), name)
    assert.equal(new URL(page.url()).hash, '#' + id + '/history')
    assert.equal(await page.getAttribute('.workbench[open] [data-cmd=history]', 'aria-pressed'), 'true')
    await visible('.workbench[open] .machine-history h2')
    await click('.workbench[open] [data-cmd=console]')
    await visible('.workbench[open] [data-page=console]')
    await page.keyboard.press('Escape')
    await hidden('.workbench[open]')
    await visible('#gallery[open]')
  }

  await page.goto(base)
  await visible('#status[data-status="ready"]')
  await hidden('#gallery')
  assert.equal(await page.title(), 'Honeywell 316 Simulator · 3D Museum of Computing')
  // Modify live state and leave an unassembled draft so a reload cannot pass unnoticed.
  const original = await page.textContent('#r0')
  await click('#lamps [data-action="bit0"]')
  const edited = await page.textContent('#r0')
  assert.notEqual(edited, original)
  await click('[data-tab="editor"]')
  const draft = 'ORG 100\nHLT\n; Unsaved gallery test'
  await page.fill('#source', draft)
  await click('#gallery-open')
  await visible('#gallery[open]')
  assert.equal(await page.locator('.gallery-top [data-tool]').count(), 0)
  assert.equal(await page.locator('[data-machine=h316] [data-tool]').count(), 2)
  assert.equal(await page.locator('[data-machine=pdp8e] [data-tool], [data-machine=altair-8800] [data-tool]').count(), 4)
  await layout('list')
  assert.match(await page.innerText('[data-machine=h316] .gallery-intro'), /ARPANET/)
  assert.match(await page.innerText('[data-machine=pdp8e] .gallery-intro'), /brain/)
  assert.match(await page.innerText('[data-machine=altair-8800] .gallery-intro'), /BASIC/)
  await details('pdp8e', /PDP.8\/?E/i)
  await layout('grid')
  await details('altair-8800', /Altair\s+8800/i)
  await machine('h316')
  await hidden('#gallery')
  assert.equal(new URL(page.url()).hash, '#h316/history')
  assert.equal(await page.getAttribute('[data-tab=history]', 'aria-pressed'), 'true')
  await hidden('#console')
  await visible('#history h2')
  await click('#history [data-inspect=printer]')
  await visible('#history [data-inspect=tape]')
  assert.equal(await page.textContent('#r0'), edited)
  await click('[data-tab="editor"]')
  assert.equal(await page.inputValue('#source'), draft)

  // An unfinished source load must never replace the H316 core in the gallery.
  await click('[data-tab=tape]')
  await page.selectOption('#tape-reel', { label: 'Lunar landing' })
  await click('#tape-read')
  await page.waitForFunction(() => parseInt(document.querySelector('#tape-counter').textContent) > 0)
  await click('#gallery-open')
  const at = await page.textContent('#tape-counter')
  await details('pdp8e', /PDP.8\/?E/i)
  await tool('tapes')
  assert.equal(await page.textContent('#tape-state'), 'Paused')
  assert.equal(await page.textContent('#tape-counter'), at)
  assert.equal(await page.textContent('#r0'), edited)
  await click('#tape-pause')
  await page.waitForFunction((value) => document.querySelector('#tape-counter').textContent !== value, at)
  await click('#tape-stop')

  // Use a fresh document to exercise the initial fragment handler, not just hashchange.
  await page.goto('about:blank')
  await page.setViewportSize({ width: 320, height: 720 })
  await page.goto(base + '#gallery')
  await visible('#gallery[open]')
  assert.equal(await page.title(), '3D Museum of Computing')
  assert.equal((await page.textContent('.museum-name')).trim(), '3D Museum of Computing')
  assert.equal(await page.getAttribute('#museum-guide a', 'href'), 'https://github.com/andrewkirc/honeywell-316-simulator')
  assert.ok(await page.locator('.museum-name').evaluate((el) =>
    el.getBoundingClientRect().right < document.querySelector('#gallery-guide').getBoundingClientRect().left))
  await layout('list')
  await layout('grid')
  await details('pdp8e', /PDP.8\/?E/i)
  await click('#gallery-guide')
  await checkWidth('#museum-guide')
  await page.keyboard.press('Escape')
  await hidden('#museum-guide')
  await visible('#gallery[open]')
  await page.getByRole('button', { name: 'View exhibit · Honeywell 316' }).press('Enter')
  await visible('#history h2')
  await click('[data-tab=console]')
  await visible('#console')
  await click('#gallery-open')
  await tool('programs')
  await hidden('#gallery')
  await visible('#library-dialog[open]')
  assert.match(await page.textContent('#library-heading'), /H316/)
  await page.keyboard.press('Escape')
  await hidden('#library-dialog')

  await page.setViewportSize({ width: 390, height: 844 })
  await click('#gallery-open')
  await layout('grid')
  await layout('list')
  await details('altair-8800', /Altair\s+8800/i)
  await tool('tapes')
  await hidden('#gallery')
  await visible('#tape')

  await page.goto('about:blank')
  await page.setViewportSize({ width: 320, height: 720 })
  for (const [id, title, reader, drive] of [
    ['h316', 'ARPANET', 'Paper tape', 'Magnetic tape'],
    ['pdp8e', 'lab', 'PC04', 'TU56H'],
    ['altair-8800', 'magazine', 'Roytron', '88-DCDD'],
  ]) {
    await page.goto(base + '#' + id + '/history')
    const h = id === 'h316'
    const root = h ? 'aside' : '.workbench[open]'
    const article = page.locator(root + ' .machine-history')
    const bar = root + (h ? ' nav' : ' .wb-tabs')
    await checkWidth(bar)
    assert.equal(await page.locator(bar + ' button').first().innerText(), 'History')
    await checkWidth(root + ' .machine-history')
    assert.ok((await article.locator('h2').innerText()).includes(title))
    for (const part of ['ASR-33', reader, drive, 'connection'])
      assert.ok((await article.innerText()).includes(part), part)
    for (const section of await article.locator('section').all()) {
      const summary = section.locator('summary')
      await summary.press('Space')
      const links = await section.locator('a').all()
      assert.ok(links.length)
      for (const link of links) {
        assert.ok(await link.isVisible())
        assert.match(await link.getAttribute('href'), /^https:\/\//)
        assert.equal(await link.getAttribute('target'), '_blank')
        assert.match(await link.getAttribute('rel'), /noopener/)
      }
      await summary.press('Enter')
    }
    for (const camera of ['printer', 'tape', 'transport', 'cable']) {
      await article.locator('[data-inspect=' + camera + ']').click()
      const selector = h ? '#' + ({ tape: 'tape-view', cable: 'line-view' }[camera] || camera)
        : root + ' [data-cmd=' + camera + ']'
      assert.equal(await page.getAttribute(selector, 'aria-pressed'), 'true')
      assert.ok(await article.isVisible())
      await article.locator('.history-resume').click()
      assert.ok(await article.locator('h3:focus').isVisible())
    }
    await page.goto('about:blank')
  }
  await page.goto(base + '#program=lunar')
  await visible('#status[data-status="ready"]')
  assert.equal(await page.textContent('#title'), 'Lunar landing')
  await hidden('#gallery')
  assert.deepEqual(problems, [])
  console.log('Offline gallery passed · layouts, history, citations, accessory views, guide, library, tape, draft, register and links')
} finally {
  await browser.close()
}
