import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync, readdirSync } from 'node:fs'
import { fieldRate, recordingBank, type Take } from '../src/field-recordings'
import { hardwareBuffer } from '../src/hardware-audio'
import cues from '../src/sounds/field/cues.json'
import { effectRate, mechanicalBuffer, type HardwareEffect } from '../src/acoustics'
import { microIds, panelIds, builtIns } from '../src/exhibits-registry'

const rms = (samples: Float32Array) => Math.sqrt(samples.reduce((sum, x) => sum + x * x, 0) / samples.length)
const peak = (samples: Float32Array) => samples.reduce((high, x) => Math.max(high, Math.abs(x)), 0)

const field = 'src/sounds/field/'
const files = readdirSync(field).filter(name => name.endsWith('.wav'))
const take = recordingBank(Object.fromEntries(files.map(name => [
  './sounds/field/' + name, 'data:audio/wav;base64,' + readFileSync(field + name).toString('base64'),
])))

test('All offline recording cues match the actual PCM, including unaligned base64 boundaries', () => {
  const banks = new Set()
  for (const name of Object.keys(cues) as Take[]) {
    const [bank, offset, frames] = cues[name] as [string, number, number]
    banks.add(bank + '.wav')
    const wav = readFileSync(field + bank + '.wav')
    assert.equal(wav.toString('ascii', 36, 40), 'data')
    assert.equal(wav.readUInt16LE(20), 1)
    assert.equal(wav.readUInt16LE(22), 1)
    assert.equal(wav.readUInt32LE(24), fieldRate)
    assert.equal(wav.readUInt16LE(34), 16)
    const samples = take(name)
    assert.equal(samples.length, frames)
    assert.equal(take(name), samples)
    assert.ok(peak(samples) > .9 && peak(samples) < .93)
    for (let i = 0; i < frames; i++)
      assert.equal(samples[i], wav.readInt16LE(44 + 2 * (offset + i)) / 32768, name)
  }
  assert.deepEqual(banks, new Set(files))
})

test('Field mixes use distinct real strikes, balanced levels, silent boundaries and finite tails', () => {
  const actions: HardwareEffect[] = ['power-on','power-off','button','key','crt-key','switch','spring','head-load',
    'head-release','fire','joystick','mount','eject','case-open','case-close','read','write','seek','rewind','stop']
  for (const id of builtIns) for (const name of actions) {
    const samples = hardwareBuffer(id, name, name === 'seek' ? -35 : 0, take)
    const label = id + '/' + name
    assert.ok(peak(samples) <= .421 && rms(samples) > .001, label)
    assert.ok(samples[0] === 0 && samples.at(-1) === 0 && samples.length < effectRate * 1.4, label)
  }
  for (const id of microIds) {
    distinct([0, 1, 2, 3, 6].map(v => hardwareBuffer(id, 'key', v, take)))
    assert.notDeepEqual(hardwareBuffer(id, 'key', 0, take), mechanicalBuffer(id, 'key', 0))
  }
  distinct(panelIds.map(id => hardwareBuffer(id, 'switch', 0, take)))
  for (const id of panelIds) assert.deepEqual(hardwareBuffer(id, 'crt-key', 0, take), hardwareBuffer('h316', 'crt-key', 0, take))
})

test('Disk reads have only spindle sound and seeks carry direction and distance', () => {
  for (const id of ['pdp-11','altair-8800','apple-ii','osborne-1','c64']) {
    const spin = hardwareBuffer(id, 'read', 0, take)
    assert.deepEqual(spin, hardwareBuffer(id, 'write', 0, take))
    const near = hardwareBuffer(id, 'seek', 1, take), far = hardwareBuffer(id, 'seek', 28, take)
    assert.ok(peak(spin) < peak(near), id)
    assert.ok(rms(far) > rms(near), id)
    assert.notDeepEqual(far, hardwareBuffer(id, 'seek', -28, take))
  }
})

