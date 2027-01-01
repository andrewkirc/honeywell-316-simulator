import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { galleryData } from '../scripts/machines.ts'
import { openBrowser } from '../scripts/browser.mjs'

// Exercise actual scaffolded files in the offline build without putting test
// computers into the published collection or modifying a contributor's files.
const root = mkdtempSync(join(tmpdir(), 'museum-example-'))
const browser = await openBrowser()
try {
  const folder = join(root, 'machines')
  mkdirSync(folder)
  function scaffold(id, ...options) {
    execFileSync(process.execPath, ['--import', import.meta.resolve('tsx'), resolve('scripts/new-machine.ts'), id, ...options],
      { cwd: root, stdio: 'pipe' })
  }
  scaffold('h316')
  scaffold('workshop-4', '--console')
  scaffold('no-history', '--console')
  scaffold('broken-photo')
  const manifest = join(folder, 'workshop-4', 'machine.json')
  const section = {
    title: 'Teaching <four>', text: 'An example </script> exhibit.',
    sources: [{ label: 'Museum record', url: 'https://example.org/record' }],
  }
  writeFileSync(manifest, JSON.stringify({ ...JSON.parse(readFileSync(manifest, 'utf8')), history: [section] }))
  writeFileSync(join(folder, 'broken-photo/poster.png'), 'invalid image')
  const build = readFileSync('dist/index.html', 'utf8')
  const html = build.replace(/(<script type="application\/json" id="machines">).*?<\/script>/s,
    (_, tag) => tag + galleryData(folder) + '</script>')
  const file = join(root, 'index.html')
  writeFileSync(file, html)
  const page = await browser.newPage({viewport: {width: 320, height: 740}})
  page.setDefaultTimeout(10000)
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.context().setOffline(true)
  await page.goto(pathToFileURL(file).href + '#gallery')
  for (const id of ['workshop-4', 'broken-photo']) {
    const img = page.locator('[data-machine="' + id + '"] img[data-placeholder]')
    await img.waitFor()
    await img.evaluate(el => el.decode())
    assert.ok(await img.evaluate(el => el.naturalWidth > 0))
  }
  await page.click('[data-machine=workshop-4] .gallery-action')
  await page.locator('#exhibit-history h2').waitFor()
  assert.equal(await page.locator('#guest-console iframe').count(), 0)
  await page.click('#exhibit-console')
  const guest = page.frameLocator('#guest-console iframe')
  await guest.locator('#log').filter({ hasText: 'Press Run' }).waitFor()
  assert.equal(await page.textContent('#guest-name'), 'WORKSHOP 4')
  assert.doesNotMatch(await guest.locator('body').innerText(), /3D Museum of Computing/)
  // The sandboxed document can finish loading before its frame is painted.
  const step = guest.locator('#step')
  await step.click({ trial: true })
  await step.click()
  await guest.locator('#binary').filter({ hasText: /^0001$/ }).waitFor()
  await page.click('#guest-history')
  assert.equal(await page.textContent('#exhibit-history h2'), section.title)
  assert.equal(await page.textContent('#exhibit-history p'), section.text)
  assert.ok(await page.isHidden('#exhibit-display'))
  assert.ok(await page.isHidden('#exhibit-console'))
  await page.click('#exhibit-dialog .close')
  assert.equal(await guest.locator('#binary').textContent(), '0001')
  await page.locator('#guest-console').getByRole('link', { name: '3D Museum of Computing' }).click()
  await page.locator('#gallery[open] #computers.as-list').waitFor()
  await page.locator('#guest-console iframe').waitFor({ state: 'detached' })
  await page.getByRole('button', { name: 'Open console · NO HISTORY' }).click()
  await guest.locator('#step').waitFor()
  assert.ok(await page.isHidden('#guest-history'))
  await page.click('#guest-console .close')
  await page.click('[data-machine=broken-photo] .gallery-action')
  await page.locator('#exhibit-preview img[data-placeholder]').waitFor()
  assert.ok(await page.isVisible('#exhibit-display'))
  assert.ok(await page.isHidden('#exhibit-history'))
  assert.deepEqual(errors, [])
  console.log('Contributor starter passed · offline execution, missing and invalid posters at 320 px')
} finally {
  await browser.close()
  rmSync(root, { recursive: true, force: true })
}
