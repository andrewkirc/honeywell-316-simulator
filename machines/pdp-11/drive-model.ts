import * as T from 'three'
import { printedSurface } from '../../src/finishes'
import { artwork, batch, block, disc, finish, inch, place, plate, target } from '../../src/model-parts'
import type { DriveModel } from '../../src/drive-model'

// Original RK05, DEC-00-HRK05-C-D, figures 1-2 and 1-5, and table 1-2.
// The 12-sector DECpack carries one 14-inch disk. Reference photographs
// https://www.pdp8online.com/rk05/pics/front.shtml?large and pack.shtml
// show the later J front and the related 16-sector cartridge.
// Measurements in inches. The lower bays of the demo rack are blank.
const ivory = finish(0xddd8cd), steel = finish(0xbebbb1, .33, .62), rubber = finish(0x111114, .77)
const slate = finish(0x434247), black = finish(0x1e1d20), dark = finish(0x0c0c0f)
const rosewood = finish(0x5e5144, .37)
const driveBase = 24.5

function serviceScrew(g: T.Group, x: number, y: number, z: number) {
  disc(g, dark, x, y, z, .126, .042, 16)
  disc(g, steel, x, y, z + .029, .092, .037, 16)
  block(g, black, x, y, z + .049, .144, .019, .009).rotation.z = x * y
}

function pedestal(rack: T.Group) {
  block(rack, slate, 0, 35.54, -13.88, 21.48, .88, 27.72, .102)
  block(rack, ivory, 0, 35.71, -13.88, 21.5, .57, 27.75, .097)
  block(rack, black, 0, 1.51, -13.88, 21.41, .79, 27.61, .059)
  for (const side of [-1, 1]) {
    const frame = place(rack, new T.Group(), 10.43 * side, 18.5, -13.84)
    frame.rotation.y = side * Math.PI / 2
    block(frame, black, 0, 0, .02, 26.95, 33.46, .475, .067)
    block(frame, slate, 0, 0, .163, 25.94, 32.24, .261, .057)
    for (const x of [-12.34, 12.34]) for (const y of [-15.61, 15.61]) serviceScrew(frame, x, y, .298)
    for (const z of [-.539, -27.211]) {
      block(rack, ivory, 10.1 * side, 18.5, z, 1.241, 33.52, 1.067, .086)
      block(rack, steel, 9.63 * side, 18.5, z + .54, .102, 33.39, .061, .02)
    }
    for (const z of [-2.65, -25.1]) {
      const leg = place(rack, new T.Group(), 9.12 * side, 0, z)
      leg.rotation.x = -Math.PI / 2
      disc(leg, steel, 0, 0, .856, .373, .628)
      disc(leg, rubber, 0, 0, .294, .758, .588)
    }
  }
  block(rack, black, 0, 13.21, -13.78, 19.92, 22.51, 26.28)
  for (let i = 0; i < 2; i++) {
    const y = 7.47 + 11.37 * i
    block(rack, slate, 0, y, -.52, 18.96, 11.14, .883, .057)
    block(rack, rubber, 0, y, -.072, 18.48, 10.65, .044)
    for (let j = 0; j < 18; j++) {
      block(rack, slate, 0, y - 4.81 + j * .565, .041, 18.26, .297, .197).rotation.x = -.313
    }
    for (const x of [-9.12, 9.12]) for (const v of [-5.08, 5.08]) serviceScrew(rack, x, y + v, .019)
  }
  const back = place(rack, new T.Group(), 0, 0, -27.63)
  back.rotation.y = Math.PI
  block(back, slate, 0, 18.52, -.11, 18.93, 33, .4, .091)
  block(back, black, 0, 18.52, .077, 18.52, 32.46, .062)
  for (let i = 0; i < 14; i++) {
    for (const y of [3.44 + i * .58, 22.67 + i * .58]) {
      block(back, dark, 0, y, .12, 16.57, .294, .114)
      block(back, slate, 0, y + .109, .21, 16.57, .123, .183).rotation.x = -.254
    }
  }
  for (const y of [8.49, 24.25]) {
    block(back, steel, -9.23, y, .163, .76, 1.83, .082)
    disc(back, slate, -9.23, y, .29, .161, 2.09).rotation.x = Math.PI / 2
  }
  disc(back, steel, 8.26, 17.4, .174, .38, .29)
  block(back, rubber, 8.26, 16.57, .426, .34, 2.26, .29, .053)
  // The BC11A crosses the hinged back panel through a padded strain relief.
  block(back, steel, 0, 32.25, .154, 1.38, 4.59, .23, .066)
  block(back, rubber, 0, 32.25, .247, .634, 3.73, .257, .043)
  block(back, dark, 0, 32.25, .351, .222, 3.014, .065)
  for (const x of [-.496, .496]) for (const y of [30.37, 34.13]) serviceScrew(back, x, y, .273)
}

