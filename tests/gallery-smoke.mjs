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
  async function galleryReader() {
    await tool('tapes')
    assert.equal(await page.getAttribute('[data-tab=peripherals]', 'aria-pressed'), 'true')
    await click('aside [data-peripheral=tape]')
  }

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

  async function homeLink(header) {
    const link = page.locator(header).getByRole('link', { name: '3D Museum of Computing', exact: true })
    await link.waitFor()
    assert.equal(await link.getAttribute('href'), '#gallery/list')
    assert.ok(await link.evaluate(el => {
      const box = el.getBoundingClientRect()
      const controls = el.closest('h1').nextElementSibling.getBoundingClientRect()
      return box.left >= 0 && box.right < controls.left && controls.right <= innerWidth + 1
    }), 'Museum name and controls must fit in ' + header)
    return link
  }

  async function checkList() {
    await visible('#gallery[open] #computers.as-list')
    assert.equal(new URL(page.url()).hash, '#gallery/list')
    assert.equal(await page.getAttribute('#gallery-list', 'aria-pressed'), 'true')
    assert.equal(await page.getAttribute('#gallery-grid', 'aria-pressed'), 'false')
    assert.equal(await page.title(), '3D Museum of Computing')
    await visible('#gallery-heading:focus')
  }

  async function details(id, name) {
    await machine(id)
    await checkWidth('.workbench[open]')
    await homeLink('.workbench[open] .wb-top')
    assert.match(await page.locator('.workbench[open] .history-name').innerText(), name)
    assert.equal(new URL(page.url()).hash, '#' + id + '/history')
    assert.equal(await page.getAttribute('.workbench[open] [data-cmd=history]', 'aria-pressed'), 'true')
    await visible('.workbench[open] .machine-history h2')
    await click('.workbench[open] [data-cmd=console]')
    await visible('.workbench[open] [data-page=console]')
    await page.keyboard.press('Escape')
    await hidden('.workbench[open]')
    await visible('#gallery[open]')
  }

  // The museum opens on the collection. An address can name any computer.
  await page.goto(base)
  await visible('#gallery[open]')
  assert.equal(await page.title(), '3D Museum of Computing')
  await page.goto('about:blank')
  await page.goto(base + '#h316')
  await visible('#run')
  assert.equal(await page.getAttribute('#status', 'data-status'), 'ready')
  await hidden('#gallery')
  assert.equal(await page.title(), 'Honeywell 316 · 3D Museum of Computing')
  // Modify live state and leave an unassembled draft so a reload cannot pass unnoticed.
  const original = await page.textContent('#r0')
  await click('#lamps [data-action="bit0"]')
  const edited = await page.textContent('#r0')
  assert.notEqual(edited, original)
  await click('[data-tab=workbench]')
  const draft = 'ORG 100\nHLT\n; Unsaved gallery test'
  await page.fill('#source', draft)
  await (await homeLink('body > header')).press('Enter')
  await checkList()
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
  assert.equal(await page.textContent('#history .history-name'), 'Honeywell 316')
  assert.equal(await page.textContent('#history .history-name b'), '316')
  await click('#history [data-inspect=printer]')
  await visible('#history [data-inspect=tape]')
  assert.equal(await page.textContent('#r0'), edited)
  await click('[data-tab=workbench]')
  assert.equal(await page.inputValue('#source'), draft)

  // An unfinished source load must never replace the H316 core in the gallery.
  await click('[data-tab=peripherals]')
  await click('aside [data-peripheral=tape]')
  await page.selectOption('#tape-reel', { label: 'Lunar landing' })
  await click('#tape-read')
  await page.waitForFunction(() => parseInt(document.querySelector('#tape-counter').textContent) > 0)
  await click('#gallery-open')
  const at = await page.textContent('#tape-counter')
  await details('pdp8e', /PDP.8\/?E/i)
  await galleryReader()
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
  const visitor = page.locator('#museum-guide')
  const source = page.locator('.gallery-top').getByRole('link', { name: /GitHub repository/ })
  const repo = 'https://github.com/andrewkirc/3d-museum-of-computing'
  assert.equal(await visitor.locator('a').filter({ hasText: 'Project on GitHub' }).getAttribute('href'), repo)
  assert.equal(await visitor.locator('a').filter({ hasText: 'recording credits' }).getAttribute('href'), repo + '/blob/main/src/sounds/CREDITS.md')
  assert.equal(await source.getAttribute('href'), repo)
  assert.equal(await source.getAttribute('target'), '_blank')
  assert.ok(await source.isVisible())
  await layout('grid')
  await (await homeLink('.gallery-top')).click()
  await checkList()
  await page.reload()
  await checkList()
  await layout('list')
  await layout('grid')
  assert.equal(new URL(page.url()).hash, '#gallery')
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
  await galleryReader()
  await hidden('#gallery')
  await visible('#tape')

  await page.goto('about:blank')
  await page.setViewportSize({ width: 320, height: 720 })
  for (const [id, title, specs, reader, drive] of [
    ['h316', 'Honeywell 316', '1969  /  16-bit  /  4K words', 'Paper tape', 'Magnetic tape'],
    ['pdp8e', 'DEC PDP-8/E', '1970  /  12-bit  /  4K words', 'PC04', 'TU56H'],
    ['altair-8800', 'Altair 8800', '1975  /  8-bit  /  4 KB', 'Roytron', '88-DCDD'],
  ]) {
    await page.goto(base + '#' + id + '/history')
    const h = id === 'h316'
    const root = h ? 'aside' : '.workbench[open]'
    const article = page.locator(root + ' .machine-history')
    const bar = root + (h ? ' > nav' : ' .wb-tabs')
    await checkWidth(bar)
    assert.deepEqual(await page.locator(bar + ' button').allInnerTexts(), ['History', 'Try it', 'Peripherals', 'Workbench'])
    for (const selector of h ? ['#run', '#step', '#speed', '#count'] :
      ['[data-cmd=go]', '[data-cmd=step]', '[data-el=rate]', '[data-el=status]']) {
      await hidden(root + ' ' + selector)
    }
    await checkWidth(root + ' .machine-history')
    assert.equal(await article.locator('h2').innerText(), title)
    assert.equal(await article.locator('.history-label').first().textContent(), specs)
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
    await (await homeLink(h ? 'body > header' : root + ' .wb-top')).click()
    await checkList()
    await hidden('.workbench[open]')
    await layout('grid')
    await page.goto('about:blank')
  }
  await page.goto(base + '#h316/program=lunar')
  await visible('#run')
  assert.equal(await page.getAttribute('#status', 'data-status'), 'ready')
  assert.equal(await page.textContent('#title'), 'Lunar landing')
  await hidden('#gallery')
  assert.deepEqual(problems, [])
  console.log('Offline gallery passed · layouts, history, citations, accessory views, guide, library, tape, draft, register and links')
} finally {
  await browser.close()
}
