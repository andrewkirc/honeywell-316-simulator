import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { openBrowser } from '../scripts/browser.mjs'

const base = pathToFileURL(process.argv[2] || 'dist/index.html').href
const browser = await openBrowser()
try {
  const page = await browser.newPage({ viewport: { width: 1360, height: 860 }, reducedMotion: 'reduce' })
  page.setDefaultTimeout(15000)
  const problems = []
  page.on('pageerror', error => problems.push(error.message))
  page.on('request', request => {
    if (/^https?:/.test(request.url())) problems.push('Remote request ' + request.url())
  })
  await page.context().setOffline(true)
  await page.goto(base + '#gallery')
  const gallery = page.locator('#gallery[open]')
  const search = gallery.getByRole('searchbox', { name: /Search computers/ })
  const sort = gallery.getByRole('combobox', { name: 'Sort computers' })
  const category = gallery.getByRole('combobox', { name: 'Filter by category' })
  const filter = name => gallery.locator('.gallery-filters').getByRole('button', { name })
  const cards = gallery.getByRole('article')
  const ids = () => cards.evaluateAll(items => items.map(item => item.dataset.machine))
  const view = name => gallery.getByRole('button', { name: name + ' view' }).click()
  const clear = () => gallery.getByRole('button', { name: 'Clear search' }).click()
  await search.waitFor()
  await page.evaluate(() => document.fonts.ready)
  const entries = await page.locator('#machines').evaluate(el =>
    JSON.parse(el.textContent).map(({ id, name, year, collection }) => ({ id, name, year, collection })))
  const chronological = entries.map(e => e.id)
  const compare = new Intl.Collator('en', { numeric: true, sensitivity: 'base' }).compare
  const alphabetical = [...entries].sort((a, b) => compare(a.name, b.name)).map(e => e.id)
  const total = entries.length
  for (const id of ['h316', 'pdp8e', 'pdp-11', 'altair-8800', 'imsai-8080', 'apple-ii', 'pet-2001', 'osborne-1', 'c64'])
    assert.ok(chronological.includes(id), 'Missing ' + id)

  async function checkLayout(columns) {
    const dimensions = await gallery.evaluate(root => {
      const grid = root.querySelector('#computers')
      const nodes = root.querySelectorAll('.gallery-heading, .machine-card, .gallery-actions, .gallery-info')
      return {
        columns: getComputedStyle(grid).gridTemplateColumns.split(' ').length,
        overflow: Math.max(root.scrollWidth - root.clientWidth, ...Array.from(nodes, n => n.scrollWidth - n.clientWidth)),
      }
    })
    assert.equal(dimensions.columns, columns)
    assert.ok(dimensions.overflow <= 1, 'Horizontal overflow at ' + page.viewportSize().width)
  }
  await view('Card')
  await checkLayout(4)
  assert.deepEqual(await ids(), chronological)
  await page.keyboard.press('/')
  assert.ok(await search.evaluate(el => el === document.activeElement))
  await search.fill('UNIX V6')
  assert.deepEqual(await ids(), ['pdp-11'])
  await search.fill('PDP‑8/E')
  assert.deepEqual(await ids(), ['pdp8e'])
  await search.press('Escape')
  assert.equal(await search.inputValue(), '')
  assert.ok(await gallery.isVisible())
  await search.fill('1977')
  assert.deepEqual(await ids(), entries.filter(e => e.year === 1977).map(e => e.id))
  await filter(/Personal/).click()
  await search.fill('6502')
  for (const id of ['pet-2001', 'apple-ii']) assert.ok((await ids()).includes(id))
  await view('List')
  await checkLayout(1)
  assert.equal(await search.inputValue(), '6502')
  assert.equal(await filter(/Personal/).getAttribute('aria-pressed'), 'true')
  await clear()
  assert.deepEqual(await ids(), entries.filter(e => e.collection === 'Personal').map(e => e.id))
  await filter(/^All/).click()
  await sort.selectOption('name')
  assert.deepEqual(await ids(), alphabetical)
  await search.fill('PC04')
  assert.deepEqual(await ids(), ['pdp8e'])
  await filter(/Portable/).click()
  assert.equal(await cards.count(), 0)
  assert.equal(await gallery.getByRole('status').textContent(), '0 of ' + total + ' computers')
  assert.ok(await gallery.getByText('No matching computers').isVisible())
  await gallery.getByRole('button', { name: 'Show all computers' }).click()
  assert.deepEqual(await ids(), alphabetical)
  assert.equal(await search.inputValue(), '')
  assert.ok(await search.evaluate(el => el === document.activeElement))
  await view('Card')
  assert.deepEqual(await ids(), alphabetical)
  await sort.selectOption('year')
  assert.deepEqual(await ids(), chronological)
  await filter(/Hobbyist/).click()

  // Switching breakpoints must keep the same filter, including its live count.
  await page.setViewportSize({ width: 320, height: 640 })
  assert.equal(await category.inputValue(), 'Hobbyist')
  await checkLayout(1)
  await category.selectOption('Portable')
  await search.fill('Z80')
  assert.ok((await ids()).includes('osborne-1'))
  await view('List')
  await checkLayout(1)
  await clear()
  await category.selectOption('Minicomputers')
  await search.fill('ARPANET')
  assert.deepEqual(await ids(), ['h316'])
  await search.fill('no-such-computer')
  await gallery.getByRole('button', { name: 'Show all computers' }).click()
  assert.deepEqual(await ids(), chronological)

  // Returning via Escape must resume the list at the same card and scroll offset.
  await sort.selectOption('name')
  const item = gallery.locator('[data-machine=imsai-8080] .gallery-action')
  await item.scrollIntoViewIfNeeded()
  const offset = await gallery.evaluate(el => el.scrollTop)
  assert.ok(offset > 0)
  await item.click()
  await page.locator('.workbench[open] .history-name').waitFor()
  assert.equal(new URL(page.url()).hash, '#imsai-8080/history')
  await page.keyboard.press('Escape')
  await page.locator('.workbench[open]').waitFor({ state: 'hidden' })
  assert.equal(await gallery.evaluate(el => el.scrollTop), offset)
  assert.deepEqual(await ids(), alphabetical)
  assert.equal(await gallery.locator('#gallery-list').getAttribute('aria-pressed'), 'true')

  // The gallery is the top of the museum. Escape must not reveal the page below it.
  const hash = () => new URL(page.url()).hash
  const exhibit = page.locator('.workbench[open]')
  const depth = () => page.evaluate(() => history.length)
  for (let i = 0; i < 3; i++) await page.keyboard.press('Escape')
  assert.ok(await gallery.isVisible())

  // Opening a card adds one history entry. Back, Forward and the title reuse it.
  const top = await depth()
  await item.click()
  await exhibit.waitFor()
  const opened = await depth()
  assert.ok(opened <= top + 1)
  await exhibit.locator('[data-cmd=console]').click()
  assert.equal(hash(), '#imsai-8080')
  await exhibit.locator('[data-cmd=history]').click()
  assert.equal(hash(), '#imsai-8080/history')
  await page.goBack()
  await exhibit.waitFor({ state: 'hidden' })
  assert.ok(await gallery.isVisible())
  assert.equal(await gallery.evaluate(el => el.scrollTop), offset)
  await page.goForward()
  await exhibit.waitFor()
  assert.equal(await exhibit.getAttribute('data-computer'), 'imsai-8080')
  await exhibit.locator('[data-cmd=gallery]').click()
  await exhibit.waitFor({ state: 'hidden' })
  assert.equal(await depth(), opened)

  // Enter opens an exhibit. A second press must not land on the way out.
  await item.focus()
  await page.keyboard.press('Enter')
  await exhibit.waitFor()
  assert.ok(await exhibit.evaluate(el => el === document.activeElement))
  assert.equal(await exhibit.evaluate(el => getComputedStyle(el).outlineStyle), 'none')
  await page.keyboard.press('Enter')
  assert.ok(await exhibit.isVisible())

  // Escape steps out of a text field before it leaves, and the draft warns on unload.
  const unload = () => page.evaluate(() => !window.dispatchEvent(new Event('beforeunload', { cancelable: true })))
  await exhibit.locator('[data-cmd=workbench]').click()
  assert.equal(await unload(), false)
  const source = exhibit.locator('[data-page=editor] textarea')
  await source.fill('        ORG 0\n        HLT\n')
  assert.equal(await unload(), true)
  await page.keyboard.press('Escape')
  assert.ok(await exhibit.isVisible())
  await page.keyboard.press('Escape')
  await exhibit.waitFor({ state: 'hidden' })
  assert.equal(await unload(), true)

  // The Honeywell is the page itself, and Back leaves it even under a dialog.
  await gallery.locator('[data-machine=h316] .gallery-action').click()
  await gallery.waitFor({ state: 'hidden' })
  await page.locator('[data-tab=console]').click()
  assert.equal(hash(), '#h316')
  await page.goBack()
  await gallery.waitFor()
  assert.deepEqual(problems, [])
  console.log('Offline collection passed · search, categories, sorting, layouts, keyboard, scroll and resume')
} finally {
  await browser.close()
}
