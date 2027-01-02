import { effectRate, mechanicalBuffer, type HardwareEffect } from './acoustics'
import { fieldRate, type Recording, type Take } from './field-recordings'

// Real contacts and moving parts carry the sound. The much quieter procedural
// layer represents the enclosure and any motion missing from the recording.
// All times are seconds. Each gesture fits in one cancellable Web Audio voice.
function mix(seconds: number, read: Recording) {
  const out = new Float32Array(Math.ceil(seconds * effectRate))
  function add(name: Take, at: number, level: number, speed = 1, duration = seconds,
               offset = 0, attack = .001, decay = .012, flutter = 0) {
    const pcm = read(name)
    const first = Math.round(at * effectRate)
    const length = Math.min(duration, (pcm.length / fieldRate - offset) / speed)
    const frames = Math.min(out.length - first, Math.floor(length * effectRate))
    for (let i = 0; i < frames; i++) {
      const t = i / effectRate
      const pos = (offset + t * speed) * fieldRate
      const j = Math.floor(pos)
      const sample = pcm[j] + ((pcm[j + 1] ?? 0) - pcm[j]) * (pos - j)
      const fade = Math.min(1, t / attack, (frames - i - 1) / (decay * effectRate))
      const movement = flutter ? 1 + .11 * Math.sin(2 * Math.PI * flutter * t) : 1
      out[first + i] += sample * level * fade * movement
    }
  }
  function body(machine: string, action: HardwareEffect, variant: number, amount: number) {
    const layer = mechanicalBuffer(machine, action, variant)
    for (let i = 0; i < Math.min(layer.length, out.length); i++) out[i] += layer[i] * amount
  }
  // Degaussing current from a 60 Hz supply. The steel pulls on each half cycle.
  function hum(at: number, level: number, decay: number) {
    const first = Math.round(at * effectRate)
    for (let i = 0; first + i < out.length; i++) {
      const t = i / effectRate, a = 2 * Math.PI * 120 * t
      out[first + i] += level * Math.min(1, t / .012) * Math.exp(-t / decay) *
        (Math.sin(a) + .62 * Math.sin(2 * a) + .27 * Math.sin(3 * a) + .16 * Math.sin(5 * a))
    }
  }
  function finish() {
    let peak = .42
    for (const value of out) peak = Math.max(peak, Math.abs(value))
    for (let i = 0; i < out.length; i++)
      out[i] *= .42 / peak * Math.min(1, i / 16, (out.length - i - 1) / 90)
    return out
  }
  return { add, body, hum, finish }
}

const keys: Record<string, Take[]> = {
  'pet-2001': ['pet1','pet2','pet3','pet4','pet2'],
  'apple-ii': ['apple1','apple2','apple3','apple4','apple3'],
  'osborne-1': ['osborne1','osborne2','osborne3','osborne4','osborne3'],
  c64: ['cbm1','cbm2','cbm3','cbm4','cbm5'],
  adm: ['adm1','adm2','adm3','adm4','adm3'],
}

const panels: Record<string, [Take, Take, number]> = {
  h316: ['plunger','return', .97],
  pdp8e: ['snap1','snap2', 1.09],
  'pdp-11': ['plastic2','plastic1', 1.04],
  'altair-8800': ['metal1','metal2', 1],
  'imsai-8080': ['plastic1','plastic2', .86],
}

