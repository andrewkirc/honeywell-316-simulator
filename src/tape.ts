import * as T from 'three'
import { swatch } from './finishes'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

function printed(w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  paint(canvas.getContext('2d')!)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return new T.MeshStandardMaterial({ map, roughness: 0.7 })
}

export type TapeState = {
  bytes: ArrayLike<number>
  position: number // number of completed rows
  mode: 'read' | 'punch'
  running: boolean
}

// Cut all 256 possible rows into a single atlas. The feed holes are
// 0.392" from the left edge as the tape travels towards the operator.
// Updating the strip only changes UVs, even when the file is very long.
function tapeStock() {
  const dpi = 160
  const paper = printed(dpi, (dpi / 10) * 256, (c) => {
    const tint = c.createLinearGradient(0, 0, dpi, 0)
    tint.addColorStop(0, '#c8b380')
    tint.addColorStop(0.03, '#fff2c9')
    tint.addColorStop(0.6, '#fff9df')
    tint.addColorStop(0.98, '#fff5d7')
    tint.addColorStop(1, '#c3aa74')
    c.fillStyle = tint
    c.fillRect(0, 0, dpi, c.canvas.height)
    c.fillStyle = c.createPattern(swatch('paper').map.image, 'repeat')!
    c.globalCompositeOperation = 'multiply'
    c.fillRect(0, 0, dpi, c.canvas.height)
    c.globalCompositeOperation = 'source-over'
    c.beginPath()
    for (let byte = 0; byte < 256; byte++) {
      for (let track = 0; track < 9; track++) {
        const bit = track < 3 ? track : track - 1
        if (track !== 3 && !(byte & (1 << bit))) continue
        const x = dpi * (0.092 + track / 10)
        const y = (byte + 0.5) * (dpi / 10)
        const r = dpi * (track === 3 ? 0.023 : 0.036)
        c.moveTo(x + r, y)
        c.arc(x, y, r, 0, 2 * Math.PI)
      }
    }
    c.strokeStyle = '#987d55'
    c.lineWidth = 2.5
    c.stroke()
    c.globalCompositeOperation = 'destination-out'
    c.fill()
  })
  paper.alphaTest = 0.45
  paper.side = T.DoubleSide
  return paper
}

function punchedPaper() {
  const path = new T.CatmullRomCurve3(
    [
      [0.04, 5.787, 0.795],
      [0.04, 5.746, 0.885],
      [0.04, 5.698, 1.005],
      [0.04, 5.675, 1.155],
      [0.04, 5.644, 1.36],
      [0.04, 5.603, 1.63],
      [0.04, 5.571, 1.83],
      [0.039, 5.502, 1.981],
      [0.035, 5.338, 2.065],
      [0.018, 4.954, 2.082],
      [-0.031, 4.31, 2.008],
      [-0.047, 3.34, 1.931],
      [-0.008, 2.01, 1.925],
      [0.028, 1.1, 1.983],
      [0.03, 0.57, 2.071],
      [0.025, 0.259, 2.207],
      [0.012, 0.157, 2.391],
      [0.001, 0.171, 2.545],
    ].map(([x, y, z]) => new T.Vector3(x, y, z)),
  )
  return paperStrip(path)
}

