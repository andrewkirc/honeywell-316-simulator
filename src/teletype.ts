import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'
import { surface, swatch } from './finishes'
import { makeKeys } from './tty-keys'
import { makeTape } from './tape'
import { Paper } from './paper'

const pi = Math.PI
const center = -0.105
const pitch = 0.02
const left = center - 35.5 * pitch
const sheetWidth = 8.44 / 5
const linePitch = 1 / 30 // six lines per inch
const rollRadius = .45
const platenRadius = .172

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
  return toCreasedNormals(g.rotateY(pi / 2), .82)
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
  // Lift the live text just above the window's tear edge so even the last
  // line is readable. Feed the mesh and the ink texture at the same pitch.
  const width = sheetWidth,
    length = 1.92,
    row = linePitch
  const cols = 20,
    rows = 64,
    dpi = 800
  let ctx!: CanvasRenderingContext2D
  const mat = label(width * dpi, length * dpi, (c) => {
    ctx = c
  })
  mat.side = T.FrontSide
  mat.roughness = 0.94
  const fibres = ctx.createPattern(swatch('paper').map.image, 'repeat')!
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
    tone.addColorStop(0, '#958670')
    tone.addColorStop(.44, '#c9bda7')
    tone.addColorStop(1, '#eee7d7')
    ctx.fillStyle = tone
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = fibres
    ctx.globalCompositeOperation = 'multiply'
    ctx.fillRect(0, 0, w, h)
    ctx.globalCompositeOperation = 'source-over'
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
          h - (.254 + i * row) * dpi + (n % 3) * .43,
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
  return { mesh, set, update, get feedDistance() { return feeds * row - travel } }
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
  const khaki = surface(paint(0xbca383, .39), 'resin'),
    beige = surface(paint(0xb69e7d, .41), 'resin'),
    ivory = paint(0xe6d7b4, 0.34)
  const steel = paint(0xbdb9aa, 0.28, 0.76),
    dark = paint(0x3a3530, 0.52, 0.33),
    rubber = paint(0x201e1c, 0.84)
  const cabinet = paint(0xa9a795, 0.47, 0.18),
    edge = paint(0x79766c, 0.51, 0.22),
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
    return mesh(r ? new RoundedBoxGeometry(w, h, d, r < .015 ? 1 : 2, r) : new T.BoxGeometry(w, h, d), m, x, y, z)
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
  // The fixed-foot stand is offset to the right. The narrow open bay under
  // the tape punch on the left takes a translucent slide-out chad container.
  const standX = .277
  const standHalf = 1.69
  const foot = paint(0xaaa9a2, .34, .61)
  for (const side of [-1, 1]) {
    const x = standX + side * standHalf
    box(foot, x, .139, -.006, .166, .137, 3.565, .023)
    box(steel, x, .139, 1.781, .152, .119, .021, .012)
    for (const z of [-1.6, 1.6]) {
      cylinder(black, x, .039, z, .074, .078, 'y', 20)
      cylinder(steel, x, .068, z, .081, .012, 'y', 20)
    }
    box(cabinet, x, 2.561, -.646, .163, 4.733, 2.23, .023)
    box(edge, x, 4.916, -.105, .17, .144, 3.263, .019)
    box(cabinet, x, 4.86, .906, .146, .169, .921, .023)
    for (const y of [.36, 4.715]) {
      cylinder(edge, x, y, -1.765, .057, .014, 'z', 20)
      cylinder(cabinet, x, y, -1.778, .049, .017, 'z', 20)
    }
  }
  // The front is a plain painted apron folded around a shallow toe cutout.
  // Form the arch as part of the actual opening so light comes through it.
  const front = new T.Shape()
  front.moveTo(-1.627, 4.9)
  front.lineTo(-1.627, .23)
  front.bezierCurveTo(-1.285, .842, 1.285, .842, 1.627, .23)
  front.lineTo(1.627, 4.9)
  front.closePath()
  const apron = new T.ExtrudeGeometry(front, {
    depth: .053, bevelSegments: 2, bevelSize: .01, bevelThickness: .009, curveSegments: 18,
  })
  mesh(apron, cabinet, standX, 0, .409)
  box(cabinet, standX, 2.797, -.634, 3.27, 4.248, 2.086, .022)
  box(cabinet, standX, .6, -1.114, 3.24, .774, 1.15, .015)
  box(dark, standX, 2.57, -1.694, 3.31, 4.61, .035)
  box(cabinet, standX, 2.57, -1.711, 3.256, 4.57, .036, .014)
  box(cabinet, standX, .27, -1.695, 3.34, .124, .075, .015)
  box(rubber, 1.611, .514, -1.736, .297, .244, .032, .015)
  for (const x of [1.526, 1.699]) {
    cylinder(edge, x, .509, -1.759, .066, .034, 'z', 16)
    cylinder(black, x, .509, -1.777, .046, .015, 'z', 16)
  }
  for (const x of [-1.275, 1.787]) {
    for (const y of [.34, 4.791]) {
      cylinder(edge, x, y, -1.735, .024, .018, 'z', 12)
      box(dark, x, y, -1.745, .032, .005, .002).rotation.z = x + y
    }
  }

  const amber = new T.MeshStandardMaterial({
    color: 0xb69256, opacity: .18, transparent: true, roughness: .24, depthWrite: false, side: T.DoubleSide,
  })
  const bin = -1.859
  for (const side of [-1, 1]) {
    box(amber, bin + side * .268, 4.307, -.211, .014, 1.411, 1.623, .006)
    box(amber, bin, 4.307, -.211 + side * .811, .529, 1.411, .015, .007)
    box(foot, bin + side * .273, 4.994, -.211, .054, .072, 1.71, .009)
    for (const z of [-1.017, .595]) box(amber, bin + side * .252, 4.328, z, .037, 1.351, .037, .01)
  }
  box(amber, bin, 3.605, -.211, .549, .02, 1.635, .009)
  // A shallow residue of punch waste. Generate it once so the exported
  // model and the live one have the same punched discs at every angle.
  const chips = paint(0xf0deaf, .9)
  chips.side = T.DoubleSide
  let seed = 33
  function random() {
    seed = (1664525 * seed + 1013904223) >>> 0
    return seed / 4294967296
  }
  const chad: number[] = []
  // Generate all the discs in one draw buffer.
  for (let i = 0; i < 620; i++) {
    const u = random(), v = random()
    const radius = i % 5 ? .0072 : .0046
    const x = bin + (u ** 2 - .5) * .492, z = -.211 + (v - .5) * 1.562
    const y = 3.619 + random() * .006 + .027 * (1 - u) ** 7 + .017 * v ** 10
    const tilt = random() - .5
    for (let p = 0; p < 6; p++) {
      chad.push(x, y, z)
      for (const j of [p, p + 1]) {
        const a = j * pi / 3, dx = radius * Math.cos(a)
        chad.push(x + dx, y + tilt * dx, z - radius * Math.sin(a))
      }
    }
  }
  const waste = new T.BufferGeometry()
  waste.setAttribute('position', new T.Float32BufferAttribute(chad, 3))
  waste.computeVertexNormals()
  mesh(waste, chips, 0, 0, 0).name = 'Chad in the punch receptacle'
  box(edge, 0, 5.006, 0, 4.285, .106, 3.577, .043)
  box(rubber, 0, 5.065, 0, 4.304, .051, 3.596, .023)
  box(beige, 0, 5.273, -.041, 4.4, .38, 3.618, .036)
  box(dark, .35, 5.455, 0, 3.667, .021, 3.645, .009)

  // Curved main cover, open in the middle for a full 4½-inch paper roll.
  // Running the whole cover through the roll otherwise hides its lower half.
  const nose = [[1.785, 5.465], [1.785, 5.484], [.753, 5.977], [.37, 6.074]]
  const back = [[-.35, 6.258], [-.746, 6.302], [-1.03, 6.318], [-1.218, 6.305],
    [-1.362, 6.274], [-1.495, 6.212], [-1.609, 6.127], [-1.699, 6.021],
    [-1.759, 5.889], [-1.788, 5.733], [-1.799, 5.47]]
  for (const [outer, inner] of [[-1.5, center - .953], [2.2, center + .953]]) {
    mesh(shell(Math.abs(outer - inner), [...nose, ...back], .031), khaki, (outer + inner) / 2, 0, 0)
  }
  mesh(shell(1.949, [...nose, [.348, 5.97], [-1.564, 5.969], [-1.57, 6.135], ...back.slice(6)], .031),
    khaki, center, 0, 0)
  box(edge, center, 6.001, -.622, 1.902, .048, 1.78, .016)
  box(dark, center, 6.036, -.622, 1.857, .024, 1.752, .012)

  // Screws in the back skirt, identification plate, and low rear subbase.
  box(cabinet, .314, 5.097, -1.815, 3.176, .133, .076, .015)
  for (const x of [-1.15, .358, 1.941]) {
    cylinder(edge, x, 5.274, -1.856, .052, .028, 'z', 24)
    cylinder(khaki, x, 5.274, -1.875, .047, .024, 'z', 24)
    box(edge, x, 5.274, -1.888, .064, .005, .002).rotation.z = x
  }
  const tag = label(640, 142, c => {
    c.fillStyle = '#22211e'
    c.fillRect(0, 0, 640, 142)
    c.fillStyle = c.strokeStyle = '#f3edd7'
    c.lineWidth = 3
    c.strokeRect(5, 5, 630, 132)
    c.textAlign = 'center'
    c.font = 'bold 36px Arial'
    c.fillText('TELETYPE CORPORATION', 320, 48)
    c.font = '27px Arial'
    c.fillText('SKOKIE, ILLINOIS   U.S.A.', 320, 87)
    c.font = 'bold 28px monospace'
    c.fillText('MODEL 33      ASR', 320, 122)
  })
  mesh(new T.PlaneGeometry(.513, .115), tag, .027, 5.207, -1.854).rotation.y = pi

  // The plain two-screw call control cover is gray, with no vent grille.
  for (const inset of [false, true]) {
    const rise = inset ? .019 : 0
    const edgeLine = [[1.665, 5.567], [.759, 6.003], [.364, 6.104],
      [-.357, 6.287], [-.746, 6.331], [-1.05, 6.347], [-1.23, 6.332]]
    const profile = [...edgeLine.map(([z, y]) => [z, y + rise]),
      ...edgeLine.reverse().map(([z, y]) => [z, y + rise - .025])]
    mesh(shell(inset ? .886 : .909, profile, .011), inset ? cabinet : edge, 1.606, 0, 0)
  }
  screw(1.606, 5.646, 1.561, 1.124)
  screw(1.606, 6.382, -1.119, 1.592)

  // Recessed continuous nameplate with widely spaced black lettering.
  box(dark, .312, 5.253, 1.78, 3.696, .368, .045, .008)
  box(khaki, -1.854, 5.269, 1.798, .69, .38, .104, .016)
  box(khaki, 2.174, 5.271, 1.79, .052, .377, .118, .009)
  box(khaki, .316, 5.464, 1.817, 3.753, .048, .067, .009)
  box(edge, .316, 5.085, 1.796, 3.699, .029, .064, .006)
  const nameplate = label(2048, 192, c => {
    const shade = c.createLinearGradient(0, 0, 0, 192)
    shade.addColorStop(0, '#827f76')
    shade.addColorStop(.21, '#b4b2a8')
    shade.addColorStop(1, '#c4bfb2')
    c.fillStyle = shade
    c.fillRect(0, 0, 2048, 192)
    c.fillStyle = '#292824'
    c.textAlign = 'center'
    c.font = 'bold 32px Arial'
    Array.from('TELETYPE').forEach((ch, i) => c.fillText(ch, 147 + i * 181, 119))
    c.font = 'bold 22px Arial'
    c.fillText('LINE', 1620, 107)
    c.fillText('OFF', 1741, 35)
    c.fillText('LOCAL', 1873, 107)
    for (let i = 0; i < 3; i++) {
      c.save()
      c.translate(1741, 125)
      c.rotate((i - 1) * 1.09)
      c.fillRect(-2, -82, 4, 21)
      c.restore()
    }
  })
  mesh(new T.PlaneGeometry(3.657, .342), nameplate, .318, 5.268, 1.807)
  cylinder(dark, 1.622, 5.207, 1.832, .109, .059, 'z')
  cylinder(steel, 1.622, 5.207, 1.866, .098, .021, 'z')
  cylinder(ivory, 1.622, 5.207, 1.931, .091, .116, 'z')
  for (let i = 0; i < 36; i++) {
    const a = i * pi / 18
    cylinder(trim, 1.622 + .091 * Math.sin(a), 5.207 + .091 * Math.cos(a), 1.934, .004, .106, 'z', 6)
  }
  cylinder(edge, 1.622, 5.207, 1.99, .077, .003, 'z')
  cylinder(cabinet, 1.622, 5.207, 1.992, .071, .003, 'z')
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
  // Tape reader and punch assembly shares the front edge and cover seam.
  const tape = makeTape()
  tape.group.position.x = -1.85
  group.add(tape.group)
  const keys = makeKeys()
  const incline = 0.446
  keys.group.position.set(center, 5.803, 1.265)
  keys.group.rotation.x = incline
  box(dark, center, 5.778, 1.253, 2.218, .03, .857, .014).rotation.x = incline
  group.add(keys.group)

  // Swept hood. The three strips share the curve over the keyboard and
  // split around the open throat at the edges of the inspection window.
  const lip = [[.753, 6.019], [.74, 6.38], [.732, 6.478], [.718, 6.559],
    [.697, 6.619], [.667, 6.667], [.635, 6.698], [.587, 6.725], [.526, 6.743]]
  const cheeks = [[.418, 6.758], [.231, 6.766], [-.122, 6.767], [-.379, 6.747],
    [-.562, 6.706], [-.709, 6.645], [-.826, 6.557], [-.942, 6.339], [-.35, 6.257]]
  const lidFace = new T.Shape([[.76, 6.02], ...lip.slice(1), [.478, 6.748],
    [.484, 6.045]].map(([z, y]) => new T.Vector2(-z, y)))
  const face = new T.ExtrudeGeometry(lidFace, {
    depth: 2.368, bevelSegments: 6, bevelSize: .035, bevelThickness: .062,
  })
  mesh(toCreasedNormals(face.translate(0, 0, -1.184).rotateY(pi / 2), .82), ivory, center, 0, 0)
  for (const s of [-1, 1]) {
    const x = center + s * 1.1
    mesh(shell(.29, [[.505, 6.062], [.502, 6.751], ...cheeks], .032), ivory, x, 0, 0)
    mesh(shell(.272, [[.479, 6.078], [.47, 6.34], [-.852, 6.425], [-.941, 6.315]], .008), edge, x, 0, 0)
    // Dark returns inside the hood and chromed slides at the paper edges.
    box(dark, center + s * .966, 6.459, .147, .066, .474, .652, .012)
    cylinder(steel, center + s * .909, 6.542, -.212, .14, .071)
    box(dark, center + s * .905, 6.623, .064, .067, .057, .38, .01)
    cylinder(steel, center + s * .874, 6.677, -.062, .035, .085)
    box(steel, center + s * .88, 6.702, -.138, .051, .013, .223).rotation.x = .28
    cylinder(steel, center + s * .936, 6.713, .419, .021, .076)
    for (let j = 0; j < 2; j++) cylinder(steel, center + s * .907, 6.674, .097 + j * .20, .016, .01, 'y', 12)
  }

  // Only the left shaft projects through the Model 33 friction-feed lid.
  // Rotate the knurled knob with the feed, including the partial line stroke.
  cylinder(rubber, center - 1.245, 6.54, -.212, .113, .014)
  cylinder(ivory, center - 1.303, 6.54, -.212, .057, .139)
  cylinder(steel, center, 6.54, -.212, .052, 2.216)
  cylinder(rubber, center, 6.54, -.212, platenRadius, 1.791, 'x', 48)
  const platen = new T.Group()
  platen.name = 'Platen knob'
  platen.position.set(center - 1.391, 6.54, -.212)
  group.add(platen)
  target = platen
  cylinder(ivory, 0, 0, 0, .12, .096, 'x', 48)
  for (let i = 0; i < 44; i++) {
    const a = (i * pi) / 22
    cylinder(trim, 0, .119 * Math.cos(a), .119 * Math.sin(a), .006, .089, 'x', 5)
  }
  cylinder(ivory, -.05, 0, 0, .11, .009)
  cylinder(trim, -.055, 0, 0, .084, .003)
  cylinder(ivory, -.057, 0, 0, .08, .003)
  groupStaticParts(platen)
  target = shellParts

  // The older nameplate shows TELETYPE above a horizontal roll of tape.
  // Draw the two edge cutouts and centre pulse directly into the decal.
  const logo = label(480, 247, c => {
    c.fillStyle = '#212320'
    c.textAlign = 'center'
    c.font = 'bold 50px Arial'
    Array.from('TELETYPE').forEach((ch, i) => c.fillText(ch, 44 + 56 * i, 53))
    c.fillRect(18, 66, 444, 171)
    c.globalCompositeOperation = 'destination-out'
    for (const x of [77, 240, 403]) {
      c.beginPath()
      c.arc(x, x === 240 ? 153 : 176, x === 240 ? 64 : 75, 0, pi * 2)
      c.fill()
    }
    c.clearRect(0, 170, 80, 77)
    c.clearRect(400, 170, 80, 77)
    c.globalCompositeOperation = 'source-over'
    c.strokeStyle = '#212320'
    c.lineWidth = 15
    c.beginPath()
    c.moveTo(193, 177)
    for (const [x, y] of [[211, 177], [211, 128], [241, 128], [241, 177], [269, 177], [269, 128], [286, 128]])
      c.lineTo(x, y)
    c.stroke()
  })
  logo.alphaTest = .46
  mesh(new T.PlaneGeometry(.259, .133), logo, center - .995, 6.351, .784).rotation.x = -.056

  // Window with an exposed shear edge where the continuous sheet emerges.
  const glass = new T.MeshStandardMaterial({
    color: 0x818c8b, opacity: .20, transparent: true, depthWrite: false,
    roughness: .14, metalness: .22, side: T.DoubleSide,
  })
  box(glass, center, 6.756, .218, 1.93, .013, .475, .003).rotation.x = .023
  for (const s of [-1, 1]) box(steel, center + s * .953, 6.756, .218, .014, .016, .486, .004).rotation.x = .023
  cylinder(steel, center, 6.762, -.02, .004, 1.921, 'x', 12)
  box(black, center, 6.209, .115, 1.982, .18, .79, .026)
  // Codebars, carriage guide rods, the power bail and the toothed belt.
  for (let i = 0; i < 8; i++) box(i % 2 ? edge : brass, center, 6.366, .038 + .041 * i, 1.89, .084, .019)
  for (const z of [.061, .422]) cylinder(steel, center, 6.422, z, .024, 1.933)
  box(rubber, center, 6.506, .414, 1.922, .045, .012)
  for (let i = 0; i < 68; i++) box(dark, center + (i - 33.5) * .028, 6.505, .407, .011, .041, .012)
  cylinder(brass, center, 6.402, .359, .018, 1.918)

  // The 8.44 by 4½ inch roll drops into the recess behind the platen.
  // The paper leaves from underneath and bends around the lower quadrant.
  const stock = surface(paint(0xf7eedc, .91), 'paper')
  stock.side = T.DoubleSide
  const rollY = 6.531, rollZ = -1.086
  const roll = new T.Group()
  roll.name = 'Paper supply spindle'
  roll.position.set(center, rollY, rollZ)
  group.add(roll)
  target = roll
  cylinder(stock, 0, 0, 0, rollRadius, sheetWidth, 'x', 64)
  const rollFace = label(512, 512, c => {
    c.fillStyle = '#eadfc9'
    c.fillRect(0, 0, 512, 512)
    for (let i = 51; i < 256; i += 1.6) {
      c.strokeStyle = 'rgba(104,82,45,' + (.057 + .041 * Math.sin(i * 10)) + ')'
      c.beginPath()
      c.arc(256, 256, i, 0, 2 * pi)
      c.stroke()
    }
    c.fillStyle = '#7b6347'
    c.beginPath()
    c.arc(256, 256, 51, 0, 2 * pi)
    c.fill()
    c.fillStyle = '#2b241d'
    c.beginPath()
    c.arc(256, 256, 44, 0, 2 * pi)
    c.fill()
  })
  const ferrule = paint(0xa73623, .45)
  cylinder(steel, 0, 0, 0, .041, 2.054)
  for (const s of [-1, 1]) {
    mesh(new T.CircleGeometry(rollRadius, 64), rollFace, s * (sheetWidth / 2 + .001), 0, 0).rotation.y = s * pi / 2
    cylinder(ferrule, s * .87, 0, 0, .065, .057)
    cylinder(dark, s * .923, 0, 0, .051, .039)
  }
  groupStaticParts(roll)
  target = shellParts
  for (const s of [-1, 1]) {
    box(khaki, center + s * .965, 6.374, rollZ, .103, .275, .279, .028)
    for (const dz of [-.104, .104])
      box(khaki, center + s * .966, 6.523, rollZ + dz, .103, .167, .099, .018)
    box(edge, center + s * .966, 6.482, rollZ, .115, .02, .114, .006)
  }
  const path = new T.CatmullRomCurve3([
    [rollZ, rollY - rollRadius], [-.841, 6.09], [-.618, 6.142], [-.504, 6.225],
    [-.317, 6.313], [-.212, 6.365], [-.114, 6.395], [-.059, 6.455], [-.037, 6.542],
  ].map(([z, y]) => new T.Vector3(0, y, z)))
  const stockPath = new T.PlaneGeometry(sheetWidth, 1, 1, 32)
  path.getPoints(32).forEach(({ y, z }, i) => {
    for (const j of [0, 1]) stockPath.attributes.position.setXYZ(i * 2 + j, (j - .5) * sheetWidth, y, z)
  })
  stockPath.computeVertexNormals()
  mesh(stockPath, stock, center, 0, 0)
  cylinder(steel, center, 6.17, -.49, .052, 1.806)
  groupStaticParts(shellParts)
  const sheet = liveSheet()
  const head = new T.Group()
  head.name = 'Print carriage'
  group.add(sheet.mesh, head)
  target = head
  // Both ribbon spools travel with the carriage. The ribbon comes off
  // the outside of each spool, then passes inside two guides by the paper.
  const ribbon = paint(0x252124, .91)
  box(dark, 0, 6.457, .22, .306, .073, .381, .014)
  box(steel, 0, 6.512, .291, .57, .038, .269, .011)
  cylinder(steel, 0, 6.529, .073, .026, .166, 'y', 20)
  cylinder(brass, 0, 6.469, .073, .05, .071, 'y', 20)
  box(ribbon, 0, 6.547, -.025, .206, .098, .004)
  const spoolLid = label(256, 256, c => {
    c.fillStyle = '#292522'
    c.fillRect(0, 0, 256, 256)
    c.strokeStyle = '#554f43'
    c.lineWidth = 2.5
    for (const r of [43, 110, 118]) {
      c.beginPath()
      c.arc(128, 128, r, 0, pi * 2)
      c.stroke()
    }
    c.translate(128, 128)
    for (let i = 0; i < 4; i++) {
      c.rotate(pi / 2)
      c.fillStyle = '#0e0d0b'
      c.beginPath()
      c.arc(27, 0, 7, 0, 2 * pi)
      c.fill()
      c.strokeStyle = '#484137'
      c.strokeRect(44, -6, 65, 12)
    }
  })
  const lids: T.Mesh[] = []
  for (const s of [-1, 1]) {
    const x = s * .166
    cylinder(black, x, 6.603, .309, .155, .011, 'y', 36)
    cylinder(black, x, 6.537, .309, .155, .011, 'y', 36)
    cylinder(ribbon, x, 6.57, .309, .126, .061, 'y', 36)
    cylinder(steel, x, 6.606, .309, .018, .03, 'y', 16)
    cylinder(dark, x, 6.624, .309, .008, .006, 'y', 12)
    const top = mesh(new T.CircleGeometry(.154, 36).rotateX(-pi / 2), spoolLid, x, 6.61, .309)
    top.name = s < 0 ? 'Left ribbon spool' : 'Right ribbon spool'
    lids.push(top)
    cylinder(steel, s * .116, 6.536, -.013, .012, .147, 'y', 16)
    cylinder(brass, s * .116, 6.612, -.013, .018, .008, 'y', 16)
    box(ribbon, s * .198, 6.553, .106, .005, .082, .321).rotation.y = s * .615
    box(dark, s * .093, 6.47, .039, .029, .042, .16, .006).rotation.y = -s * .286
    box(steel, s * .113, 6.496, .146, .022, .078, .15, .005)
    cylinder(steel, s * .116, 6.523, .101, .018, .029, 'x', 12)
    cylinder(brass, s * .102, 6.449, .405, .041, .037, 'x', 18)
  }
  groupStaticParts(head)

  // Teletype 574-122-100TC, fig. 19. The print point is between the
  // clockwise and counterclockwise fields at rest. Mirror the raised type
  // on the outside of the drum so its impressions read the right way round.
  function turn(code: number) {
    return (code & 8 ? 1 : -1) * ((code & 7) + .5) * pi / 8
  }
  function level(code: number) {
    return (code & 16 ? 2 : 0) + (code & 64 ? 1 : 0)
  }
  const type = label(1024, 256, c => {
    c.fillStyle = '#cfcac0'
    c.fillRect(0, 0, 1024, 256)
    c.font = 'bold 49px monospace'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    for (let code = 32; code < 96; code++) {
      const char = code === 94 ? '↑' : code === 95 ? '←' : String.fromCharCode(code)
      c.save()
      c.translate(512 - turn(code) * 512 / pi, 32 + level(code) * 64)
      c.scale(-1, 1)
      c.fillStyle = '#f9eedc'
      c.fillText(char, -2, -2)
      c.fillStyle = '#25231f'
      c.fillText(char, 0, 0)
      c.restore()
    }
  })
  type.metalness = .39
  type.roughness = .38
  const wheel = new T.Group()
  wheel.name = '64-position typewheel'
  target = wheel
  head.add(wheel)
  mesh(new T.CylinderGeometry(.061, .061, .088, 48, 1, true), type, 0, 0, 0)
  cylinder(brass, 0, .045, 0, .061, .005, 'y', 48)
  cylinder(steel, 0, .048, 0, .057, .003, 'y', 48)
  cylinder(dark, 0, .051, 0, .022, .01, 'y', 6)
  box(steel, 0, .057, 0, .028, .003, .005)
  groupStaticParts(wheel)
  target = head
  const hammer = box(steel, 0, 6.536, .16, .054, .123, .034, .006)
  const bumper = box(rubber, 0, 6.54, .137, .049, .069, .021, .003)
  let destination = left, impact = 0, character = 32, lastColumn = 0, lastFeed = 0
  head.position.x = left
  function printMotion() {
    // Select, strike, then reset. The visible mechanism follows the most
    // recent print in a fast batch without queuing extra simulator time.
    const phase = 1 - impact / .09
    const select = T.MathUtils.smoothstep(phase, 0, .37) * (1 - T.MathUtils.smoothstep(phase, .6, 1))
    const strike = T.MathUtils.smoothstep(phase, .37, .5) * (1 - T.MathUtils.smoothstep(phase, .5, .6))
    wheel.rotation.y = select * turn(character)
    wheel.position.set(0, 6.499 + select * (.008 + level(character) * .022), .071 - .034 * strike)
    hammer.position.z = .16 - .034 * strike
    bumper.position.z = .137 - .034 * strike
    platen.rotation.x = -sheet.feedDistance / platenRadius
    roll.rotation.x = -sheet.feedDistance / rollRadius
  }
  printMotion()
  function setPaper(paper: Paper, instant: boolean) {
    if (!sheet.set(paper, instant)) return false
    destination = left + Math.min(71, paper.column) * pitch
    const advanced = paper.column > lastColumn || (paper.feeds > lastFeed && paper.column > 0)
    const mark = advanced ? paper.lines[paper.lines.length - 1][paper.column - 1] : ''
    lastColumn = paper.column
    lastFeed = paper.feeds
    if (instant || (!paper.feeds && !paper.column && !paper.lines[0])) {
      impact = 0
      head.position.x = destination
    } else if (mark && mark !== ' ') {
      character = mark.toUpperCase().charCodeAt(0) & 127
      impact = .09
      for (const lid of lids) lid.rotation.y += Math.sign(lid.position.x) * .021
    }
    printMotion()
    return true
  }
  function update(dt: number) {
    const moving = keys.update(dt)
    const feeding = sheet.update(dt)
    const advancing = tape.update(dt)
    const delta = destination - head.position.x
    impact = Math.max(0, impact - dt)
    // Advance after the impression. A carriage return can travel farther
    // than a character pitch without waiting for a print stroke.
    if (impact < .045 || Math.abs(delta) > .1)
      head.position.x += Math.sign(delta) * Math.min(Math.abs(delta), dt * (Math.abs(delta) > .1 ? 7 : 1.05))
    printMotion()
    return moving || feeding || advancing || head.position.x !== destination || impact > 0
  }
  return { group, setPaper, setTape: tape.set, update, press: keys.press, key: keys.key, selector }
}
