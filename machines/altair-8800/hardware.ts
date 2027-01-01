import * as T from 'three'
import { artwork, block, disc, finish, place, plate } from '../../src/model-parts'

// Small fittings are shared by the full-size computer, disk unit and serial
// peripheral. Their local drawing units differ, so size everything by radius
// or pass the number of local units per inch.
const steel = finish(0xb1b2ab, .4, .56), nickel = finish(0xe0e1dd, .28, .65)
const voids = finish(0x15161a, .68), contact = finish(0xeac483, .28, .62)

export function screw(g: T.Group, x: number, y: number, z: number, r: number, cross = false) {
  const head = place(g, new T.Group(), x, y, z)
  head.rotation.z = Math.sin(x * 17 + y) * 1.45
  disc(head, voids, 0, 0, 0, r * 1.11, r * .12, 16)
  const profile = [[0, 0], [1, 0], [1, .23], [.92, .36], [.68, .48], [0, .5]]
  const shape = new T.LatheGeometry(profile.map(([u, v]) => new T.Vector2(u * r, v * r)), 16)
  head.add(new T.Mesh(shape.rotateX(Math.PI / 2), nickel))
  block(head, voids, 0, 0, .472 * r, (cross ? 1.25 : 1.79) * r, .18 * r, .08 * r)
  if (cross) block(head, voids, 0, 0, .46 * r, .18 * r, 1.25 * r, .11 * r)
}

// Both halves are drawn in inches. The mating face looks along positive Z,
// with pin 1 at upper left on a plug and upper right on a receptacle.
export function dSub(g: T.Group, x: number, y: number, z: number, units: number,
  count: 25 | 37, insert: T.Material, pins = false, keyed = false, cable = false) {
  const part = place(g, new T.Group(), x, y, z)
  part.scale.setScalar(units)
  const n = (count + 1) / 2, extend = count === 37 ? .325 : 0
  block(part, steel, 0, 0, .022, 2.09 + 2 * extend, .494, .044, .019)
  // Deep-drawn shield with a rolled rim. The smaller socket nestles inside
  // the pin shroud. Keep this open so the gold contacts are visible.
  function outline<P extends T.Path>(p: P, d: number) {
    const w = .765 + extend + d, h = .163 + d
    p.moveTo(-w + .054, h)
    p.lineTo(w - .054, h)
    p.quadraticCurveTo(w, h, w - .008, h - .063)
    p.lineTo(w - .048, -h + .05)
    p.quadraticCurveTo(w - .055, -h, w - .105, -h)
    p.lineTo(-w + .105, -h)
    p.quadraticCurveTo(-w + .055, -h, -w + .048, -h + .05)
    p.lineTo(-w + .008, h - .063)
    p.quadraticCurveTo(-w, h, -w + .054, h)
    return p
  }
  function mould(d: number, from: number, depth: number, m: T.Material, wall?: number) {
    const shape = outline(new T.Shape(), d)
    // ExtrudeGeometry expects the wall's inner loop to run counterclockwise.
    if (wall) shape.holes.push(new T.Path(outline(new T.Path(), d - wall).getPoints(3).reverse()))
    const geo = new T.ExtrudeGeometry(shape, {
      depth, bevelThickness: .002, bevelSize: .002, bevelSegments: 1, curveSegments: 3,
    })
    place(part, new T.Mesh(geo, m), 0, 0, from)
  }
  const fit = pins ? 0 : -.019
  mould(fit, .041, .222, steel, .008)
  mould(fit + .004, .261, .012, nickel, .013)
  mould(fit - .009, .042, pins ? .031 : .23, insert)
  const pin = new T.LatheGeometry([[.019, 0], [.019, .024], [.015, .031], [.015, .16],
    [.013, .168], [.008, .174], [0, .176]].map(([r, z]) => new T.Vector2(r, z)), 10)
    .rotateX(Math.PI / 2)
  for (let i = 0; i < count; i++) {
    const px = (i % n - (n - 1) / 2 + (i >= n ? .5 : 0)) * (pins ? .1087 : -.1087)
    const py = i < n ? .056 : -.056
    if (pins) {
      disc(part, voids, px, py, .075, .024, .004, 12)
      if (keyed && !i) disc(part, contact, px, py, .078, .015, .004, 12)
      else place(part, new T.Mesh(pin, contact), px, py, .076)
    } else {
      disc(part, steel, px, py, .274, .028, .003, 12)
      disc(part, keyed && !i ? nickel : voids, px, py, .276, .023, .003, 12)
    }
  }
  for (const side of [-1, 1]) {
    const post = (.925 + extend) * side
    if (cable) {
      disc(part, nickel, post, 0, .043, .085, .009, 24)
    } else if (count === 37) {
      screw(part, post, 0, .044, .083)
    } else {
      disc(part, nickel, post, 0, .159, .098, .23, 6)
      disc(part, voids, post, 0, .275, .043, .004, 14)
    }
  }
}

