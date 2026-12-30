import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { makeKeys } from './tty-keys'
import { makeTape } from './tape'
import { Paper } from './paper'

const pi = Math.PI
const center = -0.105
const pitch = 0.02
const left = center - 35.5 * pitch

function label(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return new T.MeshStandardMaterial({ map, roughness: 0.62 })
}

// Cut a housing to a side profile. Each point gives distance toward the typist and height.
function shell(width: number, profile: number[][], bevel: number) {
  const shape = new T.Shape(profile.map(([z, y]) => new T.Vector2(-z, y)))
  const g = new T.ExtrudeGeometry(shape, {
    depth: width - 2 * bevel,
    bevelSegments: 4,
    bevelSize: bevel,
    bevelThickness: bevel,
  })
  g.translate(0, 0, -width / 2 + bevel)
  return g.rotateY(pi / 2)
}

function groupStaticParts(group: T.Group) {
  const byMaterial = new Map<T.Material, T.BufferGeometry[]>()
  for (const part of [...group.children]) {
    if (!(part instanceof T.Mesh) || part.userData.action || part.name || Array.isArray(part.material)) continue
    part.updateMatrix()
    const mesh = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry
    mesh.applyMatrix4(part.matrix)
    if (!byMaterial.has(part.material)) byMaterial.set(part.material, [])
    byMaterial.get(part.material)!.push(mesh)
    group.remove(part)
  }
  for (const [mat, parts] of byMaterial) group.add(new T.Mesh(mergeGeometries(parts), mat))
}

function liveSheet() {
  // The last line sits at the print point. The rows above it bend back over
  // the paper guide. Feed the mesh and the ink texture at the same pitch.
  const width = 1.68,
    length = 1.92,
    row = 0.035
  const cols = 20,
    rows = 52,
    dpi = 800
  let ctx!: CanvasRenderingContext2D
  const mat = label(width * dpi, length * dpi, (c) => {
    ctx = c
  })
  mat.side = T.FrontSide
  mat.roughness = 0.94
  const ink = mat.map!
  ink.anisotropy = 4
  const mesh = new T.Mesh(new T.PlaneGeometry(width, length, cols, rows), mat)
  mesh.name = 'Continuous paper'
  mesh.userData.action = 'paper'
  mesh.frustumCulled = false
  const back = new T.Mesh(
    mesh.geometry,
    new T.MeshStandardMaterial({ color: 0xf2e9cf, roughness: 0.92, side: T.BackSide }),
  )
  back.name = 'Unprinted reverse'
  mesh.add(back)
  const geom = mesh.geometry
  let previous = -1,
    feeds = 0,
    travel = 0
  function shape() {
    const height = Math.min(1.88, 0.778 + feeds * row) - travel
    for (let i = 0; i <= rows; i++) {
      const dist = height * (1 - i / rows)
      const t = dist / height
      const bend = Math.max(0, dist - 0.15)
      for (let j = 0; j <= cols; j++) {
        const index = i * (cols + 1) + j
        const u = j / cols
        const ripple = (0.014 * Math.cos(u * 9 + 1) + 0.007 * Math.sin(u * 15)) * t * t
        geom.attributes.position.setXYZ(
          index,
          center + (u - 0.5) * width,
          6.54 + dist - 0.157 * bend + 0.004 * u * t,
          -0.037 - 0.527 * bend - 0.13 * t ** 7 + ripple,
        )
        geom.attributes.uv.setXY(index, u, (dist + travel) / length)
      }
    }
    geom.attributes.position.needsUpdate = geom.attributes.uv.needsUpdate = true
    geom.computeVertexNormals()
    geom.computeBoundingSphere()
  }
  function set(paper: Paper, instant: boolean) {
    if (previous === paper.revision) return false
    if (previous >= 0 && !instant && paper.feeds > feeds)
      travel = Math.min(0.13, travel + (paper.feeds - feeds) * row)
    if (!paper.feeds) travel = 0
    previous = paper.revision
    feeds = paper.feeds
    const w = ctx.canvas.width,
      h = ctx.canvas.height
    const tone = ctx.createLinearGradient(0, h, 0, h - 200)
    tone.addColorStop(0, '#a69780')
    tone.addColorStop(0.44, '#e3d9c2')
    tone.addColorStop(1, '#fff9e8')
    ctx.fillStyle = tone
    ctx.fillRect(0, 0, w, h)
    ctx.font = 'bold 26px "Courier New", monospace'
    ctx.textAlign = 'center'
    ctx.fillStyle = '#292637'
    const text = paper.lines
    for (let i = 0; i < Math.min(text.length, 51); i++) {
      const str = text[text.length - 1 - i]
      for (let j = 0; j < str.length; j++) {
        // Repeated impressions vary slightly in ink density and alignment.
        const n = (j * 17 + str.charCodeAt(j) * 3 + (feeds - i) * 13) % 19
        ctx.globalAlpha = 0.81 + 0.01 * n
        ctx.fillText(
          str[j],
          (width / 2 + (j - 35.5) * pitch) * dpi,
          h - (0.169 + i * row) * dpi + (n % 3) * 0.43,
        )
      }
    }
    ctx.globalAlpha = 1
    ink.needsUpdate = true
    shape()
    return true
  }
  function update(dt: number) {
    if (travel <= 0) return false
    travel = Math.max(0, travel - dt * 0.55)
    shape()
    return travel > 0
  }
  set(new Paper(), true)
  return { mesh, set, update }
}

