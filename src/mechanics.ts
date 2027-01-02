import { effectRate, type HardwareEffect, type SIDGate } from './acoustics'
import { speaker, gate } from './acoustics-tone'
import { recordingBank } from './field-recordings'
import { hardwareBuffer } from './hardware-audio'
import { panelIds } from './exhibits-registry'
export type { HardwareEffect } from './acoustics'

// Recordings, sample edits and Creative Commons terms are in sounds/CREDITS.md.
const takes = recordingBank(import.meta.glob<string>('./sounds/field/*.wav', { eager: true, query: '?inline', import: 'default' }))
// The ASR-33 has its own set of complete, asynchronous one-shots and a motor loop.
const clips = import.meta.glob<string>('./sounds/*.wav', { eager: true, query: '?url', import: 'default' })
const volume = {
  print1: 0.49,
  print2: 0.49,
  print3: 0.49,
  space: 0.33,
  key1: 0.43,
  key2: 0.43,
  key3: 0.43,
  key4: 0.43,
  key5: 0.43,
  return: 0.55,
  return2: 0.55,
  return3: 0.55,
  feed: 0.38,
  bell: 0.25,
  on: 0.5,
  off: 0.5,
  read: 0.4,
  punch: 0.48,
  motor: 0.06,
}
type Effect = keyof typeof volume
type Voice = { voice: AudioScheduledSourceNode; gain: GainNode }
const automatic = new Set<HardwareEffect>(['mount', 'seek', 'read', 'write', 'paper-read', 'paper-punch', 'crt-bell', 'head-load', 'head-release'])
const transport = new Set<HardwareEffect>(['seek', 'read', 'write', 'rewind', 'stop', 'mount', 'eject'])
const intervals: Partial<Record<HardwareEffect, number>> = {
  key: .021, 'crt-key': .021, 'crt-bell': .22, 'paper-read': .068, 'paper-punch': .068,
  controller: .067, paddle: .079, joystick: .076, seek: .108, read: .19, write: .19, rewind: .22,
  'case-open': .32, 'case-close': .32, 'crt-on': .05, 'crt-off': .05,
}
type SessionNavigator = Navigator & { audioSession?: { type: string } }

export class Mechanics {
  private context?: AudioContext
  private previousSession?: string
  private master?: GainNode
  private samples = new Map<Effect, Promise<AudioBuffer | undefined>>()
  private motor?: Voice
  private readonly voices = new Set<Voice>()
  private readonly channels = new Map<string, Voice>()
  private readonly cache = new Map<string, AudioBuffer>()
  private serial = 0
  private machine = 'h316'
  private generation = 0
  private visible = true
  private enabled = true
  private spinning = false
  private last = new Map<string, number>()
  private strike = 0
  private key = 0
  private carriage = 0
  private detent = 0

  // Safari otherwise treats Web Audio as ambient sound, muted by the ring switch.
  // Give back the previous session when the simulator is muted or in the background.
  private playback(active: boolean) {
    try {
      const session = (navigator as SessionNavigator).audioSession
      if (!session) return
      if (active && session.type !== 'playback') {
        const previous = session.type
        session.type = 'playback'
        this.previousSession = previous
      } else if (!active && this.previousSession !== undefined) {
        if (session.type === 'playback') session.type = this.previousSession
        this.previousSession = undefined
      }
    } catch {
      // Audio Session is optional. Web Audio still works with the browser's default policy.
    }
  }

  private resume(ctx: AudioContext) {
    // WebKit can also report "interrupted" after a call or switching apps.
    // A rejected automatic resume must not prevent a retry on the next gesture.
    if (ctx.state !== 'running' && ctx.state !== 'closed') void ctx.resume().catch(() => {})
  }

  visibility(visible: boolean) {
    this.visible = visible
    if (!this.context) return
    if (visible) this.unlock()
    else {
      this.silence()
      this.playback(false)
      if (this.context.state === 'running') void this.context.suspend().catch(() => {})
    }
  }

  select(id: string) {
    if (this.machine === id) return
    this.silence()
    this.cache.clear()
    this.machine = id
    if (id === 'gallery') this.playback(false)
  }

  private get audible() {
    return this.enabled && this.visible && !document.hidden && this.machine !== 'gallery'
  }