// True openings with a little wall thickness. The dark cavity sits behind
// the holes and becomes occluded by the returns at grazing angles.
export function grille(g: T.Group, paint: T.Material, x: number, y: number, z: number,
  cols: number, rows: number, pitch: number, height: number, depth: number, slot: number, gap: number) {
  const sheet = new T.Shape()
  const w = pitch * cols, h = height * rows + gap * (rows - 1)
  sheet.moveTo(-w / 2, -h / 2)
  sheet.lineTo(-w / 2, h / 2)
  sheet.lineTo(w / 2, h / 2)
  sheet.lineTo(w / 2, -h / 2)
  sheet.closePath()
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const hole = new T.Path(), u = pitch * (i + .5) - w / 2, v = (height + gap) * j - h / 2 + depth / 2
    const a = slot / 2, r = Math.min(a * .75, 1.35 * depth)
    hole.moveTo(u - a, v + r)
    const top = v + height - depth
    hole.lineTo(u - a, top - r)
    hole.quadraticCurveTo(u - a, top, u - a + r, top)
    hole.lineTo(u + a - r, top)
    hole.quadraticCurveTo(u + a, top, u + a, top - r)
    hole.lineTo(u + a, v + r)
    hole.quadraticCurveTo(u + a, v, u + a - r, v)
    hole.lineTo(u - a + r, v)
    hole.quadraticCurveTo(u - a, v, u - a, v + r)
    sheet.holes.push(hole)
  }
  const geo = new T.ExtrudeGeometry(sheet, { depth, bevelEnabled: false, curveSegments: 2 })
  place(g, new T.Mesh(geo, paint), x, y, z - depth)
}

// Folded sheet around a perforated region. Rows of vents need a setback
// behind them so that highlights move across the slots as the case turns.
export function perforatedPanel(g: T.Group, paint: T.Material, width: number, height: number,
  x: number, y: number, cols: number, rows: number, pitch: number, open: number, depth: number,
  slot: number, gap = 0) {
  const w = cols * pitch, h = rows * open + (rows - 1) * gap
  grille(g, paint, x, y, 0, cols, rows, pitch, open, depth, slot, gap)
  for (const side of [-1, 1]) {
    const end = (width - w) / 2 - side * x
    const trim = (height - h) / 2 - side * y
    block(g, paint, side * (width - end) / 2, y, -depth / 2, end, h, depth)
    block(g, paint, 0, side * (height - trim) / 2, -depth / 2, width, trim, depth)
  }
}

// The original serial-number field is left blank on this reconstruction.
export function serialPlate(g: T.Group, x: number, y: number, z: number, w: number) {
  const map = artwork(300, 135, 1, c => {
    c.fillStyle = '#efe9d6'
    c.fillRect(0, 0, 300, 135)
    c.fillStyle = '#191c23'
    c.font = '900 28px monospace'
    c.fillText('MITS, inc.', 111, 24)
    c.font = 'bold 14px monospace'
    c.fillText('ALBUQUERQUE  NEW MEXICO  U.S.A.', 150, 55)
    c.font = '14px monospace'
    c.fillText('SERIAL NO.', 150, 82)
    c.fillStyle = '#d8d1ba'
    c.fillRect(17, 99, 266, 28)
  })
  plate(g, w, w * .45, map, y).position.set(x, y, z)
}

