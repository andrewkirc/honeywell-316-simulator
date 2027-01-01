import * as T from 'three'
import { artwork, batch, block, disc, finish, inch, place } from '../../src/model-parts'
import { surface } from '../../src/finishes'

// Dimensions at both rear panels and on the loose connector are in inches.
// Only the wiring between units uses the five-inch workbench grid.
const black = finish(0x171719, .52), rubber = finish(0x28282b, .78)
const steel = finish(0xbbb8ae, .35, .66), tin = finish(0xe1ddd1, .26, .72)
const jacket = surface(finish(0x676664, .46), 'rubber')

function wire(group: T.Group, mat: T.Material, radius: number, points: number[][]) {
  const path = new T.CatmullRomCurve3(points.map(([x, y, z]) => new T.Vector3(x, y, z)))
  const mesh = new T.Mesh(new T.TubeGeometry(path, points.length * 8, radius, 12), mat)
  group.add(mesh)
  return mesh
}

// Loose ASR end of the current-loop connection. When installed, the entire
// connection lives behind the Super Cover (DEC-8E-HMM1A-D-D §2.2.6).
// The pin cap has a long polarizing tongue, a windowed latch on each side,
// eight places and six active contacts. The two outboard ways stay empty.
export function makeSample() {
  const plug = new T.Group()
  plug.name = 'ASR-33 · Mate-N-Lok · contacts 2–7'
  plug.scale.setScalar(inch)
  const nylon = finish(0xece6cf, .38), seam = finish(0xc5bca6, .51)
  const colors = [0x9d4347, 0xd17836, 0x292527, 0x3d72a0, 0x3c8377, 0xece2cb]
  const body = new T.Shape()
  body.moveTo(-.705, -.136)
  body.lineTo(.705, -.136)
  body.quadraticCurveTo(.724, -.136, .724, -.117)
  body.lineTo(.724, .114)
  body.quadraticCurveTo(.724, .136, .701, .136)
  body.lineTo(-.704, .136)
  body.quadraticCurveTo(-.724, .136, -.724, .116)
  body.lineTo(-.724, -.117)
  body.quadraticCurveTo(-.724, -.136, -.705, -.136)
  for (let i = 0; i < 8; i++) {
    const hole = new T.Path()
    hole.absarc((i - 3.5) * .174, 0, .067, 0, Math.PI * 2, true)
    body.holes.push(hole)
  }
  place(plug, new T.Mesh(new T.ExtrudeGeometry(body, {
    depth: .34, bevelSize: .003, bevelThickness: .003, bevelSegments: 2, curveSegments: 9,
  }), nylon), 0, 0, -.674)
  // Shroud with an open underside and a long flat lower guide.
  block(plug, nylon, 0, .119, -.147, 1.46, .034, .38, .007)
  block(plug, nylon, 0, -.119, .006, .92, .032, .698, .012)
  for (const sign of [-1, 1]) block(plug, nylon, sign * .775, 0, -.34, .13, .27, .045, .008)
  for (const sign of [-1, 1]) {
    block(plug, nylon, sign * .717, 0, -.151, .028, .269, .38, .009)
    block(plug, nylon, sign * .641, -.119, -.152, .172, .032, .376, .006)
    block(plug, nylon, sign * .467, -.134, -.5, .054, .036, .36, .016)
    const latch = place(plug, new T.Group(), sign * .811, 0, -.34)
    latch.rotation.y = -sign * .049
    block(latch, nylon, 0, 0, -.103, .042, .24, .244, .008)
    block(latch, nylon, sign * .027, 0, -.218, .092, .233, .057, .012)
    for (const side of [-1, 1]) block(latch, nylon, 0, side * .094, .177, .042, .056, .34, .008)
    block(latch, nylon, 0, 0, .368, .042, .243, .062, .009)
    block(latch, nylon, -sign * .018, 0, .335, .058, .137, .054, .006).rotation.y = sign * .38
    // Shallow pull marks where the shell was ejected from the mould.
    disc(plug, seam, sign * .31, .136, -.479, .016, .001, 16).rotation.x = -Math.PI / 2
  }
  // Rolled, tin-plated contacts with the crimp shoulder down in each bore.
  const contact = new T.LatheGeometry([
    [.047, -.474], [.047, -.344], [.035, -.311], [.033, -.286],
    [.032, -.03], [.029, -.014], [.022, -.005], [.014, 0], [0, 0],
  ].map(([r, z]) => new T.Vector2(r, z)), 22).rotateX(Math.PI / 2)
  for (const [i, color] of colors.entries()) {
    const x = (i - 2.5) * .174, a = [3, 4, 2, 5, 1, 0][i] * Math.PI / 3
    disc(plug, black, x, 0, -.49, .065, .11)
    disc(plug, tin, x, 0, -.587, .054, .18)
    place(plug, new T.Mesh(contact, tin), x, 0, 0)
    block(plug, rubber, x, .032, -.153, .0028, .0018, .256)
    const u = Math.cos(a) * .077, v = Math.sin(a) * .077
    wire(plug, surface(finish(color, .43), 'rubber'), .036, [
      [x, 0, -.652], [x, 0, -.755], [.72 * x + .3 * u, v, -1], [.12 * x + u, v, -1.43], [u, v, -1.7],
    ])
  }
  disc(plug, rubber, 0, 0, -1.68, .148, .132, 40)
  disc(plug, jacket, 0, 0, -2.08, .142, .79, 40)
  batch(plug)
  return plug
}

