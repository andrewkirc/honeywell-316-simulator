// Original mechanical effects. Short, deterministic mono buffers are built on
// first use. See docs/AUDIO.md for references and reconstruction limits.
export type HardwareEffect = 'key' | 'switch' | 'button' | 'power-on' | 'power-off'
  | 'spring' | 'head-load' | 'head-release'
  | 'case-open' | 'case-close' | 'mount' | 'eject' | 'seek' | 'read' | 'write' | 'rewind' | 'stop'
  | 'controller' | 'fire' | 'joystick' | 'paddle' | 'crt-key' | 'crt-bell' | 'crt-on' | 'crt-off'
  | 'paper-read' | 'paper-punch' | 'tty-key'

export interface SIDGate {
  voice: number
  attackDecay: number
  sustainRelease: number
  volume: number
  pulseWidth: number
  noise: boolean
}

// Contact pitch, case mode and damping are listening estimates. The few
// parameters here describe an assembly, not a pitch shift of one recording.
type Mechanism = {
  body: number
  cap: number
  metal: number
  travel: number
  deck: 'reel' | 'dectape' | 'floppy' | 'cassette' | 'paper' | 'cartridge'
  motor: number
  step: number
}
const machines: Record<string, Mechanism> = {
  h316:          { body: 183, cap: 1240, metal: .28, travel: .054, deck: 'reel',     motor: 88,  step: .023 },
  pdp8e:         { body: 337, cap: 2180, metal: .36, travel: .038, deck: 'dectape',  motor: 146, step: .015 },
  'pdp-11':      { body: 276, cap: 2540, metal: .43, travel: .034, deck: 'cartridge', motor: 100, step: .010 },
  'altair-8800': { body: 465, cap: 3750, metal: .91, travel: .026, deck: 'floppy',   motor: 106, step: .016 },
  'imsai-8080':  { body: 238, cap: 1550, metal: .58, travel: .041, deck: 'paper',    motor: 120, step: .026 },
  'pet-2001':    { body: 505, cap: 1640, metal: .08, travel: .028, deck: 'cassette', motor: 231, step: .030 },
  'apple-ii':    { body: 295, cap: 3070, metal: .52, travel: .051, deck: 'floppy',   motor: 175, step: .011 },
  'osborne-1':   { body: 375, cap: 2550, metal: .41, travel: .038, deck: 'floppy',   motor: 138, step: .019 },
  c64:           { body: 211, cap: 1850, metal: .17, travel: .061, deck: 'floppy',   motor: 122, step: .007 },
}
const adm = { body: 358, cap: 3420, metal: .53, travel: .047 }
export const effectRate = 32000
const tau = Math.PI * 2

