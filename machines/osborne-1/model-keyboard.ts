import * as T from 'three'
import { printedSurface } from '../../src/finishes'
import { artwork, batch, block, disc, target } from '../../src/model-parts'
import { black, dark, group, metal, rubber, well } from './model-fittings'

type Key = { action: string, cap: string, x: number, y: number, width: number, alternate: string }
const pitch = .75
// The ribbon runs straight back from a slot in the keyboard to the socket.
const jack = -1.023, inlet = 3.875, span = 1.082
const keys: Key[] = []

function row(n: number, x: number) {
  const y = 1.413 - n * pitch
  function add(code: string | number, cap: string, span = 1, alternate = '') {
    const action = typeof code === 'number' ? 'key-' + code : code
    keys.push({ action, cap, x: x + span * pitch / 2, y, width: span * pitch - .044, alternate })
    x += span * pitch
  }
  function type(chars: string, shifted = '') {
    for (const [i, ch] of [...chars].entries()) {
      const shiftedChar = shifted[i]
      const legend = ch === 'G' ? 'BELL\nG' : (shiftedChar ? shiftedChar + '\n' : '') + (ch === '0' ? 'Ø' : ch)
      add(ch.charCodeAt(0), legend, 1, shiftedChar ? 'key-' + shiftedChar.charCodeAt(0) : '')
    }
  }
  return { add, type }
}

// Oak layout. Arrows wrap around Return. Enter on the adding pad is a
// second contact for CR, and the left arrow is also the backspace contact.
const top = row(0, -7.352)
top.add(27, 'ESC')
top.type('1234567890-=[', '!@#$%^&*()_+]')
top.add(30, '↑')
const q = row(1, -7.352)
q.add(9, 'TAB', 1.5)
q.type('QWERTYUIOP')
q.type("\\'", '|"')
q.add(28, '←', 1, 'key-8')
q.add(29, '→')
const home = row(2, -7.54)
home.add('ctrl', 'CTRL')
home.add('alpha', 'ALPHA\nLOCK')
home.type('ASDFGHJKL')
home.type(';', ':')
home.add(13, 'RETURN', 2)
home.add(31, '↓')
const low = row(3, -6.79)
low.add('shift', 'SHIFT', 1.5)
low.type('ZXCVBNM')
low.type(',./', '<>?')
low.add('shift', 'SHIFT', 1.5)
row(4, -4.916).add(32, '', 8)
for (const [n, digits] of ['789', '456', '123', '0.'].entries()) {
  const pad = row(n, 5.165)
  pad.type(digits)
  if (n === 3) pad.add(13, 'ENTER')
}

const tile = 160, cols = 9, rows = 8
function keytops() {
  const map = artwork(cols * tile, rows * tile, 1, c => {
    c.fillStyle = '#9a9079'
    c.fillRect(0, 0, cols * tile, rows * tile)
    keys.forEach(({ cap, width }, i) => {
      const x = (i % cols + .5) * tile, y = (Math.floor(i / cols) + .5) * tile
      c.save()
      c.translate(x, y)
      c.scale(.709 / width, 1)
      c.fillStyle = '#fffced'
      const direction = '↑→↓←'.indexOf(cap)
      if (cap && direction >= 0) {
        c.rotate(direction * Math.PI / 2)
        c.fill(new Path2D('M0 -39L29 -3H12V35H-12V-3H-29Z'))
      } else {
        const lines = cap.split('\n')
        lines.forEach((line, j) => {
          const multi = lines.length > 1
          const size = line.length > 1 ? (multi ? 23 : 25) : multi ? 44 : 61
          c.font = '600 ' + size + 'px Arial, sans-serif'
          const v = multi ? (j - .5) * (line.length > 1 ? 34 : 44) + 2 : 3
          c.fillText(line, 0, v, (width - .302) * 206)
        })
      }
      c.restore()
    })
  })
  const mat = new T.MeshStandardMaterial({ map, roughness: .425, emissive: 0xffffff,
    emissiveMap: map, emissiveIntensity: .067 })
  printedSurface(mat, 'resin', 6.75, 6)
  return mat
}

