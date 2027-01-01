import * as T from 'three'
import type { DriveModel } from '../../src/drive-model'
import { artwork, batch, block, disc, finish, inch, place, plate, target } from '../../src/model-parts'

// DEC-00-HRTC-D, tables 1-1, 1-3 and §2.4.1. The TU56H has one transport
// in the left half of the 19" panel. The short rack and threading card are
// museum fittings. All geometry below is in inches, including the reel hubs.
const spacing = 2.19, spindleY = 2.72, guideY = 4.83, guideR = 2.37
const tapeZ = .735

function legends() {
  return artwork(825, 210, 1.5, c => {
    c.fillStyle = '#19191c'
    c.fillRect(0, 0, 825, 210)
    c.lineWidth = 4
    c.strokeStyle = c.fillStyle = '#fff7e6'
    c.strokeRect(3, 3, 819, 204)
    c.font = 'bold 18px Arial, sans-serif'
    c.textAlign = 'left'
    for (const y of [33, 160]) {
      c.fillText('WRITE', 194, y)
      c.fillText(y === 33 ? 'ENABLE' : 'LOCK', 194, y + 18)
    }
    c.textAlign = 'right'
    for (const [i, label] of ['REMOTE', 'OFF', 'LOCAL'].entries()) c.fillText(label, 638, 42 + 63 * i)
    for (const d of [1, -1]) {
      c.save()
      c.translate(439, 105 - d * 65)
      c.scale(d, 1)
      c.beginPath()
      c.moveTo(-20, -6)
      for (const [x, y] of [[3, -6], [3, -13], [22, 0], [3, 13], [3, 6], [-20, 6]]) c.lineTo(x, y)
      c.fill()
      c.restore()
    }
    c.textAlign = 'center'
    c.font = 'bold 36px monospace'
    c.fillText('0', 357, 105) // TC08 unit 8 is selected by zero in the unit field.
  })
}

function threadingCard() {
  return artwork(620, 430, 1.5, c => {
    c.fillStyle = '#e9e1ce'
    c.fillRect(0, 0, 620, 430)
    c.fillStyle = '#aa421a'
    c.fillRect(0, 0, 620, 83)
    c.fillStyle = '#df8e19'
    c.fillRect(0, 83, 620, 12)
    c.fillStyle = c.strokeStyle = '#fffaea'
    c.font = 'bold 46px Arial, sans-serif'
    c.lineWidth = 2
    for (const [i, letter] of [...'digital'].entries()) {
      c.strokeRect(28 + i * 32, 11, 32, 61)
      c.fillText(letter, 44 + i * 32, 41)
    }
    c.fillText('DECtape', 382, 43)
    c.font = 'bold 27px Arial, sans-serif'
    c.fillText('TU56H', 542, 45)
    c.strokeStyle = c.fillStyle = '#2f2a27'
    c.lineWidth = 6
    for (const x of [209, 411]) {
      for (const r of [71, 37]) {
        c.beginPath()
        c.arc(x, 275, r, 0, Math.PI * 2)
        c.stroke()
      }
    }
    c.strokeStyle = '#a53911'
    c.beginPath()
    c.moveTo(163, 257)
    c.bezierCurveTo(231, 70, 389, 70, 457, 257)
    c.stroke()
    c.fillStyle = '#a53911'
    c.font = 'bold 41px Arial, sans-serif'
    c.fillText('→', 310, 162)
    c.fillStyle = '#2f2a27'
    c.font = 'bold 20px Arial, sans-serif'
    c.fillText('SUPPLY', 209, 381)
    c.fillText('TAKE-UP', 411, 381)
  })
}

