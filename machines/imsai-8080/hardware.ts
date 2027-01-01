import * as T from 'three'
import { artwork, block, disc, finish, place, plate } from '../../src/model-parts'
import { dSub, screw } from '../altair-8800/hardware'

// The cabinet has a folded blue cover, a separate aluminium pan and a
// charcoal escutcheon. Coordinates follow the CP-A drawing grid in model.ts.
const units = 1260 * 25.4 / 444
const frontZ = 29, backZ = frontZ - 498 * 1260 / 444
const rearZ = -3.79 * 5 * units
const height = 180 * 1260 / 444
const blue = finish(0x3687b7, .51, .08)
const charcoal = finish(0x44454b, .52, .09)
const black = finish(0x111218, .65)
const bright = finish(0xd9d6c9, .32, .63)
const steel = finish(0xb0b1ac, .43, .58)

function sheet(g: T.Group, material: T.Material, shape: T.Shape, thickness: number) {
  const geo = new T.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 3 })
  return place(g, new T.Mesh(geo, material), 0, 0, -thickness)
}

function lid(g: T.Group) {
  // Bend the sheet over both shoulders. The folded edge and the reverse
  // show at the front where the cover extends beyond the acrylic.
  const length = frontZ - backZ, center = (frontZ + backZ) / 2
  const cap = new T.Shape()
  cap.moveTo(-630, -13)
  cap.quadraticCurveTo(-630, 0, -617, 0)
  cap.lineTo(617, 0)
  cap.quadraticCurveTo(630, 0, 630, -13)
  cap.lineTo(623, -13)
  cap.quadraticCurveTo(623, -7, 617, -7)
  cap.lineTo(-617, -7)
  cap.quadraticCurveTo(-623, -7, -623, -13)
  cap.closePath()
  sheet(g, blue, cap, length).position.set(0, height, backZ)
  for (const side of [-1, 1]) {
    const wall = place(g, new T.Group(), side * 630, 6, center)
    wall.rotation.y = side * Math.PI / 2
    const cover = new T.Shape()
    const w = length / 2
    cover.moveTo(-w, height - 19)
    cover.lineTo(w, height - 19)
    cover.lineTo(w, 0)
    cover.lineTo(-w, 0)
    cover.closePath()
    // The power-supply side has two long rows and two short ones at
    // the front. A dark setback leaves real depth behind the perforations.
    for (let i = 0; i < 40; i++) for (let j = 0; j < 4; j++) {
      if (side === 1 && j >= 2 && i >= 6) continue
      const x = side * (i - 19.5) * 29.4, y = 121 + j * 82
      const slit = new T.Path()
      slit.moveTo(x - 7.5, y - 28)
      slit.quadraticCurveTo(x, y - 42, x + 7.5, y - 28)
      slit.lineTo(x + 7.5, y + 28)
      slit.quadraticCurveTo(x, y + 42, x - 7.5, y + 28)
      slit.closePath()
      cover.holes.push(slit)
    }
    sheet(wall, blue, cover, 7)
    block(wall, black, 0, 245, -39, 1292, 476, 4)
    for (const z of [-425, 425]) screw(wall, z, 31, .1, 9.2, true)
  }
}

function blower(g: T.Group) {
  // Four and a half inch inlet with the wire finger guard seen on
  // the Cambridge and 005293 cabinets. Blades are static.
  const fan = place(g, new T.Group(), -408, 318, 0)
  const blade = new T.Shape()
  blade.moveTo(28, -41)
  blade.quadraticCurveTo(125, -108, 150, -10)
  blade.quadraticCurveTo(153, 41, 114, 88)
  blade.quadraticCurveTo(64, 35, 28, 41)
  blade.closePath()
  const bladeFinish = finish(0x262629, .45, .32)
  for (let i = 0; i < 3; i++) {
    const axle = place(fan, new T.Group(), 0, 0, -38)
    axle.rotation.z = i * 2 * Math.PI / 3
    sheet(axle, bladeFinish, blade, 4).rotation.x = -.28
  }
  disc(fan, black, 0, 0, -28, 54, 41, 42)
  disc(fan, steel, 0, 0, -6, 13, 4)
  disc(fan, black, 0, 0, -3, 9, 4)
  for (let i = 0; i < 8; i++) {
    const ring = new T.TorusGeometry(15 + i * 21.6, 2.1, 6, 56)
    place(fan, new T.Mesh(ring, bright), 0, 0, 14)
  }
  for (const sx of [-1, 1]) {
    const path = new T.CatmullRomCurve3([
      [151, 151, 4], [120, 120, 16], [74, 74, 19], [20, 20, 19],
      [12, 0, 19], [20, -20, 19], [74, -74, 19], [120, -120, 16], [151, -151, 4],
    ].map(([x, y, z]) => new T.Vector3(sx * x, y, z)))
    fan.add(new T.Mesh(new T.TubeGeometry(path, 34, 2.8, 8), steel))
    for (const sy of [-1, 1]) {
      disc(fan, bright, sx * 151, sy * 151, 3, 12, 6)
      screw(fan, sx * 151, sy * 151, 6, 9, true)
    }
  }
}

