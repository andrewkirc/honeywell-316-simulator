import * as T from 'three'
import type { MicroState } from '../../src/micro'
import { artwork, place } from '../../src/model-parts'
import { chickenHead, lettering, part } from './model-parts'
import { screenCode, sign } from '../../src/petscii'
import { fronts } from './keys'
import { capitals } from './video'

const pitch = 19.05
const left = -186
const first = -25
type Key = { x: number; z: number; w: number; top: string; id: string; front: string; fn: boolean }
function layout() {
  const keys: Key[] = []
  let row = 0, start = 0
  const add = (top: string, id: number | string = top.charCodeAt(top.length - 1), span = 1, front = '') => {
    const fn = top.startsWith('f ')
    keys.push({ x: fn ? 159 : left + pitch * (start + span / 2), z: first + pitch * row, w: span * pitch - .95,
      top, id: typeof id === 'number' ? 'key-' + id : id, front, fn })
    start += span
  }
  add('←', 28)
  const colors = ['BLK', 'WHT', 'RED', 'CYN', 'PUR', 'GRN', 'BLU', 'YEL', 'RVS|ON', 'RVS|OFF']
  Array.from('1234567890').forEach((n, i) => add(i === 9 ? '0' : '!"#$%&\'()'[i] + '|' + n, 48 + Number(n), 1, colors[i]))
  add('+')
  add('−', 45)
  add('£', 92)
  add('CLR|HOME', 12)
  add('INST|DEL', 8)
  row++
  start = 0
  add('C T R L', 'ctrl', 1.5)
  for (const k of 'QWERTYUIOP@*') add(k)
  add('↑', 94, 1, 'π')
  add('RESTORE', 27, 1.5)
  row++
  start = 0
  add('RUN|STOP', 3)
  add('SHIFT|LOCK', 'shift')
  for (const k of 'ASDFGHJKL') add(k)
  add('[|:')
  add(']|;')
  add('=')
  add('RETURN', 13, 1.75)
  row++
  start = 0
  add('C=', 18)
  add('S H I F T', 'shift', 1.5)
  for (const k of 'ZXCVBNM') add(k)
  add('<|,')
  add('>|.')
  add('?|/')
  add('S H I F T', 'shift', 1.25)
  add('↑|CRSR|↓', 31)
  add('←|CRSR|→', 29)
  row++
  start = 2.5
  add('', 32, 9)
  for (row = 0; row < 4; row++) add('f   ' + (2 * row + 1), 133 + row, 1.5, 'f   ' + (2 * row + 2))
  return keys
}

// Card suits and circles read better as printed signs. Every other front
// picture is the eight-dot screen character that the key types.
const suits = '♠♥♣♦●○'

const cell = 240
function legend(c: CanvasRenderingContext2D, key: Key, i: number) {
  c.save()
  c.translate(cell * (i % 8), cell * Math.floor(i / 8))
  c.fillStyle = key.fn ? '#968677' : '#483b32'
  c.fillRect(0, 0, cell, cell)
  c.fillStyle = c.strokeStyle = '#fff7e1'
  const top = key.top.split('|')
  const scale = 18.1 / key.w
  if (key.top === 'C=') chickenHead(c, 120, 72, 54)
  else if (top.length === 1 && key.top) {
    const single = key.top.length === 1
    const wide = '+−←↑'.includes(key.top)
    const letterWidth = key.top === 'I' ? 22 : key.top === 'W' || key.top === 'M' ? 79 : 66
    lettering(c, key.top, 120, 74, single ? (wide ? 87 : letterWidth) : key.fn ? 95 : 160, single ? 64 : key.fn ? 53 : 42)
    if (key.top === '0') {
      c.lineWidth = 5
      c.beginPath()
      c.moveTo(94, 96)
      c.lineTo(146, 52)
      c.stroke()
    }
  } else if (top.length > 1) {
    top.forEach((s, j) => {
      const pair = s.length === 1
      lettering(c, s, 120, (top.length === 3 ? 33 + 37 * j : 45 + 53 * j),
        pair ? ('←→'.includes(s) ? 76 : 41) : 141, pair ? 53 : 38)
    })
  }
  if (key.front) {
    const lines = key.front.split('|')
    lines.forEach((s, j) => lettering(c, s, 120, lines.length === 1 ? 168 : 155 + 25 * j,
      (s === 'π' ? 55 : 110) * scale, lines.length === 1 ? 41 : 28))
  } else if (key.id.startsWith('key-') && fronts(Number(key.id.slice(4)))) {
    fronts(Number(key.id.slice(4)))!.forEach((code, j) => {
      const x = 87 + j * 66, s = sign(code)
      c.lineWidth = 4.5
      c.strokeRect(x - 24, 148, 48, 40)
      if (suits.includes(s)) {
        c.font = 'bold 37px "Segoe UI Symbol", sans-serif'
        c.fillText(s, x, 169, 45)
      } else for (let dot = 0; dot < 64; dot++)
        if (capitals[screenCode(code) * 8 + (dot >> 3)] & (128 >> (dot & 7)))
          c.fillRect(x - 22 + (dot & 7) * 5.5, 150 + (dot >> 3) * 4.5, 5.6, 4.6)
    })
  }
  c.restore()
}

