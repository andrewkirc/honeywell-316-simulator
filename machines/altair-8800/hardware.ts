import * as T from 'three'
import { artwork, block, disc, finish, place, plate } from '../../src/model-parts'

// Small fittings are shared by the full-size computer, disk unit and serial
// peripheral. Their local drawing units differ, so size everything by radius
// or by the 0.109 inch pin pitch of the connector.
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

export function dSub(g: T.Group, x: number, y: number, z: number, pitch: number,
  count: 25 | 37, insert: T.Material, pins = false) {
  const part = place(g, new T.Group(), x, y, z)
  part.scale.setScalar(pitch)
  const n = (count + 1) / 2
  const half = n / 2 + .62
  block(part, steel, 0, 0, .14, 2 * half + 3.59, 4.64, .28)
  function shell(size: number, depth: number, m: T.Material) {
    const h = half + size, v = 1.71 + size, outline = new T.Shape()
    outline.moveTo(-h + .47, v)
    outline.lineTo(h - .47, v)
    outline.quadraticCurveTo(h, v, h - .04, v - .54)
    outline.lineTo(h - .56, -v + .48)
    outline.quadraticCurveTo(h - .63, -v, h - 1.12, -v)
    outline.lineTo(-h + 1.12, -v)
    outline.quadraticCurveTo(-h + .63, -v, -h + .56, -v + .48)
    outline.lineTo(-h + .04, v - .54)
    outline.quadraticCurveTo(-h, v, -h + .47, v)
    part.add(new T.Mesh(new T.ExtrudeGeometry(outline, {
      depth, bevelThickness: .07, bevelSize: .07, bevelSegments: 1, curveSegments: 3,
    }), m))
  }
  shell(0, 1.46, nickel)
  shell(-.2, 1.56, insert)
  for (let i = 0; i < count; i++) {
    const px = i % n - (n - 1) / 2 + (i >= n ? .5 : 0)
    disc(part, pins ? contact : voids, px, i >= n ? -.51 : .51, pins ? 2.05 : 1.65,
      pins ? .133 : .273, pins ? 1.03 : .1, 8)
  }
  for (const side of [-1, 1]) {
    disc(part, nickel, (half + .94) * side, 0, .93, .82, 1.32, 6)
    disc(part, voids, (half + .94) * side, 0, 1.599, .29, .04, 10)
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

// A single tile of orange peel on the painted covers, shared by the three
// assemblies. Bake physical scale into the UVs of the merged static meshes
// so the grain survives export without KHR_texture_transform.
let grain: T.CanvasTexture | undefined
export function enamelGrain(group: T.Group, units: number, ...paint: T.MeshStandardMaterial[]) {
  if (!grain) {
    grain = artwork(192, 192, 1, c => {
      const image = c.createImageData(192, 192)
      let seed = 711
      for (let i = 0; i < image.data.length; i += 4) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
        const shade = 239 + (seed >>> 28)
        image.data.set([shade, shade, shade, 255], i)
      }
      c.putImageData(image, 0, 0)
    })
    grain.wrapS = grain.wrapT = T.RepeatWrapping
  }
  const tile = units * 3.9
  for (const part of group.children) {
    if (!(part instanceof T.Mesh) || !paint.includes(part.material)) continue
    const { position: p, normal: n, uv } = part.geometry.attributes
    for (let i = 0; i < p.count; i += 3) {
      const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i))
      const side = ax > ay && ax > az, top = ay >= ax && ay > az
      for (let j = i; j < i + 3; j++) {
        uv.setXY(j, (side ? p.getZ(j) : p.getX(j)) / tile, (top ? p.getZ(j) : p.getY(j)) / tile)
      }
    }
    part.material.map = part.material.bumpMap = grain
    part.material.bumpScale = .27
  }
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
