import * as T from 'three'
import type { MicroState } from '../../src/micro'
import { artwork, batch, block, disc, finish, place, target } from '../../src/model-parts'
import { black, cord, foot, halfPi, ink, lead, nameplate, part, resin, shell, steel, umber } from './model-parts'

const porcelain = resin(0xdfd5bd, .5)

function pill(parent: T.Object3D, mat: T.Material, w: number, d: number, h: number) {
  const r = d / 2 - .94, a = w / 2 - d / 2
  const s = new T.Shape()
  s.absarc(a, 0, r, -halfPi, halfPi, false)
  s.absarc(-a, 0, r, halfPi, -halfPi, false)
  s.closePath()
  const geo = new T.ExtrudeGeometry(s, { depth: h, bevelSize: .94, bevelThickness: .95, bevelSegments: 4 })
  const piece = new T.Mesh(geo.rotateX(-halfPi), mat)
  parent.add(piece)
  return piece
}

export function controller(root: T.Group) {
  const joy = part(root, 'VIC-1311 • single-button joystick', 275, 0, 204)
  joy.rotation.y = -.34
  const g = part(joy, 'Cream and brown mouldings')
  for (const x of [-31, 31]) for (const z of [-39, 39]) foot(g, x, z, 5, 3)
  block(g, umber, 0, 10.2, 0, 82.5, 16.5, 98, 4)
  block(g, black, 0, 17.29, 0, 82.6, 1.3, 97.7, .62)
  block(g, porcelain, 0, 23.9, 0, 83, 12.95, 98.5, 3.7)
  const pivot = part(g, 'Concentric bellows', 0, 30.2, 12)
  pivot.rotation.x = -halfPi
  disc(pivot, porcelain, 0, 0, 0, 33, 1.4, 64)
  disc(pivot, black, 0, 0, 1, 27.2, 2.45, 64)
  const bellows = [ [27, 1], [26.5, 2.4], [25, 2.9], [24, 2.3], [23, 2.1],
    [22.4, 3.5], [20.5, 5], [19, 5.2], [17, 4.1], [16.2, 4.6],
    [15, 6.75], [13.8, 7], [11, 6.6], [8.4, 5.5] ]
  const boot = new T.LatheGeometry(bellows.map(pt => new T.Vector2(...pt)), 48)
  place(pivot, new T.Mesh(boot, cord), 0, 0, 0).rotation.x = halfPi
  const grip = part(joy, 'Triangular handgrip', 0, 34, 12)
  const outline = new T.Shape()
  outline.moveTo(-8, 8)
  outline.quadraticCurveTo(-15, 7, -10, -.6)
  outline.lineTo(-4, -9)
  outline.quadraticCurveTo(0, -13.3, 4, -9)
  outline.lineTo(10, -.6)
  outline.quadraticCurveTo(15, 7, 8, 8)
  outline.closePath()
  const handle = new T.ExtrudeGeometry(outline, { depth: 78, bevelThickness: 2.7, bevelSize: 2, bevelSegments: 5 })
  const p = handle.attributes.position
  for (let i = 0; i < p.count; i++) {
    const k = .73 + .27 * (p.getZ(i) / 80) ** 2
    p.setXY(i, k * p.getX(i), k * p.getY(i))
  }
  handle.computeVertexNormals()
  place(grip, new T.Mesh(handle.rotateX(-halfPi), resin(0x282426, .31)), 0, 0, 0)
  const names = ['up', 'right', 'down', 'left']
  for (let i = 0; i < 4; i++) {
    const mark = part(pivot, 'Direction')
    mark.rotation.z = -i * halfPi
    const triangle = new T.Shape()
    triangle.moveTo(-2.3, 28.2)
    triangle.lineTo(0, 31.95)
    triangle.lineTo(2.3, 28.2)
    triangle.closePath()
    place(mark, new T.Mesh(new T.ExtrudeGeometry(triangle, { bevelEnabled: false, depth: .56 }), steel), 0, 0, .85)
    disc(mark, steel, 21.1, 21.1, .9, 1.2, .77, 12)
    const name = 'joy-' + names[i]
    const sector = part(joy, name, 0, 34, 12)
    sector.rotation.y = -i * halfPi
    target(sector, name, 0, .7, -25, 34, 7, 17)
    const direction = part(grip, name)
    direction.rotation.y = -i * halfPi
    target(direction, name, 0, 44, -7, 15, 76, 13)
  }
  ink(g, 0, 30.57, -23, 46, 6.6, c => {
    c.fillStyle = '#776b5a'
    nameplate(c, .25, 3.62, 45, 5.42)
    c.fillStyle = '#ddd6bf'
    nameplate(c, .46, 3.28, 45, 5.42)
  }, 12).rotation.x = -halfPi
  pill(g, umber, 32.6, 13.9, 1).position.set(0, 29.33, -36.5)
  const red = pill(joy, resin(0xd82916, .25), 30, 11.8, 4.5)
  red.position.set(0, 30, -36.5)
  red.userData.action = 'fire'
  target(joy, 'fire', 0, 33, -36.5, 37, 7, 16)
  for (let j = 0; j < 5; j++) disc(g, cord, 0, 17, -49 - j * 2, 4.6 - j * .28, 1.8)
  batch(g)
  return (s: MicroState, dt: number, instant: boolean) => {
    const bits = s.joystick
    const x = ((bits & 8 ? 1 : 0) - (bits & 4 ? 1 : 0))
    const z = ((bits & 2 ? 1 : 0) - (bits & 1 ? 1 : 0))
    const angle = x && z ? .159 : .225
    const fire = bits & 16 || s.pressed === 'fire' ? 27.3 : 30
    const t = instant ? 1 : 1 - Math.exp(-32 * dt)
    const move = (a: number, b: number) => Math.abs(a - b) < .001 ? b : a + t * (b - a)
    grip.rotation.z = move(grip.rotation.z, -x * angle)
    grip.rotation.x = move(grip.rotation.x, z * angle)
    red.position.y = move(red.position.y, fire)
    return red.position.y !== fire || grip.rotation.z !== -x * angle || grip.rotation.x !== z * angle
  }
}

