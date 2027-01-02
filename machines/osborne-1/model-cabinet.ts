import * as T from 'three'
import { batch, block, disc, target } from '../../src/model-parts'
import { black, dark, group, ink, label, logo, metal, moulding, rubber, screw, sheet, tan, well } from './model-fittings'

export const angle = .136
export const rim = .97
export const height = 8.66
export const thickness = 1.73
const rear = -10.85

// Sections of the formed carrying case. The side channel continues across the
// parting line. As the skin draws in towards the back the floor rises to give
// the face its rake. Only the skirt under the channel changes slope.
type Section = [z: number, inset: number, floor: number, channel: number]
function contour([, s, floor, relief]: Section) {
  const right = 10 - s, top = height - s, recess = 9.61 - relief
  const side = [
    [right - .48, top, .105], [right, top - .48, .105],
    [right, 4.18 + relief, .07], [recess, 4.18 + relief, .06],
    [recess, 2.07 - relief, .06], [right, 2.07 - relief, .07],
    [right, floor, .135],
  ]
  const corners = [...side, ...side.slice().reverse().map(([x, y, r]) => [-x, y, r])]
  const p = corners.map(([x, y]) => new T.Vector2(x, y))
  const points: T.Vector2[] = []
  for (let i = 0; i < p.length; i++) {
    const v = p[i], d = corners[i][2]
    const from = (k: number) => v.clone().addScaledVector(p[(i + k + p.length) % p.length].clone().sub(v).normalize(), d)
    const curve = new T.QuadraticBezierCurve(from(-1), v, from(1))
    points.push(...curve.getPoints(4))
  }
  return points
}

function casing(g: T.Group, sections: Section[], reverse = false) {
  const vertices: number[] = [], indices: number[] = []
  for (const section of sections) {
    const points = contour(section), n = points.length
    const base = vertices.length / 3
    points.forEach(({ x, y }, i) => {
      vertices.push(x, y, section[0])
      if (!base) return
      const a = base + i, b = base + (i + 1) % n
      indices.push(a - n, a, b - n, b - n, a, b)
    })
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(vertices.length / 3 * 2), 2))
  geo.setIndex(reverse ? indices.reverse() : indices)
  geo.computeVertexNormals()
  g.add(new T.Mesh(geo, tan))
}

function stripe(g: T.Group, side: number) {
  const offset = side > 0 ? 0 : 1.91
  const stripe = ink(g, side * 9.619, 3.125, -4.965, 11.6, 1.99, (c, w, h) => {
    c.fillStyle = '#212024'
    c.fillRect(0, 0, w, h)
    c.translate((1.91 - offset + .11) * w / 11.6, h * .127)
    logo(c, w * .814, h * .73, true, '#e2c99e')
  }, 136, 'brushed')
  stripe.rotation.y = side * Math.PI / 2
}