export function makeDECtape(): DriveModel {
  const group = new T.Group()
  group.name = 'DEC TU56H · Unit 8'
  group.userData.action = 'drive-open'
  group.scale.setScalar(inch)
  const rack = new T.Group()
  group.add(rack)
  const ivory = finish(0xede5d0), slate = finish(0x3a393d), black = finish(0x18171a)
  const rubber = finish(0x0c0d10), steel = finish(0xaaa8a4, .44, .48), chrome = finish(0xe4ded6, .27, .54)
  const darkSteel = finish(0x62636a, .4, .44), rocker = finish(0x6e6c64, .49)
  function screw(part: T.Group, x: number, y: number, z: number) {
    disc(part, chrome, x, y, z, .096, .055, 14)
    block(part, black, x, y, z + .031, .13, .023, .012).rotation.z = x + y
  }

  // Keep 14..24.5 clear for the paper tape reader/punch below this unit.
  block(rack, black, 0, 18.58, -11.7, 21.1, 34.45, 22.4, .1)
  block(rack, ivory, 0, 35.52, -11.5, 21.5, .96, 23, .12)
  block(rack, slate, 0, 1.61, -11.5, 21.38, .62, 22.8, .07)
  for (const side of [-1, 1]) {
    block(rack, slate, side * 10.57, 18.47, -11.79, .34, 33.7, 22.01, .07)
    block(rack, ivory, side * 10.12, 18.47, -.43, 1.18, 33.94, 1.08, .055)
    block(rack, steel, side * 9.7, 18.47, .11, .12, 33.85, .03)
    block(rack, ivory, side * 10.12, 18.47, -22.63, 1.2, 33.94, .7, .05)
    for (const z of [-2.6, -20.4]) {
      const foot = place(rack, new T.Group(), side * 9.12, 0, z)
      foot.rotation.x = -Math.PI / 2
      disc(foot, steel, 0, 0, 1.04, .48, .6)
      disc(foot, rubber, 0, 0, .38, .78, .76)
    }
  }
  const door = place(rack, new T.Group(), 0, 18.5, -22.91)
  door.rotation.y = Math.PI
  block(door, slate, 0, 0, 0, 18.9, 32.6, .18, .07)
  for (const side of [-1, 1]) for (let i = 0; i < 11; i++) {
    block(door, rubber, 0, side * (10.5 + i * .45), .1, 15.6, .24, .05)
    block(door, darkSteel, 0, side * (10.5 + i * .45) + .08, .14, 15.6, .1, .15)
  }
  disc(door, chrome, -8.3, 0, .14, .34, .21)
  block(door, black, -8.3, -.93, .32, .33, 2.35, .24, .06)
  block(rack, slate, 0, 7.94, -.32, 18.94, 11.99, .55, .08)
  block(rack, black, 0, 7.94, -.02, 18.65, 11.6, .1, .05)
  for (let i = 0; i < 18; i++) {
    block(rack, slate, 0, 3.1 + i * .565, .12, 17.9, .31, .25).rotation.x = -.24
  }
  for (const x of [-8.95, 8.95]) for (const y of [2.51, 13.36]) screw(rack, x, y, .061)

  const face = place(rack, new T.Group(), 0, 24.5, 0)
  block(face, ivory, 0, 5.25, -.22, 18.97, 10.42, .8, .13)
  block(face, black, 0, 5.25, .15, 18.39, 9.91, .19, .09)
  block(face, slate, 4.54, 5.25, .22, 8.93, 9.73, .1, .045)
  const card = plate(face, 6.2, 4.3, threadingCard(), 5.25)
  card.position.set(4.54, 5.25, .29)
  const fixed = place(face, new T.Group(), -4.5, 0, .248)
  const live = place(group, new T.Group(), -4.5, 24.5, .248)
  plate(fixed, 8.25, 2.1, legends(), 8.89).position.z = .012
  for (const x of [-2.92, .91, 2.97]) block(fixed, rubber, x, 8.89, .05, .67, 1.65, .1, .045)
  const levers = [-2.92, .91, 2.97].map(x => {
    const pivot = place(live, new T.Group(), x, 8.89, .21)
    for (const sign of [-1, 1])
      block(pivot, rocker, 0, sign * .365, 0, .54, .8, .24, .046).rotation.x = sign * .36
    batch(pivot)
    return pivot
  })
  target(live, 'drive-protect', -2.5, 8.89, .41, 2.72, 2, .61)
  target(live, 'drive-home', .59, 8.43, .41, 1.48, 1, .61)
  for (const x of [-.98, -.13]) block(fixed, rubber, x, 8.89, .1, .16, 1, .2)
  for (const y of [8.45, 9.33]) block(fixed, rubber, -.555, y, .1, .8, .18, .2)
  const bulbs = [-2.39, 2.45].map(x => {
    disc(fixed, steel, x, 9.52, .038, .117, .075)
    const bulb = finish(0x542313, .25)
    disc(fixed, bulb, x, 9.52, .088, .089, .075)
    return bulb
  })

  // The guide forms an arch over the two reels. No capstan or pinch rollers.
  block(fixed, slate, 0, 5.97, .05, 6.71, 2.45, .1, .04)
  const arch = new T.Shape()
  arch.absarc(0, guideY, guideR - .027, 0, Math.PI, false)
  arch.closePath()
  const hood = new T.ExtrudeGeometry(arch, { depth: 1.12, bevelEnabled: false, curveSegments: 30 })
  place(fixed, new T.Mesh(hood, slate), 0, 0, .095)
  block(fixed, steel, 0, guideY, 1.07, 5.32, .07, .35)
  block(fixed, black, 0, 5.94, 1.2, 1.59, 2.17, .29, .14)
  block(fixed, chrome, 0, 6.09, 1.41, 1.04, 2.14, .37, .116)
  for (const x of [-1.68, 1.68]) screw(fixed, x, 5.21, 1.23)
  batch(rack)

  const oxide = finish(0x693728, .36)
  const tape = new T.Group()
  live.add(tape)
  const edge = [new T.Vector2(guideR - .03, -.375), new T.Vector2(guideR, -.375),
    new T.Vector2(guideR, .375), new T.Vector2(guideR - .03, .375)]
  const crown = new T.LatheGeometry(edge, 48, -1.16, 2.32).rotateX(-Math.PI / 2)
  place(tape, new T.Mesh(crown, oxide), 0, guideY, tapeZ)
  function flange(parent: T.Group, material: T.Material, inside: number, outside: number, z: number, h = .04) {
    const profile = [[inside, -h], [outside - .02, -h], [outside, .014 - h], [outside, h - .014],
      [outside - .02, h], [inside, h], [inside, -h]]
    const geo = new T.LatheGeometry(profile.map(([r, d]) => new T.Vector2(r, d)), 64).rotateX(Math.PI / 2)
    place(parent, new T.Mesh(geo, material), 0, 0, z)
  }
  const clear = finish(0xf5ebcd, .26)
  clear.transparent = true
  clear.opacity = .39
  clear.depthWrite = false
  const marker = finish(0xab471c)
  const spoke = new T.Shape()
  spoke.moveTo(-.168, .23)
  spoke.lineTo(-.081, 1.11)
  spoke.lineTo(.081, 1.11)
  spoke.lineTo(.168, .23)
  spoke.closePath()
  const ribShape = new T.ExtrudeGeometry(spoke, { depth: .105, bevelThickness: .027, bevelSize: .026, bevelSegments: 1 })
  const reels = [-1, 1].map(side => {
    const spindle = place(live, new T.Group(), side * spacing, spindleY, 0)
    const hub = place(spindle, new T.Group(), 0, 0, 0)
    disc(hub, rubber, 0, 0, .114, 1.36, .19, 48)
    disc(hub, darkSteel, 0, 0, .665, 1.19, .94, 48)
    disc(hub, black, 0, 0, 1.138, 1.11, .02, 48)
    disc(hub, steel, 0, 0, 1.225, .37, .13)
    disc(hub, darkSteel, 0, 0, 1.315, .154, .062, 6)
    for (let i = 0; i < 6; i++) {
      const rib = place(hub, new T.Group(), 0, 0, 0)
      rib.rotation.z = Math.PI * i / 3
      place(rib, new T.Mesh(ribShape, steel), 0, 0, 1.135)
      block(rib, darkSteel, 0, .72, 1.27, .075, .52, .024)
      if (i % 2) disc(rib, chrome, 0, 1.107, 1.226, .098, .108, 12)
    }
    batch(hub)
    const reel = place(spindle, new T.Group(), 0, 0, 0)
    flange(reel, ivory, 1.19, 1.87, .291)
    flange(reel, ivory, 1.19, 1.265, tapeZ, .414)
    flange(reel, clear, 1.19, 1.9375, 1.18)
    flange(reel, ivory, 1.825, 1.9375, 1.2)
    flange(reel, ivory, 1.19, 1.406, 1.2)
    for (let i = 0; i < 3; i++)
      block(reel, side < 0 ? marker : black, (i - 1) * .135, 1.303, 1.247, .084, .139, .021)
    batch(reel)
    const pack = disc(tape, oxide, side * spacing, spindleY, tapeZ, 1, .75, 64)
    const strand = block(tape, oxide, 0, 0, tapeZ, 1, .037, .75)
    spindle.rotation.z = side * .39
    return { spindle, reel, side, pack, strand }
  })
  let fraction = 0
  return {
    group,
    update(state, dt) {
      const { mounted, motion, instant } = state
      const writable = mounted && !state.protected
      levers[0].rotation.x = writable ? -.28 : .28
      levers[1].rotation.x = instant ? 0 : -.28 * motion
      levers[2].rotation.x = mounted ? -.28 : 0
      bulbs[0].emissive.setHex(writable ? 0xffa941 : 0)
      bulbs[1].emissive.setHex(mounted && state.active ? 0xffa941 : 0)
      tape.visible = mounted
      const delta = state.fraction - fraction
      if (instant || !mounted || Math.abs(delta) < .0005) fraction = state.fraction
      else fraction += delta * (1 - Math.exp(-10 * dt))
      for (const { spindle, reel, side, pack, strand } of reels) {
        reel.visible = mounted || side > 0
        if (!mounted) continue
        const fill = side > 0 ? fraction : 1 - fraction
        // Cross-sectional area is tape length times thickness, here 1.25 mil.
        const radius = Math.sqrt(1.267 ** 2 + fill * (260 * 12 * .00125 / Math.PI))
        pack.scale.set(radius, radius, 1)
        if (!instant) spindle.rotation.z -= 13 * motion * dt / radius
        // Common external tangent between the wound tape and the fixed guide.
        const dy = guideY - spindleY
        const angle = Math.acos((guideR - radius) / Math.hypot(spacing, dy)) - Math.atan2(dy, spacing)
        const nx = side * Math.cos(angle), ny = Math.sin(angle)
        const x = side * spacing + nx * radius, y = spindleY + ny * radius
        const dx = nx * guideR - x, rise = guideY + ny * guideR - y
        strand.position.set(x + dx / 2, y + rise / 2, tapeZ)
        strand.rotation.z = Math.atan2(rise, dx)
        strand.scale.x = Math.hypot(dx, rise)
      }
      return fraction !== state.fraction
    },
  }
}
