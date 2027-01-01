import * as T from 'three'
import { batch, block, disc, finish, inch, place } from '../../src/model-parts'
import { surface } from '../../src/finishes'
import { dSub, screw } from './hardware'

type Circuit = 'terminal' | 'reader' | 'drive'
const nickel = finish(0xc4c1ae, .3, .68), dark = finish(0x262524, .57)
const rubber = surface(finish(0x43413e, .51), 'rubber'), insert = finish(0x263a47, .39)
const ivory = surface(finish(0xc8c0a6, .43), 'resin'), grey = surface(finish(0x868b8c, .46), 'resin')
const ttyWire = surface(finish(0x393433, .45), 'rubber'), readerWire = surface(finish(0x8b8470, .49), 'rubber')

// In inches, relative to the back of the connector flange. The halves of
// the moulding meet along the centre of the cable, leaving a fine seam.
function hood(part: T.Group, disk: boolean, plastic: T.Material) {
  const w = disk ? 1.1 : .779, tail = disk ? 1.07 : 1.33
  const size = disk ? .915 : .31
  const side = [[w, .025], [w, .497], [size, tail - .24], [size, tail - .025]]
  const shape = new T.Shape([...side, ...side.map(([x, y]) => [-x, y]).reverse()]
    .map(([x, y]) => new T.Vector2(x, y)))
  const casting = (depth: number, bevel: number) => new T.ExtrudeGeometry(shape, {
    depth, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3,
  }).rotateX(-Math.PI / 2)
  const half = casting(.216, .025)
  place(part, new T.Mesh(casting(.026, .012), dark), 0, -.013, 0)
  for (const sign of [-1, 1]) {
    place(part, new T.Mesh(half, plastic), 0, sign > 0 ? .031 : -.247, 0)
    const cap = place(part, new T.Group(), 0, sign * .272, 0)
    cap.rotation.x = -sign * Math.PI / 2
    for (const x of [-1, 1]) {
      const px = x * (w - .16)
      disc(cap, dark, px, sign * .289, .002, .108, .006)
      if (sign > 0) screw(cap, px, .289, .005, .086)
      else disc(cap, nickel, px, -.289, .008, .093, .018, 6)
    }
    // Small ribs on both sides of the grip.
    for (let k = 0; k < 4; k++) {
      block(cap, plastic, 0, sign * (.486 + k * .081), .007,
        disk ? 1.72 : .95 - k * .085, .034, .029, .013)
    }
  }
  for (const sign of [-1, 1]) {
    const x = sign * (disk ? 1.25 : .925)
    block(part, plastic, x * .98, 0, -.067, .26, .479, .135, .036)
    if (disk) {
      // The 88-DCDD manual calls for short 4-40 fasteners on the covers.
      const face = place(part, new T.Group(), x, 0, -.134)
      face.rotation.y = Math.PI
      screw(face, 0, 0, 0, .091)
    } else {
      // Captive jack screws, with machined grip and a screwdriver slot.
      disc(part, nickel, x, 0, -.323, .053, .77)
      // 4-40 machine thread and rounded tip past the captive washer.
      const thread = Array.from({ length: 6 }, (_, j) =>
        [[.042, j * .025], [.057, j * .025 + .01], [.057, j * .025 + .015]]).flat()
      thread.push([.042, .15], [.032, .159], [0, .159])
      place(part, new T.Mesh(new T.LatheGeometry(
        thread.map(([r, z]) => new T.Vector2(r, z)), 20).rotateX(Math.PI / 2), nickel), x, 0, .05)
      disc(part, nickel, x, 0, -.768, .099, .38)
      for (let j = 0; j < 20; j++) {
        const angle = j * Math.PI / 10
        block(part, nickel, x + .097 * Math.sin(angle), .097 * Math.cos(angle), -.764,
          .012, .013, .338).rotation.z = -angle
      }
      block(part, dark, x, 0, -.959, .021, .181, .004).rotation.z = sign * .84
    }
  }
  if (disk) {
    block(part, dark, 0, 0, -tail, 1.77, .156, .038, .018)
    return
  }
  // Elastomer strain relief with five flexible rings and a split clamp.
  disc(part, rubber, 0, 0, -1.60, .147, .58, 32)
  for (let i = 0; i < 5; i++)
    disc(part, rubber, 0, 0, -1.46 - i * .095, .195 - i * .009, .065, 32)
  for (const sign of [-1, 1]) {
    block(part, nickel, 0, sign * .189, -1.26, .59, .05, .237, .02)
    disc(part, nickel, sign * .236, 0, -1.29, .046, .396).rotation.x = Math.PI / 2
  }
}

