import * as T from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { batch, disc, finish } from './model-parts'
import { surface } from './finishes'

// A longitudinal section through the moulding. World depth increases away
// from the operator. The hinged cover ends on an oblique parting line.
const front = (y: number) => {
  const h = y - .51
  return .97 + .171 * (1 - Math.exp(-h / .047)) + .151 * h + .016 * h * h
}
const rise = (y: number) => Math.max(0, (y - .76) / 1.94) ** 2
const half = (y: number) => 1.56 - .17 * rise(y)
const edge = .043
function lid(u: number, y: number, d: number) {
  return new T.Vector3((half(y) - edge) * u, y - .095 * rise(y) * u * u, -d)
}
const dome = (u: number, a: number) => lid(u, .76 + 1.94 * Math.cos(a), 1.62 + 2.18 * Math.sin(a))
const face = (u: number, y: number) => lid(u, y, front(y))
const ice = surface(finish(0xadced5, .5), 'resin')
const marine = surface(finish(0x205677, .47), 'resin')
const joint = finish(0x132c3a, .63), shadow = finish(0x132025, .66)
const throat = surface(finish(0x658597, .57), 'resin')
const blend = T.MathUtils.lerp
// Each roof patch uses the same sampling grid as the adjoining slot walls.
const bands = [[.21, 6, 0], [.46, 6, 20], [.545, 3, 0], [.78, 6, 8],
  [.859, 3, 0], [1.104, 6, 8], [Math.PI / 2, 12, 0]]
const columns = [-1, -.96, -.92, -.88, 0, .88, .92, .96, 1]
for (let i = 0; i < 20; i++) {
  const x = (i - 9.5) * .087
  columns.push(x - .017, x + .017)
}
columns.sort((a, b) => a - b)