export function keyboard(deck: T.Group) {
  const base = group(deck)
  const vertices: number[] = [], uv: number[] = [], faces: number[] = []
  const stride = 20
  const ranges = keys.map(({ x, y, width, action, alternate }, i) => {
    const start = vertices.length / 3
    const wide = action === 'key-32'
    const w = width / 2, h = .351
    block(base, well, x, y, -.057, width + .039, .746, .035)
    target(deck, action, x, y, .201, width + .027, .739, .567)
    function loop(inset: number, z: number, radius: number, scale = 1) {
      const prev = vertices.length / 3
      const a = (w - inset) * scale, b = (h - inset) * scale
      for (let j = 0; j < stride; j++) {
        const k = Math.floor(j / 5), angle = (k + (j % 5) / 4) * Math.PI / 2
        const u = (k === 1 || k === 2 ? radius - a : a - radius) + radius * Math.cos(angle)
        const v = (k > 1 ? radius - b : b - radius) + radius * Math.sin(angle)
        vertices.push(x + u, y + v, z - .033 * v)
        uv.push(((i % cols) + .5 + .481 * u / w) / cols,
          1 - (Math.floor(i / cols) + .5 - .481 * v / h) / rows)
        if (prev === start) continue
        const cur = prev + j, next = prev + (j + 1) % stride
        faces.push(cur - stride, next - stride, cur, cur, next - stride, next)
      }
    }
    // Full-travel skirts, a rolled shoulder, then four nested contours form
    // the key dish. Reverse the curvature of the thumb-operated space bar.
    loop(0, -.073, .044)
    loop(.003, .045, .047)
    loop(.079, .354, .061)
    loop(.099, .398, .057)
    loop(.116, .407, .051)
    loop(.123, .402, .048)
    loop(.123, wide ? .426 : .382, .03, .68)
    loop(.123, wide ? .431 : .371, .012, .32)
    const end = vertices.length / 3
    for (let j = end - stride + 2; j < end; j++) faces.push(end - stride, j - 1, j)
    return { start, end, action, alternate, depth: 0 }
  })
  const geo = new T.BufferGeometry()
  const xyz = new T.Float32BufferAttribute(vertices, 3)
  xyz.setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position', xyz)
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(faces)
  geo.computeVertexNormals()
  const caps = new T.Mesh(geo, keytops())
  caps.name = '69 sculpted keys with separate numeric keypad'
  deck.add(caps)
  for (const s of [-1, 1]) for (const y of [-1.907, 1.736]) {
    disc(base, dark, s * 8.298, y, -.057, .081, .022, 16)
    disc(base, black, s * 8.298, y, -.045, .068, .019, 16)
  }
  block(base, dark, jack, inlet, -.138, span + .19, .297, .332, .039)
  block(base, rubber, jack, inlet, .028, span + .067, .167, .054, .018)
  block(base, well, jack, inlet, .056, span + .016, .076, .016)
  batch(base)
  return (pressed: string | undefined, dt: number, instant: boolean) => {
    let moving = false
    for (const key of ranges) {
      const down = pressed === key.action || (key.alternate && pressed === key.alternate)
      const goal = down ? .149 : 0
      const travel = instant ? goal : T.MathUtils.clamp(goal, key.depth - dt * 2.55, key.depth + dt * 4.74)
      if (travel !== key.depth) {
        key.depth = travel
        for (let j = key.start; j < key.end; j++) xyz.setZ(j, vertices[j * 3 + 2] - travel)
        xyz.needsUpdate = true
      }
      moving ||= travel !== goal
    }
    return moving
  }
}

// Early tan model, black fabric over a flat ribbon. The woven pattern is
// local to the cable, so it follows the material when the cover is packed.
function braid() {
  const map = artwork(128, 128, 2, c => {
    c.fillStyle = '#121215'
    c.fillRect(0, 0, 128, 128)
    c.lineCap = 'round'
    for (let i = 0; i < 16; i++) for (let j = -1; j < 17; j++) {
      const x = 4 + i * 8, y = j * 8 + (i % 2) * 4, slant = j % 2 ? -1 : 1
      for (const [w, color] of [[6.6, '#252527'], [4.9, '#39393d'], [1.6, '#525256']] as const) {
        c.strokeStyle = color
        c.lineWidth = w
        c.beginPath()
        c.moveTo(x - 1.7 * slant, y - 2.8)
        c.lineTo(x + 1.7 * slant, y + 2.8)
        c.stroke()
      }
    }
  })
  map.wrapT = T.RepeatWrapping
  return new T.MeshStandardMaterial({ map, roughness: .64 })
}

