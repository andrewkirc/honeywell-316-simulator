import * as T from 'three'
import { artwork, finish } from '../../src/model-parts'

// The DEC reader and tape transport have the same sculpted rocker caps.
// Extrude a single shallow V with folded ends. The axis runs through the
// base so that the pressed end disappears into the escutcheon.
export function rockerCap() {
  const s = new T.Shape()
  s.moveTo(-.15, -.67)
  s.lineTo(.25, -.67)
  s.lineTo(.25, -.53)
  s.lineTo(.09, -.035)
  s.quadraticCurveTo(.084, 0, .09, .035)
  s.lineTo(.25, .53)
  s.lineTo(.25, .67)
  s.lineTo(-.15, .67)
  s.closePath()
  const geo = new T.ExtrudeGeometry(s, {
    depth: .46, bevelThickness: .022, bevelSize: .021, bevelSegments: 2, curveSegments: 2,
  }).translate(0, 0, -.23).rotateY(-Math.PI / 2)
  // Narrow the finger contact surface at each tip.
  const p = geo.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const t = T.MathUtils.smoothstep(p.getZ(i), .08, .26)
    p.setX(i, p.getX(i) * (1 - .25 * t))
  }
  geo.computeVertexNormals()
  return geo
}

// A small repeatable grain for the textured black covers. Keep the texture
// pitch in inches even where the individual molded panels differ in size.
export function stipple(color: number) {
  let seed = 9317
  const map = artwork(128, 128, 1, c => {
    const pixels = c.createImageData(128, 128)
    for (let i = 0; i < pixels.data.length; i += 4) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const value = 191 + (seed >>> 26)
      pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = value
      pixels.data[i + 3] = 255
    }
    c.putImageData(pixels, 0, 0)
  })
  map.wrapS = map.wrapT = T.RepeatWrapping
  const mat = finish(color, .47)
  mat.map = mat.bumpMap = map
  mat.bumpScale = .002
  return mat
}

export function texturePitch(mesh: T.Mesh, w: number, h: number, d: number) {
  const uv = mesh.geometry.getAttribute('uv')
  const normal = mesh.geometry.getAttribute('normal')
  for (let i = 0; i < uv.count; i++) {
    const x = Math.abs(normal.getX(i)), y = Math.abs(normal.getY(i))
    uv.setXY(i, uv.getX(i) * (x > .8 ? d : w) / 2.8, uv.getY(i) * (y > .8 ? d : h) / 2.8)
  }
  return mesh
}

// The selector cap and reader latch have circular tool marks.
export function turnedFace() {
  const map = artwork(128, 128, 1, c => {
    const grain = c.createConicGradient(.3, 64, 64)
    for (let i = 0; i < 4; i++) {
      grain.addColorStop(i / 4, '#ada9a1')
      grain.addColorStop((i + .63) / 4, '#d4d0c9')
      grain.addColorStop((i + .72) / 4, '#fffef8')
    }
    grain.addColorStop(1, '#ada9a1')
    c.fillStyle = grain
    c.fillRect(0, 0, 128, 128)
    c.strokeStyle = '#514e4927'
    c.lineWidth = .7
    for (let r = 1; r < 64; r += 2.2) {
      c.beginPath()
      c.arc(64, 64, r, 0, 2 * Math.PI)
      c.stroke()
    }
  })
  const face = finish(0xffffff, .32, .35)
  face.map = map
  return face
}
