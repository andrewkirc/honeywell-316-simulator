import assert from 'node:assert/strict'
import { test } from 'node:test'
import { effectRate, mechanicalBuffer, type HardwareEffect } from '../src/acoustics'
import { microIds, panelIds, builtIns } from '../src/exhibits-registry'

const rms = (samples: Float32Array) => Math.sqrt(samples.reduce((sum, x) => sum + x * x, 0) / samples.length)
const peak = (samples: Float32Array) => samples.reduce((high, x) => Math.max(high, Math.abs(x)), 0)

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
