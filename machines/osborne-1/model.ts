import * as T from 'three'
import type { MicroModel, MicroState } from '../../src/micro'
import { inch } from '../../src/model-parts'
import { angle, cabinet, height, lid, rim, support, thickness } from './model-cabinet'
import { drive } from './model-drive'
import { crtY, driveX, driveY, face } from './model-face'
import { ease, group } from './model-fittings'
import { cable, keyboard } from './model-keyboard'

export function makeModel(screen: HTMLCanvasElement): MicroModel {
  const exhibit = new T.Group()
  exhibit.name = 'Osborne 1 • Osborne Computer Corporation • 1981'
  const body = group(exhibit)
  body.scale.setScalar(inch)
  const { power, catches } = cabinet(body)
  const display = face(body, screen)
  const drives = [drive(body, 0), drive(body, 1)]
  const deck = group(body, 0, 0, 0, 'Detachable keyboard and front cover')
  lid(deck)
  const type = keyboard(deck)
  const flex = cable(body)
  const blend = T.MathUtils.lerp
  const half = height / 2
  const deskZ = 7.804
  const lipY = Math.sin(angle * -1) * rim
  // Coordinates of the keyboard's back edge in the raked cabinet frame.
  const edgeY = (thickness - lipY) * Math.cos(angle) - (deskZ - half) * Math.sin(angle)
  const edgeZ = (thickness - lipY) * Math.sin(angle) + (deskZ - half) * Math.cos(angle)
  let packed = 0
  function pose(progress: number) {
    const fold = ease(progress, 0, .538)
    const clip = ease(progress, .524, .633)
    const tip = ease(progress, .64, 1)
    // Lift clear of the work surface, rotate the detached keyboard, and
    // ease its lip onto the case before the two side toggles lock.
    const arc = Math.sin(Math.PI * fold)
    const rot = blend(-Math.PI / 2 + angle, -Math.PI, fold)
    const a = blend(edgeY, 0, fold) + 1.206 * arc
    const b = blend(edgeZ, rim, fold) + .456 * arc
    deck.rotation.x = rot
    deck.position.set(0, a - half * Math.cos(rot), b - half * Math.sin(rot))
    flex(deck, fold)
    for (const { side, latch } of catches) latch.rotation.y = side * 1.16 * (1 - clip)
    // Rock the closed machine up onto the rubber runners on the outside of
    // the lid. Select the lowest support point throughout the manoeuvre.
    const turn = blend(-angle, Math.PI / 2, tip)
    body.rotation.x = turn
    body.position.y = inch * support(turn)
    body.position.z = -inch * half * tip
  }

  function update(state: MicroState, dt: number, instant: boolean) {
    const goal = Number(state.open)
    const step = dt / 1.86
    const next = instant ? goal : T.MathUtils.clamp(goal, packed - step, packed + step)
    if (next !== packed) pose(packed = next)
    let moving = packed !== goal
    const tilt = state.power ? -.206 : .206
    power.rotation.x = instant ? tilt : T.MathUtils.clamp(tilt, power.rotation.x - dt * 6, power.rotation.x + dt * 6)
    display.reset.position.z = state.pressed === 'reset' ? .104 : .184
    display.power(state.glow ?? Number(state.power))
    for (const sample of drives) {
      if (sample(state, dt, instant, packed)) moving = true
    }
    if (type(state.pressed, dt, instant)) moving = true
    return moving || power.rotation.x !== tilt
  }

  pose(0)
  // Set a valid initial pose before the host measures the shadow footprint.
  const media = [0, 1].map(() => ({ mounted: true, writing: false, active: false, position: 0 }))
  update({ power: true, open: false, running: false, paddle: 0, joystick: 0, media }, 0, true)
  const front = (x: number, y: number) => ({ x: inch * x, y: inch * (lipY + y * Math.cos(angle)), z: -inch * y * Math.sin(angle) })
  const mediaView = (side: number) => ({
    ...front(driveX * side, driveY - .852), yaw: side * .126, pitch: .399, width: 1.715, height: 1.327,
  })
  return {
    group: exhibit, refresh: display.refresh, update,
    views: {
      computer: { x: -.125, y: .339, z: .245, yaw: .5, pitch: .392, width: 6.42, height: 4.1 },
      keyboard: { x: 0, y: .403, z: deskZ * inch, yaw: 0, pitch: 1.237, width: 4.61, height: 2.047,
        // On a phone, the main keys fill the width. The pad repeats the digits.
        narrow: { x: -.364, y: .403, z: deskZ * inch, yaw: 0, pitch: 1.237, width: 2.5, height: 1.1 } },
      screen: { ...front(0, crtY), yaw: 0, pitch: angle, width: .972, height: .755 },
      media0: mediaView(-1),
      media1: mediaView(1),
      rear: { x: -.163, y: .846, z: -2.319, yaw: -2.986, pitch: .148, width: 4.69, height: 2.321 },
      packed: { x: .10, y: 1.113, z: .075, yaw: .895, pitch: .306, width: 5.13, height: 4.36 },
    },
  }
}
