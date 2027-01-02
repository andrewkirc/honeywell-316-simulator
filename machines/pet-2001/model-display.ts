import * as T from 'three'
import { artwork, batch, block, crtRaster, disc, finish, place, target } from '../../src/model-parts'
import { surface } from '../../src/finishes'
import { black, cream, quarterTurn, note, part, recess, screw, steel, white, wire } from './model-parts'

const rake = .058
const blue = surface(finish(0x394f67, .44), 'resin')
const seal = surface(finish(0x141c24, .61), 'rubber')
type Loop = T.Vector3[]

// Straight runs are subdivided too, so the CRT aperture can bow gently between
// the corner radii. The sleeve, trim, sloping face and glass seal share a seam.
function ring(w: number, h: number, radius: number, z: number, taper: number, bow = 0, sag = 0) {
  const loop: Loop = []
  const a = w / 2 - radius, b = h / 2 - radius
  function add(x: number, y: number) {
    const u = x * 2 / w, v = y * 2 / h
    const dx = x * (1 - bow * v * v) - u * taper * y
    const dy = y * (1 - bow * u * u)
    loop.push(new T.Vector3(dx, dy, z - rake * dy - sag * (dx * dx + dy * dy)))
  }
  for (let quadrant = 0; quadrant < 4; quadrant++) {
    const sx = [1, -1, -1, 1][quadrant], sy = quadrant < 2 ? 1 : -1
    for (let i = 0; i < 8; i++) {
      const angle = (quadrant + i / 8) * quarterTurn
      add(sx * a + radius * Math.cos(angle), sy * b + radius * Math.sin(angle))
    }
    for (let i = 0; i < 20; i++) {
      const t = 1 - i / 10
      if (quadrant % 2) add(sx * w / 2, sy * b * t)
      else add(sx * a * t, sy * h / 2)
    }
  }
  return loop
}

function loft(g: T.Group, mat: T.Material, ...loops: Loop[]) {
  const positions: number[] = [], index: number[] = []
  const n = loops[0].length
  loops.forEach((loop, k) => loop.forEach((p, j) => {
    positions.push(p.x, p.y, p.z)
    if (!k) return
    const a = (k - 1) * n + j, b = (k - 1) * n + (j + 1) % n
    index.push(a, b, a + n, a + n, b, b + n)
  }))
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(positions.length / 3 * 2), 2))
  geo.setIndex(index)
  geo.computeVertexNormals()
  g.add(new T.Mesh(geo, mat))
}

function monitorShell(g: T.Group) {
  const rim = (d: number, z: number) => ring(300 - 2 * d, 212 - 2 * d, Math.max(1.3, 4.1 - d),
    z, .158)
  const rear = (d: number, z: number) => rim(d, z).map(p => { p.z = z; return p })
  loft(g, white, rear(5.2, -217), rear(3, -222), rear(.9, -222), rear(.1, -221.6), rear(0, -220),
    rim(0, -3.2), rim(.14, -1.9), rim(.74, -.8), rim(2.1, 0), rim(3.55, 0),
    rim(4.35, -.35), rim(4.7, -1.3), rim(4.7, -6))
  loft(g, recess, rim(4.69, -3.6), rim(7.2, -3.6))
  const aperture = (d: number, z: number, sag = 0) => ring(190 + 2 * d, 144 + 2 * d,
    11 + d, z, 0, .044, sag)
  loft(g, blue, rim(5.32, -6), rim(5.32, -3.8), rim(5.85, -2.6), rim(7, -2.15),
    rim(9, -2.15), aperture(14, -2.15), aperture(11, -2.15), aperture(8, -2.5),
    aperture(5, -3.6), aperture(3.3, -5.2), aperture(2, -8), aperture(1.8, -10, .00029))
  loft(g, seal, aperture(1.8, -10, .00029), aperture(.65, -10, .00029),
    aperture(0, -10.9, .00029), aperture(-.5, -12, .0007), aperture(-.55, -14, .0011))
}

