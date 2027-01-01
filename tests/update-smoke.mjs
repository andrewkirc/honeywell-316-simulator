import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { openBrowser } from '../scripts/browser.mjs'

const file = 'dist/gallery/index.html'
const current = await readFile(file)
const build = current.subarray(0, 512).toString().match(/data-museum-build="(\d{13})"/)?.[1]
assert.ok(build, 'Build the gallery first with npm run build:gallery')
const older = String(Number(build) - 60000)
const stale = Buffer.from(current)
stale.write(older, stale.indexOf(build))
const base = 'https://museum.test/sub/'
const browser = await openBrowser()
const errors = []

// Serve the complete bundled HTML from a simulated browser cache and the
// short range response from a simulated deployment. Never use a live server.
async function fixture({ published = current, cached = stale, stuck = false, hold } = {}) {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  page.setDefaultTimeout(20000)
  page.on('pageerror', error => errors.push(error.message))
  const state = { page, published, stuck, visits: [], checks: 0 }
  await page.route('**/*', async route => {
    const request = route.request()
    const url = new URL(request.url())
    if (request.isNavigationRequest() && url.origin + url.pathname === base) {
      state.visits.push(url)
      if (state.visits.length <= (stuck ? 3 : 2)) {
        const fresh = !state.stuck && url.searchParams.get('museum-build')?.split('-')[0] === build
        return route.fulfill({ contentType: 'text/html; charset=utf-8', body: fresh ? current : cached })
      }
    } else if (url.origin + url.pathname === base + 'index.html' && request.headers().range === 'bytes=0-511') {
      state.checks++
      if (request.headers().referer || url.searchParams.has('visit')) errors.push('Leaked navigation details')
      if (hold) await hold
      if (!state.published) return route.abort('internetdisconnected')
      return route.fulfill({
        status: 206, contentType: 'text/html; charset=utf-8',
        headers: { 'Content-Range': 'bytes 0-511/' + state.published.length },
        body: state.published.subarray(0, 512),
      })
    }
    errors.push('Unexpected request or reload loop: ' + request.url())
    return route.abort()
  })
  return state
}

try {
  const fresh = await fixture()
  await fresh.page.goto(base + '?visit=class%201#pdp8e/library', { waitUntil: 'commit' })
  await fresh.page.locator('html[data-museum-build="' + build + '"] #library-dialog[open]').waitFor()
  await fresh.page.waitForLoadState('networkidle')
  assert.equal(fresh.visits.length, 2)
  assert.equal(fresh.visits[1].searchParams.get('museum-build'), build)
  assert.equal(new URL(fresh.page.url()).searchParams.has('museum-build'), false)
  assert.equal(new URL(fresh.page.url()).searchParams.get('visit'), 'class 1')
  assert.equal(new URL(fresh.page.url()).hash, '#pdp8e/library')
  assert.match(await fresh.page.textContent('#library-heading'), /PDP-8\/E/)
  await fresh.page.close()

  // A resumed Safari tab can become stale long after the original navigation.
  const resumed = await fixture({ published: stale })
  await resumed.page.goto(base + '#gallery', { waitUntil: 'networkidle' })
  assert.ok(resumed.checks > 0)
  assert.equal(resumed.visits.length, 1)
  resumed.published = current
  await resumed.page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })))
  await resumed.page.locator('html[data-museum-build="' + build + '"] #gallery[open]').waitFor()
  assert.equal(resumed.visits.length, 2)
  await resumed.page.close()

  // A foreground kiosk can update without navigation or a visibility change.
  const kiosk = await fixture({ published: stale })
  await kiosk.page.clock.install()
  await kiosk.page.goto(base, { waitUntil: 'networkidle' })
  kiosk.published = current
  await kiosk.page.clock.fastForward(300001)
  await kiosk.page.locator('html[data-museum-build="' + build + '"] #gallery[open]').waitFor()
  assert.equal(kiosk.visits.length, 2)
  await kiosk.page.close()

  // If an edge serves the stale response even on a versioned navigation,
  // allow it to catch up and retry later with a different cache key.
  const edge = await fixture({ stuck: true })
  await edge.page.clock.install()
  const firstRetry = edge.page.waitForURL(url => url.searchParams.has('museum-build'), { waitUntil: 'networkidle' })
  await edge.page.goto(base, { waitUntil: 'commit' })
  await firstRetry
  assert.equal(edge.visits.length, 2)
  edge.stuck = false
  await edge.page.clock.fastForward(300001)
  await edge.page.locator('html[data-museum-build="' + build + '"] #gallery[open]').waitFor()
  assert.equal(edge.visits.length, 3)
  assert.notEqual(edge.visits[1].search, edge.visits[2].search)
  await edge.page.close()

  // Delay the response until a real edit is at risk. A handoff must leave
  // this tab's original document and draft intact.
  let release
  const edited = await fixture({ hold: new Promise(resolve => { release = resolve }) })
  const draft = 'ORG 100\nHLT\n; Unsaved update test'
  await edited.page.goto(base + '#h316', { waitUntil: 'domcontentloaded' })
  await edited.page.click('[data-tab=workbench]')
  await edited.page.fill('#source', draft)
  release()
  const offer = edited.page.locator('#museum-update')
  await offer.waitFor()
  assert.equal(await offer.getAttribute('target'), '_blank')
  assert.equal(new URL(await offer.getAttribute('href'), base).searchParams.get('museum-build'), build)
  assert.equal(edited.visits.length, 1)
  assert.equal(await edited.page.inputValue('#source'), draft)
  await edited.page.setViewportSize({ width: 320, height: 740 })
  await edited.page.click('#gallery-open')
  await edited.page.locator('#gallery #museum-update').waitFor()
  await edited.page.click('[data-machine=pdp8e] [data-tool=programs]')
  await edited.page.locator('#library-dialog #museum-update').waitFor()
  assert.ok(await offer.evaluate(el => el.parentElement.scrollWidth <= el.parentElement.clientWidth + 1))
  await edited.page.keyboard.press('Escape')
  await edited.page.locator('.workbench[open] #museum-update').waitFor()
  await edited.page.getByRole('button', { name: 'Dismiss update' }).click()
  await edited.page.evaluate(() => window.dispatchEvent(new Event('online')))
  await edited.page.waitForLoadState('networkidle')
  assert.equal(await offer.count(), 0)
  assert.equal(await edited.page.inputValue('#source'), draft)
  assert.equal(edited.visits.length, 1)
  await edited.page.close()

  for (const options of [
    { cached: current, published: stale }, // Never downgrade.
    { published: Buffer.alloc(512) },
    { published: null },
  ]) {
    const test = await fixture(options)
    await test.page.goto(base, { waitUntil: 'networkidle' })
    assert.ok(test.checks > 0)
    assert.equal(test.visits.length, 1)
    await test.page.click('#gallery-list')
    assert.equal(await test.page.getAttribute('#gallery-list', 'aria-pressed'), 'true')
    await test.page.close()
  }

  const offline = await browser.newPage()
  offline.on('request', request => { if (/^https?:/.test(request.url())) errors.push(request.url()) })
  await offline.context().setOffline(true)
  await offline.goto(pathToFileURL(file).href, { waitUntil: 'networkidle' })
  await offline.locator('#gallery[open]').waitFor()
  assert.deepEqual(errors, [])
  console.log('Updates passed · automatic refresh, shared route, resume, drafts, failed probes, stale retry and offline')
} finally {
  await browser.close()
}