function quarterTurn(part: T.Group, x: number, y: number, z: number) {
  disc(part, black, x, y, z, .2, .035, 20)
  disc(part, steel, x, y, z + .02, .18, .04, 20)
  disc(part, tin, x, y, z + .058, .139, .06, 20)
  block(part, black, x, y, z + .088, .22, .026, .003).rotation.z = .26 * x
}

/** DEC PDP8E-0-0, sheet 3, view C-C and section H-H. The captive bar
 * slides on two slotted cheeks. The loom doubles back through the cutout. */
export function processorRear(back: T.Group) {
  const panel = place(back, new T.Group(), 0, 0, 0)
  panel.scale.setScalar(1260 / 19)
  const x = 1.4
  const zinc = finish(0xa49d80, .43, .51)
  block(panel, black, x, .84, -.018, 3.56, 1.57, .075, .026)
  block(panel, rubber, x, .14, .027, 3.5, .15, .14, .045)
  block(panel, steel, x, 6.154, .025, 2.68, 4.78, .058, .026)
  block(panel, black, x, 6.154, .058, 2.61, 4.71, .043, .022)
  block(panel, rubber, x, 7.1, .114, 2.53, 2.64, .105, .049)
  block(panel, rubber, x, 5.21, .097, 2.55, .261, .39, .068)
  block(panel, rubber, x, 4.487, .081, 2.56, .171, .166, .045)
  block(panel, zinc, x, 4.82, .102, 3.88, .45, .213, .051)
  block(panel, steel, x, 4.64, .22, 3.87, .063, .29, .018)
  for (const side of [-1, 1]) {
    const u = x + side * 1.619
    block(panel, zinc, u, 5.91, .076, .64, 2.5, .151, .055)
    block(panel, black, u, 5.93, .157, .239, 2.14, .014, .006)
    for (const v of [4.86, 7]) disc(panel, black, u, v, .159, .12, .016)
    quarterTurn(panel, u, 6.48, .185)
  }
  // Rear of the H724 supply. Six fuse caps, two grounded receptacles,
  // the two-pole breaker and the line-cord bushing. AC leads are omitted.
  const supply = place(panel, new T.Group(), 5.67, 1.83, 0)
  const socket = finish(0x43332b, .35), insulator = finish(0x323031, .31)
  block(supply, black, 0, 3.76, .035, 4.38, 7.59, .08, .028)
  block(supply, steel, 0, 3.76, .079, 4.26, 7.47, .027)
  block(supply, rubber, -1.118, 6.28, .096, 2.01, 2.375, .013)
  const screen = finish(0x171617, .65)
  screen.map = artwork(852, 1494, 1, c => {
    c.fillStyle = c.strokeStyle = '#ffffff'
    c.lineWidth = 3
    c.font = 'bold 24px Arial, sans-serif'
    for (const [i, name] of ['+15 VDC', '+8 VDC', '+5 VDC', '−15 VDC', '14 VAC', 'INTLK'].entries()) {
      const x = 99 + 198 * (i % 2), y = 591 + 200 * Math.floor(i / 2)
      c.strokeRect(x - 97, y - 19, 198, 200)
      c.fillText(name, x + 4, y)
    }
    c.fillText('INPUT  115 VAC', 619, 1278)
    c.fillText('CB1', 188, 1451)
  })
  screen.alphaTest = .13
  place(supply, new T.Mesh(new T.PlaneGeometry(4.26, 7.47), screen), 0, 3.76, .095)
  for (const y of [3, 4, 5]) for (const u of [-1.69, -.698]) {
    const v = y - .61
    disc(supply, black, u, v, .127, .332, .07)
    disc(supply, zinc, u, v, .189, .301, .101, 6)
    disc(supply, insulator, u, v, .335, .225, .31)
    for (let i = 0; i < 14; i++) {
      const a = i * Math.PI / 7
      block(supply, rubber, u + .224 * Math.sin(a), v + .224 * Math.cos(a), .376, .027, .02, .212).rotation.z = -a
    }
    block(supply, black, u, v, .49, .327, .067, .009).rotation.z = y + u
  }
  const profile = new T.Shape()
  profile.moveTo(-.36, .54)
  profile.lineTo(.36, .54)
  profile.bezierCurveTo(.8, .35, .8, -.35, .36, -.54)
  profile.lineTo(-.36, -.54)
  profile.bezierCurveTo(-.8, -.35, -.8, .35, -.36, .54)
  const bakelite = new T.ExtrudeGeometry(profile, {
    depth: .096, curveSegments: 12, bevelSegments: 3, bevelSize: .028, bevelThickness: .028,
  })
  for (const y of [2.9, 4.48]) {
    place(supply, new T.Mesh(bakelite, socket), .96, y, .121)
    for (const u of [.71, 1.21]) block(supply, black, u, y - .15, .246, .079, u > 1 ? .343 : .276, .017, .008)
    disc(supply, black, .96, y + .302, .246, .133, .018)
    block(supply, black, .96, y + .36, .246, .266, .115, .018)
  }
  quarterTurn(supply, .96, 3.69, .121)
  for (const u of [.347, 1.615]) for (const y of [.718, 1.924]) {
    const bolt = place(supply, new T.Group(), u, y, .095)
    bolt.scale.setScalar(.62)
    quarterTurn(bolt, 0, 0, 0)
  }
  block(supply, black, -1.19, 1, .121, 1.35, 1.42, .067)
  for (const u of [-1.52, -.86]) {
    disc(supply, zinc, u, 1.233, .166, .269, .148, 6)
    disc(supply, black, u, 1.233, .28, .196, .273, 18)
    block(supply, insulator, u, 1.302, .488, .165, .17, .316, .036).rotation.x = -.32
  }
  block(supply, rubber, -1.19, 1.39, .618, .94, .209, .16, .042)
  disc(supply, black, .96, .308, .162, .293, .163, 24)
  disc(supply, rubber, .96, .308, .296, .213, .143, 18)
  disc(supply, black, .96, .308, .366, .156, .021, 20)
}

