import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { openBrowser } from '../scripts/browser.mjs'

const site = process.env.MUSEUM_SITE || pathToFileURL('dist/gallery/index.html').href
const browser = await openBrowser()
try {
  const errors = []
  const page = await browser.newPage({ viewport: { width: 1360, height: 880 }, reducedMotion: 'reduce' })
  page.on('pageerror', e => errors.push(e.message))
  await page.addInitScript(() => {
    // ASR-33 uses decodeAudioData. All other mechanical voices mix directly
    // from the PCM banks. Observe the buffers without replacing the player.
    const recordings = new WeakSet()
    const decode = AudioContext.prototype.decodeAudioData
    AudioContext.prototype.decodeAudioData = function (...args) {
      const result = decode.apply(this, args)
      result.then(buffer => recordings.add(buffer))
      return result
    }
    window.voices = []
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      window.voices.push({
        recorded: recordings.has(this.buffer), loop: this.loop,
        signature: this.buffer.getChannelData(0).slice(80, 96).join(','),
      })
      return start.apply(this, args)
    }
  })
  const reset = () => page.evaluate(() => { window.voices.length = 0 })
  const sounds = () => page.evaluate(() => window.voices)
  async function single(action, recorded) {
    await reset()
    await action()
    await page.waitForFunction(() => window.voices.length)
    const events = await sounds()
    assert.equal(events.length, 1)
    assert.equal(events[0].recorded, recorded)
    assert.equal(events[0].loop, false)
    return events[0].signature
  }
  const signatures = new Set()
  await page.goto(site + '#gallery')
  for (const id of ['h316', 'altair-8800', 'pdp8e', 'imsai-8080']) {
    await reset()
    await page.goto(site + '#' + id)
    const host = id === 'h316'
    const root = page.locator(host ? 'aside' : '.workbench[open][data-computer="' + id + '"]')
    const bit = root.locator(host ? '[data-action=bit0]' : '[data-bit="0"]')
    await bit.waitFor()
    // Only the IMSAI starts with its terminal connected, so its tube warms up.
    assert.equal((await sounds()).length, id === 'imsai-8080' ? 1 : 0, id + ' opening')
    signatures.add(await single(() => bit.click(), false))
    await reset()
    await root.locator('[data-terminal=crt]').click()
    assert.equal((await sounds()).length, id === 'imsai-8080' ? 0 : 1, id + ' terminal warms up')
    await single(() => root.getByLabel('CRT keyboard').fill('A'), false)
    if (host) continue
    const command = name => root.locator('[data-cmd="' + name + '"]').click()
    if (id === 'imsai-8080') {
      await command('workbench')
      await root.locator('[data-el=source]').fill('MVI A,7\nOUT 02H\nHLT')
      await command('assemble')
      await reset()
      await command('go')
      await page.waitForFunction(() => window.voices.length >= 2)
      assert.deepEqual((await sounds()).map(v => v.recorded), [false, false], 'Run switch and CRT bell')
    }
    await root.locator('[data-terminal=printer]').click()
    await single(() => root.getByLabel('ASR-33 keyboard').fill('B'), true)
    await command('peripherals')
    await root.locator('.wb-controls [data-peripheral=tape]').click()
    await reset()
    await command('reader-feed')
    await page.waitForFunction(() => window.voices.length >= 2)
    const recorded = (await sounds()).filter(v => v.recorded)
    assert.equal(recorded.length, id === 'imsai-8080' ? 1 : 0, id + ' device channel')
    if (id !== 'imsai-8080') {
      await reset()
      await command('punch')
      await root.locator('[data-el=activity]').filter({ hasText: 'Mounted' }).waitFor()
      const events = await sounds()
      assert.ok(events.length > 1 && events.every(v => !v.recorded && !v.loop), id + ' dedicated punch')
    }
    await command('gallery')
  }
  assert.equal(signatures.size, 4, 'Each panel selects a different mechanism')
  assert.deepEqual(errors, [])
  console.log('Panel audio passed · distinct switches, CRT and ASR-33 keys, reader and punch routing')
} finally { await browser.close() }