// Each impact excites the case, the control and a band of noisy contact.
// Decay constants and delays use seconds; all layers mix into one buffer.
function instrument(duration: number, seed: number) {
  const data = new Float32Array(Math.ceil(duration * effectRate))
  const noise = () => ((seed = Math.imul(seed, 1664525) + 1013904223 | 0) / 2147483648)
  function ring(time: number, hz: number, level: number, decay: number) {
    const start = Math.round(time * effectRate)
    const n = Math.min(data.length - start, Math.ceil(decay * 7 * effectRate))
    const omega = tau * hz / effectRate, fall = Math.exp(-1 / (decay * effectRate))
    let amplitude = level
    for (let i = 0; i < n; i++) {
      data[start + i] += amplitude * Math.sin(omega * i)
      amplitude *= fall
    }
  }
  function rub(time: number, length: number, level: number, low: number, high: number, decay = 0) {
    const start = Math.round(time * effectRate), n = Math.min(data.length - start, Math.round(length * effectRate))
    const a = 1 - Math.exp(-tau * low / effectRate), b = 1 - Math.exp(-tau * high / effectRate)
    const fall = decay ? Math.exp(-1 / (decay * effectRate)) : 1
    let bottom = 0, top = 0, amplitude = level
    for (let i = 0; i < n; i++) {
      const x = noise()
      bottom += (x - bottom) * a
      top += (x - top) * b
      const envelope = decay ? Math.min(1, i / 6) : Math.sin(Math.PI * i / n)
      data[start + i] += (top - bottom) * amplitude * envelope
      amplitude *= fall
    }
  }
  function tap(t: number, body: number, cap: number, metal: number, gain: number) {
    const pitch = 1 + noise() * .038
    ring(t, body * pitch, .32 * gain, .009)
    ring(t, cap * pitch * .52, .16 * gain, .0035 + metal * .002)
    ring(t, cap * pitch, (.063 + .185 * metal) * gain, .0021 + .0054 * metal)
    ring(t, cap * 1.88, .085 * metal * gain, .006 + metal * .015)
    rub(t, .044, gain * (1.22 + metal), body * 1.31, cap * 2.22, .0039)
    rub(t + .001, .057, .52 * gain, 160, body * 3.6, .010)
  }
  function motor(t: number, length: number, hz: number, gain: number, reverse: boolean) {
    const start = Math.round(t * effectRate), n = Math.round(length * effectRate)
    let angle = 0, belt = 0, brush = 0
    // Belt modulation, harmonics and a soft coast at both ends. The rotation
    // itself is sub-audible. Motor and chassis resonances supply the sound.
    for (let i = 0; i < n; i++) {
      const x = i / n, time = i / effectRate
      const spin = Math.min(1, x * 7, (1 - x) * 3.8)
      belt += (noise() - belt) * .005
      brush += (noise() - brush) * .13
      angle += tau * hz / effectRate * (.54 + .46 * spin + .023 * Math.sin(31 * time) + belt * .54)
      const level = gain * spin * (.84 + .16 * Math.sin(31 * time) + .067 * Math.sin(76 * time))
      data[start + i] += level * (.13 * Math.sin(angle) + .091 * Math.sin(angle * 2.02)
        + .036 * Math.sin(angle * (reverse ? 5.58 : 4.73)) + .43 * (brush - belt))
    }
    rub(t, length, .71 * gain, 80, hz * 8)
    rub(t, length, .22 * gain, hz * 4, hz * 24)
  }
  function finish(peak: number) {
    // Remove DC, add weak early case reflections and keep per-event headroom.
    let average = 0, max = .0001
    for (let i = 0; i < data.length; i++) {
      average += (data[i] - average) * .009
      const result = data[i] - average + (i >= 121 ? data[i - 121] * .16 : 0) - (i >= 281 ? data[i - 281] * .09 : 0)
      data[i] = Math.tanh(result) * Math.min(1, i / 9, (data.length - 1 - i) / 182)
      max = Math.max(max, Math.abs(data[i]))
    }
    const scale = peak / max
    for (let i = 0; i < data.length; i++) data[i] *= scale
    return data
  }
  return { tap, rub, motor, ring, finish }
}