export function rackRelief(rack: T.Group) {
  const panel = place(rack, new T.Group(), .05 / inch, 1.25, -22.88)
  panel.rotation.y = Math.PI
  block(panel, steel, 0, 0, .036, 3.86, 1.22, .17, .073)
  block(panel, black, 0, 0, .126, 2.43, .86, .1, .042)
  for (const side of [-1, 1]) {
    block(panel, rubber, 0, side * .329, .216, 2.45, .216, .238, .064)
    block(panel, steel, 0, side * .47, .23, 2.51, .109, .32, .043)
    quarterTurn(panel, side * 1.542, 0, .141)
  }
}

// Section H-H. The lead leaves low, loops up, passes under the bar,
// then leaves again over the bar. Both bundles follow the same profile.
function coverLoop(x: number) {
  return [
    [x, .151, -4.66], [x, .151, -4.756], [x, .209, -4.947], [x, .345, -5.059],
    [x, .546, -5.062], [x, .73, -4.961], [x, .815, -4.788], [x, .834, -4.652],
    [x, .917, -4.555], [x, 1.061, -4.571], [x, 1.118, -4.682], [x, 1.102, -4.828],
  ]
}

export function monitorLead(end: number[]) {
  const g = new T.Group()
  wire(g, jacket, .03, [...coverLoop(-.082), [.041, 1.056, -5.263], [.31, .67, -5.679],
    [.56, -.3, -5.9], [1.62, -2.2, -5.97], [3.33, -3.04, -5.81],
    [5.02, -2.36, -5.4], [5.72, -.47, -5.19], [end[0], end[1], end[2] - .46], end])
  return g
}