function powerWell(body: T.Group, fixed: T.Group) {
  // Left of the handle as seen from behind. Deep return around the exposed
  // inlet and fuse drawer, as on the early tan moulding.
  const box = group(fixed, -6.28, 4.95)
  block(box, tan, 0, 0, -.89, 6.43, 4.48, .12, .052)
  sheet(box, tan, [0, 0, 6.34, 4.46, .23], [[0, 0, 5.94, 4.04, .13]], -.108, .79, .05)
  block(box, black, 0, 0, -.756, 5.24, 3.48, .24, .085)
  ink(box, 0, .87, -.631, 3.52, 1.15, (c, w, h) => {
    c.fillStyle = '#292830'
    c.fillRect(0, 0, w, h)
    logo(c, w, h * .47, false, '#c8c5b7')
    c.font = 'bold 30px Arial, sans-serif'
    c.fillStyle = '#dbd7c8'
    c.fillText('C O M P U T E R   C O R P O R A T I O N', w / 2, .58 * h, w * .98)
    c.font = '23px Arial, sans-serif'
    c.fillText('26500 Corporate Avenue   Hayward, California 94545', w / 2, .755 * h, w)
    c.fillText('Serial No.', w * .092, h * .92)
    c.fillRect(.225 * w, h * .855, .74 * w, h * .123)
  }, 210, 'brushed')
  for (const x of [-2.39, 2.39]) screw(box, x, 0, -.626, .093, metal)
  for (const y of [-1.87, 1.87]) for (const x of [-1.52, 1.52]) screw(box, x, y, -.815, .087)
  for (const y of [-1.99, 1.99]) {
    block(box, tan, 0, y, -.33, 1.87, .11, .49, .03)
    for (let i = -8; i <= 8; i++) block(box, tan, .099 * i, y, -.083, .038, .098, .024)
  }
  block(box, dark, -.82, -.735, -.542, 3.03, 1.34, .25, .038)
  sheet(box, black, [-1.63, -.72, 1.23, .89, .13], [[-1.63, -.72, 1.07, .74, .12]], -.265, .17)
  block(box, well, -1.63, -.72, -.42, 1.13, .8, .038)
  for (let i = -1; i <= 1; i++) block(box, metal, -1.63 + .295 * i, i ? -.815 : -.525, -.32, .041, .147, .18)
  block(box, metal, -.16, -.74, -.33, 1.39, .94, .21, .043)
  block(box, rubber, -.16, -.74, -.215, 1.25, .79, .045, .016)
  label(box, -.16, -.72, -.187, 'FUSE   1A\n115 V', .144)
  block(box, dark, 1.59, -.73, -.474, 1.1, 1.34, .36, .078)
  const power = group(body, 1.59 - 6.28, 4.95 - .73, -.269, 'Mains rocker')
  power.userData.action = 'power'
  block(power, black, 0, 0, 0, .865, .97, .34, .073)
  label(power, 0, .226, .174, 'I   ON', .156)
  label(power, 0, -.226, .174, 'O  OFF', .156)
  batch(power)
  target(power, 'power', 0, 0, 0, 1.2, 1.4, .39)
  return power
}

function handle(g: T.Group) {
  const grip = group(g, .42, 4.61)
  block(grip, dark, 0, 0, .048, 5.78, 1.26, .115, .056)
  block(grip, metal, 0, 0, .117, 5.61, 1.13, .09, .044)
  block(grip, rubber, 0, 0, .17, 4.34, 1.1, .075, .034)
  for (const side of [-1, 1]) {
    const x = side * 2.47
    block(grip, metal, x, 0, .196, .65, 1.02, .135, .06)
    screw(grip, x + side * .186, 0, .264, .085, metal)
    for (const y of [-.418, .418]) {
      const a = new T.Vector3(x, y, .225)
      const b = new T.Vector3(side * 1.97, y, 1.12)
      const link = disc(grip, metal, (a.x + b.x) / 2, y, (a.z + b.z) / 2, .072, a.distanceTo(b))
      link.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), b.sub(a).normalize())
    }
    disc(grip, metal, x, 0, .227, .094, .996).rotation.x = Math.PI / 2
    disc(grip, metal, side * 1.97, 0, 1.12, .084, .994).rotation.x = Math.PI / 2
  }
  block(grip, rubber, 0, 0, 1.115, 4.28, 1.015, .53, .228)
  block(grip, dark, 0, 0, 1.114, 4.314, 1.028, .062, .031)
  for (let i = 0; i < 4; i++) {
    block(grip, rubber, (i - 1.5) * .848, 0, .902, .784, .891, .199, .094)
  }
  screw(grip, 0, .881, .013, .113)
}