function controlMask() {
  return artwork(1600, 400, 1.5, c => {
    c.fillStyle = '#151419'
    c.fillRect(0, 0, 1600, 400)
    c.fillStyle = c.strokeStyle = '#eeeade'
    c.lineWidth = 4
    c.strokeRect(31, 24, 1538, 354)
    c.fillRect(31, 241, 1538, 4)
    for (const [i, letter] of [...'digital'].entries()) {
      c.fillStyle = '#eeeade'
      c.fillRect(113 + i * 35, 75, 32.5, 72)
      c.fillStyle = '#141318'
      c.font = '48px Arial'
      c.fillText(letter, 129 + i * 35, 116, 31)
    }
    c.fillStyle = '#eeeade'
    c.font = 'bold 35px "Century Gothic", Arial'
    c.fillText('decpack  rk05', 231, 179, 240)
    c.font = 'bold 15px Arial'
    c.fillText('RUN', 999, 48)
    c.fillText('LOAD', 999, 229)
    c.fillText('WT PROT', 1058, 48, 58)
    for (const [i, s] of ['PWR', 'RDY', 'ON CYL', 'FAULT', 'WT PROT', 'LOAD', 'WT', 'RD'].entries())
      c.fillText(s, 1171 + 57 * (i % 4), i < 4 ? 50 : 146, 54)
    c.fillStyle = '#050508'
    c.fillRect(1430, 59, 107, 107)
    c.fillStyle = '#f8f5e7'
    c.font = 'bold 82px Arial'
    c.fillText('0', 1483, 116)
  })
}

function controls(face: T.Group, moving: T.Group) {
  block(face, ivory, 0, 2.667, .026, 16.27, 4.132, .137, .048)
  const mask = plate(face, 16, 4, controlMask(), 2.67)
  mask.position.z = .101
  printedSurface(mask.material, 'resin', 16, 4)
  block(face, dark, 0, 1.57, .134, 15.08, 1.19, .047)
  for (let i = 0; i <= 59; i++) {
    block(face, black, (i - 29.5) * .248, 1.57, .195, .108, 1.157, .183)
  }
  block(face, dark, 2.281, 3.28, .137, 1.26, 1.593, .061)
  const switches = [1.99, 2.58].map((x, i) => {
    const part = place(moving, new T.Group(), x, 3.28, .159)
    block(part, rosewood, 0, 0, .071, .51, 1.31, .167, .041)
    for (const j of [-1, 1])
      block(part, rosewood, 0, j * .357, .184, .418, .69, .223, .062).rotation.x = j * .249
    batch(part)
    part.userData.action = i ? 'drive-protect' : 'drive-open'
    target(moving, part.userData.action, x, 3.28, .301, .577, 1.667, .64)
    return part
  })
  const bulbs = Array.from({ length: 8 }, (_, i) => {
    const x = 3.71 + .57 * (i % 4), y = i < 4 ? 3.82 : 2.86
    const bulb = finish(i === 3 ? 0x722318 : 0xc9bda6, .34)
    bulb.emissiveMap = artwork(96, 96, 1, c => {
      const glow = c.createRadialGradient(46, 43, 2, 48, 48, 62)
      glow.addColorStop(0, '#fffee4')
      glow.addColorStop(.52, '#ffc45d')
      glow.addColorStop(1, '#713121')
      c.fillStyle = glow
      c.fillRect(0, 0, 96, 96)
    })
    bulb.emissive.setHex(0xffffff)
    bulb.emissiveIntensity = 0
    block(face, rubber, x, y, .137, .572, .56, .072)
    block(face, bulb, x, y, .171, .528, .52, .099, .046)
    if (i === 3) disc(face, bulb, x, y, .203, .154, .067, 24)
    return bulb
  })
  return { switches, bulbs }
}

