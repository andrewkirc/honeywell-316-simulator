import * as T from 'three'
import { artwork, batch, block, disc, finish, inch, place, plate, target } from '../../src/model-parts'
import { paperStrip } from '../../src/tape'
import type { TapeReader } from '../../src/workbench-view'

// A museum-made serial peripheral for the second channel of the 88-2SIO.
// The left roll carries the mounted tape. The right supplies blank stock.
const shell = finish(0xdcd8c9), navy = finish(0x213247, .51), black = finish(0x17191c)
const blue = finish(0x356697), orange = finish(0xcb5825), paper = finish(0xf3e4bb, .76)
const silver = finish(0xc7c6ba, .35, .54), steel = finish(0x777975, .46, .42)
const blank = new Uint8Array()

function enclosure(frame: T.Group) {
  block(frame, black, 0, .24, -6, 15.1, .4, 11.63, .09)
  block(frame, shell, 0, 1.8, -6.02, 15.5, 3.04, 11.96, .14)
  block(frame, shell, 0, 6.45, -7.44, 15.5, 7.07, 9.1, .19)
  block(frame, navy, 0, 6.48, -2.91, 15.02, 6.39, .22, .15)
  block(frame, navy, 0, 3.22, -1.55, 15, .33, 2.97, .065)
  for (const side of [-1, 1]) {
    for (const z of [-1, -11]) disc(frame, black, side * 6.71, .13, z, .37, .26).rotation.x = Math.PI / 2
    block(frame, shell, side * 7.59, 3.39, -1.65, .32, .84, 3.1, .08)
    const wall = place(frame, new T.Group(), side * 7.75, 0, -7.52)
    wall.rotation.y = side * Math.PI / 2
    for (let i = -12; i <= 12; i++) {
      block(wall, steel, i * .29, 7.8, 0, .125, 2.01, .022)
      block(wall, black, i * .29, 7.82, .01, .1, 1.96, .022)
    }
    for (const y of [3.7, 9.36]) {
      disc(frame, silver, side * 7.15, y, -2.78, .089, .07)
      block(frame, black, side * 7.15, y, -2.74, .116, .019, .016).rotation.z = 1.25
    }
  }
  const rear = place(frame, new T.Group(), 0, 0, -11.98)
  rear.rotation.y = Math.PI
  block(rear, steel, 0, 5.01, 0, 14.92, 8.97, .095, .04)
  for (let i = -21; i <= 21; i++) block(rear, black, i * .31, 7.82, .05, .125, 1.97, .02)
  block(rear, navy, -4.25, 2.75, .08, 2.32, .68, .11, .05)
  block(rear, silver, -4.25, 2.75, .15, 1.87, .48, .14, .065)
  for (let i = 0; i < 25; i++)
    disc(rear, black, -4.97 + (i % 13) * .12 + (i >= 13 ? .06 : 0), 2.75 + (i >= 13 ? .08 : -.08), .23, .034, .03, 7)
  for (const x of [-5.28, -3.22]) disc(rear, silver, x, 2.75, .18, .09, .22, 6)
  disc(rear, black, 5, 2.74, .16, .36, .24)
}