function backplate(g: T.Group) {
  const rear = place(g, new T.Group(), 0, 0, rearZ)
  rear.rotation.y = Math.PI
  const back = new T.Shape()
  back.moveTo(-612, 18)
  back.lineTo(-612, 498)
  back.lineTo(-201, 498)
  back.lineTo(-201, 437)
  back.lineTo(551, 437)
  back.lineTo(551, 498)
  back.lineTo(612, 498)
  back.lineTo(612, 18)
  back.closePath()
  const inlet = new T.Path()
  const radius = 2.25 * units
  for (let i = 0; i < 72; i++) {
    const angle = i * Math.PI / 36
    const x = -408 + radius * Math.cos(angle), y = 318 + radius * Math.sin(angle)
    if (!i) inlet.moveTo(x, y)
    else inlet.lineTo(x, y)
  }
  inlet.closePath()
  back.holes.push(inlet)
  // Two banks of five punched D apertures. With this SIO-2 configuration
  // each bank has one populated socket, facing the back of the computer.
  const insert = finish(0xd4cec0, .38)
  for (const column of [.23, 1.11]) for (let row = 0; row < 5; row++) {
    const x = column * units * 5, y = .98 * units * 5 - row * 66
    const hole = new T.Path()
    hole.moveTo(x - 56, y + 14)
    hole.lineTo(x + 56, y + 14)
    hole.quadraticCurveTo(x + 61, y + 14, x + 59, y + 6)
    hole.lineTo(x + 56, y - 9)
    hole.quadraticCurveTo(x + 55, y - 14, x + 49, y - 14)
    hole.lineTo(x - 49, y - 14)
    hole.quadraticCurveTo(x - 55, y - 14, x - 56, y - 9)
    hole.lineTo(x - 59, y + 6)
    hole.quadraticCurveTo(x - 61, y + 14, x - 56, y + 14)
    back.holes.push(hole)
    if (!row) dSub(rear, x, y, 0, units, 25, insert)
    else for (const s of [-1, 1]) back.holes.push(new T.Path().absarc(x + s * 66.7, y, 4, 0, 2 * Math.PI, false))
  }
  for (const y of [266, 332]) back.holes.push(new T.Path().absarc(-199, y, 9, 0, 2 * Math.PI, false))
  // A shallow rebate on the inside of the ribbon-cable clamp.
  block(rear, black, 175, 461, -16, 760, 60, 6)
  block(rear, steel, 175, 463, -6, 737, 40, 4, 1)
  block(rear, bright, 175, 440, 1, 737, 6, 18, 1)
  for (const x of [-167, 519]) screw(rear, x, 466, -4, 7, true)
  for (const x of [-161, 542]) for (const y of [153, 355]) screw(rear, x, y, 0, 9, true)
  const geo = new T.ExtrudeGeometry(back, { depth: 4.6, bevelEnabled: false, curveSegments: 7 })
  place(rear, new T.Mesh(geo, finish(0xcac5b8, .46, .54)), 0, 0, -4.6)
  blower(rear)
  // Insulated strain relief. As elsewhere in the museum the mains lead
  // itself is omitted. The identification plate has no donor serial number.
  disc(rear, black, -229, 84, 3, 20, 7, 24)
  disc(rear, steel, -229, 84, 7, 16, 4, 6)
  disc(rear, black, -229, 84, 14, 13, 14)
  disc(rear, finish(0x050505), -229, 84, 21.2, 8, 1)
  const serial = artwork(220, 94, 2, c => {
    c.fillStyle = '#273b50'
    c.fillRect(0, 0, 220, 94)
    c.fillStyle = '#edeade'
    c.font = 'bold 19px Arial'
    c.fillText('IMSAI  8080', 110, 15)
    c.font = '14px Arial'
    c.fillText('San Leandro, CA', 110, 33)
    c.fillText('Serial Number', 110, 49)
    c.fillRect(18, 61, 184, 23)
  })
  plate(rear, 112, 48, serial, 82).position.set(-346, 82, 1.5)
}

