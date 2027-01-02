import * as T from 'three'
import { batch, block, disc, target } from '../../src/model-parts'
import { dSub } from '../altair-8800/hardware'
import { black, brass, dark, group, ink, label, logo, metal, moulding, rect, screw, sheet, well, type Box } from './model-fittings'

export const crtY = 5.57
export const driveX = 5.69
export const driveY = 6.28
const aperture: Box = [0, crtY, 4.34, 3.41, .23]

// Perforated ABS with alternating rows of holes, recessed behind the rolled
// edge of the face panel. Use a single geometric punch pattern per grille.
function grille(g: T.Group, x: number, y: number, w: number, h: number, rows: number) {
  const spacing = .193
  const plate = rect(new T.Shape(), x, y, w + .06, h + .06, .093)
  for (let j = 0; j < rows; j++) {
    const cy = y + (j - (rows - 1) / 2) * .126
    const n = Math.floor((w - .17) / spacing) + (j % 2)
    for (let i = 0; i < n; i++) {
      const cx = x + (i - (n - 1) / 2) * spacing
      const hole = new T.Path()
      for (let k = 0; k < 10; k++) {
        const t = -Math.PI * k / 5
        const px = cx + .057 * Math.cos(t), py = cy + .057 * Math.sin(t)
        if (!k) hole.moveTo(px, py)
        else hole.lineTo(px, py)
      }
      hole.closePath()
      plate.holes.push(hole)
    }
  }
  sheet(g, moulding, plate, [], -.045, .064, 0)
  block(g, well, x, y, -.238, w + .124, h + .124, .043)
}

function db9(g: T.Group, x: number, y: number) {
  const socket = group(g, x, y, -.08)
  block(socket, black, 0, 0, 0, .815, .462, .097, .042)
  const shell = new T.Shape([[-.366, .171], [.366, .171], [.309, -.171], [-.309, -.171]]
    .map(([x, y]) => new T.Vector2(x, y)))
  sheet(socket, black, shell, [[0, 0, .586, .254, .047]], .17, .146, .01)
  block(socket, well, 0, 0, .05, .627, .267, .023)
  for (let i = 0; i < 9; i++) {
    disc(socket, metal, (i % 5 - (i >= 5 ? 1.5 : 2)) * .11, i < 5 ? .056 : -.056, .11, .0165, .119, 9)
  }
}

function connections(g: T.Group) {
  const y = 1.49
  db9(g, -7.12, y)
  db9(g, 7.12, y)
  dSub(g, -5.355, y, -.209, 1, 25, black)
  block(g, well, -3.262, 1.39, -.28, 2.07, .66, .148)
  block(g, black, -3.262, 1.523, -.155, 1.705, .155, .264)
  for (let k = 0; k < 12; k++) {
    block(g, brass, -3.262 + (k - 5.5) * .14, 1.517, -.012, .099, .075, .026)
  }
  block(g, well, -1.023, 1.521, -.192, 2.028, .432, .175)
  block(g, black, -1.023, 1.531, .006, 1.455, .355, .343, .054)
  block(g, dark, -1.023, 1.531, .176, 1.19, .286, .163, .045)
  for (const x of [-1.8, -.25]) disc(g, metal, x, 1.54, .044, .069, .154, 6)
  block(g, dark, 4.83, 1.382, -.094, 1.67, .492, .263, .045)
  block(g, black, 4.83, 1.382, .148, 1.46, .441, .331, .052)
  label(g, 4.83, 1.382, .317, 'DO NOT REMOVE\nWHILE POWER IS ON', .083)
  for (const [x, legend] of [[-7.12, 'MODEM'], [-5.355, 'SERIAL RS232'], [-3.262, 'IEEE–488'],
    [-1.023, 'KEYBOARD'], [4.83, 'EXT. VIDEO'], [5.999, 'RESET'], [7.12, 'BATT']] as const) {
    label(g, x, .836, .006, legend, .122)
  }
  for (const x of [2.107, 3.143]) {
    const control = group(g, x, 1.952)
    disc(control, dark, 0, 0, .054, .254, .131)
    disc(control, metal, 0, 0, .138, .18, .11)
    disc(control, black, 0, 0, .278, .191, .34)
    for (let i = 0; i < 14; i++) {
      const a = i * Math.PI / 7
      block(control, black, .192 * Math.sin(a), .192 * Math.cos(a), .288,
        .046, .039, .291).rotation.z = -a
    }
    disc(control, black, 0, 0, .445, .19, .064)
    const tick = group(control)
    tick.rotation.z = x < 3 ? -.45 : -2.03
    block(tick, metal, 0, .143, .476, .03, .089, .014)
    label(g, x, 1.447, .004, x < 3 ? 'BRT' : 'CONTR', .111)
  }
  disc(g, dark, 5.999, 1.58, .042, .22, .116)
  disc(g, black, 5.999, 1.58, .113, .194, .109)
  block(g, dark, 1.86, .79, -.116, 2.62, .725, .145)
  ink(g, 1.86, .79, -.038, 2.315, .543, (c, w, h) => {
    c.fillStyle = '#27262b'
    c.fillRect(0, 0, w, h)
    logo(c, w, h * .69, false, '#b6aea1')
    c.font = 'bold 32px Arial, sans-serif'
    c.fillStyle = '#c9c4b4'
    c.fillText('C O M P U T E R   C O R P O R A T I O N', w / 2, h * .867, w)
  }, 320, 'brushed')
}

