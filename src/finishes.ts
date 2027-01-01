import * as T from 'three'

// Sample lengths in scene units (5 inches). A small repeat at physical scale
// gives a 20-inch lid over a thousand texels across, even in offline builds.
export const pitch = { enamel: .93, resin: .51, brushed: .72, rubber: .45, paper: .62 }
type Finish = keyof typeof pitch
const requested = new WeakMap<T.Material, Finish>()
const unwrapped = new WeakMap<T.BufferGeometry, T.BufferGeometry>()
const coated = new WeakSet<T.Material>()
const samples = new Map<Finish, ReturnType<typeof generate>>()
// Keep the downloadable snapshots and phone exhibits compact. Larger
// screens get an extra octave of fine grain for close inspection.
let resolution: 256 | 512
export function compactFinishes() { resolution = 256 }

export function surface<M extends T.Material>(mat: M, kind: Finish) {
  requested.set(mat, kind)
  return mat
}

// Periodic two-dimensional value noise. Different horizontal and vertical
// frequencies model grinding lines as well as the isotropic paint surfaces.
function field(nx: number, ny: number, random: () => number) {
  const grid = Float32Array.from({ length: nx * ny }, random)
  return (u: number, v: number) => {
    const x = u * nx, y = v * ny, i = Math.floor(x), j = Math.floor(y)
    const a = x - i, b = y - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b)
    const right = (i + 1) % nx, top = j * nx, bottom = (j + 1) % ny * nx
    return (1 - t) * (grid[top + i] * (1 - s) + grid[top + right] * s)
      + t * (grid[bottom + i] * (1 - s) + grid[bottom + right] * s)
  }
}

export function generate(kind: Finish, n: 256 | 512 | 1024) {
  const last = n - 1, scale = n / 256
  let seed = 193300 + Math.round(pitch[kind] * 100)
  const noise = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2147483648) - 1
  const wash = field(5, 5, noise), mottling = field(21, 21, noise)
  const tooth = field(79, 79, noise), fine = field(153, 153, noise)
  const mill = field(6, 229, noise), hair = field(22, 142, noise)
  const detail = scale === 1 ? undefined : field(kind === 'brushed' ? n / 16 : n * .75, n * .75, noise)
  const relief = new Float32Array(n * n)
  const traces = new Float32Array(n * n)
  // Short, tapered fibres in paper. Fewer, longer scuffs follow the brush
  // direction on metal. Wrap their ends to avoid a border between tiles.
  const paper = kind === 'paper', metal = kind === 'brushed'
  for (let i = 0; i < scale * (paper ? 2100 : metal ? 145 : 14); i++) {
    const x = n * (1 + noise()), y = n * (1 + noise())
    const angle = noise() * (paper ? 3.14 : metal ? .04 : 1.4)
    const dx = Math.cos(angle), dy = Math.sin(angle)
    const length = scale * (1.25 + noise()) * (paper ? 6 : metal ? 32 : 9)
    const depth = noise() * (paper ? 1 : .54)
    for (let s = 0; s < length; s += .5) {
      const offset = ((Math.floor(y + s * dy) & last) * n) + (Math.floor(x + s * dx) & last)
      traces[offset] += depth * .5 * Math.sin(Math.PI * s / length)
    }
  }
  const colour = new ImageData(n, n), normal = new ImageData(n, n), finish = new ImageData(n, n)
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = x + y * n, u = x / n, v = y / n
    const cloud = wash(u, v), patch = mottling(u, v), grit = tooth(u, v)
    const micro = fine(u, v), grain = noise(), scratch = traces[i]
    let h: number, value: number
    if (metal) {
      const lines = .72 * mill(u, v) + .37 * hair(u, v) + .12 * grain
      h = .16 * lines + .066 * scratch
      value = 232 + 3 * cloud + 23 * lines + 18 * scratch
    } else if (paper) {
      h = .13 * scratch + .052 * micro + .04 * grain
      value = 240 + 5 * patch + 6 * grain + 18 * scratch
    } else if (kind === 'enamel') {
      // Rounded droplets leave valleys under the peaks of the paint.
      const orangePeel = grit * .7 + micro * .37 + .21 * patch
      h = .21 * orangePeel - .069 * orangePeel ** 2 + .037 * grain
      value = 236 + 1.6 * cloud + 4.5 * patch + 11 * orangePeel + 8 * grain
    } else if (kind === 'rubber') {
      const pit = Math.max(0, -micro - .37)
      h = .075 * grit + .076 * grain - .19 * pit
      value = 229 + 8 * cloud + 9 * patch + 14 * grain - 27 * pit
    } else {
      h = .058 * grit + .052 * micro + .033 * grain + .059 * scratch
      value = 238 + 2 * cloud + 3 * patch + 7 * micro + 6 * grain + 12 * scratch
    }
    if (detail) {
      const pores = detail(u, v)
      value += pores * (metal ? 11 : 4)
      h += .065 * pores
    }
    relief[i] = h
    colour.data.set([value, value, value, 255], 4 * i)
    // glTF metallic/roughness channels. Retain the base metalness factor.
    finish.data.set([255, 210 - 6 * cloud + 14 * patch - 104 * h + 10 * grain, 255, 255], 4 * i)
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = relief[y * n + ((x - 1) & last)] - relief[y * n + ((x + 1) & last)]
    const dy = relief[((y + 1) & last) * n + x] - relief[((y - 1) & last) * n + x]
    const r = 127.5 / Math.sqrt(1 + dx * dx + dy * dy)
    normal.data.set([127.5 + dx * r, 127.5 + dy * r, 127.5 + r, 255], 4 * (y * n + x))
  }
  function texture(data: ImageData, label: string) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = n
    canvas.getContext('2d')!.putImageData(data, 0, 0)
    const map = new T.CanvasTexture(canvas)
    map.name = kind + ' · ' + label
    map.wrapS = map.wrapT = T.RepeatWrapping
    map.anisotropy = 4
    return map
  }
  const map = texture(colour, 'albedo')
  map.colorSpace = T.SRGBColorSpace
  return { map, normalMap: texture(normal, 'normal'), roughnessMap: texture(finish, 'roughness') }
}

