import * as T from 'three'
import { artwork, batch, block, disc, finish, inch, place } from '../../src/model-parts'
import { surface } from '../../src/finishes'
import type { Wiring } from '../../src/wiring'
import type { DriveInstallation } from '../../src/drive-model'
import { makeRK05 } from './drive-model'

// DL11 M7800, DEC-11-HGTVA-B-D fig. 3-48 and table 3-19. The card carries
// a 2 × 20 Berg header. Our sample separates the two halves to show the pins.
// The museum routes the alternative serial connections to separate boards.
// Their exact harness dressing and the short drive rack are reconstructions.
const gold = finish(0xe1b75c, .31, .61), steel = finish(0xb3aca1, .4, .64)
const blue = finish(0x316694, .38), dark = finish(0x151519, .48), rubber = finish(0x2b2a2d, .7)
const jacket = surface(finish(0x676560, .57), 'rubber')
const conductors = [0xb8383b, 0x28487f, 0x29242a, 0xe0dbc8, 0xda7436, 0x36765e]
  .map(color => surface(finish(color), 'rubber'))

export function wire(group: T.Group, material: T.Material, radius: number, points: number[][], segments = 65) {
  const line = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)))
  const tube = new T.Mesh(new T.TubeGeometry(line, segments, radius, 8), material)
  group.add(tube)
  return tube
}

function header(g: T.Group) {
  block(g, blue, 0, 0, .051, 2.19, .317, .102, .011)
  for (const side of [-1, 1]) {
    block(g, blue, side * 1.069, 0, .21, .052, .321, .306)
    block(g, blue, 0, side * .135, .211, 2.104, .042, .295)
    block(g, blue, side * 1.133, 0, .136, .084, .265, .055)
    for (let i = 0; i < 20; i++) {
      const x = (i - 9.5) * .1
      block(g, gold, x, side * .05, .253, .026, .026, .31)
      block(g, gold, x, side * .05, .413, .018, .018, .012)
    }
  }
}

function socket(g: T.Group, visible: boolean) {
  block(g, dark, 0, 0, .217, 2.016, .206, .432, .007)
  if (visible) for (const y of [-.05, .05]) for (let i = 0; i < 20; i++) {
    const x = (i - 9.5) * .1
    block(g, rubber, x, y, 0, .077, .077, .006)
    block(g, gold, x, y, -.004, .053, .051, .005)
    block(g, dark, x, y, -.007, .043, .039, .004)
  }
  for (const x of [-.988, .988]) block(g, rubber, x, 0, .407, .061, .258, .121)
  for (let i = 0; i < 20; i++) {
    block(g, rubber, .1 * (i - 9.5), 0, .32, .021, .24, .202)
  }
  for (const [i, mat] of conductors.entries()) {
    const a = i * Math.PI / 3
    const x = [3, 7, 11, 13, 14, 17][i] * .1 - .95, y = i % 2 ? .05 : -.05
    wire(g, mat, .031, [[x, y, .425], [x, y, .531], [x * .52, y + .05 * Math.sin(a), .719],
      [.075 * Math.cos(a), .075 * Math.sin(a), .86]], 12)
  }
  disc(g, rubber, 0, 0, .894, .143, .112)
}

export function makeSample() {
  const group = new T.Group()
  group.name = 'DL11 · Berg connector and serial cable'
  group.scale.setScalar(inch)
  const board = place(group, new T.Group(), 0, .443, -.184)
  block(board, finish(0x3a604b), 0, 0, -.044, 2.59, .651, .088)
  for (let i = 0; i < 20; i++) for (const y of [-1, 1]) {
    const x = (i - 9.5) * .1
    block(board, gold, x, y * .249, .005, .024, .161, .009)
    disc(board, steel, x, y * .05, -.087, .034, .044, 8)
  }
  header(board)
  const plug = place(group, new T.Group(), 0, -.337, .213)
  plug.rotation.y = Math.PI
  socket(plug, true)
  wire(plug, jacket, .136, [[0, 0, .944], [0, 0, 1.23], [.201, .05, 1.81], [.51, .17, 2.22]], 19)
  batch(group)
  return group
}

export function serialHeader(wall: T.Group, x: number, y: number) {
  const g = place(wall, new T.Group(), x, y, .393)
  g.rotation.z = Math.PI / 2
  header(g)
}

function serialLead(z: number) {
  const group = new T.Group()
  const joint = place(group, new T.Group(), -1.7586, 2.34, z)
  joint.scale.setScalar(inch)
  joint.rotation.y = -Math.PI / 2
  const mated = place(joint, new T.Group(), 0, 0, .11)
  mated.rotation.z = Math.PI / 2
  mated.scale.z = .703
  socket(mated, false)
  batch(group)
  return group
}

export const terminalOutlet: [number, number, number] = [-1.89, 2.34, -3.248]
export function monitorLead(end: number[]) {
  const group = serialLead(-1.256)
  const [x, y, z] = end
  wire(group, jacket, .027, [
    [-1.89, 2.34, -1.256], [-2.055, 2.34, -1.256], [-2.15, 2.3, -1.434],
    [-2.224, 2.184, -2.21], [-2.27, 2.175, -3.77], [-2.35, 1.844, -4.473],
    [-2.78, 1.06, -4.944], [-3.31, .744, -4.937], [x, y, z - .429], end,
  ])
  return group
}