export function cabinet(body: T.Group) {
  const hull = group(body, 0, 0, 0, 'Drawn shell and recessed power well')
  const floor = (z: number) => (rim - z) * Math.tan(angle)
  const tail: Section = [rear, .27, floor(rear) + .17, .085]
  casing(hull, [
    tail, [rear + .036, .172, floor(rear) + .071, .03],
    [rear + .104, .12, floor(rear) + .013, .006],
    [rear + .23, .09, floor(rear + .23), 0],
    [-10, .107, floor(-10), 0], [-9.71, .126, floor(-9.71), 0],
    [.42, .088, floor(.42) + .034, 0], [.58, .06, floor(.58) + .03, 0],
    [.72, .006, floor(.72) + .004, 0], [.93, 0, floor(.93), 0],
    [rim, .015, .011, .009], [rim, .079, .079, .079],
    [.946, .102, .103, .104], [.648, .139, .147, .13],
    [-.32, .203, .265, .15],
  ])
  // A complete return closes the gap behind the thin lip at grazing angles.
  const flange = new T.Shape(contour([-.15, .151, .225, .12]))
  flange.holes.push(new T.Path([[-9.23, .39], [9.23, .39], [9.23, 8.24], [-9.23, 8.24]]
    .map(([x, y]) => new T.Vector2(x, y))))
  sheet(hull, dark, flange, [], -.124, .156)
  for (const sign of [-1, 1]) stripe(hull, sign)
  const back = group(body, 0, 0, rear, 'Handle and line switch')
  back.rotation.y = Math.PI
  const fixed = group(back)
  sheet(fixed, tan, new T.Shape(contour(tail)), [[-6.28, 4.95, 6.01, 4.11, .194]], 0, .137, .025)
  handle(fixed)
  const power = powerWell(back, fixed)
  batch(fixed)
  target(back, 'open', .42, 4.61, .86, 5.42, 1.32, 1.22)
  batch(hull)
  hull.userData.action = 'open'

  const catches = [-1, 1].map(side => {
    const latch = group(body, 9.666 * side, 3.14, .34, 'Over-centre keyboard latch')
    latch.userData.action = 'open'
    disc(latch, black, 0, 0, 0, .136, 1.06, 16).rotation.x = Math.PI / 2
    block(latch, black, .069 * side, 0, .49, .234, 1.06, 1.64, .056)
    block(latch, dark, .191 * side, 0, .48, .036, .956, 1.526, .017)
    block(latch, black, .215 * side, 0, .48, .037, .897, 1.46, .018)
    block(latch, metal, -.07 * side, 0, 1.202, .12, .626, .145, .036)
    batch(latch)
    target(latch, 'open', .061 * side, 0, .495, .41, 1.26, 1.804)
    return { side, latch }
  })
  return { power, catches }
}

const lidProfile: Section[] = [
  [rim + thickness - .078, .396, .396, .16],
  [rim + thickness - .106, .298, .298, .128],
  [rim + thickness - .18, .217, .217, .087],
  [rim + thickness - .304, .187, .187, .063],
  [rim + .065, .086, .086, .017], [rim + .028, .089, .089, .017],
  [rim + .028, .174, .174, .079], [rim + .16, .19, .19, .112],
]

// Support function of the actual lid profile, including the two rubber feet.
export function support(turn: number) {
  const s = Math.sin(turn), c = Math.cos(turn)
  let contact = Math.max(rim * s, (rim + thickness) * s - 1.55 * c)
  for (const [z, , y] of lidProfile) contact = Math.max(contact, z * s - y * c)
  return contact
}

export function lid(deck: T.Group) {
  // Draw this half in the mated coordinate system, then turn it over so
  // +Z is the key-travel axis and +Y points along the deck towards the plug.
  const pan = group(deck, 0, height / 2, rim)
  pan.rotation.x = Math.PI
  const outer = lidProfile[0]
  casing(pan, lidProfile, true)
  sheet(pan, tan, new T.Shape(contour(outer)), [], outer[0], .139, .032)
  for (const side of [-1, 1]) {
    block(pan, rubber, 8.185 * side, 4.33, rim + thickness - .059, .722, 5.56, .118, .055)
    const strike = group(pan, 9.597 * side, 3.14, 1.368)
    strike.rotation.y = side * Math.PI / 2
    block(strike, black, 0, 0, 0, .546, 1.015, .107, .045)
    block(strike, dark, 0, 0, .058, .393, .895, .027)
    for (const y of [-.236, .236]) screw(strike, 0, y, .073, .102)
    screw(strike, -.546 * side, 0, -.004, .093)
  }
  const metalwork = new T.Shape(contour([0, .2, .2, .15]))
  sheet(pan, moulding, metalwork, [], rim + .30, .23, .024)
  batch(pan)
  pan.userData.action = 'open'
  target(deck, 'open', 0, 0, -thickness + .024, 19.21, 5.47, .033)
}
