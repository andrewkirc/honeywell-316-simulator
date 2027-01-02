import assert from 'node:assert/strict'
import { build } from 'vite'
import { openBrowser } from '../scripts/browser.mjs'

// Bundle the actual player and the same embedded WAVs into an isolated test
// page. OfflineAudioContext renders the Web Audio graph without a sound card.
const [library] = await build({
  configFile: false, logLevel: 'silent',
  build: { write: false, lib: { entry: 'src/mechanics.ts', name: 'Acoustics', formats: ['iife'] } },
})
const browser = await openBrowser()
const errors = []
try {
  const page = await browser.newPage()
  page.on('pageerror', e => errors.push(e.message))
  await page.context().setOffline(true)
  await page.addScriptTag({ content: library.output[0].code })
  const checks = await page.evaluate(async () => {
    let graph
    window.AudioContext = class extends OfflineAudioContext {
      constructor() {
        super(1, 26240, 32000)
        graph = this
      }
    }
    const player = () => new Acoustics.Mechanics()
    const cold = player()
    cold.select('pet-2001')
    for (const event of ['mount','read','seek','write','paper-read']) cold.effect(event)
    cold.tone(440, .1)
    cold.select('gallery')
    cold.effect('button')
    const quietStart = !graph
    async function measure(id, play) {
      const device = player()
      device.select(id)
      device.unlock()
      const ctx = graph
      await play(device)
      const samples = (await ctx.startRendering()).getChannelData(0)
      let peak = 0, energy = 0, tail = 0, signature = 0
      for (const [i, v] of samples.entries()) {
        peak = Math.max(peak, Math.abs(v))
        energy += v*v
        if (i > 12800) tail += v*v
        signature += v * Math.sin(i * .18)
      }
      return { peak, rms: Math.sqrt(energy / samples.length), tail, signature }
    }
    const gate = { voice: 0, pulseWidth: 2048, volume: 15, attackDecay: 0x12, sustainRelease: 0xc9, noise: false }
    const sid = (change = {}, wave = 'square') => measure('c64', d => d.tone(331, .19, wave, { ...gate, ...change }))
    const key = (id, name) => measure(id, d => d.effect(name, 65))
    const blank = await measure('pet-2001', d => { d.enable(false); d.effect('key', 32); d.tone(440, .1) })
    const off = await measure('osborne-1', d => { d.effect('case-close'); d.select('gallery') })
    const teletype = await measure('h316', d => d.play('key1'))
    const interrupted = await measure('h316', d => {
      const loading = d.play('key1')
      d.select('apple-ii')
      return loading
    })
    const repeated = await measure('c64', d => { for (let i = 0; i < 800; i++) d.effect('key', 65) })
    const singles = await Promise.all(['pet-2001','apple-ii','osborne-1','c64'].map(id => key(id, 'key')))
    const panel = await Promise.all(['h316','pdp8e','altair-8800','imsai-8080'].map(id => key(id, 'switch')))
    return {
      quietStart, blank, off, singles, panel, repeated, teletype, interrupted,
      pulse: await sid(), narrow: await sid({ pulseWidth: 512 }), zero: await sid({ pulseWidth: 0 }),
      half: await sid({ volume: 7 }), muted: await sid({ volume: 0 }), noise: await sid({ noise: true }),
      triangle: await sid({}, 'triangle'), saw: await sid({}, 'sawtooth'),
      long: await sid({ sustainRelease: 0xce }), fast: await sid({ sustainRelease: 0xc0 }),
      apple: await measure('apple-ii', d => d.tone(440, .1)),
      osborne: await measure('osborne-1', d => d.tone(440, .1)),
      seek: await measure('apple-ii', d => { d.effect('seek', 40); d.effect('read') }),
      crt: await key('pdp8e', 'crt-bell'),
    }
  })
  assert.ok(checks.quietStart)
  for (const name of ['muted','blank','zero','interrupted']) assert.equal(checks[name].peak, 0, name)
  assert.equal(checks.off.tail, 0)
  const voices = ['pulse','narrow','triangle','noise','saw','apple','osborne','seek','crt','teletype']
  const signals = [...checks.panel, ...checks.singles, ...voices.map(key => checks[key])]
  assert.equal(new Set(signals.map(x => x.signature)).size, signals.length)
  for (const item of signals) assert.ok(item.rms > .001 && item.peak < .55, JSON.stringify(item))
  assert.ok(checks.repeated.rms < checks.singles[3].rms * 1.2)
  assert.ok(checks.half.rms < checks.pulse.rms * .6 && checks.half.rms > checks.pulse.rms * .4)
  assert.ok(checks.long.tail > checks.fast.tail + .00001)
  assert.deepEqual(errors, [])
  console.log('Web Audio rendered · eight profiles, concurrency limits, mute, release tails, CRT, speaker enclosures and SID gates')
} finally { await browser.close() }