test('RK05 uses a single carriage sweep plus the same spindle on every cylinder', () => {
  const heard = new Set<Take>()
  const seek = (delta: number) => hardwareBuffer('pdp-11', 'seek', delta, name => {
    heard.add(name)
    return take(name)
  })
  const spin = seek(0), near = seek(1), far = seek(200)
  assert.deepEqual(spin, hardwareBuffer('pdp-11', 'read', 0, take))
  assert.deepEqual(heard, new Set(['fan8']), 'No floppy stepper or reel recordings')
  assert.deepEqual(far, seek(202), 'Reserve cylinders use the full carriage stroke')
  assert.notDeepEqual(seek(40), far)
  assert.notDeepEqual(far, seek(-200))
  // Remove the common spindle to check when the carriage alone is in motion.
  const motion = (pcm: Float32Array) => pcm.map((x, i) => x - spin[i])
  const brake = (pcm: Float32Array) => rms(motion(pcm).subarray(.115 * effectRate, .130 * effectRate))
  assert.ok(brake(far) > .01 && brake(near) < .001)
  assert.deepEqual(far.subarray(0, .03 * effectRate), spin.subarray(0, .03 * effectRate))
  distinct(['switch','spring','mount','eject'].map(name => hardwareBuffer('pdp-11', name as HardwareEffect, 0, take)))
})

function distinct(signals: Float32Array[]) {
  // Compare energy in short time slices so a simple pitch offset, amplitude
  // change or random seed alone cannot pass as a new mechanism.
  const envelopes = signals.map(pcm => {
    const bin = Math.round(.008 * effectRate)
    const out: number[] = []
    const level = rms(pcm)
    for (let i = 0; i < pcm.length; i += bin) out.push(rms(pcm.subarray(i, i + bin)) / level)
    return out
  })
  for (const [i, a] of envelopes.entries()) for (const b of envelopes.slice(i + 1)) {
    const distance = a.reduce((sum, value, j) => sum + (value - (b[j] || 0)) ** 2, 0)
    assert.ok(distance > .05, 'Repeated envelope, distance ' + distance)
  }
}

test('Mechanical textures are bounded, finite and fade to silence', () => {
  const actions: HardwareEffect[] = ['key', 'switch', 'button', 'power-on', 'power-off', 'mount', 'eject', 'stop',
    'paper-read', 'paper-punch', 'read', 'write', 'seek', 'rewind', 'controller', 'joystick', 'fire', 'paddle',
    'case-open', 'case-close', 'crt-key', 'crt-bell']
  for (const machine of builtIns) for (const event of actions) {
    const samples = mechanicalBuffer(machine, event)
    const label = machine + '/' + event
    assert.ok(samples.length > .05 * effectRate && samples.length <= 1.25 * effectRate, label)
    assert.ok(peak(samples) < .38 && rms(samples) > .002, label)
    assert.ok(samples[0] === 0 && samples.at(-1) === 0, label)
  }
})

test('Panel actions and keyboard mechanisms have distinct envelopes', () => {
  distinct(panelIds.map(id => mechanicalBuffer(id, 'switch')))
  distinct(microIds.map(id => mechanicalBuffer(id, 'key')))
  for (const id of microIds) {
    distinct([0, 3, 6].map(variant => mechanicalBuffer(id, 'key', variant)))
    assert.notDeepEqual(mechanicalBuffer(id, 'key', 1), mechanicalBuffer(id, 'key', 2))
  }
  const keyboard = mechanicalBuffer('h316', 'crt-key')
  for (const id of panelIds) assert.deepEqual(mechanicalBuffer(id, 'crt-key'), keyboard)
})

test('Transport motion, paper tape and carriage movement have distinct timing', () => {
  distinct(['c64', 'apple-ii', 'osborne-1', 'altair-8800'].map(id => mechanicalBuffer(id, 'seek', 3)))
  for (const id of ['h316', 'pdp8e', 'pet-2001']) {
    const tape = mechanicalBuffer(id, 'read')
    assert.ok(mechanicalBuffer(id, 'rewind').length > tape.length)
    assert.ok(mechanicalBuffer(id, 'seek', 3).length > mechanicalBuffer(id, 'seek', 1).length)
    assert.notDeepEqual(tape, mechanicalBuffer(id, 'write'))
  }
  for (const id of ['pdp8e', 'altair-8800']) {
    const read = mechanicalBuffer(id, 'paper-read'), punch = mechanicalBuffer(id, 'paper-punch')
    assert.ok(peak(punch) > peak(read))
  }
})