function mains(root: T.Group, x: number, z: number, angle: number) {
  const plug = part(root, 'Moulded mains plug', x, 9, z)
  plug.rotation.y = angle
  block(plug, cord, 0, 0, 0, 25, 18, 27, 4)
  for (const sign of [-1, 1]) block(plug, finish(0xcab387, .37, .61), 6.35 * sign, 0, 21.3, 1.65, 6.2, 16)
  for (let i = 0; i < 4; i++) disc(plug, cord, 0, 0, -14 - i * 2, 6 - i * .48, 1.8)
  batch(plug)
}

export function wiring(root: T.Group) {
  const g = part(root, 'External power and umbilicals')
  // Keep clear of the drive's left wall. The video cable splits into
  // three RCA tails at the back of the monitor, before the input selector.
  lead(g, '8-pin video DIN', [[-91.5,24,-9],[-91.5,24,-18],[-74,19,-36],[2,6,-35],[82,5,-41],
    [108,4.6,-76],[105,4.8,-250],[106,6,-364],[95,26,-438],[64,104,-475],[58,139,-465]], 3.2)
  for (const [x, y] of [[36,253],[53.5,219],[18.5,219]]) {
    lead(g, 'RCA lead', [[x,y,-472],[x,y,-484],[x + 3,y - 16,-504],[x + 11,167,-491],[58,139,-465]], 1.79)
  }
  lead(g, 'Serial bus', [[-125.5,24,-9],[-125.5,23,-18],[-105,15,-47],[-20,5,-50],[75,4,-54],[94,4,-78],
    [97,4,-209],[97,4,-359],[116,8,-404],[165,43,-436],[202,70,-432],[207,72,-409]], 2.68)
  lead(g, 'Control port 2', [[149,20,122],[178,15,122],[223,5,99],[276,3.5,74],[317,3,88],
    [322,4,114],[301,14,137],[293.6,17,151.5]], 2.35)
  const power = part(g, 'C64 external power supply', 243, 0, -522)
  const profile = new T.Shape()
  profile.moveTo(-56, 4)
  profile.lineTo(-56, 42)
  profile.lineTo(-24, 62)
  profile.lineTo(56, 62)
  profile.lineTo(56, 4)
  profile.closePath()
  shell(power, umber, profile, 85, 2)
  for (let i = 0; i < 14; i++) block(power, black, 0, 64, -48 + i * 4.65, 80, .54, 2.12)
  block(power, cord, 0, 3, 0, 80, 6, 109, 2.6)
  batch(power)
  lead(g, '5 V DC / 9 V AC', [[150,21.2,63],[172,17,61],[187,9,46],[178,4,28],[151,3.2,19],
    [129,3,-5],[125,3,-120],[133,3,-324],[155,4,-391],[236,11,-440],[243,24,-467]], 2.58)
  lead(g, 'Monitor mains lead', [[-216,52,-454],[-213,47,-475],[-193,16,-495],[-141,4.5,-502],
    [-90,3.7,-546],[-117,3.7,-582],[-193,5,-569],[-224,9,-546]], 3)
  mains(g, -238, -532, -.785)
  lead(g, '1541 mains lead', [[263,30,-412],[263,29,-426],[289,9,-453],[312,3.8,-503],[298,3.6,-571],
    [323,3.6,-592],[354,3.6,-570],[347,6,-516],[335,9,-494]], 2.92)
  mains(g, 326, -476, -.46)
  lead(g, 'Transformer mains lead', [[243,23,-578],[241,19,-602],[205,5,-620],
    [147,3.7,-587],[118,3.7,-543],[95,7,-534],[68,9,-540]], 2.8)
  mains(g, 49, -546, -1.88)
  contact(root, g)
}