function frontControls(frame: T.Group, body: T.Group) {
  const names = ['reader-toggle', 'reader-feed', 'punch-toggle', 'punch-feed']
  const centers = [-3.54, -1.42, 1.42, 3.54]
  const label = artwork(1480, 255, 1, c => {
    c.fillStyle = '#1b2a3c'
    c.fillRect(0, 0, 1480, 255)
    c.fillStyle = '#d65d27'
    c.fillRect(0, 0, 1480, 52)
    c.fillStyle = '#fff7df'
    c.font = 'bold 30px Arial'
    c.fillText('S E R I A L    /    P A P E R   T A P E', 740, 27)
    c.fillRect(739, 70, 2, 163)
    c.font = 'bold 26px Arial'
    for (const [i, name] of ['READER', 'FEED', 'PUNCH', 'FEED'].entries())
      c.fillText(name, 740 + centers[i] * 100, 90)
  })
  plate(frame, 14.8, 2.55, label, 1.78).position.z = .006
  return names.map((name, i) => {
    const x = centers[i]
    const pad = place(frame, new T.Group(), x, 1.36, .04)
    block(pad, steel, 0, 0, 0, 1.58, 1.11, .15, .075)
    block(pad, black, 0, 0, .086, 1.47, 1, .16, .075)
    const button = place(body, new T.Group(), x, 1.36, .17)
    button.name = name
    block(button, i % 2 ? shell : i ? orange : blue, 0, 0, .03, 1.28, .83, .38, .092)
    if (i % 2) {
      for (let k = -1; k <= 1; k++) block(button, steel, 0, k * .108, .217, .88, .03, .023)
    } else {
      block(button, black, 0, .09, .22, .72, .17, .026, .012)
    }
    batch(button)
    const lamp = i % 2 ? undefined : finish(0x4f361f)
    if (lamp) block(button, lamp, 0, .09, .239, .63, .107, .021)
    target(body, name, x, 1.58, .35, 2.05, 1.82, .54)
    return { button, lamp }
  })
}

function station(group: T.Group, body: T.Group, base: T.Group, side: number) {
  const reader = side < 0
  const x = 3.78 * side, y = 7.2, z = -1.83, radius = 2.29
  const roll = place(body, new T.Group(), x, y, z)
  roll.name = reader ? 'Reader supply' : 'Punch supply'
  disc(base, black, x, y, -2.56, 2.54, .44, 64)
  disc(roll, paper, 0, 0, 0, radius, .99, 80)
  for (let i = 0; i < 8; i++) {
    const r = .98 + i * .177
    place(roll, new T.Mesh(new T.RingGeometry(r, r + .011, 64), steel), 0, 0, .499)
  }
  // A stamped three-spoke keeper leaves the edges of the paper roll visible.
  place(roll, new T.Mesh(new T.TorusGeometry(2.42, .083, 8, 64), silver), 0, 0, .592)
  for (let i = 0; i < 3; i++) {
    const spoke = place(roll, new T.Group(), 0, 0, .59)
    spoke.rotation.z = side * (.23 + i * 2 * Math.PI / 3)
    block(spoke, silver, 0, 1.47, 0, .34, 1.94, .09, .04)
    block(spoke, steel, 0, 1.53, .05, .13, 1.28, .02)
    disc(spoke, black, 0, 2.24, .057, .059, .041)
  }
  disc(roll, silver, 0, 0, .62, .82, .2, 48)
  disc(roll, reader ? blue : orange, 0, 0, .74, .703, .096, 48)
  disc(roll, black, 0, 0, .85, .414, .22)
  block(roll, silver, 0, 0, .99, .64, .17, .13, .058)
  batch(roll)
  const roller = place(body, new T.Group(), side * 5.86, 3.87, z)
  disc(roller, black, 0, 0, 0, .387, 1.27)
  disc(roller, silver, 0, 0, .66, .30, .14)
  block(roller, black, 0, 0, .74, .41, .061, .04)
  batch(roller)
  disc(base, black, side * 1.98, 4.74, z, .43, 1.39)
  disc(base, silver, side * 1.98, 4.74, z + .74, .31, .1)
  disc(base, steel, side * 1.98, 4.74, z + .83, .134, .11, 6)
  block(base, black, x, 3.72, z, 2.58, .69, 1.58, .08)
  block(base, silver, x, 4.09, z, 2.8, .085, 1.45, .03)
  block(base, steel, x, 4.35, z - .7, 1.47, .41, .14, .034)
  block(base, silver, x, 4.48, z, reader ? .54 : 1.03, .27, 1.58, .046)
  block(base, reader ? blue : orange, x, 4.49, z + .85, reader ? .68 : 1.17, .29, .16, .04)
  for (const d of [-1, 1]) disc(base, steel, x + d * .97, 3.73, z + .82, .08, .09, 6)
  const outlet = side * 5.99
  block(base, steel, outlet, 2.12, .066, 1.7, .41, .19, .075)
  block(base, black, outlet, 2.12, .167, 1.33, .22, .05, .046)
  // The paper turns inside the cabinet between the feed wheel and the
  // front exit. Use the same frame index on both sides of that hidden bend.
  const path = (points: number[][]) => new T.CatmullRomCurve3(
    points.map(([u, v, w]) => new T.Vector3(u * side * inch, v * inch, w * inch)))
  const supply = [[3.78, y + 2.3, z], [2.17, y + 1.64, z], [1.48, y, z],
    [1.48, 5.28, z], [1.52, 4.65, z], [1.98, 4.25, z], [3.78, 4.25, z]]
  const offset = Math.round(path(supply).getLength() / .02)
  const ribbon = paperStrip(path([...(reader ? supply : supply.slice(-1)), [5.86, 4.25, z], [6.16, 4.14, z],
    [6.27, 3.87, z], [6.27, 3.11, z]]), offset, true)
  const tail = paperStrip(path([[5.99, 2.12, .1], [5.99, 2.05, .41], [5.99, 1.72, .63],
    [6.04, .61, .78], [6.11, .21, .96], [6.26, .13, 1.39]]), -45)
  if (!reader) {
    const stock = paperStrip(path(supply), 0, true)
    stock.set({ bytes: blank, position: 0, running: false, mode: 'punch' }, true)
    group.add(stock.mesh)
  }
  group.add(ribbon.mesh, tail.mesh)
  let previous = 0, remaining = 0
  return {
    set(bytes: ArrayLike<number>, position: number, running: boolean, instant: boolean) {
      const delta = position - previous
      previous = position
      // Bound a rewind or an entire CPU transfer to at most one turn.
      const distance = remaining + delta * .1
      remaining = instant ? 0 : distance % (2 * Math.PI * radius)
      const skip = distance - remaining
      roll.rotation.z += side * skip / radius
      roller.rotation.z -= side * skip / .387
      const state = { bytes, position, running, mode: reader ? 'read' as const : 'punch' as const }
      const changed = ribbon.set(state, instant)
      return tail.set({ ...state, mode: 'read' }, instant) || changed
    },
    update(dt: number) {
      const step = T.MathUtils.clamp(remaining, -26 * dt, 26 * dt)
      remaining -= step
      roll.rotation.z += side * step / radius
      roller.rotation.z -= side * step / .387
      const moving = ribbon.update(dt)
      return tail.update(dt) || moving || Math.abs(remaining) > .0001
    },
  }
}

