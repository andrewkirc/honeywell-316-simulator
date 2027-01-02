import * as T from 'three'
import { artwork, block, disc, finish, place } from '../../src/model-parts'
import { printedSurface, surface } from '../../src/finishes'

// Fabrication dimensions throughout the exhibit are inches. Only the parent
// carrying the assembly and the camera presets convert to museum units.
export const plastic = (color: number, roughness = .49) => surface(finish(color, roughness), 'resin')
export const sand = plastic(0xdaccaf, .56)
export const steel = finish(0xbabbb6, .35, .67), bright = finish(0xe4e2da, .27, .79)
export const shadow = finish(0x171614, .72), black = plastic(0x242326)
export const cord = surface(finish(0x333032, .63), 'rubber')
export type Point = [number, number, number]
export const tau = Math.PI * 2

export function group(g: T.Object3D, name: string, x = 0, y = 0, z = 0) {
  const part = place(g, new T.Group(), x, y, z)
  part.name = name
  return part
}

export function label(g: T.Object3D, x: number, y: number, z: number, w: number, h: number,
    paint: (c: CanvasRenderingContext2D) => void, kind: 'resin' | 'brushed' | 'paper' = 'resin', dpi = 168) {
  const map = artwork(w, h, dpi, c => {
    c.scale(.01, .01)
    paint(c) // Artwork coordinates are hundredths of an inch.
  })
  const m = new T.MeshStandardMaterial({ map, roughness: .55, metalness: kind === 'brushed' ? .24 : 0 })
  printedSurface(m, kind, w, h)
  return place(g, new T.Mesh(new T.PlaneGeometry(w, h), m), x, y, z)
}

// A bevelled extrusion of the original side drawing. d measures from the nose
// toward the back. z0 is the local Z coordinate of the drawing's origin.
export function section(g: T.Object3D, mat: T.Material, path: number[][],
    x: number, w: number, radius: number, z0 = 9) {
  const shape = new T.Shape(path.map(([d, y]) => new T.Vector2(d, y)))
  const geo = new T.ExtrudeGeometry(shape, {
    depth: w - radius * 2, bevelEnabled: !!radius, bevelSegments: 3,
    bevelSize: radius, bevelThickness: radius,
  }).rotateY(Math.PI / 2)
  return place(g, new T.Mesh(geo, mat), x - w / 2 + radius, 0, z0)
}

export function screw(g: T.Object3D, x: number, y: number, z: number, r = .09, m = steel) {
  const head = group(g, 'Phillips', x, y, z)
  head.rotation.z = Math.sin(x * 17 + y * 19)
  disc(head, shadow, 0, 0, .005, 1.12 * r, .015, 16)
  disc(head, m, 0, 0, .018, r, .018, 16)
  for (const t of [0, Math.PI / 2]) {
    block(head, shadow, 0, 0, .027, 1.25 * r, .27 * r, .004).rotation.z = t
  }
  return head
}

export function cable(g: T.Group, mat: T.Material, r: number, points: Point[], steps = 52) {
  // A spline through loose bends can sag below the worktop. Apply a
  // continuous floor constraint to the centreline before sweeping the tube.
  class Flex extends T.CatmullRomCurve3 {
    getPoint(t:number, target = new T.Vector3()) {
      const p = super.getPoint(t,target)
      const d = p.y - r
      p.y = r + .5 * (d + Math.sqrt(d*d + .0016))
      return p
    }
  }
  const path = new Flex(points.map(p => new T.Vector3(...p)))
  const mesh = new T.Mesh(new T.TubeGeometry(path, steps, r, 10), mat)
  g.add(mesh)
  // Ground only the low sections of each coil. Higher sections get a soft,
  // wider penumbra and disappear as they rise toward the sockets.
  const xyz: number[] = [], color: number[] = [], indices: number[] = []
  const bands = [-1, -.55, -.22, 0, .22, .55, 1]
  const samples = path.getSpacedPoints(steps)
  for (const [j,p] of samples.entries()) {
    const u = samples[Math.min(j+1,steps)].clone().sub(samples[Math.max(j-1,0)])
    const v = new T.Vector3(-u.z,0,u.x).normalize()
    const lift = p.y - r
    v.multiplyScalar(2.79*r + Math.min(.37, .75*lift))
    for (const [k,scale] of bands.entries()) {
      xyz.push(p.x + v.x*scale,.016,p.z + v.z*scale)
      color.push(.025,.017,.012, .46*(1-Math.abs(scale))**1.46 / (1 + 8*lift))
      const a = j*bands.length+k, b = a-bands.length
      if (k && j) indices.push(a-1,b-1,b,b,a,a-1)
    }
  }
  const strip = new T.BufferGeometry()
  strip.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  strip.setAttribute('color',new T.Float32BufferAttribute(color,4))
  strip.setIndex(indices)
  const penumbra = new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false})
  const shade = new T.Mesh(strip,penumbra)
  shade.raycast = () => {}
  shade.renderOrder = -1
  // The wire assembly shares the parent origin. Keep the shadow outside the
  // rigid-part batch, which combines the jacket and strain-relief geometry.
  g.parent!.add(shade)
  return mesh
}