// RK11-D uses the BC11A construction for its drive bus. Section 1 of the
// 1979 PDP-11 Bus Handbook, fig. 1-51, specifies two 60-conductor Mylar
// sheets separated by foam. The exposed route bends around the back of
// the bench without twisting the two superposed flat sheets together.
const drivePath = [
  [-1.752, 3.41, -4.216], [-1.986, 3.41, -4.216], [-2.196, 3.35, -4.42],
  [-2.283, 2.982, -5.329], [-2.608, 2.36, -5.96], [-3.573, .793, -6.276],
  [-5.12, -.159, -6.395], [-6.81, -.132, -6.635], [-8.18, .489, -6.571],
  [-8.697, .85, -6.313], [-8.85, .85, -6.019], [-8.85, .85, -5.79],
]
function driveBus(group: T.Group, points: number[][]) {
  const path = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)))
  const material = finish(0xe6bd78, .44, .145)
  material.map = artwork(32, 960, 1, c => {
    for (let i = 0; i < 60; i++) {
      c.fillStyle = '#82503a'
      c.fillRect(0, 16 * i, 32, 16)
      c.fillStyle = '#efd19d'
      c.fillRect(0, 16 * i + 2, 32, 12)
      c.fillStyle = '#d6a574'
      c.fillRect(0, 16 * i + 8, 32, 6)
    }
  })
  const count = 128
  const points3d: number[] = [], uv: number[] = [], faces: number[] = []
  for (let i = 0; i <= count; i++) {
    const center = path.getPoint(i / count), dir = path.getTangent(i / count)
    const out = new T.Vector3().crossVectors(dir, new T.Vector3(0, 1, 0)).normalize()
    const across = new T.Vector3().crossVectors(out, dir)
    for (const offset of [-1, 1]) {
      const start = points3d.length / 3
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const p = center.clone().addScaledVector(out, .012 * offset + .006 * u).addScaledVector(across, .273 * v)
        points3d.push(p.x, p.y, p.z)
        uv.push(i / count, .5 + v * .5)
      }
      if (i) for (let j = 0; j < 4; j++) {
        const a = start + j, b = start + (j + 1) % 4
        faces.push(a - 8, a, b, a - 8, b, b - 8)
      }
    }
  }
  const folded = new T.BufferGeometry()
  folded.setAttribute('position', new T.Float32BufferAttribute(points3d, 3))
  folded.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  folded.setIndex(faces)
  folded.computeVertexNormals()
  group.add(new T.Mesh(folded, material))
  const paddle = place(group, new T.Group(), -1.755, 3.41, -4.216)
  paddle.rotation.y = -Math.PI / 2
  block(paddle, finish(0x48624b), 0, 0, .01, .038, .966, .204)
  for (const y of [-.379, .379]) {
    block(paddle, finish(0x85273e), 0, y, .111, .063, .108, .157)
    disc(paddle, steel, -.034, y, .084, .019, .008, 10).rotation.y = Math.PI / 2
  }
}

export const wiring: Wiring = {
  guide: 'The DL11 serial card has two rows of 20 pins. The RK11-D reaches the drive over a flat BC11A cable. The routes shown are a museum arrangement.',
  makeSample, skirt: true,
  makeHarness(kind, points) {
    const group = kind === 'terminal' ? serialLead(terminalOutlet[2]) : new T.Group()
    if (kind === 'drive') driveBus(group, points)
    if (kind === 'terminal') wire(group, jacket, .027, [
      terminalOutlet, [-2.014, 2.34, -3.248], [-2.102, 2.177, -3.377], [-2.124, 1.422, -3.895],
      [-2.061, .61, -4.825], [-1.918, .42, -5.487], [-1.37, -.368, -5.926],
      [-.56, -3.466, -6.034], [1.035, -5.39, -6.045], [2.723, -5.556, -5.787],
      [5.061, -5.535, -5.069], [6.503, -5.309, -4.901], [6.98, -3.37, -4.366],
      [6.997, -.878, -4.027], [6.997, -.32, -3.72], points.at(-1)!,
    ], 123)
    return group
  },
  views: [
    { label: 'DL11 serial card', focus: { x: -1.83, y: 2.34, z: -1.25, yaw: -.97, pitch: .62, width: 1.58, height: 1.25 } },
    { label: 'Berg connector', sample: 'DL11 · 40 pins and matching socket', focus: { x: 0, y: 0, z: -.055, yaw: -.335, pitch: .21, width: .76, height: .51 } },
    { label: 'RK11-D cable', focus: { x: -2.07, y: 3.41, z: -4.26, yaw: -2.197, pitch: .31, width: 1.96, height: 1.51 } },
    { label: 'ADM-3A', focus: { x: -3.72, y: .68, z: -3.79, yaw: 3.67, pitch: .23, width: 1.7, height: 1.23 } },
    { label: 'ASR-33 clamp', focus: { x: 6.997, y: -.32, z: -3.35, yaw: 2.52, pitch: .24, width: 1.18, height: .86 } },
    { label: 'Drive rack', focus: { x: -8.85, y: .85, z: -5.84, yaw: 3.71, pitch: .29, width: 2.56, height: 2.09 } },
    { label: 'Complete setup', focus: { x: -1.5, y: -.86, z: -2.54, yaw: 3.28, pitch: .27, width: 22, height: 12.9 } },
  ],
}

export const driveInstallation: DriveInstallation = {
  name: 'RK05', make: makeRK05, x: -8.85, y: -5.6, z: -.3, width: 4.3, depth: 5.55,
  focus: { x: 0, y: 5.86, z: .1, yaw: -.12, pitch: .14, width: 4.95, height: 3.06 },
  cable: drivePath,
}