function cartridge(pack: T.Group) {
  const body = finish(0xece5d2, .42), rim = finish(0xc3bba8)
  function hub(y: number, radius: number, height: number, material: T.Material) {
    disc(pack, material, 0, y, 0, radius, height, 80).rotation.x = -Math.PI / 2
  }
  hub(0, 7.39, 1.042, body)
  hub(.54, 7.414, .112, body)
  hub(-.54, 7.401, .081, rim)
  hub(-.58, 2.52, .24, steel)
  hub(-.7, .96, .13, dark)
  block(pack, rim, 0, .637, -.991, 3.919, .13, 11.77, .06)
  block(pack, body, 0, .715, -.991, 3.734, .13, 11.657, .06)
  for (const side of [-1, 1]) {
    block(pack, body, side * 1.99, .719, -.944, .243, .27, 11.966, .045)
    block(pack, body, side * 2.514, .705, 5.716, .33, .32, 2.44, .05).rotation.y = side * .524
  }
  block(pack, body, 0, .67, 6.61, 6.29, .28, .429, .083)
  block(pack, dark, 0, .612, 5.74, 4.167, .042, .752, .02)
  // A curved inventory strip follows the case. No OS name is printed
  // because the visitor can replace the distribution with any raw pack.
  const map = artwork(840, 122, 1, c => {
    c.fillStyle = '#e2d9c4'
    c.fillRect(0, 0, 840, 122)
    c.fillStyle = '#1d1c1e'
    c.fillRect(14, 6, 239, 69)
    c.font = '44px Arial'
    c.fillStyle = '#faf2dc'
    c.fillText('decpack', 129, 40)
    c.fillStyle = '#1a1619'
    c.font = 'bold 24px Arial'
    c.fillText('2200 BPI-12', 131, 96)
    c.fillStyle = '#c38147'
    c.fillRect(273, 4, 550, 114)
    c.fillStyle = '#372d26'
    c.font = 'italic 49px "Courier New", monospace'
    c.fillText('RK0  /  12 SECTOR', 549, 62, 505)
  })
  const label = new T.CylinderGeometry(7.406, 7.406, 1.014, 40, 1, true, -.494, .988)
  pack.add(new T.Mesh(label, new T.MeshStandardMaterial({ map, roughness: .64 })))
  batch(pack)
}