  unlock() {
    if (!this.audible || !window.AudioContext) return
    this.playback(true)
    if (this.context) {
      this.resume(this.context)
      return this.teletypeSamples(this.context)
    }
    let ctx: AudioContext
    try {
      ctx = this.context = new AudioContext()
    } catch {
      this.playback(false)
      return
    }
    this.resume(ctx)
    this.master = ctx.createGain()
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -10
    limiter.knee.value = 5
    limiter.ratio.value = 6
    limiter.attack.value = .002
    limiter.release.value = .1
    this.master.connect(limiter).connect(ctx.destination)
    this.teletypeSamples(ctx)
  }

  private teletypeSamples(ctx: AudioContext) {
    if (this.samples.size || !panelIds.some(id => id === this.machine)) return
    for (const name of Object.keys(volume) as Effect[]) {
      const url = clips['./sounds/' + name + '.wav']
      const load = async () => {
        if (url.startsWith('data:')) {
          const data = atob(url.slice(url.indexOf(',') + 1))
          return ctx.decodeAudioData(Uint8Array.from(data, (ch) => ch.charCodeAt(0)).buffer)
        }
        return ctx.decodeAudioData(await (await fetch(url)).arrayBuffer())
      }
      this.samples.set(
        name,
        load().catch(() => undefined),
      )
    }
  }

  enable(value: boolean) {
    this.enabled = value
    if (value) this.unlock()
    if (this.master && this.context)
      this.master.gain.setTargetAtTime(value ? 1 : 0, this.context.currentTime, 0.006)
    if (!value) {
      this.silence()
      this.playback(false)
    }
  }

  private retire(item: Voice, duration = .007) {
    const now = item.gain.context.currentTime
    const gain = item.gain.gain
    if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(now)
    else {
      const level = gain.value
      gain.cancelScheduledValues(now)
      gain.setValueAtTime(level, now)
    }
    gain.setTargetAtTime(0, now, Math.max(.001, duration / 5))
    item.voice.stop(now + duration)
  }

  /** Stop everything, or all but one channel that belongs to another device. */
  silence(except?: string) {
    // Ignore any slow sample decode that resolves after leaving an exhibit.
    this.generation++
    this.spinning = false
    this.motor = undefined
    const kept = except && this.channels.get(except)
    for (const item of this.voices) if (item !== kept) this.retire(item)
    this.last.clear()
    this.channels.clear()
    if (kept) this.channels.set(except, kept)
  }

  private start(voice: AudioScheduledSourceNode, gain: GainNode, channel?: string) {
    const item = { voice, gain }
    if (channel) {
      const previous = this.channels.get(channel)
      if (previous) this.retire(previous)
      this.channels.set(channel, item)
    }
    voice.onended = () => {
      this.voices.delete(item)
      if (channel && this.channels.get(channel) === item) this.channels.delete(channel)
      voice.disconnect()
      gain.disconnect()
    }
    gain.connect(this.master!)
    this.voices.add(item)
    voice.start()
    return item
  }

  private ready(group: string, interval: number) {
    if (!this.audible || !this.context || !this.master || this.voices.size >= 24) return
    const now = this.context.currentTime
    if (now - (this.last.get(group) ?? -Infinity) < interval) return
    this.last.set(group, now)
    return this.context
  }

  async play(name: Effect, group: string = name, interval = 0) {
    const ctx = this.ready(group, interval)
    if (!ctx) return
    const generation = this.generation
    const sample = await this.samples.get(name)
    if (generation !== this.generation || !this.audible || !sample ||
        (name === 'motor' && (!this.spinning || this.motor))) return
    const voice = ctx.createBufferSource(), gain = ctx.createGain()
    voice.buffer = sample
    voice.connect(gain)
    if (name === 'motor') {
      voice.loop = true
      gain.gain.value = 0
      gain.gain.setTargetAtTime(volume.motor, ctx.currentTime, .04)
      this.motor = this.start(voice, gain)
    } else {
      gain.gain.value = volume[name]
      if (name !== 'bell') voice.playbackRate.value = .985 + Math.random() * .03
      this.start(voice, gain)
    }
  }