// Rounded punches in the removable rear sheet. Leave the tube socket, harness
// and adjustment stem visible through the actual holes.
function back(g: T.Group) {
  const wall = part(g, 'Monitor rear', 0, 0, -218.6)
  wall.rotation.y = Math.PI
  const face = new T.Shape([[-163.1, -103.5], [163.1, -103.5], [130.3, 103.5], [-130.3, 103.5]]
    .map(([x, y]) => new T.Vector2(x, y)))
  function vent(x: number, y: number) {
    const p = new T.Path()
    p.absarc(x, y + 29, 1.68, 0, Math.PI)
    p.absarc(x, y - 29, 1.68, Math.PI, Math.PI * 2)
    p.closePath()
    face.holes.push(p)
  }
  for (let i = -14; i <= 14; i++) vent(i * 8.3, 34)
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++) vent(s * (96 + i * 8.3), -55)
  const sheet = new T.ExtrudeGeometry(face, { depth: 1.35, curveSegments: 5,
    bevelThickness: .24, bevelSize: .22, bevelSegments: 2 })
  place(wall, new T.Mesh(sheet, white), 0, 0, -1.35)
  const baffle = new T.Shape([[-160,-101], [160,-101], [128,101], [-128,101]]
    .map(([x,y]) => new T.Vector2(x,y)))
  place(wall, new T.Mesh(new T.ShapeGeometry(baffle), recess), 0, 0, -42)
  loft(g, recess, ring(291, 203, 2, -6, .158), ring(291, 203, 2, -211, .158))
  const socket = finish(0x6c392d, .51)
  disc(wall, black, 0, 15, -32, 54, 17, 36)
  disc(wall, socket, 0, 15, -21, 26, 6, 32)
  disc(wall, steel, 0, 15, -16, 4, 4)
  for (const [i, color] of [0x8c221e, 0xb4ac8e, 0x69522a, 0x354869].entries()) {
    wire(wall, finish(color), 1.65, [[-86, -60, -29], [-92 + i * 7, 26, -24],
      [-40, 58 - i * 6, -20], [-26, 30 - i * 3, -16], [-10, 20, -16]])
  }
  screw(wall, 0, 91, .3, 5.4)
  for (const s of [-1, 1]) screw(wall, s * 145, -60, .3, 5.4)
  note(wall, -23, -32, 63, 30, ['CAUTION', 'HIGH VOLTAGE INSIDE', 'Only qualified personnel', 'should disassemble.'])
  disc(wall, black, -59, -60, .4, 4.9, .8)
  disc(wall, cream, -59, -60, 9.5, 3.7, 19)
  block(wall, steel, -59, -60, 19.07, 6.5, .85, .2).rotation.z = -.86
}

const tubeDepth = (x: number, y: number) => -y * rake - .00104 * (x * x + y * y)

function glass(w: number, h: number, depth: number) {
  const geo = new T.PlaneGeometry(w, h, 56, 42)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i)
    const dx = x * (1 - .039 * (y / 72) ** 2), dy = y * (1 - .039 * (x / 95) ** 2)
    pos.setXYZ(i, dx, dy, depth + tubeDepth(dx, dy))
  }
  geo.computeVertexNormals()
  return geo
}

export function monitor(hood: T.Group, screen: HTMLCanvasElement) {
  const g = part(hood, '9 inch monochrome monitor', 0, 294, 8)
  const shell = part(g, 'Folded steel sleeve and moulded mask')
  block(shell, recess, 0, -116.5, -111, 248, 23, 195, 1.5)
  block(shell, white, 0, -116.5, -111, 252, 21.4, 198, 1.6)
  monitorShell(shell)
  back(shell)
  batch(shell)

  const map = new T.CanvasTexture(screen)
  map.name = 'PET • live video'
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const raster = new T.MeshBasicMaterial({ map, toneMapped: false })
  const lit = new T.Color(0x0b1419), cold = new T.Color(0x526166)
  const backing = new T.MeshBasicMaterial({ color: 0x0b1419 })
  const bulb = new T.Mesh(glass(199, 153, -9.6), backing)
  const picture = new T.Mesh(crtRaster(172, 129, tubeDepth), raster)
  picture.position.z = -9.25
  picture.name = '40 × 25 • active picture'
  g.add(bulb, picture)
  // Printed falloff and two feathered highlights keep the curvature legible
  // under both studio lighting and the independent model viewer.
  const reflection = artwork(800, 600, 1, c => {
    c.save()
    c.scale(1, .75)
    const edge = c.createRadialGradient(400, 400, 200, 400, 400, 492)
    edge.addColorStop(0, '#12233000')
    edge.addColorStop(.46, '#1420310a')
    // Let the first and last text cells stay legible under the curved rim.
    edge.addColorStop(.82, '#03101a30')
    edge.addColorStop(1, '#02060c62')
    c.fillStyle = edge
    c.fillRect(0, 0, 800, 800)
    c.restore()
    const shine = c.createLinearGradient(0, 0, 145, 410)
    shine.addColorStop(0, '#ceeafa25')
    shine.addColorStop(.5, '#e1f7ff07')
    shine.addColorStop(1, '#f8fbff00')
    c.fillStyle = shine
    c.beginPath()
    c.moveTo(14, 10)
    c.lineTo(364, 10)
    c.quadraticCurveTo(294, 53, 262, 211)
    c.quadraticCurveTo(103, 265, 0, 354)
    c.fill()
    c.fillStyle = '#dcf7ff0a'
    c.beginPath()
    c.ellipse(404, 29, 192, 7, 0, 0, Math.PI * 2)
    c.fill()
  })
  const coat = new T.MeshStandardMaterial({ map: reflection, transparent: true, depthWrite: false,
    roughness: .28, metalness: .08, emissiveMap: reflection, emissive: 0xc9ebff, emissiveIntensity: .38 })
  const cover = new T.Mesh(glass(199, 153, -8.8), coat)
  g.add(cover)
  target(g, 'screen', 0, 0, -9, 190, 144, 19).rotation.x = -Math.atan(rake)
  return {
    refresh() { map.needsUpdate = true },
    power(glow: number) {
      // The dark picture goes first. The glass around it pales afterward, so
      // the edge of the raster never shows.
      const level = Math.max(0, 2 * glow - 1)
      picture.visible = level > 0
      raster.transparent = level < 1
      raster.opacity = level
      backing.color.copy(cold).lerp(lit, Math.min(1, 2 * glow))
    },
  }
}
