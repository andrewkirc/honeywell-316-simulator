import * as T from 'three'
import { rockerCap } from './hardware'
import type { DriveModel } from '../../src/drive-model'
import { artwork, batch, block, disc, finish, inch, place, plate, target } from '../../src/model-parts'

// DEC-00-HRTC-D, tables 1-1, 1-3 and §2.4.1. One transport on the
// left of the 19" panel. Only the short peripheral rack is a museum fitting.
// Dimensions here and in reader-model.ts are in inches.
const spacing = 2.21, spindleY = 2.25, guideY = 4.18, guideR = 3.075
const tapeZ = .735, coreR = 1.375, reelR = 1.9375
const rockerX = [-2.81, .74, 2.73]

function legends() {
  return artwork(825, 210, 1.5, c => {
    c.fillStyle = '#101114'
    c.fillRect(0, 0, 825, 210)
    c.lineWidth = 4
    c.strokeStyle = c.fillStyle = '#fff9e8'
    c.strokeRect(3, 3, 819, 204)
    c.font = 'bold 15px Arial, sans-serif'
    c.textAlign = 'left'
    for (const y of [34, 162]) {
      c.fillText('WRITE', 186, y)
      c.fillText(y === 34 ? 'ENABLE' : 'LOCK', 186, y + 17)
      c.fillRect(169, y === 34 ? 29 : 174, 10, 10)
    }
    c.textAlign = 'right'
    for (const [i, label] of ['REMOTE', 'OFF', 'LOCAL'].entries()) {
      c.fillText(label, 634, 35 + 70 * i)
      c.fillRect(639, 30 + 70 * i, 10, 10)
    }
    for (const d of [1, -1]) {
      c.save()
      c.translate(429, 105 - d * 67)
      c.scale(d, 1)
      c.beginPath()
      c.moveTo(-20, -6)
      for (const [x, y] of [[3, -6], [3, -13], [22, 0], [3, 13], [3, 6], [-20, 6]]) c.lineTo(x, y)
      c.fill()
      c.restore()
    }
  })
}

// The pilot lamps are long amber diffusers with printed legends.
function indicator(name: string) {
  const map = artwork(58, 144, 2, c => {
    c.scale(1, 2.4)
    const glass = c.createRadialGradient(29, 30, 4, 29, 30, 38)
    glass.addColorStop(0, '#fff3bd')
    glass.addColorStop(.56, '#ffa745')
    glass.addColorStop(1, '#933717')
    c.fillStyle = glass
    c.fillRect(0, 0, 58, 60)
    c.scale(1, 1 / 2.4)
    c.fillStyle = '#251309'
    c.font = 'bold 11px Arial, sans-serif'
    const lines = name.split(' ')
    lines.forEach((s, i) => c.fillText(s, 29, 72 + 13 * (i - (lines.length - 1) / 2)))
  })
  const mat = finish(0x534838, .31)
  mat.map = mat.emissiveMap = map
  return mat
}