export function swatch(kind: Finish) {
  resolution ??= matchMedia('(pointer: coarse), (max-width: 800px)').matches ? 256 : 512
  if (!samples.has(kind)) samples.set(kind, generate(kind, resolution))
  return samples.get(kind)!
}

// Printed panels keep their original ink UVs. A separate texture transform
// repeats only the clear or brushed finish at the dimensions of the plate.
export function printedSurface(m: T.MeshStandardMaterial, kind: Finish, widthInches: number, heightInches: number) {
  const maps = swatch(kind)
  function repeat(source: T.Texture) {
    const tile = source.clone()
    tile.repeat.set(widthInches / (5 * pitch[kind]), heightInches / (5 * pitch[kind]))
    return tile
  }
  m.normalMap = repeat(maps.normalMap)
  m.normalScale.setScalar(kind === 'brushed' ? .37 : .22)
  m.roughnessMap = m.metalnessMap = repeat(maps.roughnessMap)
  m.roughness = Math.min(1, m.roughness * 1.12)
}

// The surfaces are drawn at several scales (inches, cabinet points and
// scene units). Project each triangle in its least foreshortened plane.
// Different sides of a folded sheet must not share corner UVs.
function project(mesh: T.Mesh, size: number) {
  let geo = mesh.geometry
  const projected = unwrapped.get(geo)
  if (projected) {
    mesh.geometry = projected
    return
  }
  const source = geo
  const scale = new T.Vector3().setFromMatrixScale(mesh.matrixWorld).divideScalar(size)
  if (geo instanceof T.TubeGeometry) {
    const { path, radius } = geo.parameters
    const uv = geo.attributes.uv
    const length = path.getLength() * scale.x, around = Math.max(1, Math.round(2 * Math.PI * radius * scale.x))
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * length, uv.getY(i) * around)
  } else {
    if (geo.index) mesh.geometry = geo = geo.toNonIndexed()
    const pos = geo.attributes.position
    const uv = new T.BufferAttribute(new Float32Array(pos.count * 2), 2)
    const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3()
    for (let i = 0; i < pos.count; i += 3) {
      a.fromBufferAttribute(pos, i).multiply(scale)
      b.fromBufferAttribute(pos, i + 1).multiply(scale).sub(a)
      c.fromBufferAttribute(pos, i + 2).multiply(scale).sub(a)
      const n = b.cross(c)
      const x = Math.abs(n.x), y = Math.abs(n.y), z = Math.abs(n.z)
      const side = x > y && x > z, top = y >= x && y > z
      for (let j = i; j < i + 3; j++) {
        a.fromBufferAttribute(pos, j).multiply(scale)
        uv.setXY(j, side ? a.z : a.x, top ? a.z : a.y)
      }
    }
    geo.setAttribute('uv', uv)
  }
  unwrapped.set(source, geo)
  unwrapped.set(geo, geo)
}

/** Run once after batching parts and setting the cabinet scale. Printed
 * legends, live paper, light masks, transparent windows and hit areas keep
 * their own UVs. The same path bakes the static GLB finishes. */
export function applyFinishes(root: T.Object3D, units = 1) {
  root.updateWorldMatrix(true, true)
  root.traverse(mesh => {
    if (!(mesh instanceof T.Mesh) || mesh instanceof T.InstancedMesh) return
    const m = mesh.material
    if (!(m instanceof T.MeshStandardMaterial) || m.transparent || !m.visible || m.emissiveMap ||
      m.emissive.getHex() || mesh.name === 'Unprinted reverse' || mesh.name === 'Printed front cover' ||
      mesh.name === 'Foil-stamped spine' || ((m.map || m.normalMap || m.roughnessMap || m.bumpMap) && !coated.has(m))) return
    const kind = requested.get(m) ?? (m.metalness >= .38 ? 'brushed' :
      mesh.geometry instanceof T.TubeGeometry || m.roughness >= .7 ? 'rubber' :
      m.roughness < .4 ? 'resin' : 'enamel')
    project(mesh, pitch[kind] * units)
    if (coated.has(m)) return
    const maps = swatch(kind)
    m.map = maps.map
    m.normalMap = maps.normalMap
    m.roughnessMap = m.metalnessMap = maps.roughnessMap
    // Retain the average underlying paint shade and specular spread.
    m.roughness = Math.min(1, m.roughness * 1.19)
    const gain = kind === 'resin' ? 1.11 : 1.14
    m.color.multiplyScalar(Math.min(gain, 1 / Math.max(m.color.r, m.color.g, m.color.b)))
    m.normalScale.setScalar(kind === 'enamel' ? .49 : kind === 'resin' ? .47 : .62)
    requested.set(m, kind)
    coated.add(m)
  })
}
