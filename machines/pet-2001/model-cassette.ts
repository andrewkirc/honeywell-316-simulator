import * as T from 'three'
import { batch, block, disc, finish, place, target } from '../../src/model-parts'
import type { MicroState } from '../../src/micro'
import { surface } from '../../src/finishes'
import { base, black, chrome, cream, quarterTurn, insignia, part, print, recess, rect,
  rubber, screw, section, steel, text, wordmark } from './model-parts'

const shell = surface(finish(0x302f32, .52), 'resin')
const tape = surface(finish(0x41312c, .45), 'resin')

// The recorder sits almost level in a sloping cutout. Local Y runs from
// the piano keys towards the monitor. Z is normal to the recorder lid.
function transport(g: T.Group) {
  const cabinet = part(g, 'Recorder chassis')
  const sides = part(cabinet, 'Sloping escutcheon')
  sides.rotation.x = quarterTurn
  section(sides, shell, 0, 133, [[-73,-21], [-73,.3], [36,.3], [72,-20], [72,-22]], .7)
  for (const s of [-1, 1]) {
    section(sides, shell, s * 58.7, 15, [[35,-1], [36,.3], [74,-19], [74,-20], [35,-20]], .65)
  }
  block(cabinet, recess, 0, -52, -8.5, 102, 32.5, 1.7, .8).rotation.x = .512
  block(cabinet, black, 0, 18.5, 1, 130.5, 107.8, 1.4, .56)
  block(cabinet, recess, 0, 27.5, 1.77, 127.5, 86.4, 1.3, .4)
  block(cabinet, steel, 0, 27.5, 2, 104, 69, 1.2, .52)
  block(cabinet, base, 0, 28, 2.6, 100, 65, .65)
  for (const s of [-1, 1]) {
    screw(cabinet, s * 57, 64, 2.2, 2.3)
    disc(cabinet, chrome, s * 40, 7, 3.1, 2.1, 2.7)
    disc(cabinet, black, s * 21.25, 31, 3.7, 12, 1.7)
    disc(cabinet, rubber, s * 29, 1, 4.2, 5.6, 3.1)
    disc(cabinet, steel, s * 29, 1, 5.7, 2.6, 1.2)
  }
  block(cabinet, chrome, 0, .5, 4, 11, 9, 4, 1)
  block(cabinet, black, 0, 2, 6, 8.5, 2.5, 1)
  print(cabinet, 0, -28.4, 1.95, 125, 9.7, c => {
    rect(c, 0, 0, 125, 9.7, .8, '#d0d1cd')
    ;['REC','◀◀ REW','F.FWD ▶▶','PLAY ▶','■ STOP'].forEach((label, i) =>
      text(c, label, 21.5 + i * 20.5, 5, 3.25, i === 0 ? 10 : 17.3, '#202126'))
  }, 10, .4)
  batch(cabinet)
}

function door(g: T.Group) {
  const hinge = part(g, 'Spring-loaded cassette door', 0, 70, 6.6)
  const panel = part(hinge, 'Smoked window and finger lift', 0, -43.5, 0)
  const shape = new T.Shape([[-63,-43], [63,-43], [63,43], [-63,43]].map(([x,y]) => new T.Vector2(x,y)))
  shape.holes.push(new T.Path([[-35,-13], [-35,22], [35,22], [35,-13]].map(([x,y]) => new T.Vector2(x,y))))
  const rim = new T.ExtrudeGeometry(shape, { depth: 2.4, bevelThickness: .68, bevelSize: .71, bevelSegments: 3 })
  place(panel, new T.Mesh(rim, shell), 0, 0, 1.25)
  block(panel, black, 0, -42.5, 4.4, 128, 5.5, 4, .9)
  block(panel, steel, 0, -42.7, 6.55, 126.5, 4.7, .65, .24)
  print(panel, 0, -33, 4.47, 126, 13.4, c => {
    rect(c, 0, 0, 126, 13.4, .4, '#d1d2ce')
    insignia(c, 29, 6.7, 7.6, '#181920')
    wordmark(c, 37, 4.7, 65, '#181920')
  }, 9, .38)
  batch(panel)
  const window = new T.MeshStandardMaterial({ color: 0x647584, transparent: true,
    opacity: .22, depthWrite: false, roughness: .16, metalness: .15 })
  block(hinge, window, 0, -39, 2.7, 70.4, 35.5, 1.2, .49)
  target(hinge, 'media-0', 0, -34, 4, 127, 66, 5)
  target(hinge, 'eject-0', 0, -78, 4.9, 128, 21, 5)
  target(g, 'media-0', 0, 27, 3.8, 122, 80, 3)
  return hinge
}