  /** Browser gestures unlock audio. A CPU transfer or initial media mount
   * alone must never create or resume a context in the background. */
  effect(name: HardwareEffect, value = 0, unit = 0) {
    if (!this.audible) return
    // A tube also warms up when a link opens an exhibit. Without a gesture the
    // browser would hold the sound back and play it late, so leave it out.
    if (name === 'crt-on' && !this.context && !navigator.userActivation?.isActive) return
    if (!automatic.has(name)) this.unlock()
    if (name === 'tty-key') {
      const keys = ['key1', 'key4', 'key2', 'key5', 'key3'] as const
      void this.play(keys[this.key++ % keys.length], 'key', .027)
      return
    }
    if ((name === 'paper-read' || name === 'paper-punch') &&
        (this.machine === 'imsai-8080' || this.machine === 'h316' || this.machine === 'pdp-11')) {
      void this.play(name === 'paper-read' ? 'read' : 'punch', 'tape', .045)
      return
    }
    const transfer = transport.has(name)
    const second = transfer && this.machine === 'osborne-1' && unit === 1
    const drive = second ? 'drive-B' : 'drive-A'
    // Consecutive sectors share one spinning assembly. A motor-only transfer
    // must not cut off the carriage sound that brought the head to this track.
    const motor = name === 'read' || name === 'write'
    if (motor && this.channels.has(drive)) return
    const ctx = this.ready(second ? name + '-B' : name, intervals[name] ?? .033)
    if (!ctx) return
    const keyboard = name === 'key' || name === 'crt-key'
    const variant = keyboard ? (value === 32 ? 6 : value === 13 ? 3 : 0) + this.serial++ % 3 :
      name === 'seek' ? Math.sign(value) * Math.min(Math.abs(value), this.machine === 'pdp-11' ? 200 : 40) :
      name === 'joystick' ? Number(value === 1 || value === 8) :
      name === 'switch' || name === 'spring' || name === 'button'
        ? (value ? Number(value < 0) : this.detent++ % 2) : 0
    const key = name + '-' + variant
    let sample = this.cache.get(key)
    if (!sample) {
      const pcm = hardwareBuffer(this.machine, name, variant, takes)
      sample = ctx.createBuffer(1, pcm.length, effectRate)
      sample.getChannelData(0).set(pcm)
      // Bound memory even when scrubbing through dozens of different tracks.
      if (this.cache.size >= 40) this.cache.delete(this.cache.keys().next().value!)
      this.cache.set(key, sample)
    }
    const voice = ctx.createBufferSource(), gain = ctx.createGain()
    voice.buffer = sample
    const adjustment = keyboard ? 1 + ((value % 11) - 5) * .004 : second ? 1.032 : 1
    if (name !== 'crt-bell') voice.playbackRate.value = adjustment * (transfer ? 1 : .992 + Math.random() * .016)
    voice.connect(gain)
    // Switching a tube off cuts its warm-up short.
    this.start(voice, gain, transfer ? drive : name === 'crt-on' || name === 'crt-off' ? 'tube' : undefined)
  }

  tone(frequency: number, seconds: number, wave: OscillatorType = 'square', sid?: SIDGate) {
    if (!Number.isFinite(frequency) || !Number.isFinite(seconds) || frequency <= 0 || seconds <= 0) return
    const channel = sid ? 'sid' + (sid.voice % 3) : 'speaker'
    const ctx = this.ready(channel, .011)
    if (!ctx) return
    const sound = sid ? gate(ctx, frequency, seconds, wave, sid) : speaker(ctx, this.machine, frequency, seconds, wave)
    if (!sound) return
    const { voice, gain, end } = sound
    this.start(voice, gain, channel)
    voice.stop(end)
  }

  spin(running: boolean) {
    if (!this.audible || !this.context) running = false
    if (running === this.spinning) return
    this.spinning = running
    if (running) void this.play('motor')
    else if (this.motor) {
      this.retire(this.motor, .18)
      this.motor = undefined
    }
  }
  click() { this.effect('button') }
  frame(code: number, column: number) {
    const ch = code & 127
    if (ch === 7 || (column === 64 && ch > 31 && ch < 127)) void this.play('bell', 'bell', 0.45)
    if (ch === 13) {
      const returns = ['return', 'return2', 'return3'] as const
      void this.play(returns[this.carriage++ % returns.length], 'return', 0.12)
    }
    else if (ch === 10) void this.play('feed', 'feed', 0.09)
    else if (ch === 32 || ch === 9 || ch === 8) void this.play('space', 'strike', 0.045)
    else if (ch > 32 && ch < 127) {
      const keys = ['print1', 'print2', 'print3'] as const
      void this.play(keys[this.strike++ % keys.length], 'strike', 0.045)
    }
  }
}
