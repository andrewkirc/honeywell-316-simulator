import * as T from 'three'
import { surface } from '../../src/finishes'
import { artwork, batch, block, disc, finish, inch, place, plate, target } from '../../src/model-parts'
import { rockerCap, turnedFace } from './hardware'
import { paperStrip } from '../../src/tape'
import type { TapeReader } from '../../src/workbench-view'

// PC04BL reader/punch in the 10½-inch bay below the TU56H. The folded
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
  const black = finish(0x101014), enamel = finish(0x202026, .47), charcoal = finish(0x28282e, .39)
  const silver = finish(0xc5c2b9, .37, .56), chrome = finish(0xdad9ce, .26, .66)
  const ivory = finish(0xe1ddca), paper = surface(finish(0xe3d6bb), 'paper'), key = finish(0x3f4043, .33)
  function cover(x: number, y: number, z: number, w: number, h: number, d: number, r: number) {
    return block(fixed, enamel, x, y, z, w, h, d, r)
  }

  block(fixed, ivory, 0, 5.25, -.1, 18.98, 10.42, .56, .12)
  block(fixed, black, 0, 5.25, .14, 18.52, 10.02, .23, .17)
  // Textured, molded hood and removable bin with a rolled front edge.
  cover(0, 8.96, 1.18, 18.4, 2.51, 2.69, .29)
  cover(-1.99, 1.28, 2.45, 14.38, 2.09, .38, .17)
  cover(-1.99, .54, 1.38, 14.36, .59, 2.18, .17)
  cover(-1.99, 5.02, .29, 14.18, 6.42, .1, .045)
  for (const x of [-8.99, 4.98]) cover(x, 4.51, 1.25, .32, 7.54, 2.18, .12)
  // Punch exit chute immediately to the left of the controls. Blank
  // stock passes over the punch sprocket behind the upper lip.
  cover(5.86, .55, 1.31, 1.8, .55, 2.28, .15)
  cover(7.88, 1.31, 1.44, 2.61, 2.05, 2.36, .24)
  cover(7.89, 5.01, 1.2, 2.48, 5.81, 2.09, .13)
  block(fixed, black, 5.89, 6.94, 1.28, 1.2, 1.68, 1.62, .09)
  block(fixed, charcoal, 5.89, 6.96, 2.18, 1.17, 1.42, .31, .085)
  block(fixed, black, 5.89, 6.25, 2.174, 1.09, .112, .336, .035)
  const chute = finish(0x686968, .36, .4)
  for (const side of [-1, 1]) {
    const x = 5.88 + side * .646
    block(fixed, chute, x, 4.49, 1.57, .08, 4.94, 1.04, .036)
    block(fixed, silver, x, 5.85, 1.85, .061, 1.64, .62, .03)
    block(fixed, black, x, 3.38, 2.13, .13, 3.09, .49, .059)
    block(fixed, silver, x, 5, 1.99, .087, .65, .97, .029).rotation.x = -.74
  }
  // The stacks are below the bin lip. Only the newest fold rises up
  // the outside wall, with a different bend on the incoming side.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 11; i++) {
      const fold = block(fixed, i % 2 ? paper : ivory, -1.96 + side * 4.86, .87 + i * .048,
        1.31, 3.52 + .085 * Math.sin(i), .04, 1)
      fold.rotation.z = side * .013 * (i % 2 ? 1 : -1)
    }
  }
  cover(-1.83, 2.68, 1.29, 4.82, 3.9, 2.33, .21)
  cover(-1.83, 7.18, 1.29, 4.82, 2.13, 2.33, .24)
  block(fixed, black, -1.81, 4.89, 1.41, 4.52, .68, 1.82, .09)
  block(fixed, charcoal, -1.81, 5.23, 1.4, 4.52, .12, 1.67, .05)
  // Feed-hole strobed PC04. At the read station, a fork depresses the
  // tape onto the sprocket. The two screws fasten the hold-down bracket.
  block(fixed, black, -.71, 5.27, 1.4, .15, .23, 1.05)
  block(fixed, charcoal, -1.24, 5.98, 1.28, 2.87, .77, 1.71, .122)
  block(fixed, silver, -.76, 5.65, 1.5, 1.78, .35, 1.67, .072)
  for (const x of [-1.14, -.4]) {
    disc(fixed, chrome, x, 5.69, 2.346, .137, .091)
    disc(fixed, silver, x, 5.69, 2.395, .093, .037)
    block(fixed, black, x, 5.69, 2.418, .128, .022, .01).rotation.z = x * 7
  }
  const depressor = new T.Shape()
  depressor.moveTo(-2.55, 6.16)
  depressor.lineTo(-1.72, 6.16)
  depressor.lineTo(-1.72, 5.52)
  depressor.lineTo(-2.16, 5.52)
  depressor.lineTo(-2.55, 5.69)
  depressor.closePath()
  const fork = new T.ExtrudeGeometry(depressor, { depth: .123, bevelSize: .02, bevelThickness: .018, bevelSegments: 2 })
  for (const z of [.913, 1.672]) place(fixed, new T.Mesh(fork, silver), 0, 0, z)
  block(fixed, charcoal, -2.09, 5.86, 1.41, .48, .45, .84, .04)
  disc(fixed, black, -1.88, 6.36, 2.56, .52, .51, 48)
  disc(fixed, chrome, -1.88, 6.36, 2.844, .351, .075, 40)
  place(fixed, new T.Mesh(new T.CircleGeometry(.33, 40), turnedFace()), -1.88, 6.36, 2.884)
  for (let i = 0; i < 28; i++) {
    const a = i * Math.PI / 14
    disc(fixed, charcoal, -1.88 + Math.cos(a) * .51, 6.36 + Math.sin(a) * .51, 2.62, .035, .32, 7)
  }
  // DEC-00-PC0A-D §4.1.1 gives 100 frames per revolution. Only the
  // crest of this wheel is visible above the lower reader enclosure.
  const pitch = .1, step = 2 * Math.PI / 100
  const radius = pitch / step
  const roller = place(chassis, new T.Group(), -2.14, 5.4 - radius, 1.45)
  disc(roller, black, 0, 0, 0, radius - .035, .166, 100)
  for (let i = 0; i < 100; i++) {
    const a = i * step
    block(roller, silver, -radius * Math.sin(a), radius * Math.cos(a), 0, .032, .113, .029).rotation.z = a
  }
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
  const cap = rockerCap().rotateZ(Math.PI / 2)
  const switches = ['punch-toggle', 'punch-feed', 'reader-toggle', 'reader-feed'].map((name, i) => {
    const y = 6.73 - (i % 2) * .99 - (i >= 2 ? 2.52 : 0)
    block(fixed, silver, 7.89, y, 2.3, 1.59, .66, .12, .059)
    block(fixed, black, 7.89, y, 2.36, 1.52, .59, .12, .048)
    const rocker = place(chassis, new T.Mesh(cap, key), 7.89, y, 2.415)
    rocker.name = name
    target(chassis, name, 7.89, y, 2.69, 2.17, .94, .67)
    return rocker
  })
  batch(fixed)

  const route = (coordinates: number[][]) => new T.CatmullRomCurve3(
    coordinates.map(([x, y, z]) => new T.Vector3(x * inch, y * inch, z * inch)))
  const incoming = [[1.18, 1.39, 1.34], [3.89, 1.83, 1.34], [4.66, 4.47, 1.4],
    [4.61, 7.49, 1.4], [4.41, 4.57, 1.4], [3.78, 3.16, 1.4], [2.53, 3.05, 1.4],
    [1.14, 4.54, 1.4], [.38, 5.35, 1.4], [-.71, 5.405, 1.4]]
  const read = paperStrip(route([...incoming, [-2.15, 5.405, 1.4], [-3.31, 5.397, 1.4],
    [-4.72, 5.68, 1.42], [-6.14, 7.54, 1.4], [-8.15, 5.53, 1.38], [-8.26, 3.61, 1.37],
    [-7.7, 2.23, 1.33], [-5.27, 1.42, 1.33]]), Math.round(route(incoming).getLength() / .02), true)
  const punch = paperStrip(route([[5.88, 6.8, 1.74], [5.88, 6.09, 2.23],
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
        rotation = pos * step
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
