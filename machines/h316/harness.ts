import * as T from 'three'
import { artwork, batch, block, disc, finish, place } from '../../src/model-parts'
import { surface } from '../../src/finishes'

// In museum units (5" each). The 316 CPU manual specifies two wires.
// The related 516 installation instructions show an in-line connection
// on the short ASR lead, with the other end captive in the computer.
// See DRIVE.md for the evidence and the choice of an illustrative plug.
const phenolic = finish(0x272527, .32, .035), rubber = finish(0x292729, .72)
const shadow = finish(0x100e0c, .85), paint = finish(0x414042, .46, .17)
const zinc = finish(0xcfcbbd, .36, .66), steel = finish(0x918d80, .39, .72)
const brass = finish(0xbd8f48, .32, .65)
const red = surface(finish(0x942c1a, .48), 'rubber')
const tau = 2 * Math.PI

function screw(parent: T.Group, x: number, y: number, z: number, radius: number, angle: number) {
  const head = place(parent, new T.Group(), x, y, z)
  disc(head, steel, 0, 0, 0, radius * 1.17, radius * .19, 20)
  disc(head, zinc, 0, 0, radius * .34, radius, radius * .58)
  block(head, shadow, 0, 0, radius * .64, radius * 1.93, radius * .23, radius * .035).rotation.z = angle
  return head
}

// Revolved rolled edges catch the rim light, including at high magnification.
function turned(g: T.Group, mat: T.Material, profile: number[][]) {
  const outline = profile.map(([r, z]) => new T.Vector2(r, z))
  g.add(new T.Mesh(new T.LatheGeometry(outline, 40).rotateX(Math.PI / 2), mat))
}

/** Formed, two-piece cable saddle. A pair of stamped ears wrap around
 * the sleeving. The screw shanks and nuts are visible from underneath. */
function clamp(g: T.Group, z: number, scale = 1) {
  for (const sign of [-1, 1]) {
    const ear = place(g, new T.Group(), 0, 0, z)
    ear.scale.set(scale, scale, 1)
    ear.rotation.z = sign < 0 ? Math.PI : 0
    const sheet = new T.Shape()
    sheet.moveTo(-.078, .007)
    sheet.lineTo(-.043, .007)
    sheet.bezierCurveTo(-.024, .057, .024, .057, .043, .007)
    sheet.lineTo(.078, .007)
    sheet.lineTo(.078, .015)
    sheet.lineTo(.048, .015)
    sheet.bezierCurveTo(.025, .064, -.025, .064, -.048, .015)
    sheet.lineTo(-.078, .015)
    sheet.closePath()
    const saddle = new T.ExtrudeGeometry(sheet, {
      depth: .037, bevelThickness: .001, bevelSize: .001, bevelSegments: 1, curveSegments: 12,
    })
    place(ear, new T.Mesh(saddle, zinc), 0, 0, -.0185)
    disc(ear, steel, -.062, -.008, 0, .008, .052, 12).rotation.x = Math.PI / 2
    disc(ear, steel, -.062, -.021, 0, .016, .013, 6).rotation.x = Math.PI / 2
    screw(ear, -.062, .017, 0, .016, .3).rotation.x = -Math.PI / 2
  }
}

