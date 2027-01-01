import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

import { batch, disc, place } from './model-parts'

// CHM X579.85: 33 high x 25 wide x 43 deep. Retain the undistorted
// control drawing and fit the flanks and writing ledge around it.
export const panelScale = 5 / 5.54
const lift = 6.6 - 7.11 * panelScale
const drawingCenter = new T.Vector3(0, 6.47, .63)
export const panelCenter = drawingCenter.clone().multiplyScalar(panelScale)
panelCenter.y += lift
export const panelTilt = -.98
export const counterHeight = lift + 6.028 * panelScale
const pi = Math.PI

function surface(rows: number[][][], mat: T.Material, reverse = false) {
  const width = rows[0].length
  const indices: number[] = [],
    uvs: number[] = []
  for (let j = 0; j < rows.length; j++)
    for (let i = 0; i < width; i++) {
      uvs.push(i / (width - 1), j / (rows.length - 1))
      if (!i || !j) continue
      const n = j * width + i
      indices.push(n - width - 1, n - width, n, n - width - 1, n, n - 1)
    }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(rows.flat(2), 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(reverse ? indices.reverse() : indices)
  geometry.computeVertexNormals()
  return new T.Mesh(geometry, mat)
}

function paint(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

function grain() {
  const n = 256
  const data = new Uint8Array(n * n)
  let seed = 316
  for (let i = 0; i < data.length; i++) {
    seed = Math.imul(seed, 1664525) + 1013904223 | 0
    data[i] = seed >>> 24
  }
  const tex = new T.DataTexture(data, n, n, T.RedFormat)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.magFilter = T.LinearFilter
  tex.generateMipmaps = tex.needsUpdate = true
  tex.repeat.set(6, 6)
  return tex
}

const paintMetal = (color: number, roughness = 0.38, metalness = 0) =>
  new T.MeshStandardMaterial({ color, roughness, metalness })
function block(mat: T.Material, x: number, y: number, z: number, w: number, h: number, d: number, r = 0) {
  const box = new T.Mesh(r ? new RoundedBoxGeometry(w, h, d, 4, r) : new T.BoxGeometry(w, h, d), mat)
  box.position.set(x, y, z)
  return box
}

// The plinth is a thin floor plate and a continuous flared column, visible
// in Honeywell's three-configuration photo. No external side-vent doors.
function base() {
  const part = new T.Group()
  const satin = paintMetal(0x232428, .43, .14)
  satin.bumpMap = grain()
  satin.bumpScale = .0035
  const rubber = paintMetal(0x111115, .78)
  const metal = paintMetal(0x848685, .33, .65)
  const deck = lift + 5.753 * panelScale
  part.add(
    block(rubber, 0, .029, 0, 4.62, .058, 6.28, .025),
    block(satin, 0, .084, 0, 4.8, .081, 6.46, .04),
  )
  // Sections follow the tangent at the foot and open gradually towards
  // the overhang. Use local vertex shading in the underside of the bell.
  const sections = [
    [.117, 2.386, 3.21, .092],
    [.135, 2.369, 3.19, .093],
    [.149, 2.32, 3.04, .093],
    [.165, 2.16, 2.75, .095],
    [.187, 1.951, 2.47, .10],
    [.228, 1.83, 2.294, .106],
    [.286, 1.75, 2.17, .11],
    [.36, 1.704, 2.087, .115],
    [.47, 1.675, 2.027, .116],
    [.61, 1.666, 1.998, .116],
    [.83, 1.67, 1.993, .116],
    [1.25, 1.693, 2.014, .12],
    [1.82, 1.737, 2.06, .126],
    [2.6, 1.813, 2.163, .131],
    [3.35, 1.909, 2.297, .139],
    [4.1, 2.03, 2.463, .143],
    [4.62, 2.124, 2.616, .151],
    [4.89, 2.184, 2.733, .16],
    [5.06, 2.231, 2.852, .166],
    [5.195, 2.28, 3.005, .17],
    [deck, 2.382, 3.245, .18],
  ]
  const loft = surface(
    sections.map(([y, w, d, r]) => {
      const row: number[][] = []
      for (let j = 0; j < 4; j++)
        for (let i = 0; i <= 16; i++) {
          const t = (pi / 2) * (j + i / 16)
          row.push([
            (j === 0 || j === 3 ? 1 : -1) * (w - r) + r * Math.cos(t),
            y,
            (j < 2 ? 1 : -1) * (d - r) + r * Math.sin(t),
          ])
        }
      row.push(row[0])
      return row
    }),
    satin,
    true,
  )
  // Baked contact shading beneath the overhanging deck
  const colors: number[] = []
  sections.forEach(([y]) => {
    const ao = 1 - .78 * Math.exp((y - deck) * 1.22) - .22 * Math.exp(-((y - .48) ** 2) / .15)
    for (let i = 0; i < 69; i++) colors.push(ao, ao, ao)
  })
  loft.geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  loft.material = satin.clone()
  ;(loft.material as T.MeshStandardMaterial).vertexColors = true
  part.add(loft)
  // Expanded metal under the lip, as seen from below the CHM pedestal.
  // Form each diagonal as a solid strip. The dark perforations reveal the
  // backing at oblique angles. Keep the stationary metalwork in two draws.
  const vents = new T.Group()
  part.add(vents)
  for (const side of [-1, 1]) {
    const frame = place(vents, new T.Group(), 0, deck - .061, side * 3.65)
    frame.rotation.x = Math.PI / 2
    frame.add(block(rubber, 0, 0, 0, 3.43, .668, .04, .018))
    for (const y of [-.326, .326]) frame.add(block(satin, 0, y, .027, 3.46, .043, .035))
    for (const x of [-1.707, 1.707]) frame.add(block(satin, x, 0, .027, .044, .662, .035))
    for (const slope of [-.48, .48]) {
      for (let i = -27; i <= 27; i++) {
        const intercept = i * .0405
        const a = Math.max(-1.69, (-.31 - intercept) / .48)
        const b = Math.min(1.69, (.31 - intercept) / .48)
        if (b <= a) continue
        const x = (a + b) / 2 * Math.sign(slope)
        const strip = block(metal, x, intercept + x * slope, .026, (b - a) * 1.109, .008, .011)
        strip.rotation.z = Math.atan(slope)
        frame.add(strip)
      }
    }
  }
  // Captive cable collars on the rear of the skirt. The exact entries
  // aren't visible in the reference photos. Leave the casting unlabelled.
  for (const [x, y, depth] of [[1.095, 1.7, 2.055], [-.9, 1.37, 2.032]]) {
    const socket = place(vents, new T.Group(), x, y, -depth)
    socket.rotation.y = Math.PI
    socket.rotation.x = .081
    disc(socket, rubber, 0, 0, .025, .18, .072)
    disc(socket, metal, 0, 0, .073, .145, .031, 6)
    for (let i = 0; i < 5; i++) disc(socket, rubber, 0, 0, .102 + i * .03, .106 - i * .009, .034)
  }
  batch(vents)
  return part
}

function shell() {
  const g = new T.Group()
  g.scale.setScalar(panelScale)
  g.position.y = lift
  const red = paintMetal(0xd12d12, .245, .025)
  const porcelain = paintMetal(0xf7f3e6, .206, .015)
  const gasket = paintMetal(0x181718, 0.48)
  red.side = porcelain.side = T.DoubleSide
  g.add(block(gasket, 0, 5.766, 0, 5.5, .086, 9.447, .041))
  // z, top, bottom half width, top half width, edge radius
  const stations = [
    [4.11, 5.837, 2.68, 2.66, 0.015],
    [4.095, 5.875, 2.73, 2.7, 0.03],
    [4.03, 5.95, 2.764, 2.68, 0.043],
    [3.98, 6.012, 2.77, 2.668, 0.054],
    [3.91, 6.022, 2.77, 2.667, 0.055],
    [3.78, 6.022, 2.77, 2.667, 0.055],
    [2.02, 6.022, 2.77, 2.667, 0.055],
    [1.83, 6.029, 2.77, 2.667, 0.057],
    [1.66, 6.044, 2.77, 2.66, 0.06],
    [1.43, 6.09, 2.77, 2.645, 0.061],
    [1.22, 6.172, 2.77, 2.63, 0.065],
    [1.1, 6.23, 2.77, 2.62, 0.067],
    [0.85, 6.38, 2.77, 2.6, 0.071],
    [0.48, 6.63, 2.77, 2.57, 0.077],
    [0.26, 6.777, 2.77, 2.55, 0.085],
    [0.04, 6.915, 2.77, 2.53, 0.09],
    [-0.14, 7.038, 2.77, 2.51, 0.1],
    [-0.26, 7.096, 2.77, 2.505, 0.1],
    [-0.38, 7.11, 2.77, 2.5, 0.1],
    [-0.57, 7.11, 2.77, 2.5, 0.105],
    [-3.01, 7.11, 2.77, 2.5, 0.105],
    [-3.18, 7.09, 2.77, 2.505, 0.12],
    [-3.3, 7.025, 2.77, 2.52, 0.14],
    [-3.4, 6.91, 2.77, 2.55, 0.15],
    [-3.9, 6.12, 2.77, 2.635, 0.09],
    [-4.02, 5.968, 2.761, 2.65, 0.065],
    [-4.09, 5.875, 2.72, 2.68, 0.028],
    [-4.11, 5.83, 2.68, 2.65, 0.015],
  ]
  // Extend the flat sections of the work surface and bonnet. Stretching
  // the entire deck would tilt the keys and misalign the control recess.
  const extension = 4.3 / panelScale - 4.11
  for (const station of stations) {
    if (station[0] > 3) station[0] += extension
    if (station[0] < -2) station[0] -= extension
  }
  const rails = stations.map(([z, y, w, t, r]) => {
    const right = [
      [w - 0.065, 5.793, z],
      [w - 0.02, 5.798, z],
      [w, 5.816, z],
      [w, 5.824, z],
      [t + r * 0.36, y - r * 1.04, z],
      [t + r * 0.19, y - r * 0.5, z],
      [t - r * 0.025, y - r * 0.19, z],
      [t - r * 0.34, y - r * 0.044, z],
      [t - r * 0.64, y, z],
    ]
    return [...right.map(([x, y1, z1]) => [-x, y1, z1]), ...right.slice().reverse()]
  })
  // Control recess continues behind the bezel, so the sloped panel can
  // be viewed end-on without any enamel showing through its switches.
  for (let i = 0; i < rails.length; i++) {
    const [z, y] = stations[i]
    const h = Math.min(y, 6.47 - (z - 0.63) * 0.67 - 0.12)
    const dip = i >= 9 && i <= 17 ? (i === 9 ? 6.04 : h - .049) : y
    const w = rails[i][9][0]
    rails[i].splice(
      9,
      0,
      [-w + 0.03, y, z],
      [-2.435, y, z],
      [-2.407, dip, z],
      [2.407, dip, z],
      [2.435, y, z],
      [w - 0.03, y, z],
    )
  }
  g.add(surface(rails, red))
  for (const end of [0, rails.length - 1]) {
    const ring = rails[end]
    const outline = new T.Shape(ring.map(([x, y]) => new T.Vector2(x, y)))
    g.add(new T.Mesh(new T.ShapeGeometry(outline).translate(0, 0, ring[0][2]), red))
  }
  // Cream writing surface and curved cheeks around the metal panel.
  const tops = stations.slice(3, 14).map(([z, y, , t], i) => {
    const w = t - .042 - (i === 0 ? .076 : 0) - (i < 6 ? 0 : .21 * ((i - 6) / 4) ** 2)
    const row = [
      [-w - 0.016, y - 0.003, z],
      [-w, y + 0.005, z],
      [-w + 0.02, y + 0.006, z],
      [-2.32, y + 0.006, z],
    ]
    const rim = Math.max(y + 0.007, 6.47 - (z - 0.63) * 0.67 + 0.014)
    row.push(
      [-2.255, rim, z],
      [-2.21, rim + 0.019, z],
      [-2.18, rim + 0.025, z],
      [-2.033, rim + 0.025, z],
      [-2.001, rim + 0.012, z],
      [-2.001, 6.47 - (z - 0.63) * 0.67 - 0.053, z],
    )
    if (i < 7)
      for (const p of row) {
        if (p[0] > -2.32) p[1] = y + 0.006
      }
    return [
      ...row,
      ...row
        .slice()
        .reverse()
        .map(([x, yy, zz]) => [-x, yy, zz]),
    ]
  })
  // The red shell directly underneath already casts the ledge shadow.
  const counter = surface(tops, porcelain)
  counter.userData.castShadow = false
  g.add(counter)
  const panelSocket = new T.Group()
  panelSocket.position.copy(drawingCenter)
  panelSocket.rotation.x = panelTilt
  g.add(panelSocket)
  panelSocket.add(
    block(gasket, 0, 0.08, -0.081, 4.48, 1.375, 0.111, 0.03),
    block(porcelain, 0, -0.63, -0.035, 4.39, 0.137, 0.093, 0.041),
    block(gasket, 0, .653, -.046, 4.886, .682, .072, .029),
  )
  // The smoked shield spans the full bonnet. Lamps sit behind it in their
  // own carriers. No rack-mount nameplate across the pedestal window.
  const visor = paintMetal(0x302929, .158, .12)
  visor.transparent = true
  visor.opacity = .24
  visor.depthWrite = false
  const glass = block(visor, 0, .616, .085, 4.833, .609, .029, .014)
  glass.name = 'Smoked acrylic lamp shield'
  glass.raycast = () => {}
  panelSocket.add(glass)
  const hood = block(red, 0, .947, .023, 4.929, .121, .161, .058)
  hood.name = 'Rolled front edge'
  panelSocket.add(hood)
  for (const side of [-1, 1]) {
    panelSocket.add(block(red, 2.416 * side, .637, .012, .092, .648, .15, .042))
    panelSocket.add(block(porcelain, 2.109 * side, -.116, -.012, .213, .872, .093, .04))
  }
  return g
}

export function makeCabinet() {
  const group = new T.Group()
  group.add(base(), shell())
  return group
}

let contactMap: T.CanvasTexture | undefined
export function shadowPlane() {
  contactMap ??= paint(1024, 1024, (c) => {
    function shade(x: number, y: number, w: number, h: number, blur: number, opacity: number) {
      c.filter = 'blur(' + blur + 'px)'
      c.fillStyle = 'rgba(34,23,10,' + opacity + ')'
      c.beginPath()
      c.roundRect(512 + x - w / 2, 512 + y - h / 2, w, h, 11)
      c.fill()
    }
    shade(42, -33, 359, 478, 65, 0.21)
    shade(24, -22, 295, 406, 27, 0.25)
    shade(3, -3, 299, 411, 11, 0.46)
    shade(1, 0, 293, 407, 4, 0.76)
  })
  const shadow = new T.Mesh(
    new T.PlaneGeometry(17.4, 17.4),
    new T.MeshBasicMaterial({ map: contactMap, transparent: true, depthWrite: false }),
  )
  shadow.rotation.x = -pi / 2
  return shadow
}