function frontPlate(g: T.Group) {
  const outline = new T.Shape([[-9.7, .291], [-9.7, 1.858], [-9.4, 1.953], [-9.4, 4.339],
    [-9.7, 4.434], [-9.7, 7.958], [-9.26, 8.39], [9.26, 8.39], [9.7, 7.958],
    [9.7, 4.434], [9.4, 4.339], [9.4, 1.953], [9.7, 1.858], [9.7, .291]]
    .map(([x, y]) => new T.Vector2(x, y)))
  const grilles: Box[] = [[0, 7.89, 4.342, .711, .095]]
  const holes: Box[] = [aperture, [-1.02, 2.385, 2.51, .507, .075],
    [-7.12, 1.49, .852, .46, .075], [-5.355, 1.49, 2.15, .498, .109],
    [-3.262, 1.39, 1.96, .568, .109], [-1.023, 1.521, 1.957, .421, .099],
    [4.83, 1.382, 1.663, .49, .056], [7.12, 1.49, .852, .46, .075], [1.86, .79, 2.54, .689, .067]]
  for (const side of [-1, 1]) {
    const x = side * driveX
    holes.push([x, driveY, 5.972, 3.418, .114], [x, 3.552, 5.932, 1.382, .1])
    grilles.push([side * 6.055, 2.39, 5.017, .594, .075])
    // Each deep pocket is large enough to take a stack of 5¼-inch jackets.
    sheet(g, black, [x, 3.552, 6.09, 1.535, .1], [[x, 3.552, 5.865, 1.304, .089]], -.121, 5.484, .022)
    block(g, well, x, 3.552, -5.565, 6, 1.46, .11)
  }
  const bolts = [[0, .567], [-2.461, 8.018], [2.461, 8.018]]
  for (const side of [-1, 1]) bolts.push([side * 9.18, 1.005], [side * 9.18, 4.58])
  for (const [x, y] of bolts) {
    holes.push([x, y, .403, .416, .16])
    disc(g, dark, x, y, -.125, .208, .065)
    screw(g, x, y, -.088, .115)
  }
  sheet(g, moulding, outline, [...holes, ...grilles], 0, .149, .033)
  for (const [x, y, w, h] of grilles) grille(g, x, y, w, h, y > 5 ? 5 : 4)
  block(g, dark, -1.02, 2.385, -.286, 2.754, .655, .152, .046)
  block(g, well, 0, 4.61, -5.72, 18.973, 7.106, .106)
  connections(g)
  ink(g, 0, .184, .435, 1.61, .272, (c, w, h) => {
    c.fillStyle = '#dfddd3'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#27262b'
    c.font = 'bold 25px Arial, sans-serif'
    c.fillText('WARNING', w / 2, .315 * h)
    c.font = 'bold 13px Arial, sans-serif'
    c.fillText('NO USER SERVICEABLE PARTS', w / 2, .762 * h)
  }, 239, 'paper').rotation.x = -Math.PI / 2
}

function monitor(body: T.Group, screen: HTMLCanvasElement) {
  const tube = group(body, 0, crtY, 0, 'Five-inch monochrome picture tube')
  tube.userData.action = 'screen'
  block(tube, well, 0, 0, -.39, 4.455, 3.59, .067, .026)
  // The rectangular guard band and the useful field share one radius of
  // curvature. Keep the image UVs rectangular all the way to the last cell.
  const texture = new T.CanvasTexture(screen)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  const glass = new T.MeshStandardMaterial({ color: 0x263033, roughness: .361, envMapIntensity: .38,
    emissiveMap: texture, emissive: 0xffffff, emissiveIntensity: 1.24 })
  const edge = new T.MeshStandardMaterial({ color: 0x202728, roughness: .361, envMapIntensity: .38, emissive: 0x050909 })
  function surface(w: number, h: number, material: T.Material, border: boolean) {
    const geo = new T.PlaneGeometry(w, h, 52, 36)
    const pos = geo.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const a = pos.getX(i) * 2 / w, b = pos.getY(i) * 2 / h
      const corners = border ? .049 * (a * b) ** 12 : .01 * (a * b) ** 8
      const x = pos.getX(i) * (1 - .021 * b * b - corners)
      const y = pos.getY(i) * (1 - .036 * a * a - corners)
      pos.setXYZ(i, x, y, -.037 - .04 * x * x - .045 * y * y - (border ? .006 : 0))
    }
    pos.needsUpdate = true
    geo.computeVertexNormals()
    const mesh = new T.Mesh(geo, material)
    mesh.userData.action = 'screen'
    mesh.name = border ? 'Curved faceplate' : '52 × 24 raster'
    tube.add(mesh)
  }
  surface(4.239, 3.242, edge, true)
  surface(4, 3, glass, false)
  target(tube, 'screen', 0, 0, -.034, 4.289, 3.293, .071)
  return {
    refresh() { texture.needsUpdate = true },
    power(on: boolean) {
      glass.emissiveIntensity = on ? 1.24 : 0
      glass.color.setHex(on ? 0x1a262b : 0x434538)
      edge.color.copy(glass.color)
    },
  }
}

export function face(body: T.Group, screen: HTMLCanvasElement) {
  const panel = group(body, 0, 0, 0, 'ABS fascia • diskette pockets • interface ports')
  frontPlate(panel)
  batch(panel)
  const reset = group(body, 5.999, 1.58, .184, 'Reset plunger')
  reset.userData.action = 'reset'
  disc(reset, black, 0, 0, 0, .161, .194)
  target(reset, 'reset', 0, 0, 0, .68, .716, .297)
  return { ...monitor(body, screen), reset }
}