// Cinch-Jones 302 style. Polarization comes from two different blade
// widths. Mirror the socket face since the two parts meet face-to-face.
function coupler(g: T.Group, male: boolean) {
  const end = new T.Shape()
  end.absarc(0, 0, .063, 0, tau, false)
  for (const sign of [-1, 1]) {
    const x = sign * (male ? .027 : -.027), width = sign < 0 ? .0312 : .042
    // Raised position numbers in the molding, below the contact mouths.
    const numeral = new T.Shape()
    if (sign > 0) {
      numeral.moveTo(-3, 3)
      for (const [a, b] of [[0, 6], [2, 6], [2, -6], [-.5, -6], [-.5, 3], [-3, 1]]) numeral.lineTo(a, b)
    } else {
      numeral.moveTo(-4, 2)
      numeral.bezierCurveTo(-4, 8, 4, 8, 4, 3)
      numeral.quadraticCurveTo(4, 0, -1, -4)
      numeral.lineTo(4, -4)
      numeral.lineTo(4, -6)
      numeral.lineTo(-4, -6)
      numeral.lineTo(-4, -4)
      numeral.quadraticCurveTo(2, 1, 2, 3)
      numeral.bezierCurveTo(2, 5, -2, 5, -2, 2)
    }
    numeral.closePath()
    const raised = new T.ExtrudeGeometry(numeral, { depth: .85, bevelSize: .23, bevelThickness: .3, bevelSegments: 1 })
    place(g, new T.Mesh(raised, phenolic), x, -.04, 0).scale.setScalar(.00105)
    if (male) {
      // Nickel-coloured flat contacts, rounded across the tip.
      const blade = new T.Shape()
      blade.moveTo(-width / 2, -.003)
      blade.lineTo(-width / 2, .057)
      blade.bezierCurveTo(-width / 2, .083, width / 2, .083, width / 2, .057)
      blade.lineTo(width / 2, -.003)
      blade.closePath()
      const metal = new T.ExtrudeGeometry(blade, {
        depth: .008, bevelThickness: .0007, bevelSize: .0007, bevelSegments: 2, curveSegments: 24,
      }).rotateX(Math.PI / 2).rotateZ(Math.PI / 2)
      place(g, new T.Mesh(metal, zinc), x - .004, 0, 0)
      block(g, steel, x, 0, .001, .014, width + .004, .005, .001)
    } else {
      const h = width / 2 + .0045
      const slot = new T.Path()
      slot.moveTo(x - .009, h)
      slot.lineTo(x + .009, h)
      slot.lineTo(x + .009, -h)
      slot.lineTo(x - .009, -h)
      slot.closePath()
      end.holes.push(slot)
      for (const side of [-1, 1])
        block(g, zinc, x + side * .007, 0, -.044, .003, width, .073)
    }
  }
  const face = new T.ExtrudeGeometry(end, {
    depth: .014, bevelThickness: .002, bevelSize: .0015, bevelSegments: 2, curveSegments: 24,
  })
  place(g, new T.Mesh(face, phenolic), 0, 0, -.016)
  disc(g, shadow, 0, 0, -.086, .062, .01)
  place(g, new T.Mesh(new T.TorusGeometry(.058, .0012, 8, 56), phenolic), 0, 0, -.0003)
  turned(g, phenolic, [
    [.035, -.19], [.059, -.19], [.064, -.188], [.067, -.184],
    [.069, -.027], [.068, -.024], [.065, -.022], [.06, -.022], [.06, -.019], [.05, -.015],
  ])
  for (const sign of [-1, 1]) {
    disc(g, steel, 0, sign * .068, -.068, .013, .004).rotation.x = Math.PI / 2
    disc(g, zinc, 0, sign * .07, -.068, .0105, .0045).rotation.x = Math.PI / 2
    disc(g, steel, 0, sign * .072, -.068, .003, .001, 14).rotation.x = Math.PI / 2
    const bridge = block(g, zinc, 0, sign * .056, -.191, .038, .008, .064, .002)
    bridge.rotation.x = -sign * .49
  }
  disc(g, rubber, 0, 0, -.247, .037, .154, 32)
  clamp(g, -.238)
}

export function makeInlinePlug() {
  const g = new T.Group()
  g.name = 'ASR-33 · in-line two-contact coupling'
  const socket = place(g, new T.Group(), 0, 0, -.0005)
  const plug = place(g, new T.Group(), 0, 0, .0005)
  plug.rotation.y = Math.PI
  coupler(socket, false)
  coupler(plug, true)
  batch(g)
  return g
}