// The finger dish and skirt share a filleted rim. The two printed surfaces
// unfold into one atlas tile so a moving key costs one draw call.
function keyShape(key: Key, index: number) {
  const p: number[] = [], tex: number[] = [], indices: number[] = [], tones: number[] = []
  const nx = 12, nz = 12
  const half = key.w / 2, space = key.id === 'key-32'
  function point(x: number, y: number, z: number, u: number, v: number) {
    p.push(x, y, z)
    tex.push((index % 8 + u / cell) / 8, 1 - (Math.floor(index / 8) + v / cell) / 9)
    const tone = .42 + .58 * T.MathUtils.smoothstep(y, -1, 9)
    tones.push(tone, tone, tone)
  }
  function dish(z: number, x: number) {
    return (space ? -1.55 : .92) * z * z + (space ? 0 : .26 * x * x)
  }
  function rounded(x: number, z: number, w: number, d: number, r: number) {
    const u = x * w, v = z * d
    const dx = Math.max(0, Math.abs(u) - w + r)
    const dz = Math.max(0, Math.abs(v) - d + r)
    const k = 1 - r / Math.max(r, Math.hypot(dx, dz))
    return [u - k * dx * Math.sign(x), v - k * dz * Math.sign(z)]
  }
  const edge: number[] = []
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = i / nx * 2 - 1, z = j / nz * 2 - 1
    const [u, v] = rounded(x, z, half - 2.65, 6, 2.6)
    point(u, (space ? 13 : 12) + dish(z, x), v, 120 + x * 103, 68 + z * 61)
    const k = j * (nx + 1) + i
    if (i < nx && j < nz) indices.push(k, k + nx + 1, k + 1, k + 1, k + nx + 1, k + nx + 2)
  }
  const stride = nx + 1
  for (let i = 0; i < nx; i++) edge.push(i)
  for (let j = 0; j < nz; j++) edge.push(j * stride + nx)
  for (let i = nx; i > 0; i--) edge.push(nz * stride + i)
  for (let j = nz; j > 0; j--) edge.push(j * stride)
  let previous = edge
  for (const [y, inset, round, relief, v] of [
    [11.78, 2.05, 2.6, .97, 135], [11.22, 1.71, 2.45, .85, 140],
    [9.25, 1.32, 2.25, .49, 157], [4.3, .46, 1.55, .12, 208],
    [.25, 0, .94, 0, 230], [-2, .14, .85, 0, 233],
  ]) {
    const next: number[] = []
    for (const k of edge) {
      const x = (k % stride) / nx * 2 - 1, z = Math.floor(k / stride) / nz * 2 - 1
      const [a, b] = rounded(x, z, half - inset, 9.05 - inset * 1.14, round)
      next.push(p.length / 3)
      point(a, y + relief * (dish(z, x) + (space ? 1 : 0)), b, 120 + 103 * x, z > 0 ? v : 7)
    }
    for (let j = 0; j < edge.length; j++) {
      const k = (j + 1) % edge.length
      indices.push(previous[j], previous[k], next[j], next[j], previous[k], next[k])
    }
    previous = next
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(tex, 2))
  g.setAttribute('color', new T.Float32BufferAttribute(tones, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

export function keyboard(parent: T.Object3D) {
  const base = part(parent, '66-key keyboard assembly')
  const keys = layout()
  const map = artwork(8 * cell, 9 * cell, 1, c => keys.forEach((k, i) => legend(c, k, i)))
  const mat = new T.MeshStandardMaterial({ map, roughness: .43, vertexColors: true })
  const caps = keys.map((key, i) => {
    const m = place(base, new T.Mesh(keyShape(key, i), mat), key.x, 0, key.z)
    m.name = key.top.replaceAll('|', ' ') || 'Space'
    m.userData.action = key.id
    return m
  })
  return (s: MicroState, dt: number, instant: boolean) => {
    let moving = false
    for (const key of caps) {
      const id = key.userData.action
      const pressed = id === s.pressed || (id === 'key-31' && s.pressed === 'key-30')
      const end = pressed ? -3.7 : 0
      const diff = end - key.position.y
      if (instant || Math.abs(diff) <= dt * 74) key.position.y = end
      else {
        key.position.y += Math.sign(diff) * dt * 74
        moving = true
      }
    }
    return moving
  }
}