export function makeTeletype() {
  const group = new T.Group()
  group.name = 'Teletype ASR-33'
  const shellParts = new T.Group()
  group.add(shellParts)
  let target = shellParts
  function paint(color: number, roughness = 0.46, metalness = 0) {
    return new T.MeshStandardMaterial({ color, roughness, metalness })
  }
  const khaki = paint(0xc3aa86),
    beige = paint(0xb69e7d),
    ivory = paint(0xe6d5ae, 0.33)
  const steel = paint(0xbdb9aa, 0.28, 0.76),
    dark = paint(0x3a3530, 0.52, 0.33),
    rubber = paint(0x201e1c, 0.84)
  const cabinet = paint(0xaca891, 0.54, 0.19),
    edge = paint(0x827966, 0.45, 0.32),
    black = paint(0x131312)
  const brass = paint(0x99836b, 0.38, 0.61),
    trim = paint(0xd6c8a9, 0.41, 0.3)
  function mesh(g: T.BufferGeometry, m: T.Material, x: number, y: number, z: number) {
    const part = new T.Mesh(g, m)
    part.position.set(x, y, z)
    target.add(part)
    return part
  }
  function box(m: T.Material, x: number, y: number, z: number, w: number, h: number, d: number, r = 0) {
    return mesh(r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d), m, x, y, z)
  }
  function cylinder(
    m: T.Material,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    axis = 'x',
    segments = 32,
  ) {
    const part = mesh(new T.CylinderGeometry(r, r, h, segments), m, x, y, z)
    if (axis === 'x') part.rotation.z = -pi / 2
    if (axis === 'z') part.rotation.x = pi / 2
    return part
  }
  function screw(x: number, y: number, z: number, angle = 0) {
    const s = cylinder(steel, x, y, z, 0.027, 0.012, 'z', 12)
    s.rotation.x = pi / 2 - angle
    const slot = box(dark, x, y + Math.sin(angle) * 0.007, z + Math.cos(angle) * 0.007, 0.04, 0.006, 0.002)
    slot.rotation.set(-angle, 0, x * 7)
  }
  // Painted folded steel stand with a recessed access door and parallel feet.
  for (const sign of [-1, 1]) {
    const x = sign * 1.44
    box(edge, x, 0.154, 0, 0.182, 0.196, 3.53, 0.046)
    box(cabinet, x, 0.224, 0, 0.174, 0.075, 3.49, 0.024)
    for (const z of [-1.49, 1.53]) cylinder(rubber, x, 0.044, z, 0.088, 0.088, 'y')
    box(cabinet, x, 2.58, -0.465, 0.18, 4.79, 2.17, 0.045)
    box(edge, x, 4.899, -0.02, 0.26, 0.22, 3.16, 0.025)
    box(cabinet, x, 4.736, 0.9, 0.157, 0.33, 0.72, 0.028)
    for (const y of [0.48, 4.52]) screw(x, y, 0.627)
  }
  box(cabinet, 0, 2.689, -0.52, 2.905, 4.702, 2.014, 0.055)
  box(dark, 0, 2.662, 0.495, 2.72, 4.621, 0.041, 0.024)
  box(cabinet, 0, 2.662, 0.515, 2.685, 4.586, 0.047, 0.032)
  for (let i = 0; i < 9; i++) box(dark, 0, 4.54 - i * 0.067, 0.541, 2.17, 0.025, 0.007, 0.003)
  box(rubber, 0, 4.78, 0.546, 0.4, 0.091, 0.02, 0.009)
  box(steel, 0, 4.813, 0.581, 0.432, 0.058, 0.102, 0.01)
  const plate = label(800, 202, (c) => {
    c.fillStyle = '#211f1a'
    c.fillRect(0, 0, 800, 202)
    c.strokeStyle = c.fillStyle = '#efe6c9'
    c.lineWidth = 7
    c.strokeRect(6, 6, 788, 190)
    c.textAlign = 'center'
    c.font = 'bold 86px Arial'
    c.fillText('T E L E T Y P E', 400, 99)
    c.font = 'bold 45px monospace'
    c.fillText('ASR  •  MODEL  33', 400, 165)
  })
  box(plate, 0, 3.65, 0.55, 0.87, 0.22, 0.016)
  box(edge, 0, 4.999, 0, 4.285, 0.123, 3.577, 0.043)
  box(rubber, 0, 5.065, 0, 4.304, 0.051, 3.596, 0.023)
  box(beige, 0, 5.273, 0, 4.4, 0.38, 3.7, 0.046)
  box(dark, 0.35, 5.455, 0, 3.667, 0.021, 3.645, 0.009)
  mesh(
    shell(
      3.7,
      [
        [1.785, 5.47],
        [1.785, 5.484],
        [0.753, 5.977],
        [-0.35, 6.258],
        [-1.12, 6.31],
        [-1.27, 6.298],
        [-1.46, 6.215],
        [-1.635, 6.06],
        [-1.766, 5.83],
        [-1.797, 5.47],
      ],
      0.042,
    ),
    khaki,
    0.35,
    0,
    0,
  )
  // Fastened cover for the call control unit and the LINE / OFF / LOCAL knob.
  mesh(
    shell(
      0.919,
      [
        [1.696, 5.564],
        [0.765, 5.999],
        [-0.36, 6.285],
        [-1.17, 6.332],
        [-1.19, 6.256],
        [1.696, 5.48],
      ],
      0.021,
    ),
    edge,
    1.612,
    0,
    0,
  )
  mesh(
    shell(
      0.895,
      [
        [1.683, 5.583],
        [0.757, 6.023],
        [-0.359, 6.298],
        [-1.15, 6.347],
        [-1.159, 6.292],
        [1.684, 5.524],
      ],
      0.017,
    ),
    beige,
    1.612,
    0,
    0,
  )
  for (const x of [1.259, 1.953]) {
    screw(x, 5.646, 1.608, 1.126)
    screw(x, 6.357, -1.034, 1.495)
  }
  for (let i = 0; i < 12; i++) {
    const z = i * 0.055 - 0.18
    box(edge, 1.616, 6.262 - z * 0.255, z, 0.624, 0.018, 0.023, 0.007).rotation.x = 0.249
  }
  const dial = label(720, 340, (c) => {
    c.fillStyle = '#b69e7d'
    c.fillRect(0, 0, 720, 340)
    c.fillStyle = '#352c1d'
    c.font = 'bold 45px Arial'
    c.textAlign = 'center'
    c.fillText('LINE', 121, 138)
    c.fillText('OFF', 360, 66)
    c.fillText('LOCAL', 601, 138)
    for (let i = 0; i < 3; i++) {
      c.save()
      c.translate(360, 243)
      c.rotate((i - 1) * 0.99)
      c.fillRect(-4, -154, 8, 38)
      c.restore()
    }
  })
  mesh(new T.PlaneGeometry(0.707, 0.334), dial, 1.622, 5.263, 1.852)
  cylinder(dark, 1.622, 5.207, 1.878, 0.119, 0.067, 'z')
  cylinder(ivory, 1.622, 5.207, 1.936, 0.097, 0.115, 'z')
  for (let i = 0; i < 24; i++) {
    const a = (i * pi) / 12
    cylinder(trim, 1.622 + 0.095 * Math.sin(a), 5.207 + 0.095 * Math.cos(a), 1.948, 0.006, 0.081, 'z', 6)
  }
  const knob = new T.Group()
  knob.name = 'Line selector'
  knob.userData.action = 'line'
  knob.position.set(1.622, 5.207, 1.997)
  group.add(knob)
  target = knob
  box(dark, 0, 0.047, 0, 0.015, 0.084, 0.007)
  const pick = cylinder(black.clone(), 0, 0, -0.042, 0.141, 0.104, 'z')
  pick.material.visible = false
  target = shellParts
  function selector(mode: 'line' | 'local' | 'off') {
    knob.rotation.z = mode === 'line' ? 0.99 : mode === 'local' ? -0.99 : 0
  }
  selector('line')
  for (let i = 0; i < 9; i++) {
    const x = -1.129 + i * 0.254
    box(edge, x, 5.266, 1.856, 0.245, 0.266, 0.013, 0.005)
    box(khaki, x, 5.266, 1.864, 0.232, 0.249, 0.012, 0.005)
  }
  const tape = makeTape()
  tape.group.position.x = -1.85
  group.add(tape.group)
  const keys = makeKeys()
  const incline = 0.446
  keys.group.position.set(center, 5.803, 1.265)
  keys.group.rotation.x = incline
  box(dark, center, 5.778, 1.253, 2.244, 0.03, 0.886, 0.014).rotation.x = incline
  group.add(keys.group)

  // The bonnet curves down over the keyboard. Its open throat and clear
  // inspection window expose the typewheel, ribbon, bail and platen.
  for (const side of [-1, 1]) {
    const x = center + side * 1.106
    mesh(
      shell(
        0.266,
        [
          [0.744, 6.006],
          [0.724, 6.409],
          [0.669, 6.561],
          [0.543, 6.665],
          [0.45, 6.696],
          [-0.957, 6.696],
          [-1.122, 6.656],
          [-1.213, 6.58],
          [-1.24, 6.384],
          [-0.362, 6.305],
        ],
        0.045,
      ),
      ivory,
      x,
      0,
      0,
    )
    box(beige, x, 6.492, -0.224, 0.325, 0.346, 1.06, 0.025)
    cylinder(steel, center + side * 1.28, 6.48, -0.194, 0.051, 0.216)
    const pivot = center + side * 1.373
    cylinder(ivory, pivot, 6.48, -0.194, 0.118, 0.114)
    for (let i = 0; i < 32; i++) {
      const a = (i * pi) / 16
      cylinder(trim, pivot, 6.48 + 0.114 * Math.cos(a), -0.194 + 0.114 * Math.sin(a), 0.008, 0.104, 'x', 5)
    }
    cylinder(beige, pivot + side * 0.059, 6.48, -0.194, 0.086, 0.004)
    cylinder(steel, pivot + side * 0.062, 6.48, -0.194, 0.033, 0.005)
  }
  mesh(
    shell(
      2.334,
      [
        [0.752, 6.011],
        [0.722, 6.404],
        [0.678, 6.55],
        [0.551, 6.661],
        [0.45, 6.695],
        [0.387, 6.695],
        [0.387, 6.082],
      ],
      0.042,
    ),
    ivory,
    center,
    0,
    0,
  )
  box(black, center, 6.256, -0.009, 2.023, 0.194, 0.958, 0.03)
  box(steel, center, 6.387, 0.374, 1.99, 0.019, 0.12)
  cylinder(steel, center, 6.523, -0.212, 0.053, 2.201)
  cylinder(rubber, center, 6.523, -0.212, 0.171, 1.939)
  for (const side of [-1, 1]) {
    cylinder(brass, center + side * 0.91, 6.523, -0.212, 0.14, 0.046)
    box(dark, center + side * 0.91, 6.63, 0.057, 0.082, 0.047, 0.37, 0.01)
    cylinder(steel, center + side * 0.881, 6.68, -0.05, 0.035, 0.118)
    box(steel, center + side * 0.867, 6.692, -0.136, 0.071, 0.015, 0.217).rotation.x = 0.32
  }
  // Round badge on the hood with the old interlocking double-T monogram.
  const logo = label(520, 240, (c) => {
    c.clearRect(0, 0, 520, 240)
    c.fillStyle = '#262320'
    c.textAlign = 'center'
    c.font = 'bold 52px Arial'
    c.fillText('TELETYPE', 260, 220)
    c.beginPath()
    c.ellipse(260, 90, 178, 72, 0, 0, pi * 2)
    c.fill()
    c.fillStyle = '#eee0bf'
    c.fillRect(113, 78, 294, 20)
    c.fillRect(170, 44, 180, 20)
    for (const x of [198, 299]) c.fillRect(x, 75, 23, 71)
    c.fillRect(248, 58, 23, 92)
  })
  logo.transparent = true
  mesh(new T.PlaneGeometry(0.361, 0.167), logo, center - 0.909, 6.319, 0.786).rotation.x = -0.084
  const scale = label(1600, 70, (c) => {
    c.fillStyle = '#dacbb1'
    c.fillRect(0, 0, 1600, 70)
    c.fillStyle = '#4d422d'
    c.font = 'bold 29px Arial'
    c.textAlign = 'center'
    for (let i = 0; i <= 72; i++) {
      const x = 80 + i * 20
      c.fillRect(x, 0, 2, i % 5 ? 16 : 30)
      if (i % 5 === 0) c.fillText(String(i), x, 59)
    }
  })
  mesh(new T.PlaneGeometry(1.6, 0.07), scale, center, 6.733, 0.462).rotation.x = -1.48
  cylinder(steel, center, 6.512, 0.222, 0.023, 2.004)
  cylinder(brass, center, 6.42, 0.084, 0.036, 2.004)
  box(dark, center, 6.581, 0.081, 1.982, 0.052, 0.012)
  box(paint(0x90221e), center, 6.558, 0.089, 1.982, 0.023, 0.005)
  const glass = new T.MeshPhysicalMaterial({
    color: 0xadc0b6,
    opacity: 0.19,
    transparent: true,
    depthWrite: false,
    roughness: 0.13,
    metalness: 0.18,
    side: T.DoubleSide,
  })
  box(glass, center, 6.72, 0.214, 1.981, 0.015, 0.415, 0.004)
  for (const s of [-1, 1]) box(steel, center + s * 0.974, 6.723, 0.219, 0.026, 0.022, 0.431, 0.005)
  cylinder(steel, center, 6.716, 0.01, 0.013, 1.988)

  // Supply roll, cardboard core, rolled edges and curved steel support.
  const stock = paint(0xf7eed8, 0.89)
  cylinder(steel, center, 6.666, -1.164, 0.065, 2.07)
  cylinder(stock, center, 6.666, -1.164, 0.351, 1.681, 'x', 64)
  const rollFace = label(400, 400, (c) => {
    c.fillStyle = '#ecdfc3'
    c.fillRect(0, 0, 400, 400)
    for (let i = 45; i < 200; i += 2) {
      c.strokeStyle = 'rgba(99,72,30,' + (0.043 + 0.044 * Math.sin(i * 10)) + ')'
      c.beginPath()
      c.arc(200, 200, i, 0, 2 * pi)
      c.stroke()
    }
  })
  for (const s of [-1, 1]) {
    mesh(new T.CircleGeometry(0.35, 64), rollFace, center + s * 0.841, 6.666, -1.164).rotation.y = (s * pi) / 2
    cylinder(edge, center + s * 0.854, 6.666, -1.164, 0.091, 0.028)
    box(steel, center + s * 0.891, 6.504, -1.16, 0.041, 0.352, 0.248, 0.018)
    cylinder(steel, center + s * 0.891, 6.664, -1.164, 0.125, 0.041)
    cylinder(dark, center + s * 0.921, 6.666, -1.164, 0.038, 0.082)
  }
  box(stock, center, 6.382, -0.735, 1.68, 0.005, 0.844).rotation.x = -0.081
  const support = new T.CatmullRomCurve3(
    [
      [-1.05, 6.29, -1.48],
      [-1.05, 7.06, -1.34],
      [-1.0, 7.283, -1.313],
      [-0.821, 7.42, -1.313],
      [0.0, 7.443, -1.313],
      [0.821, 7.42, -1.313],
      [1, 7.283, -1.313],
      [1.05, 7.06, -1.34],
      [1.05, 6.29, -1.48],
    ].map(([x, y, z]) => new T.Vector3(x + center, y, z)),
  )
  mesh(new T.TubeGeometry(support, 48, 0.037, 10), steel, 0, 0, 0)
  groupStaticParts(shellParts)
  const sheet = liveSheet()
  const head = new T.Group()
  head.name = 'Print carriage'
  group.add(sheet.mesh, head)
  target = head
  box(dark, 0, 6.504, 0.171, 0.327, 0.106, 0.239, 0.022)
  box(steel, 0, 6.584, 0.121, 0.207, 0.049, 0.15, 0.012)
  cylinder(brass, 0, 6.597, 0.081, 0.072, 0.142, 'y')
  for (let i = 0; i < 4; i++) cylinder(dark, 0, 6.55 + i * 0.032, 0.081, 0.074, 0.008, 'y')
  for (const s of [-1, 1]) {
    cylinder(steel, s * 0.119, 6.568, 0.071, 0.023, 0.162, 'y')
    box(steel, s * 0.086, 6.653, 0.025, 0.018, 0.09, 0.036, 0.004)
  }
  const hammer = box(steel, 0, 6.679, 0.093, 0.052, 0.042, 0.093, 0.006)
  box(paint(0xbf3528), 0, 6.734, 0.12, 0.022, 0.009, 0.084)
  let destination = left,
    impact = 0
  head.position.x = left
  function setPaper(paper: Paper, instant: boolean) {
    if (!sheet.set(paper, instant)) return false
    destination = left + Math.min(71, paper.column) * pitch
    if (instant) head.position.x = destination
    else impact = 0.082
    return true
  }
  function update(dt: number) {
    const moving = keys.update(dt)
    const feeding = sheet.update(dt)
    const advancing = tape.update(dt)
    const delta = destination - head.position.x
    head.position.x += Math.sign(delta) * Math.min(Math.abs(delta), dt * (Math.abs(delta) > 0.1 ? 7 : 1.05))
    impact = Math.max(0, impact - dt)
    hammer.position.z = 0.093 - 0.068 * Math.sin((pi * impact) / 0.082)
    return moving || feeding || advancing || head.position.x !== destination || impact > 0
  }
  return { group, setPaper, setTape: tape.set, update, press: keys.press, selector }
}