// Panel bases face -Z. The cable plug faces +Z so its shell slips over the
// socket. For a Teletype, MITS keys the pair by clipping pin 1 on the plug.
function plug(g: T.Group, kind: Circuit, base: number[], male = true) {
  const p = place(g, new T.Group(), base[0], base[1], base[2] - .36 * inch)
  p.scale.setScalar(inch)
  const disk = kind === 'drive', tty = kind === 'terminal'
  dSub(p, 0, 0, 0, 1, disk ? 37 : 25, insert, male, tty, true)
  hood(p, disk, tty ? ivory : grey)
  return [base[0], base[1], p.position.z - (disk ? 1.04 : 1.83) * inch]
}

function route(points: number[][]) {
  const path = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)))
  path.arcLengthDivisions = 640
  return path
}

// Plain serial connectors use all 25 contacts. Only the current-loop
// Teletype cable has the MITS key cut.
export function serialPlug(g: T.Group, base: number[], keyed = false) {
  return plug(g, keyed ? 'terminal' : 'reader', base)
}

// Reuse the same 88-2SIO current-loop connection and keying for a
// monitor set for current loop. The chassis port is shared with the ASR.
export function monitorLead(end: number[]) {
  const g = new T.Group()
  const start = serialPlug(g, [-1.338, 1.918, -3.557], true)
  batch(g)
  const path = route([start, [-1.338, 1.918, -4.21], [-.94, 1.74, -4.78], [-.21, 1.35, -5.25],
    [.43, .46, -5.8], [1.2, -.58, -5.96], [2.41, -2.62, -5.9], [3.96, -3.06, -5.45],
    [5.42, -1.95, -5.32], [5.75, .15, -4.92], [end[0], end[1], end[2] - .38], end])
  g.add(new T.Mesh(new T.TubeGeometry(path, 128, .03, 12), ttyWire))
  return g
}

// A sectioned current-loop lead for the inspection camera. The ferrules,
// locking screws, key and conductors are at the same scale as the exhibit.
export function makeSample(keyed = true) {
  const sample = new T.Group()
  sample.name = keyed ? '88-2SIO · keyed DB-25 teletype plug' : 'SIO 2 · DB-25 serial plug'
  const start = serialPlug(sample, [0, 0, .108 * inch], keyed)
  const z = start[2] - .35
  disc(sample, ttyWire, 0, 0, z + .175, .026, .35, 40)
  disc(sample, ivory, 0, 0, z, .021, .0003)
  const copper = finish(0xe59f63, .3, .68)
  for (const [i, color] of [0xa62a19, 0x222324, 0x35576b, 0x487954].entries()) {
    const x = i % 2 ? .008 : -.008, y = i < 2 ? .008 : -.008
    disc(sample, finish(color), x, y, z, .0073, .0005)
    disc(sample, copper, x, y, z, .003, .0008)
  }
  batch(sample)
  return sample
}