export function cable(body: T.Group) {
  const plug = group(body, jack, 1.531, .23, 'Keyboard ribbon clamp')
  block(plug, black, 0, .036, .065, 1.23, .229, .18, .024)
  block(plug, metal, 0, .177, .072, 1.044, .066, .104, .014)
  block(plug, rubber, 0, .369, .087, span + .055, .335, .119, .027)
  block(plug, dark, 0, .507, .087, span + .068, .066, .125, .015)
  batch(plug)

  // Two broad faces plus two narrow selvages, with independent normals.
  const steps = 84, stride = 8
  const geo = new T.BufferGeometry()
  const xyz = new T.BufferAttribute(new Float32Array((steps + 1) * stride * 3), 3)
  geo.setAttribute('position', xyz.setUsage(T.DynamicDrawUsage))
  const uv = new T.BufferAttribute(new Float32Array((steps + 1) * stride * 2), 2)
  geo.setAttribute('uv', uv)
  const ix: number[] = []
  for (let i = 0; i < steps; i++) for (let j = 0; j < stride; j += 2) {
    const k = i * stride + j
    ix.push(k, k + 1, k + stride, k + 1, k + 1 + stride, k + stride)
  }
  geo.setIndex(ix)
  const ribbon = new T.Mesh(geo, braid())
  ribbon.name = 'Woven flat keyboard ribbon'
  body.add(ribbon)

  const a = new T.Vector3(jack, 2.046, .317), d = new T.Vector3()
  const points = Array.from({ length: steps + 1 }, () => new T.Vector3())
  const rise = new T.CubicBezierCurve3(a)
  const fall = new T.CubicBezierCurve3()
  const end = new T.CubicBezierCurve3()
  const edge = [[-1,1],[1,1],[1,-1],[-1,-1]]
  const tangent = new T.Vector3()
  return (deck: T.Group, fold: number) => {
    deck.updateMatrix()
    d.set(jack, inlet, .041).applyMatrix4(deck.matrix)
    const far = d.z - .47 * fold
    const mid = (far + a.z) / 2
    // Inside the closed case the two sides lie nearly flat in the gap
    // between fascia and keycaps. The final bend turns into the slot.
    const outer = Math.min(1.59, (far - a.z) * .5)
    const knee = d.y + .83
    end.v0.set(jack, knee, far)
    end.v1.set(jack, knee - .44, far)
    end.v2.set(0, 0, 1).transformDirection(deck.matrix).multiplyScalar(.36).add(d)
    end.v3.copy(d)
    function sample(peak: number) {
      rise.v1.set(jack, peak - outer, a.z)
      rise.v2.set(jack, peak, a.z)
      rise.v3.set(jack, peak, mid)
      fall.v0.copy(rise.v3)
      fall.v1.set(jack, peak, far)
      fall.v2.set(jack, peak - outer, far)
      fall.v3.copy(end.v0)
      let length = 0
      for (let i = 0; i <= steps; i++) {
        if (i < 32) rise.getPoint(i / 32, points[i])
        else if (i < 64) fall.getPoint((i - 32) / 32, points[i])
        else end.getPoint((i - 64) / 20, points[i])
        if (i) length += points[i - 1].distanceTo(points[i])
      }
      return length
    }
    // Solve for the crest height instead of stretching the woven sleeve.
    let lo = Math.max(a.y, knee) + .04, hi = 6
    for (let k = 0; k < 12; k++) {
      const h = (lo + hi) / 2
      if (sample(h) < 6.02) lo = h
      else hi = h
    }
    let length = 0
    for (let i = 0; i <= steps; i++) {
      const p = points[i]
      if (i) length += p.distanceTo(points[i - 1])
      tangent.subVectors(points[Math.min(steps, i + 1)], points[Math.max(0, i - 1)]).normalize()
      for (let j = 0; j < stride; j++) {
        const [side, face] = edge[((j + 1) >> 1) % 4]
        const index = i * stride + j
        xyz.setXYZ(index, jack + side * span / 2, p.y - tangent.z * .019 * face, p.z + tangent.y * .019 * face)
        uv.setXY(index, (side + 1) / 2, length / span)
      }
    }
    xyz.needsUpdate = uv.needsUpdate = true
    geo.computeVertexNormals()
    geo.computeBoundingSphere()
    geo.computeBoundingBox()
  }
}