// Grooved finger grips, on the axis facing the operator.
export function fluted(g: T.Group, mat: T.Material, r: number, h: number, n: number, z: number) {
  const profile = new T.Shape()
  for (let i = 0; i < 2 * n; i++) {
    const a = i * Math.PI / n, rad = r * (i % 2 ? .956 : 1)
    if (!i) profile.moveTo(r, 0)
    else profile.lineTo(Math.cos(a) * rad, Math.sin(a) * rad)
  }
  const geom = new T.ExtrudeGeometry(profile, { depth: h, bevelEnabled: false })
  place(g, new T.Mesh(geom, mat), 0, 0, z)
}

export function apple(c: CanvasRenderingContext2D, x: number, y: number, size: number) {
  c.save()
  c.translate(x, y)
  c.scale(size / 100, size / 100)
  c.beginPath()
  c.moveTo(51, 25)
  c.bezierCurveTo(39, 24, 31, 13, 15, 28)
  c.bezierCurveTo(-1, 45, 11, 80, 25, 94)
  c.bezierCurveTo(35, 106, 44, 93, 52, 94)
  c.bezierCurveTo(63, 94, 71, 105, 81, 91)
  c.quadraticCurveTo(89, 80, 92, 70)
  c.bezierCurveTo(76, 63, 72, 42, 89, 31)
  c.bezierCurveTo(74, 13, 62, 22, 51, 25)
  c.moveTo(51, 21)
  c.bezierCurveTo(50, 9, 62, 0, 71, 0)
  c.bezierCurveTo(71, 11, 62, 22, 51, 21)
  c.clip()
  let top = 0
  for (const [i, col] of ['#62ba43','#ffbc2a','#fa7621','#ee323d','#ac399d','#139edd'].entries()) {
    c.fillStyle = col
    const bottom = 33 + 13.5 * i
    c.fillRect(0, top, 100, bottom - top + 1)
    top = bottom
  }
  c.restore()
}

// Draw the geometric letters as outlines so the cast name strips look the
// same with any installed fonts. Width of "apple" is 4.8 cap heights.
export function wordmark(c: CanvasRenderingContext2D, x: number, y: number, h: number) {
  c.save()
  c.translate(x, y)
  c.scale(h / 100, h / 100)
  const p = new Path2D('M0 0H55C117 0 117 74 55 74H36V49H48C68 49 67 25 51 25H31V100H0Z')
  c.fill(new Path2D('M91 0V74H60V25H44C24 25 25 49 44 49H54V74H37C-13 74 -13 0 40 0Z'))
  c.translate(96, 0)
  c.fill(p)
  c.translate(97, 0)
  c.fill(p)
  c.fillRect(98, -21, 31, 95)
  c.translate(134, 0)
  c.fill(new Path2D('M97 0L64 46H36L52 23H42C24 23 25 52 44 52H96V74H39C-14 74 -14 0 39 0Z'))
  c.restore()
}

export function badge(g: T.Group) {
  const strip = group(g, 'Inlaid Apple II nameplate', 0, 4.196, 1.04)
  strip.rotation.x = -Math.PI / 2 + Math.atan(.215)
  block(strip, finish(0x8e806d), 0, 0, 0, 4.22, 1.13, .078, .036)
  block(strip, bright, 0, 0, .033, 4.16, 1.07, .052, .023)
  label(strip, 0, 0, .062, 4.115, 1.026, c => {
    c.fillStyle = '#685c53'
    c.fillRect(0,0,412,103)
    apple(c, 16, 5, 91)
    c.fillStyle = '#fffdeb'
    wordmark(c, 106, 32, 50)
    c.font = 'bold 63px Georgia, serif'
    c.fillText('][', 355, 48)
    c.font = 'bold 8px Arial'
    c.fillText('TM', 393, 22)
  }, 'brushed', 245)
}

// Below the resolution of the studio shadow map the feet and loose leads
// need a little contact darkening. These masks receive no pointer events.
export function footprint(parent:T.Object3D, x:number, z:number, w:number, d:number, strength:number) {
  const map = artwork(128,128,1,c=>{
    for (let i = 0; i < 22; i++) {
      const pad = 2 + i
      c.fillStyle = 'rgba(34,22,16,.074)'
      c.beginPath()
      c.roundRect(pad,pad,128-2*pad,128-2*pad,18-.48*i)
      c.fill()
    }
  })
  const mat = new T.MeshBasicMaterial({map,transparent:true,opacity:strength,depthWrite:false})
  const shade = place(parent,new T.Mesh(new T.PlaneGeometry(w*1.267,d*1.267),mat),x,.013,z)
  shade.rotation.x = -Math.PI/2
  shade.raycast = () => {}
  shade.renderOrder = -1
}

export function ease(current: number, goal: number, delta: number) {
  return current + T.MathUtils.clamp(goal - current, -delta, delta)
}