export function fuse(g: T.Group, x: number, y: number, z: number, r: number) {
  const part = place(g, new T.Group(), x, y, z)
  part.scale.setScalar(r)
  disc(part, steel, 0, 0, .08, 1.07, .16, 32)
  disc(part, voids, 0, 0, .54, 1, .98, 32)
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12
    block(part, voids, Math.sin(a), Math.cos(a), .72, .1, .1, .59).rotation.z = -a
  }
  const mat = finish(0xffffff)
  mat.map = artwork(128, 128, 1, c => {
    c.fillStyle = '#191818'
    c.fillRect(0, 0, 128, 128)
    c.translate(64, 64)
    c.strokeStyle = c.fillStyle = '#edece6'
    c.lineWidth = 3
    c.beginPath()
    c.arc(0, 0, 18, 0, Math.PI * 2)
    c.stroke()
    c.font = 'bold 19px Arial'
    for (let i = 0; i < 3; i++) {
      c.fillText('FUSE', 0, -40)
      c.rotate(Math.PI * 2 / 3)
    }
  })
  place(part, new T.Mesh(new T.CircleGeometry(.98, 32), mat), 0, 0, 1.04)
}

// Rolled side walls and four mitre joints on the Optima enclosure.
export function optima(g: T.Group, enamel: T.Material, units: number,
  width: number, height: number, front: number, rear: number, ledge: number, lip: number,
  inset: number, bottom: number) {
  const trim = finish(0x424b53), inside = finish(0x13171b)
  const seam = finish(0x154565, .55)
  const length = front - rear
  const center = (front + rear) / 2
  const sideX = width / 2 - units * .062
  const top = height - units * .044
  const fold = units * .102
  // A separate lid with rolled shoulders, inner flange and return.
  const lid = new T.Shape()
  const x = sideX, w = x - fold
  lid.moveTo(-x, top - fold)
  lid.quadraticCurveTo(-x, top, -w, top)
  lid.lineTo(w, top)
  lid.quadraticCurveTo(x, top, x, top - fold)
  lid.lineTo(-x, top - fold)
  const cover = new T.ExtrudeGeometry(lid, { depth: length, bevelEnabled: false, curveSegments: 5 })
  place(g, new T.Mesh(cover, enamel), 0, 0, rear)
  const start = ledge + .072 * units
  const sideH = top - fold - start
  const ventH = Math.min(units * 1.53, sideH * .51)
  for (const side of [-1, 1]) {
    block(g, inside, side * (width / 2 - .39 * units), (top + ledge) / 2,
      center, .08 * units, top - ledge - fold, length - fold * 2)
    const wall = place(g, new T.Group(), side * sideX, start + sideH / 2, center)
    wall.rotation.y = side * Math.PI / 2
    perforatedPanel(wall, enamel, length, sideH, 0, sideH / 2 - ventH / 2 - units * .48,
      47, 1, units * .332, ventH, units * .036, units * .086)
    block(wall, trim, 0, -sideH / 2 - .027 * units, -.025 * units,
      length, units * .054, units * .024)
    for (const sign of [-1, 1]) {
      const joint = block(g, seam, side * (width - inset) / 2,
        sign > 0 ? height - inset / 2 : bottom + inset / 2, lip + 1.5,
        inset * 1.3, units * .012, .42)
      joint.rotation.z = sign * side * Math.PI / 4
    }
    for (const end of [-1, 1]) screw(wall, end * 4.6 * units,
      -sideH / 2 - .78 * units, -.003 * units, .104 * units, true)
  }
}

// Keep the bright cut edge of the hex nut distinct from the darker
// threads behind the lever. The switch shank pivots inside this collar.
export function toggleMount(g: T.Group, x: number, y: number, z: number, size = 1) {
  const collar = place(g, new T.Group(), x, y, z)
  collar.scale.setScalar(size)
  disc(collar, voids, 0, 0, .48, 10.24, 1.26)
  disc(collar, steel, 0, 0, 1.3, 9.63, 1.22)
  disc(collar, nickel, 0, 0, 3.49, 9.05, 3.19, 6).rotation.z = Math.sin(x) * .51
  disc(collar, steel, 0, 0, 5.23, 7.46, 1.41)
  disc(collar, voids, 0, 0, 5.99, 5.44, .42)
}
