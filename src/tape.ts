import * as T from 'three'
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

// One-inch stock, ten rows per inch. The small feed holes divide the
// eight data tracks into groups of five and three. Cut through the paper
// with an alpha mask so the metal bed shows through the perforations.
function punchedPaper() {
  const path = new T.CatmullRomCurve3(
    [
      [0.04, 5.795, 0.773],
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
  const rows = Math.round(path.getLength() / 0.02)
  const paper = printed(100, rows * 10, (c) => {
    const tint = c.createLinearGradient(0, 0, 100, 0)
    tint.addColorStop(0, '#c8b380')
    tint.addColorStop(0.03, '#fff2c9')
    tint.addColorStop(0.6, '#fff9df')
    tint.addColorStop(0.98, '#fff5d7')
    tint.addColorStop(1, '#c3aa74')
    c.fillStyle = tint
    c.fillRect(0, 0, 100, rows * 10)
    const sample = 'HONEYWELL 316\r\n  LDA NUM\r\n  ADD ONE\r\n  STA NUM\r\n  HLT\r\n'
    c.beginPath()
    for (let i = 0; i < rows; i++) {
      const byte = i < rows - 12 ? sample.charCodeAt(i % sample.length) | 128 : 128
      for (let track = 0; track < 9; track++) {
        const bit = track < 5 ? 7 - track : 8 - track
        if (track !== 5 && !(byte & (1 << bit))) continue
        const x = 10 * (track + 1),
          y = i * 10 + 5,
          r = track === 5 ? 2.25 : 3.6
        c.moveTo(x + r, y)
        c.arc(x, y, r, 0, 2 * Math.PI)
      }
    }
    c.strokeStyle = '#96784e'
    c.lineWidth = 1.8
    c.stroke()
    c.globalCompositeOperation = 'destination-out'
    c.fill()
  })
  paper.alphaTest = 0.45
  paper.side = T.DoubleSide

  // Space sections by arc length to keep the pitch uniform over the lip.
  const vertices: number[] = [],
    uv: number[] = [],
    indices: number[] = []
  const steps = 144
  for (let i = 0; i <= steps; i++) {
    const u = i / steps,
      center = path.getPointAt(u),
      axis = path.getTangentAt(u)
    const twist = T.MathUtils.smoothstep(u, 0.18, 0.45) * Math.sin(7 * u) * 0.62
    const across = new T.Vector3(1, 0, 0).projectOnPlane(axis).normalize().applyAxisAngle(axis, twist)
    for (const side of [-1, 1]) {
      vertices.push(
        ...center
          .clone()
          .addScaledVector(across, 0.1 * side)
          .toArray(),
      )
      uv.push(side === 1 ? 1 : 0, 1 - u)
    }
    const n = i * 2
    if (i) indices.push(n - 2, n, n - 1, n - 1, n, n + 1)
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const tape = new T.Mesh(geometry, paper)
  tape.name = 'Eight-track paper tape'
  return tape
}

export function makeTape(): T.Group {
  const group = new T.Group()
  group.name = 'Paper tape punch and reader'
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
  function pin(m: T.Material, x: number, y: number, z: number, r: number, h: number, angle = 0) {
    add(m, new T.CylinderGeometry(r, r, h, 16).rotateZ(angle).translate(x, y, z))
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
    c.fillStyle = '#cdb995'
    c.fillRect(0, 0, 512, 512)
    c.fillStyle = '#4e4031'
    c.font = 'bold 31px Arial'
    c.textAlign = 'center'
    for (const [i, label] of ['REL', 'OFF', 'B.SP', 'ON'].entries()) {
      c.fillText(label, i % 2 ? 384 : 128, i < 2 ? 183 : 449)
    }
  })
  add(controls, new T.PlaneGeometry(0.584, 0.61).rotateX(slope - Math.PI / 2).translate(0, 6.134, 0.129))
  for (const x of [-0.146, 0.146]) {
    for (const z of [-0.046, 0.259]) {
      const y = 6.172 - 0.285 * z
      pin(dark, x, y, z, 0.055, 0.028)
      pin(nickel, x, y + 0.016, z, 0.046, 0.012)
      pin(steel, x, y + 0.043, z, 0.03, 0.045)
      pin(nickel, x, y + 0.071, z, 0.034, 0.015)
    }
  }
  box(dark, 0.04, 5.785, 0.789, 0.291, 0.062, 0.013)
  box(nickel, 0.04, 5.815, 0.797, 0.315, 0.018, 0.04, 0.005)
  box(brown, -0.031, 5.922, 0.693, 0.343, 0.037, 0.25, 0.018, slope)
  add(
    khaki,
    new RoundedBoxGeometry(0.244, 0.024, 0.21, 1, 0.01)
      .rotateY(-0.51)
      .rotateX(slope)
      .translate(-0.023, 5.954, 0.709),
  )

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
  pin(steel, 0.04, 5.724, 1.105, 0.033, 0.362, Math.PI / 2)
  box(nickel, 0.04, 5.731, 1.052, 0.334, 0.02, 0.107, 0.009, tilt)
  box(steel, 0.229, 5.713, 1.232, 0.071, 0.025, 0.185, 0.01, tilt)
  box(khaki, 0.229, 5.717, 1.292, 0.087, 0.041, 0.072, 0.014, tilt)
  const labels = printed(144, 320, (c) => {
    c.fillStyle = '#b69e7d'
    c.fillRect(0, 0, 144, 320)
    c.fillStyle = '#493c2e'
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
  box(nickel, -0.279, bed(1.437) + 0.06, 1.437, 0.022, 0.112, 0.038, 0.006)
  box(khaki, -0.279, bed(1.437) + 0.118, 1.437, 0.097, 0.041, 0.062, 0.013, tilt)

  // Batch the stationary hardware by finish, including the small fasteners.
  for (const [material, geometries] of parts) {
    const mesh = new T.Mesh(mergeGeometries(geometries), material)
    mesh.castShadow = mesh.receiveShadow = true
    group.add(mesh)
  }
  group.add(punchedPaper())
  return group
}