// Cap and travel are independent. A broad space bar has a second stop and
// a returning stabilizer, and a rocker stays down after the spring snaps.
export function mechanicalBuffer(machine: string, action: HardwareEffect, variant = 0) {
  const m = Object.hasOwn(machines, machine) ? machines[machine] : machines.h316
  const seed = Math.imul(m.body + variant * 703, 287341)
  if (action === 'key' || action === 'crt-key' || action === 'tty-key') {
    const k = action === 'crt-key' ? adm : m
    const long = variant >= 3, space = variant >= 6
    const { tap, rub, ring, finish } = instrument(.153, Math.imul(k.body + variant * 703, 287341))
    const cap = k.cap * (space ? .71 : long ? .81 : 1)
    const release = k.travel + variant % 3 * .0038 + (space ? .027 : long ? .012 : 0)
    const rubber = machine === 'pet-2001' && action === 'key'
    rub(.001, .013, .51, 210, cap)
    tap(.003, k.body, cap * 1.21, k.metal, rubber ? .13 : .31)
    tap(.005 + k.travel * .11, k.body * (long ? .75 : 1), cap, k.metal, .94)
    if (rubber) rub(.011, .026, .45, 190, 1120)
    else {
      ring(.013, cap * 1.62, .073 * k.metal, .034)
      rub(.017, release - .01, .28, 435, 2610)
    }
    if (long) tap(space ? .018 : .013, k.body * .86, cap * .62, .43, .6)
    tap(release, k.body * 1.15, cap * 1.23, k.metal, rubber ? .23 : .65)
    if (space) tap(release + .006, k.body * .91, cap, k.metal, .41)
    return finish(space ? .29 : long ? .27 : .22)
  }
  if (action === 'switch' || action === 'button' || action === 'controller' || action === 'fire' || action === 'joystick') {
    const { tap, rub, finish } = instrument(.145, seed)
    const toggle = action === 'switch', stick = action === 'joystick', fire = action === 'fire'
    const body = stick ? 470 : fire ? 650 : m.body
    const cap = m.cap * (toggle ? 1 : stick ? .76 : 1.16)
    // The short Altair toggle snaps across its detent ahead of the much
    // broader PDP and IMSAI paddles. The long-travel 316 key rebounds.
    const detent = !toggle ? .006 : machine === 'altair-8800' ? .007 :
      machine === 'pdp8e' ? .016 : machine === 'pdp-11' ? .010 : machine === 'imsai-8080' ? .023 : .012
    rub(0, detent + .002, .38, 400, 5200)
    tap(.002, body * 1.3, cap * 1.37, m.metal, .32)
    tap(detent, body, cap, m.metal, 1)
    if (toggle && machine !== 'h316') tap(detent + .005, body, cap * 1.29, m.metal, .23)
    else tap(stick ? .016 : m.travel, body * 1.34, cap * .79, m.metal, stick ? .23 : .58)
    return finish(toggle ? .35 : stick ? .14 : fire ? .22 : .25)
  }
  if (action === 'paddle') {
    const { rub, finish } = instrument(.086, seed)
    rub(.003, .076, .61, 260, 1270)
    rub(.013, .045, .12, 1350, 3350)
    return finish(.031)
  }
  if (action === 'crt-bell') {
    const { ring, finish } = instrument(.132, 0)
    // A counter drives the speaker at 3.6 kHz (maintenance manual, 4.3.11).
    // One note, independent of the ASR-33's mechanical bell.
    for (let i = 0; i < 8; i++) {
      ring(i * .0125, 3600, .18, .018)
      ring(i * .0125, 10800, .03, .010)
    }
    return finish(.05)
  }
  if (action === 'paper-read' || action === 'paper-punch') {
    const punch = action === 'paper-punch'
    const { tap, rub, finish } = instrument(.098, seed)
    // One short burst per batch. Optical feed has only a soft flutter.
    // PC04 and Roytron punches strike at 50 and 60 characters per second.
    const dec = machine === 'pdp8e'
    const cps = punch ? (dec ? 50 : 60) : (dec ? 300 : 240)
    rub(.001, .084, punch ? .23 : .48, 1240, 7900)
    for (let i = 0; i < Math.round(.068 * cps); i++) {
      const t = .002 + i / cps
      if (!punch) rub(t, .005, .18, 420, 4000)
      else tap(t, m.body * .73, m.cap, .68, .84)
    }
    return finish(punch ? .24 : .11)
  }
  if (action === 'power-on' || action === 'power-off') {
    const on = action === 'power-on'
    const { tap, motor, rub, finish } = instrument(on ? .47 : .31, seed)
    tap(.001, m.body * .73, m.cap * .71, m.metal, .76)
    tap(.019, m.body * .65, m.cap, m.metal, 1)
    const tube = m.deck === 'cassette' || machine === 'osborne-1' || machine === 'c64' || machine === 'apple-ii'
    if (tube) rub(.022, on ? .37 : .19, .092, 2470, 8650)
    else motor(.032, on ? .42 : .26, m.motor * .78, .31, false)
    return finish(.33)
  }
  if (action === 'case-open' || action === 'case-close') {
    const closing = action === 'case-close'
    const portable = machine === 'osborne-1'
    const { tap, rub, finish } = instrument(portable ? 1.23 : .8, seed)
    const latch = closing ? (portable ? .91 : .5) : .008
    tap(latch, m.body * .76, m.cap, .7, .81)
    if (portable) tap(latch + .117, m.body * .71, m.cap * .82, .68, .76)
    rub(.043, portable ? .83 : .49, .062, 135, 1310)
    rub(.085, .24, .11, 460, 1970)
    tap(portable ? .79 : .38, m.body * 1.09, m.cap * .6, .24, .34)
    tap((closing ? latch - .054 : portable ? .99 : .53), 128, m.cap * .36, .23, 1)
    return finish(.33)
  }
  if (action === 'mount' || action === 'eject') {
    const eject = action === 'eject'
    const { tap, rub, finish } = instrument(.489, seed)
    const deck = m.deck === 'cassette' || m.deck === 'floppy'
    const latch = eject ? .005 : .268
    rub(eject ? .101 : .002, .246, deck ? .22 : .11, 560, deck ? 4700 : 1800)
    tap(latch, m.body * .72, m.cap * .76, .42, .81)
    tap(latch + .057, m.body * .63, m.cap * .64, .24, 1)
    if (eject) tap(.342, 322, m.cap * 1.2, .26, .28)
    return finish(.31)
  }
  if (action === 'stop') {
    const { tap, rub, finish } = instrument(.19, seed)
    rub(.003, .136, .37, 119, 1790)
    tap(.021, m.body * .78, m.cap * .61, .61, .91)
    tap(.042, m.body * 1.23, m.cap, .47, .38)
    return finish(.24)
  }
  const rewind = action === 'rewind', seek = action === 'seek', writing = action === 'write'
  if (m.deck === 'cartridge') {
    // RK05: one continuous linear-motor stroke, with a pair of opposing
    // forces as the carriage accelerates and brakes. Interpolate between
    // DEC's 10 ms adjacent and 85 ms full-stroke figures (see AUDIO.md).
    const cylinders = rewind ? 200 : seek ? Math.min(200, Math.abs(variant)) : 0
    const travel = Math.sqrt(Math.max(0, cylinders - 1) / 199)
    const duration = m.step + .075 * travel
    const { ring, rub, finish } = instrument(.46, m.body)
    // A mounted pack is already turning. Same-cylinder I/O has no stroke.
    if (!cylinders) {
      ring(0, m.motor, .013, .16)
      ring(0, m.motor * 1.5, .006, .17)
      rub(0, .408, .036, 95, 740)
      return finish(.019)
    }
    const gain = .42 + .58 * travel
    const direction = variant < 0 || rewind ? -1 : 1
    const t = .032
    for (const [at, impulse] of [[t, direction], [t + duration, -direction * .83]]) {
      ring(at, m.body * .67, gain * impulse * .12, .014)
      ring(at, m.body * 1.71, gain * impulse * .052, .009)
      rub(at, .052, gain * (impulse > 0 ? .53 : .32), 180, 1650, .008)
    }
    rub(t, duration, gain * .32, 370, 2400)
    return finish(.19 * gain)
  }
  const disk = m.deck === 'floppy'
  const length = rewind ? .74 : seek ? .34 + .058 * variant : .42
  const { tap, motor, rub, finish } = instrument(length + .097, seed)
  motor(.003, length, m.motor * (rewind ? 1.57 : 1), disk ? .46 : .58, rewind)
  if (disk) {
    // Distinct head loading and a short train of carriage steps. Group large
    // seeks into a bounded gesture so an image import never queues seconds of noise.
    const steps = rewind ? 15 : seek ? 2 + 3 * variant : writing ? 3 : 2
    const level = machine === 'c64' || machine === 'apple-ii' ? .77 : .61
    if (machine === 'altair-8800') tap(.018, 144, 2130, .48, .92)
    for (let i = 0; i < steps; i++)
      tap(.048 + i * m.step, m.body * 1.43, m.cap * .75, m.metal, level * (i % 2 ? .77 : 1))
    rub(.075, length - .09, writing ? .15 : .091, 880, 4200)
  } else {
    const cassette = m.deck === 'cassette'
    tap(.003, m.body * .66, m.cap, .33, .87)
    rub(.042, length - .061, cassette ? .075 : .132, 830, rewind ? 6100 : 3960)
    if (writing) tap(.023, m.body * .73, m.cap * .83, .36, .6)
    tap(length - .056, m.body * .63, m.cap * .75, .39, .42)
  }
  return finish(seek || rewind ? .24 : .2)
}