// Profile lofts with continuous normals and UVs (including the convex tube).
function patch(parent: T.Group, m: T.Material, nx: number, ny: number,
  point: (u: number, v: number) => T.Vector3, flip = false) {
  const positions: number[] = [], uv: number[] = [], indices: number[] = []
  for (let i = 0; i <= ny; i++) for (let j = 0; j <= nx; j++) {
    const u = j / nx, v = i / ny
    positions.push(...point(u, v).toArray())
    uv.push(u, v)
    if (!i || !j) continue
    const d = i * (nx + 1) + j, a = d - nx - 2, b = a + 1, c = d - 1
    if (flip) indices.push(a, c, b, b, c, d)
    else indices.push(a, b, c, b, d, c)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const mesh = new T.Mesh(geo, m)
  parent.add(mesh)
  return mesh
}

function shell(shell: T.Group) {
  const contour: T.Vector3[] = []
  function strip(depth: number, at: (x: number, t: number) => T.Vector3, fill = true) {
    if (fill) patch(shell, ice, 48, depth, (u, v) => at(u * 2 - 1, v))
    for (let i = 0; i < depth; i++) contour.push(at(1, i / depth))
  }

  // Leading roll, wrist rest, and the upturn where the keyboard meets the tube.
  const toe = [[0, .205], [0, .292], [.006, .316], [.02, .336], [.043, .351], [.069, .3614], [.97, .51]]
  strip(toe.length - 1, (u, t) => {
    const [d, y] = toe[Math.round(t * (toe.length - 1))]
    return lid(u, y, d)
  })
  strip(12, (u, t) => face(u, .51 + .155 * t))
  strip(48, (u, t) => face(u, .665 + 1.86 * t), false)
  strip(3, (u, t) => face(u, 2.525 + .095 * t))
  const rim = [[front(2.62), 2.62], [1.55, 2.655], [1.566, 2.68], [1.59, 2.696], [1.62, 2.7]]
  strip(4, (u, t) => lid(blend(u, columns[Math.round((u + 1) * 24)], t), rim[t * 4][1], rim[t * 4][0]))
  let angle = 0
  for (const [end, rows] of bands) {
    strip(rows, (u, t) => dome(u, blend(angle, end, t)), false)
    angle = end
  }
  contour.push(dome(1, Math.PI / 2))

  // Each return is a quarter-round running along the profile, followed by
  // a solid end wall. Avoid the flat vertical sides of a box extrusion.
  for (const side of [1, -1]) {
    const count = contour.length - 1
    function edgePoint(u: number, v: number) {
      const i = Math.round(v * count)
      const a = contour[Math.max(i - 1, 0)], b = contour[Math.min(count, i + 1)]
      const pos = contour[i].clone()
      const angle = u * Math.PI / 2
      const n = new T.Vector3(0, b.z - a.z, a.y - b.y).normalize()
      pos.x = side * (pos.x + edge * Math.sin(angle))
      return pos.addScaledVector(n, edge * (1 - Math.cos(angle)))
    }
    patch(shell, ice, 5, count, edgePoint, side < 0)
    const points = contour.map((_, i) => edgePoint(1, i / count))
    const triangles = T.ShapeUtils.triangulateShape(points.map(p => new T.Vector2(p.y, p.z)), [])
    const data = new T.BufferGeometry().setFromPoints(points)
    data.setIndex(side > 0 ? triangles.flat() : triangles.flat().reverse())
    shell.add(new T.Mesh(data, ice))
  }
}

// The slits follow the falling crown. Each one has four return walls and a
// dark, recessed interior. Grouping the slots preserves the centre spine.
function vents(g: T.Group) {
  let a = 0
  for (const [b, rows, open] of bands) {
    const top = (u: number, v: number) => dome(u, blend(a, b, v))
    const cut = (u: number, v: number) => {
      const angle = blend(a, b, v)
      return top(u, v).add(new T.Vector3(0, -.038 * Math.cos(angle), .038 * Math.sin(angle)))
    }
    const roof = (start: number, end: number) => patch(g, ice, end - start, rows,
      (u, v) => top(columns[Math.round(blend(start, end, u))], v))
    let start = 0
    for (let i = 0; open && i < 20; i++) {
      if (open === 8 && i >= 4 && i < 16) continue
      const column = 4 + i * 2 + (i >= 10 ? 1 : 0)
      const left = columns[column], right = columns[column + 1]
      roof(start, column)
      for (const x of [left, right]) {
        patch(g, throat, 1, rows, (u, v) => top(x, v).lerp(cut(x, v), u), x === right)
      }
      for (const y of [0, 1]) patch(g, throat, 1, 1, (u, v) => {
        const x = blend(left, right, u)
        return top(x, y).lerp(cut(x, y), v)
      }, !!y)
      patch(g, shadow, 1, rows, (u, v) => cut(blend(left, right, u), v))
      start = column + 1
    }
    roof(start, columns.length - 1)
    a = b
  }
}

// The active raster sits inside a larger, bowed safety glass. The cabinet
// surround blends the curved edges of the 12-inch tube into the outer shell.
function glass(x: number, y: number) {
  return new T.Vector3(x, 1.59 + y, -1.373 - y * .15 - .094 * x * x - .111 * y * y)
}
function aperture(u: number, v: number) {
  // Round the four corners of a gently barrel-shaped viewing aperture.
  const bend = Math.pow(Math.abs(u * v), 16)
  return glass(.972 * u * (1 - .039 * v * v - .032 * bend),
    .727 * v * (1 - .089 * u * u - .04 * bend))
}
function surround(g: T.Group) {
  for (let i = 0; i < 4; i++) {
    const step = (u: number) => 2 * u - 1
    patch(g, ice, 48, 14, (u, t) => {
      const [x, y] = [[step(u), -1], [1, step(u)], [-step(u), 1], [-1, -step(u)]][i]
      const a = face(x, 1.595 + .93 * y), b = aperture(x, y)
      const p = a.clone().lerp(b, t)
      const level = 1.595 + .93 * y
      p.z = -front(level + (b.y - a.y) * t) + (b.z + front(level + b.y - a.y)) * t ** 3
      return p
    })
  }
}

// Share normals through the corners and the sweeping front-to-roof curve.
// The cabinet's physical grain is applied after batching, so no UVs are lost.
function fair(g: T.Group) {
  const pieces = g.children.filter((s): s is T.Mesh => s instanceof T.Mesh && s.material === ice)
  const geometry = mergeVertices(mergeGeometries(pieces.map(s =>
    s.geometry.deleteAttribute('normal').deleteAttribute('uv'))))
  geometry.computeVertexNormals()
  geometry.setAttribute('uv', new T.BufferAttribute(new Float32Array(2 * geometry.attributes.position.count), 2))
  g.remove(...pieces)
  g.add(new T.Mesh(geometry, ice))
}

function pan(g: T.Group) {
  // Rounded rectangular sections through the blue base and the black reveal.
  // Each ring has a steeper back wall to carry the horizontal connector panel.
  const rings = [
    [1.29, .20, 3.44, .055, 0], [1.35, .165, 3.54, .083, .002],
    [1.41, .128, 3.62, .131, .019], [1.49, .058, 3.754, .175, .093],
    [1.538, .012, 3.795, .188, .145], [1.538, .012, 3.795, .205, .1461],
  ]
  const count = 32
  const section = (u: number, i: number) => {
    const [w, f, b, h, pitch] = rings[i]
    const j = Math.round(u * count) % count, k = Math.floor(j / 8)
    const a = k * Math.PI / 2 + (j % 8) / 7 * Math.PI / 2
    const x = (k === 0 || k === 3 ? w - .07 : .07 - w) + .07 * Math.cos(a)
    const d = (k <= 1 ? b - .07 : f + .07) + .07 * Math.sin(a)
    return new T.Vector3(x, h + pitch * d, -d)
  }
  patch(g, marine, count, 4, (u, v) => section(u, Math.round(v * 4)))
  patch(g, joint, count, 1, (u, v) => section(u, v + 4))
  patch(g, marine, count, 1, (u, v) => section(u, 0).lerp(new T.Vector3(0, .055, -1.8), v), true)
  // Lip under the cover. The blue base remains slightly smaller than the lid.
  patch(g, joint, 1, 1, (u, v) => new T.Vector3((2 * u - 1) * 1.56, .205 + .555 * v, -3.8 * v), true)
  const rubber = finish(0x252628, .75)
  for (const x of [-1.11, 1.11]) for (const z of [-.48, -3.1]) {
    disc(g, rubber, x, .035, z, .093, .07).rotation.x = Math.PI / 2
  }
}

export function admCase(parent: T.Group, canvas: HTMLCanvasElement) {
  const moulding = new T.Group()
  moulding.name = 'Hinged clamshell'
  shell(moulding)
  vents(moulding)
  surround(moulding)
  fair(moulding)
  pan(moulding)
  batch(moulding)
  parent.add(moulding)

  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const phosphor = new T.MeshStandardMaterial({
    color: 0x152321, roughness: .35, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 1.18,
  })
  const border = new T.MeshStandardMaterial({ color: 0x152321, roughness: .35, emissive: 0x0b1b18 })
  // Guard band around the useful field keeps the outermost lit dot from
  // smearing into the bezel through clamp-to-edge texture sampling.
  const pane = patch(parent, border, 48, 48, (u, v) => aperture(2 * u - 1, 2 * v - 1))
  pane.name = '12-inch monochrome CRT'
  const text = patch(parent, phosphor, 38, 28, (u, v) =>
    glass((u - .5) * 1.66, (v - .5) * 1.16).add(new T.Vector3(0, 0, .0012)))
  text.name = '80 × 24 · raster'
  const lit = phosphor.color.clone(), cold = new T.Color(0x3b4644)
  return {
    refresh() { map.needsUpdate = true },
    glow(level: number) {
      phosphor.emissiveIntensity = 1.18 * level
      border.emissiveIntensity = level
      phosphor.color.copy(cold).lerp(lit, level)
      border.color.copy(phosphor.color)
    },
  }
}
