import * as T from 'three'
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'
import { artwork, block, disc, finish, place } from '../../src/model-parts'
import { surface } from '../../src/finishes'

// Dimensions throughout the assembly are millimetres. All panels face +Z in
// their local space, including the panels turned to face the rear.
export const halfPi = Math.PI / 2
export const resin = (color: number, roughness = .46) => surface(finish(color, roughness), 'resin')
export const black = resin(0x211f20)
export const slot = finish(0x0d0b0c, .85)
export const umber = resin(0x463b36)
export const steel = finish(0xbdb9af, .31, .73)
export const cord = surface(finish(0x2e2c2b, .62), 'rubber')
export const gold = finish(0xe0ba6d, .31, .57)
export const colors = ['#e34e3b', '#ffa12f', '#fce539', '#5ab746', '#31abdb']
export type Paint = (c: CanvasRenderingContext2D) => void
export type Point = [number, number, number]

export function part(parent: T.Object3D, name: string, x = 0, y = 0, z = 0) {
  const p = place(parent, new T.Group(), x, y, z)
  p.name = name
  return p
}

export function ink(parent: T.Object3D, x: number, y: number, z: number, w: number, h: number,
  paint: Paint, scale = 8) {
  const map = artwork(w, h, scale, paint)
  const mat = new T.MeshStandardMaterial({
    map, roughness: .48, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: .11, alphaTest: .36,
  })
  const p = place(parent, new T.Mesh(new T.PlaneGeometry(w, h), mat), x, y, z)
  p.userData.castShadow = false
  return p
}

export function lettering(c: CanvasRenderingContext2D, text: string, x: number, y: number, w: number, size: number) {
  c.save()
  c.translate(x, y)
  c.font = 'bold ' + size + 'px Arial, sans-serif'
  c.scale(w / c.measureText(text).width, 1)
  c.fillText(text, 0, .04 * size)
  c.restore()
}

// Draw the cut in the C and each pennant as separate dies.
export function chickenHead(c: CanvasRenderingContext2D, x: number, y: number, h: number) {
  c.save()
  c.translate(x, y)
  c.scale(h / 2, h / 2)
  c.beginPath()
  c.arc(-.17, 0, 1, -1.4, -Math.PI * 2 + 1.4, true)
  c.arc(-.17, 0, .51, 1.23, -1.23)
  c.fill()
  for (const s of [-1, 1]) {
    c.beginPath()
    c.moveTo(.03, s * .04)
    c.lineTo(.63, s * .04)
    c.lineTo(1.13, s * .46)
    c.lineTo(.03, s * .46)
    c.fill()
  }
  c.restore()
}
export function nameplate(c: CanvasRenderingContext2D, x: number, mid: number, width: number, h: number) {
  chickenHead(c, x + h * .59, mid, h)
  lettering(c, 'commodore', x + width * .5 + h * .68, mid - h * .03, width - h * 1.36, h * .78)
}
export function rainbow(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  colors.forEach((color, i) => {
    c.fillStyle = color
    c.fillRect(x, y + i * h / 5, w, h * .137)
  })
}

// Rounded side extrusion. In the drawing, positive horizontal points back.
export function shell(parent: T.Object3D, mat: T.Material, profile: T.Shape, width: number, bevel: number) {
  const g = new T.ExtrudeGeometry(profile, {
    depth: width - bevel * 2, bevelSegments: 4, bevelSize: bevel, bevelThickness: bevel, curveSegments: 10,
  })
  g.translate(0, 0, bevel - width / 2).rotateY(halfPi)
  const m = new T.Mesh(toCreasedNormals(g, .51), mat)
  parent.add(m)
  return m
}

export function foot(parent: T.Object3D, x: number, z: number, r = 9, h = 5) {
  disc(parent, cord, x, h / 2, z, r, h).rotation.x = -halfPi
}
export function screw(parent: T.Object3D, x: number, y: number, z: number, r = 3.7) {
  disc(parent, slot, x, y, z, r, .65)
  disc(parent, steel, x, y, z + .4, r * .83, .7)
  const a = (x + y) * .673
  for (const t of [a, a + halfPi])
    block(parent, black, x, y, z + .78, r, r * .19, .16).rotation.z = t
}

export function lamp(parent: T.Object3D, x: number, y: number, z: number, r: number, green = false) {
  const base = part(parent, green ? 'Green jewel' : 'Red jewel', x, y, z)
  const lens = resin(green ? 0x104423 : 0x711112, .23)
  disc(base, black, 0, 0, 0, r * 1.47, 1.5)
  disc(base, slot, 0, 0, .75, r * 1.16, .5)
  const dome = place(base, new T.Mesh(new T.SphereGeometry(r, 24, 12), lens), 0, 0, 1)
  dome.scale.z = .66
  const map = artwork(64, 64, 1, c => {
    const halo = c.createRadialGradient(32, 32, 0, 32, 32, 32)
    halo.addColorStop(0, '#fffff0')
    halo.addColorStop(.24, green ? '#62ff9399' : '#ff501c99')
    halo.addColorStop(.48, green ? '#0efa372e' : '#ff180329')
    halo.addColorStop(1, '#00000000')
    c.fillStyle = halo
    c.fillRect(0, 0, 64, 64)
  })
  const fog = new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: T.AdditiveBlending })
  const halo = place(base, new T.Mesh(new T.PlaneGeometry(r * 6, r * 6), fog), 0, 0, 1 + .68 * r)
  halo.raycast = () => {}
  return (on: boolean) => {
    lens.emissive.setHex(on ? (green ? 0x1ff242 : 0xff1806) : 0)
    halo.visible = on
  }
}

// DIN socket, moulded grip and successive strain relief rings. The cable
// continues from local z=45 when a plug is present.
export function din(p: T.Object3D, x: number, y: number, z: number, plug: boolean) {
  disc(p, black, x, y, z, 10.1, 2)
  disc(p, steel, x, y, z + 1, 8.6, 1)
  disc(p, slot, x, y, z + 1.6, 8, .65)
  if (!plug) {
    disc(p, black, x, y, z + 2, 6.7, .4)
    for (let i = 0; i < 6; ++i) {
      const a = i * 1.047
      disc(p, slot, x + 4.5 * Math.sin(a), y + 4.5 * Math.cos(a), z + 2.38, .98, .5, 10)
    }
    return
  }
  disc(p, steel, x, y, z + 3, 7.8, 3)
  disc(p, cord, x, y, z + 16.5, 8.9, 25)
  for (let i = 0; i < 8; i++) disc(p, black, x, y, z + 7 + 2.45 * i, 9.2, 1)
  disc(p, cord, x, y, z + 36, 4.25, 18)
  for (let i = 0; i < 5; i++) disc(p, cord, x, y, z + 30 + 3.1 * i, 6 - .32 * i, 2.2)
}
export function lead(parent: T.Object3D, name: string, points: Point[], radius: number, mat = cord) {
  const path = new T.CatmullRomCurve3(points.map(v => new T.Vector3(...v)))
  const body = new T.Mesh(new T.TubeGeometry(path, Math.max(points.length * 7, Math.ceil(path.getLength() / 5)), radius, 10), mat)
  body.name = name
  parent.add(body)
  return body
}
