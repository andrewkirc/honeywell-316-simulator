import type { SIDGate } from './acoustics'

// Color the electrical signal as a small loudspeaker in its enclosure.
// These cutoffs approximate the exhibit. They are not measured responses.
const cabinets: Record<string, [number, number, number, number]> = {
  // Lower cutoff, upper cutoff, resonance and peak signal.
  'apple-ii': [270, 4260, 1490, .074],
  'osborne-1': [810, 3890, 1562.5, .05],
  'pet-2001': [190, 3460, 670, .068],
  c64: [92, 7380, 595, .075],
}
function cabinet(ctx: BaseAudioContext, id: string, source: AudioScheduledSourceNode, gain: GainNode) {
  const [lo, hi, center, level] = cabinets[id] ?? [160, 4830, 1270, .063]
  const high = ctx.createBiquadFilter(), low = ctx.createBiquadFilter(), resonance = ctx.createBiquadFilter()
  high.type = 'highpass'
  high.frequency.value = lo
  low.type = 'lowpass'
  low.frequency.value = hi
  resonance.type = 'peaking'
  resonance.frequency.value = center
  resonance.gain.value = 2.8
  resonance.Q.value = 1.35
  source.connect(high).connect(resonance).connect(low).connect(gain)
  return level
}

export function speaker(ctx: BaseAudioContext, id: string, frequency: number, seconds: number, wave: OscillatorType) {
  const start = ctx.currentTime, end = start + Math.min(2, Math.max(.012, seconds))
  const voice = ctx.createOscillator(), gain = ctx.createGain()
  const level = cabinet(ctx, id, voice, gain)
  voice.type = wave === 'custom' ? 'square' : wave
  voice.frequency.value = Math.min(12000, frequency)
  gain.gain.setValueAtTime(0, start)
  gain.gain.linearRampToValueAtTime(level, start + .002)
  gain.gain.linearRampToValueAtTime(level * .89, end - .008)
  gain.gain.linearRampToValueAtTime(0, end)
  return { voice, gain, end }
}

// Attack times in seconds from the Programmer's Reference Guide. Decay
// and release use three times the corresponding attack rate.
const rates = [.002, .008, .016, .024, .038, .056, .068, .080, .100, .25, .5, .8, 1, 3, 5, 8]
function oscillator(ctx: BaseAudioContext, frequency: number, wave: OscillatorType, pulseWidth: number) {
  const voice = ctx.createOscillator()
  voice.frequency.value = frequency
  if (wave !== 'square') voice.type = wave === 'custom' ? 'sawtooth' : wave
  else {
    // Remove DC from the pulse and band-limit to the output sample rate.
    const harmonics = Math.min(96, Math.floor(ctx.sampleRate / (2 * frequency)))
    const real = new Float32Array(harmonics + 1)
    for (let n = 1; n <= harmonics; n++)
      real[n] = 4 * Math.sin(Math.PI * n * pulseWidth / 4096) / (Math.PI * n)
    voice.setPeriodicWave(ctx.createPeriodicWave(real, new Float32Array(real.length), { disableNormalization: true }))
  }
  return voice
}

// Clock noise with the oscillator. One repeated buffer per audio context.
const noiseBuffers = new WeakMap<BaseAudioContext, AudioBuffer>()
function noise(ctx: BaseAudioContext, frequency: number) {
  let buffer = noiseBuffers.get(ctx)
  if (!buffer) {
    buffer = ctx.createBuffer(1, 32768, 32768)
    const pcm = buffer.getChannelData(0)
    let shift = 0x7ffff8
    for (let i = 0; i < pcm.length; i++) {
      shift = ((shift << 1) & 0x7fffff) | (((shift >> 22) ^ (shift >> 17)) & 1)
      pcm[i] = (shift >>> 15) / 128 - 1
    }
    noiseBuffers.set(ctx, buffer)
  }
  const voice = ctx.createBufferSource()
  voice.buffer = buffer
  voice.loop = true
  voice.playbackRate.value = 16 * frequency / buffer.sampleRate
  return voice
}

export function gate(ctx: BaseAudioContext, frequency: number, seconds: number, wave: OscillatorType, sid: SIDGate) {
  const volume = (sid.volume & 15) / 15
  if (!volume || (!sid.noise && wave === 'square' && !sid.pulseWidth)) return
  const hz = Math.max(1, Math.min(frequency, 12000))
  const voice = sid.noise ? noise(ctx, hz) : oscillator(ctx, hz, wave, sid.pulseWidth)
  const gain = ctx.createGain(), level = volume * cabinet(ctx, 'c64', voice, gain)
  const start = ctx.currentTime
  // A gate dispatch is a bounded sound event. Compress slow rates to fit
  // that event while retaining separate rise, decay, sustain and tail.
  const length = Math.min(1, Math.max(.024, seconds))
  const attack = Math.min(length * .45, rates[(sid.attackDecay >> 4) & 15])
  const decay = Math.min(length * .5, rates[sid.attackDecay & 15] * 3)
  const sustain = level * ((sid.sustainRelease >> 4) & 15) / 15
  const release = Math.min(.35, rates[sid.sustainRelease & 15] * 3)
  const end = start + length + release
  gain.gain.setValueAtTime(0, start)
  gain.gain.linearRampToValueAtTime(level, start + attack)
  gain.gain.linearRampToValueAtTime(sustain, start + attack + decay)
  gain.gain.setValueAtTime(sustain, start + length)
  if (sustain) gain.gain.exponentialRampToValueAtTime(.00001, end)
  return { voice, gain, end }
}