// The PC04 routes its tape across the front of the rack. Both devices use
// the same eight-channel perforations and physical pitch.
export function paperStrip(path: T.CatmullRomCurve3, readOffset = 17, horizontal = false, twistScale = 1) {
  // One model unit is five inches. Sample an edge every 0.1" of arc
  // length so the ten rows per inch keep their pitch around the lip.
  path.arcLengthDivisions = 1000
  const rows = Math.round(path.getLength() / 0.02)
  const vertices: number[] = [],
    normals: number[] = [],
    indices: number[] = []
  for (let i = 0; i <= rows; i++) {
    const u = i / rows,
      center = path.getPointAt(u),
      axis = path.getTangentAt(u)
    const twist = T.MathUtils.smoothstep(u, 0.18, 0.45) * Math.sin(7 * u) * 0.62
    const across = (horizontal ? new T.Vector3(0, 0, 1) : new T.Vector3(1, 0, 0))
      .projectOnPlane(axis).normalize().applyAxisAngle(axis, twistScale * (horizontal ? .12 * Math.sin(4 * Math.PI * u) : twist))
    const normal = axis.cross(across).toArray()
    const left = center.clone().addScaledVector(across, -0.1)
    const right = center.clone().addScaledVector(across, 0.1)
    // Adjacent rows share their position and normal but have independent UVs.
    const copies = i === 0 || i === rows ? 1 : 2
    for (let j = 0; j < copies; j++) {
      vertices.push(...left.toArray(), ...right.toArray())
      normals.push(...normal, ...normal)
    }
    const n = i * 4
    if (i < rows) indices.push(n, n + 2, n + 1, n + 1, n + 2, n + 3)
  }
  const geometry = new T.BufferGeometry()
  const uv = new T.BufferAttribute(new Float32Array(rows * 8), 2).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  geometry.setAttribute('uv', uv)
  geometry.setIndex(indices)
  // At the start of a feed stroke each quad occupies the previous row,
  // with the incoming row folded into the slot. The GPU slides it forward.
  const back = vertices.slice()
  back.copyWithin(12, 0)
  back.copyWithin(6, 0, 6)
  geometry.morphAttributes.position = [new T.Float32BufferAttribute(back, 3)]
  const mesh = new T.Mesh(geometry, tapeStock())
  mesh.name = 'Eight-track paper tape'
  const feed = mesh.morphTargetInfluences!
  let last: TapeState | undefined
  function set(state: TapeState, instant: boolean) {
    const { position, bytes, mode, running } = state
    if (
      last &&
      position === last.position &&
      mode === last.mode &&
      bytes === last.bytes &&
      running === last.running
    )
      return false
    // Offset from the start of this path to the reading station.
    // Extend the visible end with a blank threading leader.
    const cursor = position + (mode === 'read' ? readOffset : 0)
    const length = horizontal ? rows : Math.min(rows, cursor + 65)
    for (let i = 0; i < length; i++) {
      const byte = bytes[cursor - 1 - i] ?? 0
      const v = 1 - byte / 256
      const j = i * 4
      uv.setXY(j, 0, v)
      uv.setXY(j + 1, 1, v)
      uv.setXY(j + 2, 0, v - 1 / 256)
      uv.setXY(j + 3, 1, v - 1 / 256)
    }
    geometry.setDrawRange(0, length * 6)
    uv.needsUpdate = true
    feed[0] = !instant && last?.mode === mode && position > last.position ? 1 : 0
    last = { position, bytes, mode, running }
    return true
  }
  function update(dt: number) {
    if (!feed[0]) return false
    feed[0] = Math.max(0, feed[0] - dt / 0.065)
    return feed[0] > 0
  }
  // Leave a representative strip installed for static 3D exports.
  const sample = 'HONEYWELL 316\r\n  LDA NUM\r\n  ADD ONE\r\n  STA NUM\r\n  HLT\r\n'
  const bytes = Uint8Array.from({ length: rows - 12 }, (_, i) => sample.charCodeAt(i % sample.length) | 128)
  set({ mode: 'punch', bytes, position: bytes.length, running: false }, true)
  return { mesh, set, update }
}