function cassette(g: T.Group) {
  const body = part(g, 'Compact cassette • side A', 0, 31, 0)
  const ivory = surface(finish(0xe5ddc4, .48), 'resin')
  block(body, ivory, 0, -3, 4, 100, 63, 2, 1)
  print(body, 0, -2, 5.16, 94, 50, c => {
    rect(c, 0, 0, 94, 50, 4.5, '#ede6cf')
    rect(c, 0, 5, 94, 5.4, 0, '#21628f')
    rect(c, 0, 11, 94, 1.4, 0, '#bd4c2e')
    rect(c, 0, 34, 94, 11, 0, '#245982')
    rect(c, 11, 10.5, 72, 25, 12, '#3c4040')
    text(c, 'A', 6, 22, 8, 5.4, '#15181f')
    text(c, 'C60', 87, 22, 4, 10, '#202325')
    text(c, 'D A T A   •   C A S S E T T E', 47, 40, 3.8, 48, '#f5f0e6')
  }, 7)
  for (const s of [-1, 1]) {
    disc(body, black, s * 21.25, 0, 5.35, 11.65, .36, 32)
    for (const y of [-29, 23]) screw(body, s * 46, y, 5.1, 1.5)
  }
  batch(body)
  const reels = [-1, 1].map(s => {
    const hub = part(g, 'Six-lug spindle', s * 21.25, 31, 0)
    disc(hub, black, 0, 0, 5.6, 5.9, 1.5, 24)
    disc(hub, steel, 0, 0, 6.25, 2.8, .9, 16)
    disc(hub, black, 0, 0, 6.7, 1.45, .5, 12)
    const spool = part(body, 'Reel', s * 21.25, 0, 0)
    disc(spool, ivory, 0, 0, 5.73, 10.05, .55, 36)
    disc(spool, recess, 0, 0, 6.03, 6.9, .25, 30)
    for (let j = 0; j < 6; j++) {
      const angle = j * Math.PI / 3, x = Math.cos(angle), y = Math.sin(angle)
      block(hub, base, 6 * x, 6 * y, 6.48, 2.15, 1.86, .88).rotation.z = angle
      block(spool, ivory, 7.1 * x, 7.1 * y, 6.25, 2.4, 2, .36).rotation.z = angle
      disc(spool, tape, 8.39 * y, 8.39 * x, 6.05, .74, .19, 10)
    }
    batch(spool)
    batch(hub)
    const pack = disc(body, tape, s * 21.25, 0, 5.35, 1, .33, 56)
    return { hub, spool, pack }
  })
  return { body, reels }
}

export function recorder(deck: T.Group) {
  const bed = part(deck, 'Integrated cassette recorder', -129, 1.5, 0)
  block(bed, recess, 0, 0, .34, 136, 152, 1.9, .9)
  const g = part(bed, 'Transport', 0, .4, 12.35)
  g.rotation.x = -.146
  transport(g)
  const hinge = door(g)
  const { body, reels } = cassette(g)
  const keys = ['record-0', 'rewind-0', 'forward-0', 'play-0', 'stop'].map((action, i) => {
    const pivot = part(g, action, (i - 2) * 20.3, -36.6, -.97)
    block(pivot, cream, 0, -14, 0, 19.85, 28.5, 10.5, 1.05)
    block(pivot, cream, 0, -26.75, 5.3, 19.62, 2.15, 1.55, .7)
    batch(pivot)
    target(pivot, action, 0, -13.65, 2.7, 20.2, 32.8, 9)
    return pivot
  })
  let mounted = true, progress = 0, previous = 0, rewind = 0, forward = 0
  return (state: MicroState, dt: number, instant: boolean) => {
    const media = state.media[0]
    const present = !!media?.mounted
    const play = !!(present && state.power && media.active)
    const position = present ? T.MathUtils.clamp(media.position, 0, 1) : 0
    if (present && !instant && (state.pressed === 'rewind-0' || (previous > position && !position))) rewind = .66
    if (present && state.pressed === 'forward-0') { forward = .66; rewind = 0 }
    if (state.pressed === 'rewind-0') forward = 0
    if (state.pressed === 'play-0' || state.pressed === 'record-0') rewind = forward = 0
    if (!present || !state.power || instant || state.pressed === 'stop') rewind = forward = 0
    previous = position
    rewind = Math.max(0, rewind - dt)
    forward = Math.max(0, forward - dt)
    let moving = !instant && (play || rewind > 0 || forward > 0)
    const ease = (value: number, goal: number, rate: number) => {
      if (instant || Math.abs(value - goal) < .0005) return goal
      moving = true
      return T.MathUtils.damp(value, goal, rate, dt)
    }
    if (present !== mounted || instant) {
      mounted = present
      body.visible = mounted
    }
    hinge.rotation.x = ease(hinge.rotation.x, present ? 0 : -.68, 10)
    progress = ease(progress, position, 7)
    const speed = rewind ? -18 : forward ? 18 : play ? 5.1 : 0
    reels.forEach(({ hub, spool, pack }, i) => {
      const share = i ? progress : 1 - progress
      const r = Math.sqrt(11 * 11 + share * (19.6 ** 2 - 11 ** 2))
      pack.scale.set(r, r, 1)
      // Integrate each spindle independently at the same tape speed.
      // A reduced-motion update still sets a deterministic position.
      const turn = instant ? position * 23 + i * .41 : hub.rotation.z + dt * speed * 14 / r
      hub.rotation.z = spool.rotation.z = turn
    })
    keys.forEach((key, i) => {
      const pressed = key.name === state.pressed || (i === 1 && rewind > 0) || (i === 2 && forward > 0) ||
        (play && !rewind && !forward && (i === 3 || (i === 0 && media.writing)))
      key.rotation.x = ease(key.rotation.x, pressed ? .478 : .209, 42)
    })
    return moving
  }
}