// The host supplies a broad shadow for the entire exhibit. Add contact
// beneath the separate feet and the stretches of cable resting on the desk.
function contact(root: T.Group, wires: T.Group) {
  const map = artwork(658, 888, 1.5, c => {
    c.translate(299, 623)
    function shade(x: number, z: number, width: number, depth: number, turn = 0) {
      c.save()
      c.translate(x, z)
      c.rotate(-turn)
      for (const [blur, alpha, inset] of [[11, .24, 1], [4.8, .43, 4], [2.2, .33, 7]]) {
        c.filter = 'blur(' + blur + 'px)'
        c.fillStyle = 'rgba(43,26,12,' + alpha + ')'
        c.beginPath()
        c.roundRect(-width / 2 + inset, -depth / 2 + inset, width - 2 * inset, depth - 2 * inset, 7)
        c.fill()
      }
      c.restore()
    }
    shade(-97, 142, 403, 207)
    shade(-97, -213, 370, 298)
    shade(242, -183, 198, 366)
    shade(243, -522, 85, 116)
    shade(275, 204, 83, 98, -.34)
    c.filter = 'blur(2px)'
    c.lineCap = 'round'
    for (const o of wires.children) {
      if (!(o instanceof T.Mesh) || !(o.geometry instanceof T.TubeGeometry)) continue
      const { path, radius } = o.geometry.parameters
      c.lineWidth = radius * 2
      c.strokeStyle = '#2c1f1444'
      c.beginPath()
      for (const v of path.getSpacedPoints(80)) {
        if (v.y > 8) c.moveTo(v.x, v.z)
        else c.lineTo(v.x, v.z)
      }
      c.stroke()
    }
  })
  const shadow = new T.Mesh(new T.PlaneGeometry(658, 888), new T.MeshBasicMaterial({
    map, transparent: true, depthWrite: false,
  }))
  shadow.name = 'Glow under equipment'
  shadow.raycast = () => {}
  shadow.rotation.x = -halfPi
  place(root, shadow, 30, .34, -179)
}