export function hardwareBuffer(machine: string, action: HardwareEffect, variant: number, read: Recording) {
  const altair = machine === 'altair-8800', pet = machine === 'pet-2001'
  const eleven = machine === 'pdp-11'
  const apple = machine === 'apple-ii', osborne = machine === 'osborne-1'
  const keyboard = keys[action === 'crt-key' ? 'adm' : machine]
  if ((action === 'key' || action === 'crt-key') && keyboard) {
    const { add, body, finish } = mix(.289, read)
    const space = variant >= 6, enter = !space && variant >= 3
    const chiclet = pet && action === 'key'
    add(keyboard[space ? 4 : enter ? 3 : variant], 0, chiclet ? .18 : space ? .29 : enter ? .26 : .226,
      space ? .905 : enter ? .966 : 1)
    if (space || enter) add(keyboard[variant % 3], space ? .013 : .006, chiclet ? .036 : .064, .92)
    body(machine, action, variant, chiclet ? .22 : space ? .25 : .13)
    return finish()
  }
  if (action === 'switch' || action === 'button' || action === 'spring') {
    const { add, body, finish } = mix(.345, read)
    const button = action === 'button', spring = action === 'spring'
    const [down, up, speed] = panels[machine] ?? ['button1','button2',1]
    if (machine === 'h316') {
      add(down, 0, .31, button ? 1.09 : speed)
      add(up, button ? .079 : .098, .204, variant ? 1.03 : .99)
    } else if (eleven) {
      // Short plastic paddle, switch detent, then the return spring only
      // on momentary controls such as DEP and EXAM.
      add(variant ? up : down, 0, .178, speed)
      add(variant ? 'snap1' : 'snap2', .013, .167, .94)
      if (button || spring) add(variant ? down : up, .085, .16, 1.17)
    } else if (button) {
      add(variant ? 'button2' : 'button1', 0, .21)
      add('plastic1', .065, .103)
    } else {
      add(variant ? up : down, 0, altair ? .159 : .278, speed)
      if (altair) add(variant ? 'toggle2' : 'toggle1', .003, .16, .94)
      if (spring) add(variant ? down : up, .101, .187, speed * 1.06)
    }
    body(machine, button ? 'button' : 'switch', variant, altair ? .24 : .30)
    return finish()
  }
  if (action === 'power-on' || action === 'power-off') {
    const { add, body, finish } = mix(.97, read)
    const on = action === 'power-on'
    const power = machine === 'imsai-8080' ? 'rocker' : altair ? (on ? 'toggle1' : 'toggle2')
      : machine === 'h316' ? (on ? 'plunger' : 'return') : (on ? 'supply1' : 'supply2')
    add(power, 0, .32, pet ? .92 : osborne ? .83 : 1)
    if (eleven) add(on ? 'toggle1' : 'toggle2', .035, .14, .86)
    // The PET, Apple II, Osborne and C64 cool by convection, without a fan.
    if (panels[machine])
      add('pcFan', .024, .058, altair ? 1 : .88, on ? .79 : .51, 0, on ? .19 : .015, on ? .38 : .45)
    body(machine, action, 0, .24)
    return finish()
  }
  if (action === 'crt-on' || action === 'crt-off') {
    // A monochrome tube has no shadow mask to demagnetize, so it only crackles
    // as the face charges. Both color sets fire a degaussing coil first. Its
    // hum sits on even harmonics of 60 Hz mains and dies in about half a second.
    const on = action === 'crt-on', color = apple || machine === 'c64'
    const { add, hum, finish } = mix(on ? 1.9 : .62, read)
    // Less glass holds less charge: 5, 9, 12 and 13 inches.
    const face = osborne ? .66 : pet ? .87 : 1
    if (panels[machine]) add('rocker', 0, .2, on ? 1.08 : .95) // The ADM-3A has its own switch.
    if (on) {
      if (color) {
        add('thump', .022, apple ? .26 : .40, apple ? .92 : 1.08)
        add('degauss', .035, .25, 1.2)
        add('coil', .035, .15)
        hum(.03, .085, .2)
      }
      // Timed to the first light and the settling picture in tube.ts.
      const start = color ? .6 : .4
      add('static', start, .42 * face, .97, .34, 0, .05, .08)
      add('static', start + .3, .36 * face, 1.09, .31, .02, .03, .1)
      add('static', start + .58, .19 * face, .89, .57, 0, .05, .3)
    } else add('static', .045, .24 * face, 1.07, .33, 0, .01, .2)
    return finish()
  }
  if (action === 'case-open' || action === 'case-close') {
    const { add, body, finish } = mix(osborne ? 1.25 : .89, read)
    const closing = action === 'case-close'
    if (osborne) {
      add('catch1', closing ? .778 : 0, .256, 1.13)
      add('catch2', closing ? 1.036 : .259, .284)
    } else add('plastic2', closing ? .488 : 0, .154, .82)
    body(machine, action, 0, .66)
    return finish()
  }
  if (action === 'fire' || action === 'controller' || action === 'joystick') {
    const { add, body, finish } = mix(.205, read)
    if (action === 'joystick') add(variant ? 'joystick1' : 'joystick2', 0, .117, .915)
    else {
      add(apple ? 'button1' : 'plastic1', 0, .195)
      add(apple ? 'button2' : 'plastic2', .055, .142, 1.07)
    }
    body(machine, action, variant, .25)
    return finish()
  }
  if (action === 'head-load' || action === 'head-release') {
    const { add, finish } = mix(.205, read)
    add(action === 'head-load' ? 'load5' : 'toggle2', 0, .25, .78)
    add('plunger', .025, .118, 1.2)
    return finish()
  }
  const disk = altair || apple || osborne || machine === 'c64'
  if (action === 'mount' || action === 'eject') {
    const { add, body, finish } = mix(1.02, read)
    const mount = action === 'mount'
    if (eleven) {
      // The RK05 receiver lifts the cartridge as the door opens. Lower
      // it into the spindle and engage the latch in the reverse order.
      add('slide8', mount ? 0 : .297, .128, mount ? .76 : .88)
      add('shut8', mount ? .516 : 0, .235, .83)
      add(mount ? 'catch2' : 'catch1', mount ? .643 : .097, .158, .84)
      if (mount) add('fan8', .667, .049, .96, .352, 0, .115, .16, 25)
    } else if (disk) {
      const speed = osborne ? 1.24 : apple ? 1.08 : .97
      add(altair ? 'slide8' : 'slide5', mount ? 0 : .195, .14, speed * (mount ? 1 : 1.19))
      add(mount ? (altair ? 'shut8' : 'shut5') : 'load5', mount ? (altair ? .476 : .515) : 0, .32, speed)
    } else if (pet) {
      if (mount) add('cassetteIn', 0, .192)
      add(mount ? 'cassetteDoor' : 'cassetteOut', mount ? .56 : 0, .325)
    } else {
      add(mount ? 'reelStart' : 'reelStop', .072, .233, machine === 'h316' ? .78 : 1.15)
      body(machine, action, 0, .44)
    }
    return finish()
  }
  if (action === 'seek' || action === 'read' || action === 'write' || action === 'rewind') {
    if (eleven) {
      const { add, body, finish } = mix(.46, read)
      // The spindle turns at 1,500 rpm, or 25 revolutions a second.
      add('fan8', 0, .043, .96, .46, 0, .031, .163, 25)
      body(machine, 'read', 0, .59)
      if ((action === 'seek' && variant) || action === 'rewind') body(machine, action, variant, .92)
      return finish()
    }
    if (disk) return diskMotion(machine, action === 'seek' ? variant : 0, read)
    const rewind = action === 'rewind', seek = action === 'seek'
    const length = rewind ? 1.2 : seek ? .61 + .1 * Math.min(4, Math.abs(variant)) : .606
    const { add, finish } = mix(length + .136, read)
    if (pet) {
      add(action === 'write' ? 'record' : 'play', 0, .248)
      add(rewind || seek ? 'rewind' : 'capstan', .047, rewind || seek ? .086 : .06,
        seek ? 1.115 : 1, length, 0, .074, .145)
      add('stop', length - .055, .137)
    } else if (machine === 'pdp8e') {
      // TU56 uses opposing reel motors. No capstan or cassette latch.
      add('wind', 0, .044, variant < 0 || rewind ? 1.042 : .94, length, 0, .15, .1, 9)
      add('reelSlow', 0, .099, 1.038, length, 0, .15, .1, 8.4)
    } else {
      add('reelStart', 0, .161, .91)
      add(rewind || seek ? 'reelFast' : 'reelSlow', .036, .15, rewind ? 1.07 : .938, length, 0, .103, .156, 4)
      add('reelStop', length - .119, .105, 1.2, .245, .116)
    }
    return finish()
  }
  if (action === 'stop' && pet) {
    const { add, finish } = mix(.21, read)
    add('stop', 0, .28)
    return finish()
  }
  return mechanicalBuffer(machine, action, variant)
}