export function makeTape() {
  const group = new T.Group()
  group.name = 'Paper tape punch and reader'
  group.userData.action = 'tape'
  const finish = (color: number, roughness = 0.44, metalness = 0) =>
    new T.MeshStandardMaterial({ color, roughness, metalness })
  const tan = finish(0xb69e7d),
    khaki = finish(0xcdb995),
    brown = finish(0x927753)
  const nickel = finish(0xe0d9c7, 0.28, 0.69),
    steel = finish(0x878989, 0.39, 0.56)
  const dark = finish(0x3a342a, 0.68),
    paper = finish(0xfff3cb, 0.85)
  const parts = new Map<T.Material, T.BufferGeometry[]>()
  function add(material: T.Material, geometry: T.BufferGeometry) {
    if (!parts.has(material)) parts.set(material, [])
    parts.get(material)!.push(geometry.index ? geometry.toNonIndexed() : geometry)
  }
  function box(
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0,
    angle = 0,
  ) {
    const geo = r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d)
    add(m, geo.rotateX(angle).translate(x, y, z))
  }
  function pin(
    m: T.Material,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    angle = 0,
    key?: T.Group,
  ) {
    const geo = new T.CylinderGeometry(r, r, h, 16).rotateZ(angle).translate(x, y, z)
    if (key) key.add(new T.Mesh(geo, m))
    else add(m, geo)
  }
  // Extend the hit area of each small key to include its printed legend.
  const hitMaterial = new T.MeshBasicMaterial({ visible: false })
  function hit(action: string, x: number, y: number, z: number, w: number, d: number, angle: number) {
    const region = new T.Mesh(new T.BoxGeometry(w, 0.008, d), hitMaterial)
    region.position.set(x, y, z)
    region.rotation.x = angle
    region.userData.action = action
    group.add(region)
  }
  function casting(m: T.Material, profile: T.Shape, x: number, width: number, bevel = 0.012) {
    const geo = new T.ExtrudeGeometry(profile, {
      depth: width - 2 * bevel,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 3,
      curveSegments: 16,
    })
    add(m, geo.rotateY(Math.PI / 2).translate(x - width / 2 + bevel, 0, 0))
  }

  // Profiles run from back to front in the (-Z, Y) plane. The two cheeks
  // leave a recessed well for the narrow roll between them.
  const cheek = new T.Shape()
  cheek.moveTo(1.775, 5.472)
  cheek.lineTo(1.775, 5.724)
  cheek.bezierCurveTo(1.765, 6.076, 1.507, 6.335, 1.072, 6.34)
  cheek.quadraticCurveTo(0.678, 6.352, 0.222, 6.203)
  cheek.lineTo(0.222, 5.472)
  casting(tan, cheek, -0.274, 0.144)
  casting(tan, cheek, 0.202, 0.296)
  box(brown, -0.074, 5.566, -0.998, 0.279, 0.212, 1.543, 0.016)
  box(dark, -0.074, 5.684, -0.978, 0.266, 0.052, 1.478, 0.01)
  const roll = new T.Shape()
  roll.absarc(0.986, 5.703, 0.714, 0, Math.PI, false)
  casting(paper, roll, -0.074, 0.2, 0.002)
  // Cut edges of the compressed layers, visible down the sides of the well.
  const edge = printed(512, 512, c => {
    c.fillStyle = '#e9dcb7'
    c.fillRect(0, 0, 512, 512)
    for (let r = 32; r < 256; r += 2) {
      c.beginPath()
      c.arc(256, 256, r, 0, 2 * Math.PI)
      c.strokeStyle = r % 14 ? '#cbb78d80' : '#a995755c'
      c.stroke()
    }
  })
  edge.side = T.DoubleSide
  for (const side of [-1, 1]) {
    const layers = new T.CircleGeometry(.711, 60, 0, Math.PI)
    add(edge, layers.rotateY(Math.PI / 2).translate(-.074 + side * .102, 5.703, -.986))
    pin(steel, -.074 + side * .119, 5.706, -.986, .099, .026, Math.PI / 2)
  }
  pin(steel, -0.074, 5.701, -0.986, 0.061, 0.342, Math.PI / 2)
  pin(brown, -0.346, 5.701, -0.986, 0.065, 0.004, Math.PI / 2)
  pin(nickel, -0.348, 5.701, -0.986, 0.036, 0.002, Math.PI / 2)
  box(dark, -0.349, 5.701, -0.986, 0.001, 0.008, 0.052)
  pin(steel, -0.074, 6.089, -0.321, 0.035, 0.278, Math.PI / 2)

  const punch = new T.Shape()
  punch.moveTo(0.219, 5.472)
  punch.lineTo(0.219, 6.202)
  punch.lineTo(-0.699, 5.94)
  punch.quadraticCurveTo(-0.778, 5.918, -0.778, 5.837)
  punch.lineTo(-0.778, 5.472)
  casting(tan, punch, 0, 0.698)
  const slope = Math.atan(0.285)
  box(brown, 0, 6.114, 0.123, 0.619, 0.021, 0.645, 0.01, slope)
  box(khaki, 0, 6.124, 0.126, 0.605, 0.017, 0.635, 0.008, slope)
  const controls = printed(512, 512, (c) => {
    c.fillStyle = '#b69e7d'
    c.fillRect(0, 0, 512, 512)
    c.fillStyle = '#fff5dc'
    c.shadowColor = '#654a32'
    c.shadowBlur = 3
    c.shadowOffsetY = 3
    c.font = 'bold 31px Arial'
    c.textAlign = 'center'
    for (const [i, label] of ['REL', 'OFF', 'B.SP', 'ON'].entries()) {
      c.fillText(label, i % 2 ? 384 : 128, i < 2 ? 183 : 449)
    }
  })
  add(controls, new T.PlaneGeometry(0.584, 0.61).rotateX(slope - Math.PI / 2).translate(0, 6.134, 0.129))
  const on = new T.Group(),
    off = new T.Group()
  on.name = 'Punch ON'
  on.userData.action = 'tape-on'
  off.name = 'Punch OFF'
  off.userData.action = 'tape-off'
  group.add(on, off)
  for (const x of [-0.146, 0.146]) {
    for (const z of [-0.046, 0.259]) {
      const y = 6.172 - 0.285 * z
      pin(dark, x, y, z, 0.055, 0.028)
      pin(nickel, x, y + 0.016, z, 0.046, 0.012)
      const key = x < 0 ? undefined : z > 0 ? on : off
      pin(steel, x, y + .048, z, .019, .057, 0, key)
      pin(nickel, x, y + .077, z, .034, .023, 0, key)
      pin(khaki, x, y + .092, z, .032, .011, 0, key)
      if (key) hit(key.userData.action, x, y + 0.004, z + 0.027, 0.29, 0.305, slope)
    }
  }
  box(dark, 0.04, 5.785, 0.789, 0.291, 0.062, 0.013)
  box(nickel, 0.04, 5.815, 0.797, 0.315, 0.018, 0.04, 0.005)
  box(brown, -0.031, 5.922, 0.693, 0.343, 0.037, 0.25, 0.018, slope)
  // Diagonal tear-off knife under the short cast cover.
  box(tan, -.051, 5.957, .687, .426, .069, .231, .018, slope)
  add(nickel, new RoundedBoxGeometry(.244, .028, .17, 1, .007)
    .rotateY(-.53).rotateX(slope).translate(-.018, 5.875, .807))
  for (let i = 0; i < 13; i++) {
    const u = (i - 6) / 12
    box(steel, -.057 + .205 * u, 5.853 - .033 * u, .878 + .12 * u, .012, .024, .024)
  }

  const tray = new T.Shape()
  tray.moveTo(-0.787, 5.472)
  tray.lineTo(-0.787, 5.691)
  tray.lineTo(-1.757, 5.544)
  tray.quadraticCurveTo(-1.834, 5.532, -1.834, 5.472)
  casting(tan, tray, 0, 0.698)
  const tilt = Math.atan(0.152)
  const bed = (z: number) => 5.823 - z * 0.152
  box(brown, 0.04, bed(1.28), 1.28, 0.321, 0.009, 0.754, 0.004, tilt)
  box(steel, 0.04, bed(1.28) + 0.009, 1.28, 0.291, 0.012, 0.743, 0.005, tilt)
  for (const x of [-0.081, 0.161]) {
    box(nickel, x, bed(1.255) + 0.024, 1.255, 0.019, 0.027, 0.644, 0.007, tilt)
  }
  // Hinged pressure bar, idler and spring latch straddling the tape.
  for (const x of [-0.155, 0.235]) {
    box(brown, x, 5.69, 1.089, 0.101, 0.098, 0.205, 0.019, tilt)
    pin(nickel, x, 5.744, 1.096, 0.03, 0.022)
    box(dark, x, 5.755, 1.096, 0.044, 0.002, 0.008)
  }
  pin(steel, .04, 5.72, 1.098, .022, .386, Math.PI / 2)
  for (const x of [-.1, -.044, .123, .178])
    pin(nickel, x, 5.72, 1.098, .032, .043, Math.PI / 2)
  for (let i = 0; i < 9; i++) {
    const x = .04 + (i - 4) * .02
    box(steel, x, 5.7, 1.157, .008, .009, .081, 0, tilt)
    pin(nickel, x, 5.693, 1.193, .004, .014)
  }
  const gate = finish(0xe8e3cb, 0.19, 0.17)
  gate.transparent = true
  gate.depthWrite = false
  gate.opacity = 0.29
  box(gate, 0.04, bed(1.19) + 0.065, 1.19, 0.297, 0.02, 0.208, 0.008, tilt)
  box(steel, 0.229, 5.713, 1.232, 0.071, 0.025, 0.185, 0.01, tilt)
  box(khaki, 0.229, 5.717, 1.292, 0.087, 0.041, 0.072, 0.014, tilt)
  const labels = printed(144, 320, (c) => {
    c.fillStyle = '#676a65'
    c.fillRect(0, 0, 144, 320)
    c.fillStyle = '#f7f4e7'
    c.font = 'bold 33px Arial'
    c.textAlign = 'center'
    for (const [i, word] of ['START', 'STOP', 'FREE'].entries()) c.fillText(word, 72, 62 + i * 108)
  })
  add(
    labels,
    new T.PlaneGeometry(0.123, 0.29).rotateX(tilt - Math.PI / 2).translate(-0.185, bed(1.437) + 0.003, 1.437),
  )
  box(steel, -0.279, bed(1.437) + 0.002, 1.437, 0.063, 0.012, 0.288, 0.006, tilt)
  box(dark, -0.279, bed(1.437) + 0.009, 1.437, 0.034, 0.009, 0.246, 0.004, tilt)
  const lever = new T.Group()
  lever.name = 'Reader lever'
  lever.userData.action = 'tape-start'
  lever.position.set(-0.279, bed(1.437) - 0.04, 1.437)
  lever.add(
    new T.Mesh(new RoundedBoxGeometry(0.022, 0.16, 0.038, 1, 0.006).translate(0, 0.08, 0), nickel),
    new T.Mesh(
      new RoundedBoxGeometry(0.097, 0.041, 0.062, 1, 0.013).rotateX(tilt).translate(0, 0.158, 0),
      khaki,
    ),
  )
  group.add(lever)
  hit('tape-start', -0.222, bed(1.315) + 0.016, 1.315, 0.22, 0.145, tilt)
  hit('tape-stop', -0.222, bed(1.437) + 0.016, 1.437, 0.22, 0.097, tilt)
  hit('tape-free', -0.222, bed(1.559) + 0.016, 1.559, 0.22, 0.145, tilt)

  // Batch the stationary hardware by finish, including the small fasteners.
  for (const [material, geometries] of parts) {
    const mesh = new T.Mesh(mergeGeometries(geometries), material)
    mesh.castShadow = mesh.receiveShadow = true
    group.add(mesh)
  }
  const tape = punchedPaper()
  group.add(tape.mesh)
  function set(state: TapeState, instant: boolean) {
    if (!tape.set(state, instant)) return false
    const reading = state.mode === 'read' && state.running
    lever.rotation.x = reading ? -0.65 : 0
    lever.userData.action = reading ? 'tape-stop' : 'tape-start'
    on.position.y = state.mode === 'punch' && state.running ? -0.033 : 0
    return true
  }
  return { group, set, update: tape.update }
}
