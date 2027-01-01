import * as T from 'three'
import { artwork, batch, block, disc, finish, inch, place, plate, target } from '../../src/model-parts'
import { paperStrip } from '../../src/tape'
import type { TapeReader } from '../../src/workbench-view'

// PC04-B reader/punch in the 10½-inch bay below the TU56H. The folded
// input crosses the optical station from right to left. The narrow vertical
// opening beside the switches is a separate path for the punch.
export function makeReader(): TapeReader {
  const group = new T.Group()
  group.name = 'PC04 · Paper tape reader and punch'
  group.position.y = 14 * inch
  group.userData.action = 'tape'
  const chassis = place(group, new T.Group(), 0, 0, 0)
  chassis.scale.setScalar(inch)
  const fixed = place(chassis, new T.Group(), 0, 0, 0)
  const black = finish(0x17171a), enamel = finish(0x29292f, .41), charcoal = finish(0x38383c, .43)
  const silver = finish(0xc5c2b9, .37, .56), chrome = finish(0xdad9ce, .26, .66)
  const ivory = finish(0xe1ddca), paper = finish(0xebd8aa), key = finish(0x47484a, .4)

  block(fixed, ivory, 0, 5.25, -.1, 18.98, 10.42, .56, .12)
  block(fixed, black, 0, 5.25, .14, 18.43, 9.99, .23, .17)
  // Cast shroud, removable paper bins, side walls and chad drawer.
  block(fixed, enamel, 0, 8.96, 1.18, 18.4, 2.51, 2.69, .29)
  block(fixed, enamel, -1.99, 1.31, 1.46, 14.38, 2.06, 2.33, .23)
  for (const x of [-8.99, 4.98]) block(fixed, charcoal, x, 4.95, 1.25, .32, 6.61, 2.18, .075)
  block(fixed, black, 5.87, .66, 1.22, 1.8, .72, 2.19, .14)
  block(fixed, enamel, 7.88, 1.31, 1.44, 2.61, 2.05, 2.36, .24)
  block(fixed, enamel, 7.89, 5.01, 1.2, 2.48, 5.81, 2.09, .13)
  block(fixed, silver, 6.52, 5.49, 1.37, .15, 4.65, 1.7, .06)
  block(fixed, black, 5.86, 6.99, 1.28, 1.2, 1.68, 1.62, .09)
  // Feed stock folds back on itself just inside each bin.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const fold = block(fixed, i % 2 ? paper : ivory, -1.96 + side * 4.86, 2.28 + i * .038,
        1.31, 3.13 + .085 * Math.sin(i), .033, 1, .012)
      fold.rotation.z = side * .018 * (i % 2 ? 1 : -1)
    }
  }
  block(fixed, enamel, -1.83, 3.52, 1.29, 4.82, 2.51, 2.33, .21)
  block(fixed, enamel, -1.83, 7.18, 1.29, 4.82, 2.13, 2.33, .24)
  block(fixed, black, -1.8, 5.05, 1.42, 4.52, .61, 1.82, .12)
  block(fixed, silver, -1.81, 5.32, 1.4, 4.55, .14, 1.67, .05)
  block(fixed, charcoal, -1.25, 5.94, 1.31, 2.94, .81, 1.81, .13)
  block(fixed, chrome, -.78, 5.65, 1.5, 1.85, .35, 1.67, .07)
  for (const x of [-1.29, -.29]) {
    disc(fixed, silver, x, 5.65, 2.37, .117, .09)
    block(fixed, black, x, 5.65, 2.421, .157, .024, .01).rotation.z = .68
  }
  disc(fixed, black, -1.88, 6.36, 2.56, .52, .51, 48)
  disc(fixed, chrome, -1.88, 6.36, 2.844, .351, .075, 40)
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12
    disc(fixed, charcoal, -1.88 + Math.cos(a) * .509, 6.36 + Math.sin(a) * .509, 2.62, .036, .32, 8)
  }
  const roller = place(chassis, new T.Group(), -2.94, 5.05, 1.75)
  disc(roller, black, 0, 0, 0, .34, 1.19)
  disc(roller, silver, 0, 0, .61, .24, .061)
  block(roller, charcoal, 0, 0, .647, .28, .043, .02)
  batch(roller)
  const legends = plate(fixed, 2.33, 5.05, artwork(233, 505, 2, c => {
    c.fillStyle = '#131316'
    c.fillRect(0, 0, 233, 505)
    c.lineWidth = 3
    c.fillStyle = c.strokeStyle = '#fff8e5'
    for (const [i, title] of ['PUNCH', 'READER'].entries()) {
      const y = 252 * i
      c.strokeRect(3, y + 3, 227, 249)
      c.font = 'bold 18px Arial'
      c.fillText(title, 116, y + 23)
      c.font = 'bold 13px Arial'
      c.fillText('OFF', 30, y + 46)
      c.fillText('ON', 203, y + 46)
      c.fillText('FEED', 187, y + 147)
    }
  }), 5.04)
  legends.position.set(7.89, 5.04, 2.26)
  const switches = ['punch-toggle', 'punch-feed', 'reader-toggle', 'reader-feed'].map((name, i) => {
    const y = 6.73 - (i % 2) * .99 - (i >= 2 ? 2.52 : 0)
    block(fixed, charcoal, 7.89, y, 2.3, 1.62, .67, .12, .063)
    block(fixed, black, 7.89, y, 2.36, 1.52, .59, .12, .048)
    const rocker = place(chassis, new T.Group(), 7.89, y, 2.415)
    rocker.name = name
    for (const d of [-1, 1]) block(rocker, key, d * .338, 0, .101, .74, .49, .31, .049).rotation.y = d * .24
    batch(rocker)
    target(chassis, name, 7.89, y, 2.69, 2.17, .94, .67)
    return rocker
  })
  batch(fixed)

  const route = (coordinates: number[][]) => new T.CatmullRomCurve3(
    coordinates.map(([x, y, z]) => new T.Vector3(x * inch, y * inch, z * inch)))
  const incoming = [[2.15, 2.63, 1.33], [4.27, 2.91, 1.34], [4.58, 4.79, 1.4],
    [3.65, 3.17, 1.38], [2.38, 3.14, 1.4], [.43, 5.35, 1.4], [-.81, 5.405, 1.4]]
  const read = paperStrip(route([...incoming, [-3.94, 5.405, 1.4], [-5.02, 5.06, 1.42],
    [-6.71, 5.51, 1.38], [-8.17, 6.99, 1.35], [-8.46, 3.94, 1.35],
    [-7.43, 2.88, 1.33], [-5.36, 2.64, 1.33]]), Math.round(route(incoming).getLength() / .02), true)
  const punch = paperStrip(route([[5.88, 6.8, 1.74], [5.88, 6.22, 2.27],
    [5.89, 5.38, 2.45], [5.87, 3.43, 2.42], [5.82, 2, 2.31], [5.89, 1.07, 1.09]]))
  group.add(read.mesh, punch.mesh)
  group.traverse(o => {
    if (o instanceof T.Mesh && o.material.visible) o.castShadow = o.receiveShadow = true
  })
  const blank = new Uint8Array()
  punch.set({ position: 0, bytes: blank, mode: 'punch', running: false }, true)
  read.set({ position: 18, bytes: new TextEncoder().encode('DIGITAL EQUIPMENT CORPORATION    PDP-8/E'), mode: 'read', running: false }, true)
  let rotation = 0, lastPosition = 0, lastKeys = ''
  return {
    group,
    set(s, held, instant) {
      const punching = s.activity === 'punch' || s.recording === 'device'
      const keys = [punching, held === 'punch-feed', s.readerEnabled, held === 'reader-feed']
      const identity = keys.join()
      let changed = identity !== lastKeys
      if (changed) {
        for (const [i, key] of keys.entries()) switches[i].rotation.y = key ? .27 : -.27
        lastKeys = identity
      }
      const pos = s.readerPosition
      if (pos !== lastPosition) {
        rotation = pos * .1 / .34
        // A fast transfer can consume a whole tape before the next frame.
        // Never spend minutes replaying accumulated revolutions.
        roller.rotation.z = rotation - ((rotation - roller.rotation.z) % (2 * Math.PI))
        if (instant) roller.rotation.z = rotation
        lastPosition = pos
      }
      if (read.set({ bytes: s.activity === 'punch' ? blank : s.tape.bytes, position: pos,
        mode: 'read', running: s.busy && s.activity === 'load' }, instant)) changed = true
      if (punch.set({ bytes: punching ? s.frames : blank, position: punching ? s.cursor : 0,
        mode: 'punch', running: punching && !s.paused }, instant)) changed = true
      return changed
    },
    update(dt) {
      const remaining = rotation - roller.rotation.z
      if (Math.abs(remaining) > .001) roller.rotation.z += T.MathUtils.clamp(remaining, -18 * dt, 18 * dt)
      const moving = read.update(dt)
      return punch.update(dt) || moving || Math.abs(remaining) > .001
    },
  }
}