function diskMotion(machine: string, delta: number, read: Recording) {
  const altair = machine === 'altair-8800', apple = machine === 'apple-ii', cbm = machine === 'c64'
  const tracks = Math.min(40, Math.abs(delta))
  const spacing = altair ? .010 : cbm ? .006 : apple ? .0115 : .020
  const steps = tracks * (cbm ? 2 : 1)
  const duration = Math.max(.56, .21 + steps * spacing)
  const { add, finish } = mix(duration, read)
  add(altair ? 'fan8' : apple ? 'appleMotor' : 'pcFan', 0, altair ? .059 : .066,
    cbm ? .82 : 1, duration, 0, .055, .15, altair ? 6 : 5)
  if (!tracks) return finish()
  const reverse = delta < 0
  if (apple) {
    // A normal access from the Apple recording, never the track-zero rattle.
    if (tracks < 4) {
      for (let i = 0; i < tracks; i++) add('appleStep', .061 + i * .024, .141, reverse ? .97 : 1)
    } else add('appleSeek', .044, .18, reverse ? .978 : 1, tracks * spacing + .032, 0, .009, .024)
  } else {
    // Short slices retain the recorded contact spectrum. Trigger them at
    // the host drive's track interval, including both 1541 half-steps.
    let t = .043
    for (let i = 0; i < steps; i++) {
      // Ease into a long 1541 movement, then slow the last few half-steps.
      const extra = cbm ? Math.max(0, 5 - Math.min(i, steps - i - 1)) * .00135 : 0
      const offset = (reverse ? .118 : .057) + (i % 3) * .036
      add('pcSeek', t, (i % 2 ? .12 : .155), cbm ? 1.21 : altair ? .9 : 1,
        spacing * 1.46 + extra, offset, .001, spacing * .55)
      if (cbm || altair) add('appleStep', t, cbm ? .046 : .067, cbm ? 1.27 : .85, .018, .015, .001, .011)
      t += spacing + extra
    }
    add('pcSeek', t, .089, cbm ? 1.18 : .97, .073, .281)
  }
  return finish()
}
