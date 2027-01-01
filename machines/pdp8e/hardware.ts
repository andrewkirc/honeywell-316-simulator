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