export function makeReader(): TapeReader {
  const group = new T.Group()
  group.name = 'Serial paper tape reader and punch'
  group.userData.action = 'tape'
  const body = place(group, new T.Group(), 0, 0, 0)
  body.scale.setScalar(inch)
  const frame = place(body, new T.Group(), 0, 0, 0)
  enclosure(frame)
  const controls = frontControls(frame, body)
  const reader = station(group, body, frame, -1)
  const punch = station(group, body, frame, 1)
  batch(frame)
  group.traverse(o => {
    if (o instanceof T.Mesh && o.material.visible) o.castShadow = o.receiveShadow = true
  })
  reader.set(new TextEncoder().encode(':100000003E41D31176000000000000000000000017'), 16, false, true)
  punch.set(blank, 0, false, true)
  let last = ''
  return {
    group,
    set(s, held, instant) {
      const punching = s.activity === 'punch' || s.recording === 'device'
      const keys = [s.readerEnabled, held === 'reader-feed', punching, held === 'punch-feed']
      const identity = keys.join()
      const pressed = identity !== last
      if (pressed) {
        last = identity
        controls.forEach(({ button, lamp }, i) => {
          button.position.z = keys[i] ? .056 : .17
          lamp?.emissive.setHex(keys[i] ? 0xffba38 : 0)
        })
      }
      const read = reader.set(s.activity === 'punch' ? blank : s.tape.bytes,
        s.readerPosition, s.busy && s.activity === 'load', instant)
      const wrote = punch.set(punching ? s.frames : blank, punching ? s.cursor : 0, punching && !s.paused, instant)
      return pressed || read || wrote
    },
    update(dt) {
      const reading = reader.update(dt)
      return punch.update(dt) || reading
    },
  }
}
