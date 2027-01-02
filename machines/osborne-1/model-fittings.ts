import * as T from 'three'
import { artwork, block, disc, finish, place } from '../../src/model-parts'
import { printedSurface, surface } from '../../src/finishes'

// The local drawing is in inches, with +Z towards the typist.
export const tan = surface(finish(0xe5caa5, .475), 'resin')
export const moulding = surface(finish(0x2e2e31, .53), 'resin')
export const black = surface(finish(0x25252a, .42), 'resin')
export const dark = surface(finish(0x131417, .65), 'rubber')
export const well = finish(0x08090c, .84)
export const rubber = surface(finish(0x262526, .58), 'rubber')
export const metal = finish(0xbcb8aa, .33, .68)
export const brass = finish(0xdab374, .31, .65)
export const ease = T.MathUtils.smoothstep

export function group(parent: T.Object3D, x = 0, y = 0, z = 0, name = '') {
  const part = place(parent, new T.Group(), x, y, z)
  part.name = name
  return part
}

export function screw(parent: T.Group, x: number, y: number, z: number, r: number, m = black) {
  const head = group(parent, x, y, z)
  head.rotation.z = 1.7 * Math.sin(37 * x + 13 * y)
  disc(head, dark, 0, 0, 0, r * 1.12, .12 * r, 16)
  const section = [[1, 0], [1, .22], [.84, .39], [.58, .47], [0, .47]]
  const geo = new T.LatheGeometry(section.map(([u, v]) => new T.Vector2(u * r, v * r)), 16)
  head.add(new T.Mesh(geo.rotateX(Math.PI / 2), m))
  for (const a of [0, Math.PI / 2]) block(head, well, 0, 0, .46 * r, 1.36 * r, .21 * r, .06 * r).rotation.z = a
}

export type Box = [x: number, y: number, width: number, height: number, radius: number]

export function rect<P extends T.Path>(path: P, x: number, y: number, w: number, h: number, r: number) {
  const a = x - w / 2, b = x + w / 2, lo = y - h / 2, hi = y + h / 2
  path.moveTo(a, lo + r)
  path.quadraticCurveTo(a, lo, a + r, lo)
  path.lineTo(b - r, lo)
  path.quadraticCurveTo(b, lo, b, lo + r)
  path.lineTo(b, hi - r)
  path.quadraticCurveTo(b, hi, b - r, hi)
  path.lineTo(a + r, hi)
  path.quadraticCurveTo(a, hi, a, hi - r)
  path.closePath()
  return path
}

// Cut-outs have returns and rolled bevels. z denotes the front of the flat sheet.
export function sheet(g: T.Group, mat: T.Material, outline: T.Shape | Box, holes: Box[],
  z: number, depth: number, bevel = .016, curveSegments = 4) {
  const shape = outline instanceof T.Shape ? outline : rect(new T.Shape(), ...outline)
  for (const box of holes) shape.holes.push(rect(new T.Path(), ...box))
  const geo = new T.ExtrudeGeometry(shape, { curveSegments, bevelEnabled: bevel > 0,
    bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, depth: depth - 2 * bevel })
  return place(g, new T.Mesh(geo, mat), 0, 0, z - depth + bevel)
}

type Paint = (c: CanvasRenderingContext2D, w: number, h: number) => void
export function ink(g: T.Group, x: number, y: number, z: number, w: number, h: number,
  draw: Paint, density = 200, stock?: 'brushed' | 'paper') {
  const map = artwork(w * density, h * density, 1, c => draw(c, w * density, h * density))
  const mat = new T.MeshStandardMaterial({ map, roughness: .56, transparent: !stock,
    depthWrite: !!stock, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: .12 })
  if (stock) printedSurface(mat, stock, w, h)
  return place(g, new T.Mesh(new T.PlaneGeometry(w, h), mat), x, y, z)
}

export function label(g: T.Group, x: number, y: number, z: number, text: string, size = .115) {
  const lines = text.split('\n')
  ink(g, x, y, z, size * Math.max(...lines.map(s => s.length)) * .92, size * 1.35 * lines.length, (c, w, h) => {
    c.font = 'bold ' + Math.round(h / (1.32 * lines.length)) + 'px Arial, sans-serif'
    c.fillStyle = '#e8e5d6'
    lines.forEach((line, i) => c.fillText(line, w / 2, (i + .55) * h / lines.length, w * .97))
  }, 300)
}

// Draw the wide, squared letterforms once for the case stripes and both badges.
export function logo(c: CanvasRenderingContext2D, w: number, h: number, model: boolean, color: string) {
  c.save()
  c.scale(w / (model ? 858 : 762), h / 123)
  c.fillStyle = color
  c.fillRect(0, 0, model ? 858 : 762, 6)
  c.fillRect(0, 99, model ? 858 : 762, 24)
  const glyphs: Record<string, string> = {
    O: 'M27 0H69Q94 0 94 25V50Q94 75 69 75H27Q1 75 1 50V25Q1 0 27 0ZM32 18Q23 18 23 30V45Q23 57 32 57H62Q72 57 72 45V30Q72 18 62 18Z',
    S: 'M23 0H69Q92 0 92 22H70Q70 16 62 16H31Q23 16 23 22Q23 28 32 28L69 29Q94 29 94 51Q94 75 70 75H23Q0 75 0 51H22Q22 58 31 58H62Q72 58 72 52Q72 46 62 46L25 45Q1 45 1 23Q1 0 23 0Z',
    B: 'M1 0H69Q91 0 91 19Q91 32 80 36Q94 39 94 56Q94 75 71 75H1ZM22 16V29H62Q70 29 70 22Q70 16 62 16ZM22 44V59H63Q72 59 72 52Q72 44 63 44Z',
    R: 'M1 75V0H69Q93 0 93 23Q93 40 80 44Q91 47 91 60V75H70V64Q70 54 59 54H22V75ZM22 17V36H61Q72 36 72 26Q72 17 61 17Z',
    N: 'M1 0H32L72 53V0H93V75H62L22 22V75H1Z',
    E: 'M1 0H88V17H23V29H84V45H23V58H88V75H1Z',
    '1': 'M7 22L42 0H66V75H44V20L16 37Z',
  }
  c.translate(34, 14)
  for (const [i, ch] of [...(model ? 'OSBORNE1' : 'OSBORNE')].entries()) {
    c.save()
    c.translate(i * 105, 0)
    if (!i) {
      c.beginPath()
      for (let k = 0; k < 9; k++) {
        c.fillRect(-34, k * 8.5 + 2, 65, .95)
        c.rect(0, k * 8.5, 96, 7)
      }
      c.clip()
    }
    c.fill(new Path2D(glyphs[ch]), 'evenodd')
    c.restore()
  }
  c.restore()
}