function teletype(group: T.Group) {
  // The DEC lead exits at the foot of the stand. Allow the jacket to lie
  // on the floor past the table leg, with a slack loop behind the stand.
  const end = [7.299, -5.091, -3.177]
  wire(group, jacket, .029, [
    ...coverLoop(-.082), [.041, 1.056, -5.263], [.31, .67, -5.679],
    [.48, -.16, -5.9], [.716, -2.06, -6.01], [1.09, -4.64, -5.96],
    [1.351, -5.331, -5.854], [1.809, -5.526, -5.714], [2.669, -5.563, -5.467],
    [3.843, -5.568, -5.245], [5.427, -5.568, -4.448], [6.47, -5.567, -4.582],
    [6.904, -5.568, -5.195], [6.504, -5.567, -5.881], [5.776, -5.565, -5.705],
    [5.557, -5.52, -5.145], [5.968, -5.49, -4.51], [6.94, -5.515, -4.21],
    [7.255, -5.338, -4.001], [7.299, -5.137, -3.716], [7.299, end[1], -3.452], end,
  ]).name = 'ASR-33 · current loop'
  const sleeve = place(group, new T.Group(), end[0], end[1], end[2])
  sleeve.rotation.y = Math.PI
  disc(sleeve, black, 0, 0, .013, .052, .035, 24)
  disc(sleeve, steel, 0, 0, .038, .048, .017, 6)
  disc(sleeve, black, 0, 0, .063, .042, .048, 24)
  const grip = new T.CylinderGeometry(.032, .041, .11, 24).rotateX(Math.PI / 2)
  place(sleeve, new T.Mesh(grip, rubber), 0, 0, .143)
  for (let i = 0; i < 5; i++) disc(sleeve, black, 0, 0, .094 + i * .022, .043 - i * .002, .01)
  batch(sleeve)
}

// One embossed 40-conductor ribbon texture. A narrow tracer distinguishes
// one edge throughout the service loop. The side walls are separate faces.
function ribbonFinish() {
  const map = artwork(960, 32, 1, c => {
    for (let i = 0; i < 40; i++) {
      const start = 24 * i
      const stripe = c.createLinearGradient(start, 0, start + 24, 0)
      const colors = i === 0 ? ['#913e32', '#cb6453', '#bc5342'] : ['#85817a', '#ddd9ca', '#c1bdb2']
      stripe.addColorStop(0, colors[0])
      stripe.addColorStop(.27, colors[1])
      stripe.addColorStop(.72, colors[2])
      stripe.addColorStop(1, colors[0])
      c.fillStyle = stripe
      c.fillRect(start, 0, 24, 32)
    }
  })
  const mat = finish(0xffffff, .54)
  mat.map = map
  return mat
}