// Profile of a moulded paddle viewed end-on. Extrude the tapered blade
// and curved skirt together so the heel rolls out of sight on each throw.
export function paddle() {
  const side = new T.Shape()
  side.moveTo(-7, 0)
  side.lineTo(-1, 37)
  side.quadraticCurveTo(4, 36.5, 10, 34)
  side.lineTo(16, 6)
  side.lineTo(69, 3.1)
  side.quadraticCurveTo(71, 3, 71, 1.2)
  side.lineTo(71, -1.2)
  side.quadraticCurveTo(71, -3, 69, -3.1)
  side.lineTo(16, -6)
  side.lineTo(10, -34)
  side.quadraticCurveTo(4, -36.5, -1, -37)
  side.closePath()
  return new T.ExtrudeGeometry(side, {
    depth: 41.9, bevelSize: 1, bevelThickness: 1, bevelSegments: 3, curveSegments: 3,
  }).translate(0, 0, -20.95).rotateY(-Math.PI / 2)
}

export function chassis(g: T.Group) {
  lid(g)
  backplate(g)
  // Recess the pan behind the ventilation slots and fan. Flat black
  // occluders are sufficient for the card bay inside the closed case.
  block(g, black, 0, 258, -676, 1178, 474, 1203)
  block(g, steel, 0, 21, -687, 1224, 6, 1358, 2)
  block(g, black, 0, 256, -47, 1237, 471, 26)
  block(g, black, 0, 496, -36, 1246, 18, 68)
  block(g, black, 0, 495, rearZ + 17, 1246, 19, 24)
  for (const x of [-614, 614]) {
    block(g, black, x, 260, -26, 18, 476, 44)
    block(g, steel, x, 259, rearZ + 15, 17, 478, 32)
  }
  const rubber = finish(0x292827, .76)
  for (const x of [-498, 0, 498]) for (const z of [-101, -1262]) {
    disc(g, rubber, x, 9, z, 29, 18).rotation.x = -Math.PI / 2
  }
  // The four projections of the grey escutcheon separate the two
  // switch bytes and the six control paddles. The mask extends behind it.
  const trim = new T.Shape()
  trim.moveTo(-618, 21)
  trim.lineTo(-618, 214)
  for (const [a, b] of [[-565, -186], [-144, 234], [276, 560]]) {
    trim.lineTo(a, 214)
    trim.lineTo(a, 116)
    trim.lineTo(b, 116)
    trim.lineTo(b, 214)
  }
  trim.lineTo(618, 214)
  trim.lineTo(618, 21)
  trim.closePath()
  sheet(g, charcoal, trim, 5).position.z = 4.5
  block(g, charcoal, 0, 67, -13, 1235, 95, 35, 1)
  block(g, steel, 0, 204, 2, 1215, 3, 11, .9)
  for (const x of [-539, -174, 174, 539]) {
    const hold = place(g, new T.Group(), x, 18, -12)
    hold.rotation.x = Math.PI / 2
    screw(hold, 0, 0, 0, 8, true)
  }
}

export function maskScrews(g: T.Group) {
  // Black oxide button heads with inset hex sockets on the acrylic.
  const oxide = finish(0x33333a, .4, .44)
  const profile = [[0, 0], [9.2, 0], [9.2, 2], [8, 4.2], [6.5, 5.7], [4, 6], [3.6, 5.6], [3.6, 3], [0, 3]]
  const head = new T.LatheGeometry(profile.map(([r, z]) => new T.Vector2(r, z)), 20).rotateX(Math.PI / 2)
  for (const x of [20, 441, 865, 1194]) for (const y of [114, 265]) {
    disc(g, black, x, -y, 6.9, 10, 1.7)
    place(g, new T.Mesh(head, oxide), x, -y, 7.7)
    disc(g, black, x, -y, 12.78, 3.75, 1.8, 6)
  }
}
