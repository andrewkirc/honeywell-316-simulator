// Recordings, sample edits and Creative Commons terms are in sounds/CREDITS.md.
// The build embeds every clip. Decode once on the first user gesture.
const clips = import.meta.glob<string>('./sounds/*.wav', { eager: true, query: '?url', import: 'default' })
const volume = {
  print1: 0.49,
  print2: 0.49,
  print3: 0.49,
  space: 0.33,
  key1: 0.43,
  key2: 0.43,
  return: 0.55,
  feed: 0.38,
  bell: 0.25,
  on: 0.5,
  off: 0.5,
  read: 0.4,
  punch: 0.48,
  motor: 0.06,
}
type Effect = keyof typeof volume
type Loop = { voice: AudioBufferSourceNode; gain: GainNode }

export class Mechanics {
  private context?: AudioContext
  private master?: GainNode
  private samples = new Map<Effect, Promise<AudioBuffer | undefined>>()
  private motor?: Loop
  private enabled = true
  private spinning = false
  private last = new Map<string, number>()
  private strike = 0
  private key = false

  unlock() {
    if (!this.enabled || !window.AudioContext) return
    if (!this.context) {
      let ctx: AudioContext
      try {
        ctx = this.context = new AudioContext()
      } catch {
        return
      }
      this.master = ctx.createGain()
      this.master.connect(ctx.destination)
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
    if (this.context.state === 'suspended') void this.context.resume().catch(() => {})
  }

  enable(value: boolean) {
    this.enabled = value
    if (value) this.unlock()
    if (this.master && this.context)
      this.master.gain.setTargetAtTime(value ? 1 : 0, this.context.currentTime, 0.006)
    if (!value) this.spin(false)
  }

  async play(name: Effect, group: string = name, interval = 0) {
    const ctx = this.context
    if (!this.enabled || !ctx || !this.master) return
    const start = ctx.currentTime
    if (start - (this.last.get(group) ?? -Infinity) < interval) return
    this.last.set(group, start)
    const sample = await this.samples.get(name)
    if (!this.enabled || !sample || (name === 'motor' && (!this.spinning || this.motor))) return
    const voice = ctx.createBufferSource()
    const gain = ctx.createGain()
    voice.buffer = sample
    voice.connect(gain).connect(this.master)
    if (name === 'motor') {
      voice.loop = true
      gain.gain.value = 0
      gain.gain.setTargetAtTime(volume.motor, ctx.currentTime, 0.04)
      this.motor = { voice, gain }
    } else {
      gain.gain.value = volume[name]
      if (name !== 'bell') voice.playbackRate.value = 0.985 + Math.random() * 0.03
    }
    voice.start()
  }
  spin(running: boolean) {
    if (!this.enabled || !this.context) running = false
    if (running === this.spinning) return
    this.spinning = running
    if (running) void this.play('motor')
    else if (this.motor) {
      const t = this.motor.voice.context.currentTime
      this.motor.gain.gain.setTargetAtTime(0, t, 0.035)
      this.motor.voice.stop(t + 0.18)
      this.motor = undefined
    }
  }
  click() {
    this.unlock()
    this.key = !this.key
    void this.play(this.key ? 'key1' : 'key2', 'key', 0.027)
  }
  frame(code: number, column: number) {
    const ch = code & 127
    if (ch === 7 || (column === 64 && ch > 31 && ch < 127)) void this.play('bell', 'bell', 0.45)
    if (ch === 13) void this.play('return', 'return', 0.12)
    else if (ch === 10) void this.play('feed', 'feed', 0.09)
    else if (ch === 32 || ch === 9 || ch === 8) void this.play('space', 'strike', 0.045)
    else if (ch > 32 && ch < 127) {
      const keys = ['print1', 'print2', 'print3'] as const
      void this.play(keys[this.strike++ % keys.length], 'strike', 0.045)
    }
  }
}