export function makeRK05(): DriveModel {
  const group = new T.Group()
  group.name = 'DEC RK05 · unit 0'
  group.userData.action = 'drive-open'
  group.scale.setScalar(inch)
  const rack = place(group, new T.Group(), 0, 0, 0)
  pedestal(rack)
  const face = place(rack, new T.Group(), 0, driveBase, 0)
  const moving = place(group, new T.Group(), 0, driveBase, 0)
  block(face, slate, 0, 5.25, -21.56, 17.38, 10.27, 10.23, .049)
  block(face, rubber, 0, 2.649, -8.28, 18.96, 5.27, 16.47, .048)
  block(face, black, 0, 9.888, -8.39, 18.96, 1.21, 16.67, .041)
  // Parked positioner, cartridge guides, door cams and linkage. The
  // cartridge is opaque, so its spinning platter never shows through.
  block(face, black, 0, 7.24, -16.29, 15.98, 3.99, .208)
  block(face, dark, 0, 7.24, -16.12, 5.87, 2.793, .175)
  block(face, slate, 0, 7.21, -15.76, 3.027, 1.53, .632, .122)
  for (const h of [6.982, 7.302]) {
    block(face, steel, 0, h, -15.39, 1.31, .107, .806)
    block(face, ivory, 0, h, -14.988, .582, .163, .332, .052)
  }
  disc(face, steel, 0, 5.65, -.576, .069, 14.941).rotation.y = Math.PI / 2
  for (const side of [-1, 1]) {
    block(face, black, 8.73 * side, 7.23, -8.199, 1.48, 4.96, 16.43, .053)
    block(face, ivory, side * 9.374, 5.25, -.117, .209, 10.38, .319, .041)
    block(face, steel, side * 6.34, 5.995, -7.64, .81, .68, 14.274)
    block(face, ivory, side * 7.492, 6.98, -7.87, .172, 2.352, 14.432)
    disc(face, steel, side * 4.484, 5.933, -.642, .146, 1.154).rotation.x = -Math.PI / 2
    block(face, dark, side * 4.484, 6.107, -.651, .411, .651, .428, .061)
    disc(face, black, 4.484 * side, 5.65, -.576, .218, .481).rotation.y = Math.PI / 2
    block(face, steel, side * 7.55, 6.373, -6.599, .33, .13, 10.39)
    block(face, ivory, side * 6.26, 6.398, -8.023, 1.22, .159, 10.545, .058)
    for (const z of [-2.233, -8.127, -13.778])
      disc(face, black, side * 7.38, 6.58, z, .209, .32).rotation.z = Math.PI / 2
    const wheel = place(face, new T.Group(), 5.623 * side, 5.724, -2.368)
    wheel.rotation.x = -Math.PI / 2
    disc(wheel, ivory, 0, 0, 0, 1.027, .328, 32)
    disc(wheel, steel, 0, 0, .269, .266, .325)
    disc(wheel, dark, 0, 0, .46, .169, .106, 6)
    block(face, steel, side * 5.22, 6.193, -2.32, .225, .082, 3.181).rotation.y = -.407 * side
  }
  for (const y of [.136, 10.363]) block(face, ivory, 0, y, -.15, 18.963, .22, .374, .041)
  const { switches, bulbs } = controls(face, moving)
  const spindle = place(face, new T.Group(), 0, 5.353, -8.18)
  spindle.rotation.x = -Math.PI / 2
  disc(spindle, black, 0, 0, .321, 3.89, .641, 56)
  disc(spindle, steel, 0, 0, .817, 2.521, .416, 56)
  disc(spindle, dark, 0, 0, 1.11, .913, .24, 36)
  batch(rack)
  const door = place(moving, new T.Group(), 0, 5.035, .12)
  const clear = new T.MeshStandardMaterial({ color: 0x968f85, transparent: true, opacity: .251,
    roughness: .138, metalness: .133, depthWrite: false })
  const lip = clear.clone()
  lip.opacity = .52
  block(door, clear, 0, 2.069, .04, 15.779, 4.131, .124, .048)
  block(door, clear, 0, 2.387, .311, 7.552, .236, .681, .069)
  block(door, lip, 0, 2.376, .617, 7.541, .086, .106, .031)
  block(door, lip, 0, 2.55, .189, 15.689, .047, .098)
  block(door, slate, 0, 4.143, .03, 15.873, .723, .26, .068)
  block(door, slate, 0, .11, .026, 15.911, .539, .271, .039)
  for (const side of [-1, 1]) {
    block(door, steel, side * 7.897, 2.04, 0, .089, 4.21, .121)
    block(door, clear, side * 3.719, 2.201, .227, .1, .537, .447)
    serviceScrew(door, side * 4.687, 2.366, .135)
  }
  batch(door)
  const pack = place(moving, new T.Group(), 0, 7.12, -8.18)
  pack.name = 'DECpack · 12 sectors per track'
  cartridge(pack)

  // Use the transport's mounting count so replacing one pack with another
  // runs the load cycle even if eject and mount occur in the same frame.
  let progress = 1, previous: number | undefined, first = true
  let lastMount = false, protect = false, pressed = 0
  return {
    group,
    update(state, dt) {
      const { mounted, active, writing, instant } = state
      if (first || instant) progress = Number(mounted)
      else if (mounted && state.mounts !== previous && lastMount) progress = 0
      if (!first && mounted && lastMount && state.protected !== protect && !instant) pressed = .18
      else pressed = Math.max(0, pressed - dt)
      previous = state.mounts
      lastMount = mounted
      protect = state.protected
      first = false
      progress = T.MathUtils.clamp(progress + (mounted ? 1 : -1) * dt * .83, 0, 1)
      const insert = T.MathUtils.smoothstep(progress, 0, .64)
      const latched = T.MathUtils.smoothstep(progress, .64, 1)
      pack.visible = progress > 0
      pack.position.z = -8.18 + (1 - insert) * 11
      pack.position.y = 7.12 + (1 - latched) * .278
      door.rotation.x = (1 - latched) * 1.539
      const ready = mounted && progress === 1
      const status = [true, ready, ready, false, ready && protect, !mounted && !progress,
        ready && active && writing, ready && active && !writing]
      bulbs.forEach((light, i) => { light.emissiveIntensity = status[i] ? 1.46 : 0 })
      switches[0].rotation.x = ready ? -.39 : .39
      switches[1].rotation.x = pressed > 0 ? -.39 : .39
      return progress !== Number(mounted) || pressed > 0
    },
  }
}
