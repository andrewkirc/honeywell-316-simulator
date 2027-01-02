import * as T from 'three'
import { surface } from '../../src/finishes'
import { artwork, block, disc, finish, place } from '../../src/model-parts'

// Construction coordinates are millimetres. Local panels face +Z, with +Y up.
export const quarterTurn = Math.PI / 2
export const unit = 1 / 127
export const white = surface(finish(0xefede2, .49, .05), 'resin')
export const base = surface(finish(0x242329, .54, .14), 'enamel')
export const black = surface(finish(0x19191e, .4), 'resin')
export const recess = finish(0x090a0e, .84)
export const steel = finish(0xbabbb8, .33, .76)
export const chrome = finish(0xe5e3db, .23, .84)
export const brass = finish(0xe1ae52, .33, .61)
export const cream = surface(finish(0xede5cc, .35), 'resin')
export const rubber = surface(finish(0x242327, .69), 'rubber')
export type Point = [number, number, number]
export type Pen = CanvasRenderingContext2D

export function part(parent: T.Group, name: string, x = 0, y = 0, z = 0) {
  const g = place(parent, new T.Group(), x, y, z)
  g.name = name
  return g
}

export function screw(g: T.Group, x: number, y: number, z: number, r = 4) {
  disc(g, recess, x, y, z + .06, r * 1.05, .35, 16)
  disc(g, steel, x, y, z + .45, r, .74, 16)
  const head = new T.SphereGeometry(r * .9, 16, 4, 0, 2 * Math.PI, 0, Math.PI / 2)
    .scale(1, .45, 1).rotateX(quarterTurn)
  place(g, new T.Mesh(head, chrome), x, y, z + .8)
  const a = Math.sin(x + y * .21)
  for (let i = 0; i < 2; i++)
    block(g, recess, x, y, z + .8 + r * .39, r * .97, r * .2, .18).rotation.z = a + i * quarterTurn
}

export function wire(g: T.Group, mat: T.Material, radius: number, points: Point[], steps = 32) {
  const path = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)))
  const tube = new T.Mesh(new T.TubeGeometry(path, steps, radius, 8), mat)
  g.add(tube)
  return tube
}

// A folded sheet section specified in side elevation as [depth, height] pairs.
export function section(g: T.Group, m: T.Material, x: number, width: number, points: number[][], bevel = .6) {
  const path = new T.Shape(points.map(([z, y]) => new T.Vector2(-z, y)))
  const geo = new T.ExtrudeGeometry(path, {
    depth: width - bevel * 2, bevelSize: bevel, bevelThickness: bevel,
    bevelEnabled: bevel > 0, bevelSegments: 3,
  }).rotateY(quarterTurn)
  return place(g, new T.Mesh(geo, m), x - width / 2 + bevel, 0, 0)
}

export function print(g: T.Group, x: number, y: number, z: number, w: number, h: number,
  paint: (c: Pen) => void, dpi = 5, metalness = .12) {
  const map = artwork(w, h, dpi, paint)
  const material = new T.MeshStandardMaterial({ map, metalness, roughness: .39, alphaTest: .48,
    emissive: 0xffffff, emissiveMap: map, emissiveIntensity: .13 })
  return place(g, new T.Mesh(new T.PlaneGeometry(w, h), material), x, y, z)
}

export function text(c: Pen, words: string, x: number, y: number, size: number, width: number,
  color: string, font = 'bold') {
  c.save()
  c.fillStyle = color
  c.font = font + ' ' + size + 'px Arial, sans-serif'
  c.translate(x, y)
  c.scale(width / c.measureText(words).width, 1)
  c.fillText(words, 0, 0)
  c.restore()
}

export function rect(c: Pen, x: number, y: number, w: number, h: number, r: number, color: string) {
  c.fillStyle = color
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fill()
}

// Two forked bands and the cut-off circular stroke of the early C= emblem.
export function insignia(c: Pen, x: number, y: number, h: number, color: string, red = color) {
  c.save()
  c.translate(x, y)
  c.scale(h, h)
  c.beginPath()
  c.arc(0, 0, .5, 1.32, Math.PI * 2 - 1.32)
  c.arc(0, 0, .276, -1.1, 1.1, true)
  c.fillStyle = color
  c.fill()
  for (const s of [1, -1]) {
    c.beginPath()
    c.moveTo(.15, s * .03)
    c.lineTo(.45, s * .03)
    c.lineTo(.66, s * .226)
    c.lineTo(.15, s * .226)
    c.fillStyle = s > 0 ? red : color
    c.fill()
  }
  c.restore()
}

// Lowercase extended logotype, drawn in a 10-high x-height grid.
export function wordmark(c: Pen, x: number, y: number, width: number, color: string) {
  c.save()
  c.translate(x, y)
  c.scale(width / 133, width / 133)
  c.lineJoin = 'round'
  c.lineWidth = 3
  c.strokeStyle = color
  const strokes: Record<string, [number, string]> = {
    c: [13, 'M10 4 Q10 1.5 7 1.5 H4 Q1.5 1.5 1.5 4 V6 Q1.5 8.5 4 8.5 H7 Q10 8.5 10 6'],
    o: [14, 'M4 1.5 H8.5 Q11 1.5 11 4 V6 Q11 8.5 8.5 8.5 H4 Q1.5 8.5 1.5 6 V4 Q1.5 1.5 4 1.5 Z'],
    m: [20, 'M1.5 10 V1.5 H14 Q17 1.5 17 4 V10 M9 1.5 V10'],
    d: [14, 'M11 -3.5 V10 M11 1.5 H4 Q1.5 1.5 1.5 4 V6 Q1.5 8.5 4 8.5 H11'],
    r: [11, 'M1.5 10 V1.5 H6.7 Q8.5 1.5 8.5 4.6'],
    e: [13, 'M10.5 7 Q10.5 8.6 8.2 8.6 H4 Q1.5 8.6 1.5 6 V4 Q1.5 1.5 4 1.5 H8.2 Q10.5 1.5 10.5 5 H2'],
  }
  for (const ch of 'commodore') {
    const [advance, path] = strokes[ch]
    c.lineWidth = ch === 'e' ? 2.5 : 3
    c.stroke(new Path2D(path))
    c.translate(advance, 0)
  }
  c.restore()
}

export function note(g: T.Group, x: number, y: number, w: number, h: number, lines: string[]) {
  print(g, x, y, .38, w, h, c => {
    rect(c, 0, 0, w, h, .7, '#dbdad1')
    c.strokeStyle = '#706f69'
    c.lineWidth = .24
    c.strokeRect(1.5, 1.5, w - 3, h - 3)
    const step = (h - 5) / lines.length
    lines.forEach((line, i) => text(c, line, w / 2, 2.75 + step * (i + .5),
      step * .8, Math.min(w - 7, line.length * step * .45), '#312f33', i ? 'normal' : 'bold'))
  }, 9)
}