// A second instance with the two halves laid out for close inspection.
export function makeSample() {
  const g = new T.Group()
  g.name = 'Two-wire coupler · reconstruction'
  for (const sign of [-1, 1]) {
    const half = place(g, new T.Group(), sign * .134, 0, 0)
    coupler(half, sign < 0)
    for (const wire of [-1, 1]) {
      const points = Array.from({ length: 57 }, (_, j) => {
        const t = j / 56, phase = t * 1.38 * tau + sign
        return new T.Vector3(wire * .014 * Math.cos(phase) + sign * .049 * t * t,
          wire * .014 * Math.sin(phase), -.3 - .257 * t)
      })
      const tube = new T.TubeGeometry(new T.CatmullRomCurve3(points), 56, .014, 12)
      half.add(new T.Mesh(tube, wire > 0 ? red : rubber))
      const tip = disc(half, wire > 0 ? red : rubber, points[56].x, points[56].y, -.557, .014, .001, 12)
      tip.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), tube.tangents[56])
    }
  }
  batch(g)
  return g
}

// Body entries stay with each cabinet, even in standalone GLB exports.
// Installation-specific fittings replace the previous identical collars.
const serial = [1.095, 1.7, -2.05]
const control = [-.9, 1.37, -2.026]
const transport = [1.57, .65, -5.555]
const center = -.094, spacing = .141

function frame(parent: T.Group, at: number[], slope = .081) {
  const g = place(parent, new T.Group(), at[0], at[1], at[2])
  g.rotation.set(slope, Math.PI, 0)
  return g
}

function entry(g: T.Group, tty: boolean, direction = 1) {
  const width = tty ? .53 : 1.03
  block(g, shadow, 0, 0, .006, width, .334, .035, .022)
  block(g, paint, 0, 0, .027, width - .012, .322, .033, .016)
  for (const sign of [-1, 1]) for (const edge of [-1, 1])
    screw(g, sign * (width / 2 - .054), edge * .109, .045, .022, sign + edge * .4)
  for (const x of tty ? [0] : [(center - spacing) * direction, (center + spacing) * direction]) {
    const eye = place(g, new T.Group(), x, 0, 0)
    disc(eye, shadow, 0, 0, .042, .066, .006)
    turned(eye, rubber, [
      [.095, .04], [.096, .053], [.092, .065], [.079, .072], [.059, .072], [.051, .064], [.051, .044],
    ])
  }
  if (!tty) {
    // Exposed bonding stud. The cable lug sits between the two washers.
    const stud = place(g, new T.Group(), .312 * direction, 0, 0)
    disc(stud, brass, 0, 0, .054, .078, .018)
    disc(stud, steel, 0, 0, .113, .031, .131)
    disc(stud, zinc, 0, 0, .092, .068, .013)
    disc(stud, brass, 0, 0, .124, .059, .054, 6)
    for (let j = 0; j < 3; j++) disc(stud, zinc, 0, 0, .154 + j * .01, .034, .005)
  }
}

export function makeEntries(unit: 'pedestal' | 'transport') {
  const g = new T.Group()
  g.name = 'Harness entries'
  if (unit === 'pedestal') {
    entry(frame(g, serial), true)
    entry(frame(g, control), false)
  } else entry(frame(g, transport, 0), false, -1)
  batch(g)
  return g
}

// A wrap at each end identifies the cable by destination. The lettering
// and colors here are illustrative. The 516 instructions call for tags.
function sleeve(parent: T.Group, x: number, tag: string) {
  const g = place(parent, new T.Group(), x, 0, 0)
  disc(g, rubber, 0, 0, .207, .049, .318)
  clamp(g, .145, 1.24)
  const label = artwork(480, 640, .5, c => {
    c.fillStyle = '#dec8a0'
    c.fillRect(0, 0, 480, 640)
    c.fillStyle = '#863418'
    for (const x of [4, 458]) c.fillRect(x, 0, 18, 640)
    c.fillStyle = '#292321'
    c.font = 'bold 132px monospace'
    c.fillText(tag, 240, 422)
    c.translate(480, 640)
    c.rotate(Math.PI)
    c.fillText(tag, 240, 422)
  })
  const material = finish(0xffffff, .69)
  material.map = label
  const wrap = new T.CylinderGeometry(.051, .051, .152, 36, 1, true).rotateX(Math.PI / 2)
  const uv = wrap.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), 1 - uv.getX(i))
  place(g, new T.Mesh(wrap, material), 0, 0, .26)
}