// Molded lettering around the broad front flange. No borrowed scans or
// vendor stickers. The removable reel carries a small blank inventory tag.
function flangeFace(supply: boolean) {
  const map = artwork(512, 512, 1, c => {
    c.translate(256, 256)
    c.fillStyle = '#f1ecdc'
    c.fillRect(-256, -256, 512, 512)
    c.font = 'bold 29px Arial, sans-serif'
    const stamp = 'DIGITAL EQUIPMENT CORPORATION'
    c.rotate(-2.29)
    for (const character of stamp) {
      c.fillStyle = '#b2aa92'
      c.fillText(character, 0, -217)
      c.fillStyle = '#fffef6'
      c.fillText(character, 0, -214)
      c.fillStyle = '#e5dfca'
      c.fillText(character, 0, -215)
      c.rotate(.158)
    }
    if (!supply) return
    c.resetTransform()
    c.translate(256, 256)
    c.strokeStyle = '#c9924c'
    c.lineWidth = 47
    c.beginPath()
    c.arc(0, 0, 216, 1.16, 1.98)
    c.stroke()
    c.strokeStyle = '#ffcb71'
    c.lineWidth = 44
    c.stroke()
    c.lineWidth = 1.5
    c.strokeStyle = '#795333'
    for (const r of [206, 219, 232]) {
      c.beginPath()
      c.arc(0, 0, r, 1.2, 1.94)
      c.stroke()
    }
  })
  const mat = finish(0xffffff, .44)
  mat.map = map
  return mat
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
  const darkSteel = finish(0x62636a, .4, .44), rocker = finish(0x63625a, .32)
  function screw(part: T.Group, x: number, y: number, z: number) {
    disc(part, chrome, x, y, z, .096, .055, 14)
    block(part, black, x, y, z + .031, .13, .023, .012).rotation.z = x + y
  }

  // Keep 14..24.5 clear for the paper tape reader/punch below this unit.
  block(rack, black, 0, 18.58, -11.7, 21.1, 34.45, 22.4, .1)
  block(rack, ivory, 0, 35.52, -11.5, 21.5, .96, 23, .12)
  block(rack, slate, 0, 1.61, -11.5, 21.38, .62, 22.8, .07)
  for (const side of [-1, 1]) {
    block(rack, slate, side * 10.52, 18.47, -11.79, .34, 33.7, 22.01, .07)
    block(rack, ivory, side * 10.12, 18.47, -.43, 1.18, 33.94, 1.08, .055)
    block(rack, steel, side * 9.7, 18.47, .11, .12, 33.85, .03)
    // Recessed end sheets sit between the front and rear uprights.
    const wall = place(rack, new T.Group(), side * 10.699, 18.5, -11.5)
    wall.rotation.y = side * Math.PI / 2
    block(wall, black, 0, 0, -.032, 21.54, 32.57, .064)
    block(wall, slate, 0, 0, .002, 21.34, 32.4, .011)
    for (const j of [-1, 1]) {
      for (const y of [-15.65, 15.65]) screw(wall, j * 10.12, y, .009)
      block(wall, darkSteel, j * 10.6, 0, .014, .04, 32.33, .024)
    }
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
  for (const y of [-8, 8]) {
    for (const sign of [-1, 1]) {
      block(door, darkSteel, 9.22 + sign * .27, y, .14, .51, 1.81, .12)
      for (const i of [-1, 1]) screw(door, 9.22 + sign * .32, y + i * .61, .2)
      disc(door, steel, 9.22, y + sign * .46, .26, .13, .87).rotation.x = Math.PI / 2
    }
  }
  // Strain relief at the actual entry point of the controller cable.
  block(door, black, -1.75, -10.35, .33, 1.82, 1.19, .54, .08)
  disc(door, steel, -1.75, -10.35, .62, .49, .18, 6)
  disc(door, rubber, -1.75, -10.35, .8, .37, .33, 16)
  for (const x of [-2.46, -1.04]) screw(door, x, -10.35, .6)
  block(rack, slate, 0, 7.94, -.32, 18.94, 11.99, .55, .08)
  block(rack, black, 0, 7.94, -.02, 18.65, 11.6, .1, .05)
  for (let i = 0; i < 18; i++) {
    block(rack, slate, 0, 3.1 + i * .565, .12, 17.9, .31, .25).rotation.x = -.24
  }
  for (const x of [-8.95, 8.95]) for (const y of [2.51, 13.36]) screw(rack, x, y, .061)

  const face = place(rack, new T.Group(), 0, 24.5, 0)
  block(face, ivory, 0, 5.25, -.22, 18.97, 10.42, .8, .13)
  // A TU56H has one uninterrupted black face sheet with the unused
  // right side left blank. The dual TU56 has a second drive here.
  block(face, darkSteel, 0, 5.25, .144, 18.61, 10.04, .183, .09)
  block(face, finish(0x111114, .34), 0, 5.25, .18, 18.48, 9.94, .19, .09)
  for (const side of [-1, 1]) {
    const edge = place(face, new T.Group(), side * 9.48, 0, -.22)
    edge.rotation.y = side * Math.PI / 2
    disc(edge, rubber, 0, 9.86, .02, .185, .08, 6)
    screw(edge, 0, .64, .019)
  }
  const fixed = place(face, new T.Group(), -4.5, 0, .28)
  const live = place(group, new T.Group(), -4.5, 24.5, .28)
  const panel = plate(fixed, 8.25, 2.1, legends(), 8.89)
  panel.position.z = .012
  panel.material.roughness = .36
  for (const x of rockerX) {
    block(fixed, steel, x, 8.89, .036, .65, 1.55, .075, .037)
    block(fixed, rubber, x, 8.89, .071, .61, 1.51, .076, .032)
  }
  const cap = rockerCap()
  const levers = rockerX.map(x => {
    const pivot = place(live, new T.Mesh(cap, rocker), x, 8.89, .14)
    pivot.name = x < 0 ? 'Write enable' : x < 1 ? 'Forward and reverse' : 'Remote and local'
    return pivot
  })
  target(live, 'drive-protect', -2.5, 8.89, .41, 2.72, 2, .61)
  target(live, 'drive-home', .59, 8.43, .41, 1.48, 1, .61)

  // Thumbwheel select code 0 (TC08 unit 8), including the ridged rim
  // beside the number and the two bevels around the recessed window.
  block(fixed, darkSteel, -.55, 8.89, .064, 1.06, 1.02, .13, .04)
  block(fixed, rubber, -.55, 8.89, .115, .98, .94, .105, .04)
  for (const sign of [-1, 1]) {
    block(fixed, black, -.55, 8.89 + sign * .35, .193, .84, .22, .15, .035).rotation.x = sign * .52
    block(fixed, black, -.55 + sign * .414, 8.89, .204, .13, .64, .15).rotation.y = -sign * .4
  }
  const wheel = plate(fixed, .435, .44, artwork(88, 88, 1, c => {
    const ring = c.createLinearGradient(0, 0, 0, 88)
    ring.addColorStop(0, '#080708')
    ring.addColorStop(.26, '#383638')
    ring.addColorStop(1, '#0b0a0b')
    c.fillStyle = ring
    c.fillRect(0, 0, 88, 88)
    c.fillStyle = '#f6f1e4'
    c.font = 'bold 66px Arial'
    c.fillText('0', 44, 48)
  }), 8.89)
  wheel.position.set(-.583, 8.89, .19)
  for (let i = -2; i <= 2; i++)
    block(fixed, darkSteel, -.306, 8.89 + i * .103, .23 - i * i * .014, .11, .038, .056)
  const bulbs = [-3.5, 3.5].map(x => {
    block(fixed, rubber, x, 8.89, .039, .65, 1.57, .078, .035)
    const bulb = indicator(x < 0 ? 'WRITE' : 'REMOTE SELECT')
    place(fixed, new T.Mesh(new T.PlaneGeometry(.58, 1.44), bulb), x, 8.89, .087)
    return bulb
  })

  // Two independent, chrome-faced guides flank the projecting head.
  // The front cheeks retain the tape along both curves and leave its
  // contact with the central head visible from above.
  block(fixed, steel, 0, 5.95, .076, 6.54, 2.82, .15, .045)
  block(fixed, rubber, 0, 5.9, .128, 6.48, 2.77, .12, .041)
  const guide = new T.Shape()
  guide.moveTo(1.13, guideY + .25)
  guide.lineTo(guideR - .035, guideY + .25)
  guide.absarc(0, guideY, guideR - .026, .085, 1.325, false)
  guide.lineTo(.73, guideY + 2.74)
  guide.quadraticCurveTo(1.13, guideY + 2.61, 1.13, guideY + 2.19)
  guide.closePath()
  const cheek = new T.ExtrudeGeometry(guide, {
    depth: .115, bevelThickness: .018, bevelSize: .018, bevelSegments: 2, curveSegments: 12,
  })
  const rail = new T.LatheGeometry([new T.Vector2(guideR - .021, -.385),
    new T.Vector2(guideR - .021, .385)], 28, .247, 1.238).rotateX(-Math.PI / 2)
  for (const side of [-1, 1]) {
    const part = place(fixed, new T.Group(), 0, 0, 0)
    // Rotate instead of mirroring the geometry to keep front faces wound
    // consistently after material batching.
    if (side < 0) {
      part.rotation.y = Math.PI
      part.position.z = 2 * tapeZ
    }
    for (const z of [.22, 1.135]) place(part, new T.Mesh(cheek, black), 0, 0, z)
    place(part, new T.Mesh(rail, steel), 0, guideY, tapeZ)
    for (const [x, y] of [[1.58, 4.64], [2.35, 5.38]]) {
      disc(fixed, rubber, side * x, y, 1.274, .129, .036)
      screw(fixed, side * x, y, 1.3)
    }
  }
  block(fixed, black, 0, 5.95, .665, 1.44, 2.05, .977, .077)
  const head = new T.Shape()
  head.moveTo(-.505, 4.77)
  head.lineTo(.505, 4.77)
  head.lineTo(.505, 7.03)
  head.lineTo(.095, 7.23)
  head.lineTo(-.095, 7.23)
  head.lineTo(-.505, 7.03)
  head.closePath()
  const shoe = new T.ExtrudeGeometry(head, { depth: 1.13, bevelThickness: .02, bevelSize: .02, bevelSegments: 2 })
  place(fixed, new T.Mesh(shoe, steel), 0, 0, .28)
  block(fixed, chrome, 0, 5, 1.419, 1.01, .43, .058, .022)
  block(fixed, steel, 0, 4.76, 1.385, .64, .095, .11)
  batch(rack)

  const oxide = finish(0x693728, .36)
  const tape = new T.Group()
  live.add(tape)
  // The two tangencies change as tape winds between the reels. Reuse
  // the same narrow ribbon and trim its ends to the straight runs.
  const edge = [new T.Vector2(guideR - .013, -.375), new T.Vector2(guideR, -.375),
    new T.Vector2(guideR, .375), new T.Vector2(guideR - .013, .375)]
  const crown = new T.LatheGeometry(edge, 52, -1.46, 2.92).rotateX(-Math.PI / 2)
  place(tape, new T.Mesh(crown, oxide), 0, guideY, tapeZ)
  const crownPoints = crown.getAttribute('position')
  const arcs = [0, 0]
  function reshape() {
    for (let i = 0; i <= 52; i++) {
      const angle = T.MathUtils.lerp(arcs[0], arcs[1], i / 52)
      const x = Math.sin(angle), y = Math.cos(angle)
      for (let k = 0; k < 4; k++) crownPoints.setXY(4 * i + k, edge[k].x * x, edge[k].x * y)
    }
    crownPoints.needsUpdate = true
    crown.computeVertexNormals()
  }
  function flange(parent: T.Group, material: T.Material, inside: number, outside: number, z: number, h = .04) {
    const profile = [[inside, -h], [outside - .02, -h], [outside, .014 - h], [outside, h - .014],
      [outside - .02, h], [inside, h], [inside, -h]]
    const geo = new T.LatheGeometry(profile.map(([r, d]) => new T.Vector2(r, d)), 64).rotateX(Math.PI / 2)
    place(parent, new T.Mesh(geo, material), 0, 0, z)
  }
  // On a DECtape reel the hub of the machine is visible through the
  // opening in the removable reel. Each of the six molded arms forks.
  const arm = new T.Shape()
  arm.moveTo(.035, .215)
  arm.quadraticCurveTo(.015, .38, .22, .515)
  arm.lineTo(.079, 1.23)
  arm.lineTo(.008, 1.29)
  arm.lineTo(.004, 1.18)
  arm.lineTo(.094, .597)
  arm.quadraticCurveTo(.033, .449, -.176, .415)
  arm.lineTo(-.138, .215)
  arm.closePath()
  const prong = new T.ExtrudeGeometry(arm, {
    depth: .145, bevelThickness: .015, bevelSize: .008, bevelSegments: 1, curveSegments: 5,
  })
  const faceFinish = finish(0x545451, .31)
  const reels = [-1, 1].map(side => {
    const spindle = place(live, new T.Group(), side * spacing, spindleY, 0)
    spindle.name = side < 0 ? 'Supply' : 'Take-up'
    const hub = place(spindle, new T.Group(), 0, 0, 0)
    disc(hub, rubber, 0, 0, .11, 1.37, .19, 48)
    disc(hub, black, 0, 0, .28, 1.28, .18, 48)
    disc(hub, darkSteel, 0, 0, .647, .433, .785, 32)
    disc(hub, faceFinish, 0, 0, 1.068, .381, .335)
    disc(hub, rubber, 0, 0, 1.245, .186, .021)
    disc(hub, darkSteel, 0, 0, 1.255, .128, .023, 12)
    disc(hub, black, 0, 0, 1.27, .063, .028, 6)
    for (let i = 0; i < 6; i++) {
      const rib = place(hub, new T.Group(), 0, 0, 0)
      rib.rotation.z = Math.PI * i / 3
      place(rib, new T.Mesh(prong, faceFinish), 0, 0, 1.046)
      const mirror = place(rib, new T.Mesh(prong, faceFinish), 0, 0, 1.191)
      mirror.rotation.y = Math.PI
      for (const d of [-1, 1])
        block(rib, black, .113 * d, .867, .731, .095, .815, .696).rotation.z = .16 * d
      if (i % 2) {
        disc(rib, steel, 0, .84, .466, .148, .172, 6)
        screw(rib, 0, .84, .566)
      }
    }
    batch(hub)
    const reel = place(spindle, new T.Group(), 0, 0, 0)
    // Smaller flange against the machine, lettering and label outward.
    flange(reel, ivory, 1.23, 1.844, .291)
    flange(reel, ivory, 1.23, coreR, tapeZ, .414)
    flange(reel, ivory, 1.23, reelR, 1.18)
    place(reel, new T.Mesh(new T.RingGeometry(1.251, reelR - .022, 72), flangeFace(side < 0)), 0, 0, 1.223)
    batch(reel)
    // Both solid flanges close the edges of the winding. An open
    // cylinder keeps the middle hollow so the dark hub shows through.
    const winding = new T.CylinderGeometry(1, 1, .75, 64, 1, true).rotateX(Math.PI / 2)
    const pack = place(tape, new T.Mesh(winding, oxide), side * spacing, spindleY, tapeZ)
    const strand = block(tape, oxide, 0, 0, tapeZ, 1, .018, .75)
    spindle.rotation.z = side * .39
    return { spindle, reel, side, pack, strand }
  })
  let fraction = 0, previous = -1
  return {
    group,
    update(state, dt) {
      const { mounted, motion, instant } = state
      const writable = mounted && !state.protected
      levers[0].rotation.x = writable ? -.28 : .28
      // In REMOTE the spring-loaded motion rocker stays physically centered.
      levers[1].rotation.x = 0
      levers[2].rotation.x = mounted ? -.28 : 0
      bulbs[0].emissive.setHex(writable ? 0xfff8e7 : 0)
      bulbs[1].emissive.setHex(mounted && (state.selected ?? state.active) ? 0xfff8e7 : 0)
      tape.visible = mounted
      const delta = state.fraction - fraction
      if (instant || !mounted || Math.abs(delta) < .0005) fraction = state.fraction
      else fraction += delta * (1 - Math.exp(-10 * dt))
      for (const { spindle, reel, side, pack, strand } of reels) {
        reel.visible = mounted || side > 0
        if (!mounted) continue
        const fill = side > 0 ? fraction : 1 - fraction
        // Cross-sectional area is tape length times thickness, here 1.25 mil.
        const radius = Math.sqrt(coreR ** 2 + fill * (260 * 12 * .00125 / Math.PI))
        pack.scale.set(radius, radius, 1)
        if (!instant) spindle.rotation.z -= 13 * motion * dt / radius
        // Common external tangent between the wound tape and the fixed guide.
        const dy = guideY - spindleY
        const angle = Math.acos((guideR - radius) / Math.hypot(spacing, dy)) - Math.atan2(dy, spacing)
        arcs[side < 0 ? 0 : 1] = side * (Math.PI / 2 - angle)
        const nx = side * Math.cos(angle), ny = Math.sin(angle)
        const x = side * spacing + nx * radius, y = spindleY + ny * radius
        const dx = nx * guideR - x, rise = guideY + ny * guideR - y
        strand.position.set(x + dx / 2, y + rise / 2, tapeZ)
        strand.rotation.z = Math.atan2(rise, dx)
        strand.scale.x = Math.hypot(dx, rise)
      }
      if (mounted && fraction !== previous) {
        reshape()
        previous = fraction
      }
      return fraction !== state.fraction
    },
  }
}