// Sweep each ribbon along one centre line with a shared changing cross
// section. Bank the stack through the long vertical drop to accommodate
// the change of direction at the floor without folding a flat cable sideways.
function ribbonBundle(group: T.Group) {
  const points = [
    ...coverLoop(-.329), [-.33, 1.017, -5.308], [-.386, .788, -5.764],
    [-.49, .302, -6.077], [-.703, -1.23, -6.233], [-.864, -3.633, -6.318],
    [-1.135, -5.034, -6.443], [-1.58, -5.458, -6.494], [-2.26, -5.539, -6.479],
    [-3.41, -5.547, -6.402], [-4.522, -5.473, -6.346], [-5.201, -5.409, -6.123],
    [-5.515, -5.445, -5.774], [-5.55, -5.387, -5.304], [-5.55, -5.35, -5.048],
    [-5.55, -5.35, -4.865],
  ]
  const route = new T.CatmullRomCurve3(points.map(([x, y, z]) => new T.Vector3(x, y, z)))
  const step = 12
  const sections = route.getPoints((points.length - 1) * step).map((p, i, list) => {
    const tangent = route.getTangent(i / (list.length - 1))
    const bank = T.MathUtils.smoothstep(i / step, 14, 18) + T.MathUtils.smoothstep(i / step, 20.8, 23.6)
    const across = new T.Vector3(Math.cos(bank * Math.PI / 2), 0, -Math.sin(bank * Math.PI / 2))
    across.addScaledVector(tangent, -across.dot(tangent)).normalize()
    const lift = T.MathUtils.smoothstep(i / step, 20.1, 21.7) - T.MathUtils.smoothstep(i / step, 22.6, 24)
    across.applyAxisAngle(tangent, -.64 * lift)
    const up = across.clone().cross(tangent)
    return { p, across, up, tangent }
  })
  const mat = ribbonFinish()
  const layerPitch = .0125, halfWidth = .196, halfThickness = .0053
  // Three positive I/O, two data break, two reader/punch. DEC option
  // arrangement PDP8E-0-1. The controller-to-drive bus stays in the rack.
  const names = ['KA8-E 1', 'KA8-E 2', 'KA8-E 3', 'KD8-E 1', 'KD8-E 2', 'PC8-E reader', 'PC8-E punch']
  names.forEach((name, layer) => {
    const vertices: number[] = [], uv: number[] = [], indices: number[] = []
    const h = (layer - 3) * layerPitch
    for (const [i, { p, across, up }] of sections.entries()) {
      const offset = vertices.length / 3
      for (const [x, y] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) {
        const v = p.clone().addScaledVector(across, halfWidth * x).addScaledVector(up, h + y * halfThickness)
        // Duplicate each corner to preserve sharp edges and isolate side UVs.
        vertices.push(v.x, v.y, v.z, v.x, v.y, v.z)
        const u = (x + 1) / 2
        uv.push(x === y ? u : .5, i / sections.length, x === y ? .5 : u, i / sections.length)
      }
      if (!i) continue
      for (let j = 1; j < 8; j += 2) {
        const a = offset + j, b = offset + (j + 1) % 8
        indices.push(a - 8, b - 8, b, a - 8, b, a)
      }
    }
    const shape = new T.BufferGeometry()
    shape.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    shape.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    shape.setIndex(indices)
    shape.computeVertexNormals()
    const strip = new T.Mesh(shape, mat)
    strip.name = name
    group.add(strip)
  })
  // Narrow waxed lacing tape at the drop, away from the double bend.
  const lacing = finish(0x836c49, .8)
  for (const station of [14.125, 15.875, 17.75, 23.875]) {
    const { p, across, up, tangent } = sections[Math.round(station * step)]
    const band = place(group, new T.Group(), p.x, p.y, p.z)
    band.setRotationFromMatrix(new T.Matrix4().makeBasis(across, up, tangent.clone().negate()))
    for (const sign of [-1, 1]) {
      block(band, lacing, 0, sign * .045, 0, .403, .006, .031, .003)
      block(band, lacing, sign * .199, 0, 0, .006, .094, .031, .003)
    }
    block(band, lacing, -.115, .05, 0, .054, .013, .033, .005).rotation.y = -.32
    batch(band)
  }
}

export function makeHarness(kind: 'terminal' | 'reader' | 'drive', _path: number[][]) {
  const group = new T.Group()
  // The PC04 shares the TC08's cable tray. The alternate desktop route
  // supplied by the generic bench does not have the Super Cover's loop.
  if (kind === 'terminal') teletype(group)
  if (kind === 'drive') ribbonBundle(group)
  return group
}