export function makeTerminalPlug() {
  const g = new T.Group()
  g.name = 'ASR · tagged captive lead'
  sleeve(frame(g, serial), 0, 'ASR')
  batch(g)
  return g
}

// Tinned braid, with bundles woven over/under in alternating directions.
// Sampling the two diagonals at integer periods keeps the seam continuous.
function braid() {
  const metal = finish(0xc0ae8b, .51, .53)
  metal.map = artwork(256, 256, 1, c => {
    const pixels = c.createImageData(256, 256)
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
      const u = (x - y) / 32, v = (x + y) / 32
      const t = (Math.floor(u) + Math.floor(v)) % 2 ? u : v
      const l = 163 - 43 * Math.cos(tau * t) - 38 * Math.cos(4 * tau * t)
      pixels.data.set([l, l, l, 255], 4 * (y * 256 + x))
    }
    c.putImageData(pixels, 0, 0)
  })
  metal.map.wrapS = T.RepeatWrapping
  metal.map.repeat.x = 38
  return metal
}

// No external multiway patch panel on this installation. The two signal
// cables pass through to the internal logic and the third lead bonds the
// frames. Figure 3-17 shows the transport's two plugs under its top cover.
export function makeHarness(kind: 'terminal' | 'reader' | 'drive', path: number[][]) {
  if (kind === 'terminal') return makeTerminalPlug()
  const g = new T.Group()
  if (kind === 'reader') return g
  const base = frame(g, control)
  // The drive origin is supplied by the installation. The two sleeves
  // face the same way and reverse their order at the bend in the floor run.
  const drive = frame(g, transport.map((value, i) => value + path[0][i]), 0)
  function fitting(end: T.Group, direction: number) {
    sleeve(end, direction * (center - spacing), 'DEA3A')
    sleeve(end, direction * (center + spacing), 'DEA3B')
    const lug = place(end, new T.Group(), .312 * direction, 0, 0)
    disc(lug, brass, 0, 0, .074, .071, .022)
    block(lug, brass, 0, -.061, .074, .091, .109, .022, .01)
    disc(lug, zinc, 0, -.107, .144, .041, .155)
    disc(lug, rubber, 0, -.107, .251, .044, .117)
    for (let i = 0; i < 2; i++) disc(lug, steel, 0, -.107, .131 + i * .053, .042, .014)
    end.updateWorldMatrix(true, false)
  }
  fitting(drive, -1)
  fitting(base, 1)
  // Keep the curved jackets indexed with their cylindrical UVs.
  batch(g)
  function lead(end: T.Group, x: number, y: number, z: number) {
    return new T.Vector3(x, y, z).applyMatrix4(end.matrixWorld)
  }
  const jacket = finish(0x383633, .53)
  const bond = braid()
  for (const side of [-1, 1, 0]) {
    const u = side ? center - side * spacing : .312
    const y = side ? 0 : -.107
    const sep = side ? side * .105 : -.235
    const h = side ? .049 : .037
    const curve = new T.CatmullRomCurve3([
      lead(drive, -u, y, .226), lead(drive, -u, y, .42), lead(drive, -u, y - .036, .61),
      new T.Vector3(-5.066 - sep, .213, -6.19 - sep),
      new T.Vector3(-4.49, h + .021, -6.52 - sep),
      new T.Vector3(-3.92, h + .001, -6.57 - sep),
      new T.Vector3(-2.58, h + .001, -6.26 - sep),
      new T.Vector3(-1.47 + sep, h + .01, -5.62 - sep),
      new T.Vector3(-.89 + sep, h + .048, -4.74),
      new T.Vector3(-.78 + sep, .42, -3.93),
      new T.Vector3(-.803 + sep, 1.095 + y, -3.24),
      lead(base, u, y - .042, .794), lead(base, u, y, .47), lead(base, u, y, .22),
    ])
    const cable = new T.Mesh(new T.TubeGeometry(curve, 148, h - .003, 14), side ? jacket : bond)
    cable.name = side === 1 ? 'DEA3A' : side === -1 ? 'DEA3B' : 'Frame bond'
    g.add(cable)
  }
  return g
}