// Sweep an eighteen-lobed jacket with a narrow edge tracer. The cable runs
// over the back of the desk. A half-twist brings pair 1 across to the same
// numbered contacts at the other end, as the two ends have opposite sexes.
function ribbon(start: number[], end: number[]) {
  const path = route([start, [-1.35, .56, -3.99], [-1.37, .27, -4.47], [-1.373, .048, -4.89],
    [-1.375, .038, -5.31], [-1.37, -.098, -5.59], [-1.4, -.71, -5.69], [-1.49, -2.68, -5.83],
    [-1.44, -3.85, -5.99], [-1.31, -4.22, -6.25], [-1.25, -4.06, -6.59], [-1.21, -2.74, -6.6],
    [-1.15, -.62, -6.344], [-1.1, .55, -5.95], [-1.11, 1.14, -5.25], [-1.117, 1.491, -4.30], end])
  const points = path.getSpacedPoints(156)
  const vertices = [], colors = [], uv = [], faces = []
  const tracer = new T.Color(0xab5c42), main = new T.Color(0xb2ac9f), groove = new T.Color(0x988f84)
  const row = 74
  for (const [i, p] of points.entries()) {
    const t = i / (points.length - 1)
    const along = path.getTangentAt(t)
    const across = new T.Vector3(1, 0, 0).projectOnPlane(along).normalize()
      .applyAxisAngle(along, Math.PI * T.MathUtils.smoothstep(t, .62, .83))
    const up = new T.Vector3().crossVectors(across, along)
    for (let j = 0; j < row; j++) {
      const u = j < 37 ? j : row - 1 - j
      const v = p.clone().addScaledVector(across, (u - 18) * .009)
        .addScaledVector(up, (j < 37 ? 1 : -1) * (u % 2 ? .009 : .0065))
      vertices.push(v.x, v.y, v.z)
      colors.push(...(u > 34 ? tracer : u % 2 ? main : groove).toArray())
      uv.push(u / 36, t * 42)
      if (i) {
        const a = i * row + j, b = i * row + (j + 1) % row
        faces.push(a - row, b - row, a, a, b - row, b)
      }
    }
  }
  const mesh = new T.BufferGeometry()
  mesh.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  mesh.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  mesh.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  mesh.setIndex(faces)
  mesh.computeVertexNormals()
  return new T.Mesh(mesh, new T.MeshStandardMaterial({ vertexColors: true, roughness: .55 }))
}

export function makeHarness(kind: Circuit, path: number[][]) {
  const group = new T.Group(), first = path[0], last = path[path.length - 1]
  const from = plug(group, kind, first, kind !== 'drive')
  const to = kind === 'terminal' ? last : plug(group, kind, last)
  batch(group)
  if (kind === 'drive') {
    group.add(ribbon(from, to))
  } else if (kind === 'reader') {
    const lead = route([from, [-2.99, .55, -3.11], [-3.15, .27, -3.63], [-3.3, .045, -4.22],
      [-3.11, .065, -4.87], [-2.53, .118, -5.12], [-1.83, .67, -4.95],
      [-1.42, 1.5, -4.65], [-1.338, 1.704, -4.22], to])
    group.add(new T.Mesh(new T.TubeGeometry(lead, 88, .028, 12), readerWire))
  } else {
    const [x, y, z] = to
    const lead = route([from, [-1.338, 1.918, -4.21], [-.94, 1.74, -4.78], [-.21, 1.35, -5.25],
      [.43, .46, -5.8], [.71, -.42, -5.96], [1.1, -4.72, -5.86], [1.65, -5.46, -5.61],
      [2.59, -5.55, -5.11], [4.1, -5.56, -4.52], [5.05, -5.56, -4.83], [5.2, -5.56, -5.52],
      [4.6, -5.56, -5.69], [4.24, -5.56, -5.1], [4.38, -5.49, -4.56], [5.04, -5.51, -4.31],
      [6.08, -5.53, -4.06], [6.75, -5.01, -4.01], [x, y - 2.39, z - .66],
      [x, y - .46, z - .59], [x, y - .01, z - .37], to])
    group.add(new T.Mesh(new T.TubeGeometry(lead, 248, .026, 12), ttyWire))
  }
  return group
}
