import * as T from 'three'
import { artwork, batch, block, target } from '../../src/model-parts'
import type { MicroState } from '../../src/micro'
import { base, black, part, recess, rect, text, type Pen } from './model-parts'
import { glyph } from './video'

const dx = 15, dy = 17.4
const controls: Record<string, string> = {
  SHIFT: 'shift', SPACE: 'key-32', RETURN: 'key-13', 'RUN STOP': 'key-3', 'OFF RVS': 'key-18',
  'CLR HOME': 'key-19', '↑ CRSR ↓': 'key-31', '← CRSR →': 'key-29', 'INST DEL': 'key-8',
  '↑': 'key-94', '←': 'key-95',
}
const cream = '#f9efda', sky = '#adcee5', dark = '#131827'
const red = '#c43838', blue = '#1283b9'
const suit: Record<string, string> = { A: '♠', S: '♥', Z: '♦', X: '♣', Q: '●', W: '○', '↑': 'π' }

// Upper imprints occupy the same eight-dot grid as their shifted screen
// graphics. The original labels outline the cell on the line-drawing keys.
function legend(c: Pen, label: string, w: number, h: number, keyColor: string) {
  rect(c, 0, 0, w, h, 0, '#e9dabd')
  rect(c, .75, .75, w - 1.5, h - 1.5, 1.55, '#fff9e7')
  rect(c, 1.33, 1.33, w - 2.66, h - 2.66, 1.16, keyColor)
  const x = w * .5, y = h * .5
  if (label === 'RETURN') {
    Array.from(label).forEach((letter, i) => text(c, letter, x, 5.3 + i * 4.62, 4, 3.9, '#fff'))
  } else if (label === 'SHIFT' || label === 'SPACE') {
    text(c, label === 'SPACE' ? 'S P A C E' : label, x, y + .3, 3.8, label === 'SPACE' ? 17 : 9.4, '#fff')
  } else if (label.length > 1) {
    const lines = label.split(' ')
    if (lines.length === 3) {
      text(c, lines[0], x, 4, 4.1, 3.7, '#fff')
      text(c, 'CRSR', x, y + .1, 3.35, 9.9, '#fff')
      text(c, lines[2], x, h - 4.3, 4.1, 3.7, '#fff')
    } else lines.forEach((line, j) => text(c, line, x, y - 2.75 + j * 5.7, 3.75, 9.5, '#fff'))
  } else {
    const ch = label.charCodeAt(0)
    text(c, label, x, h - 5, 6.2, "I!';:,.".includes(label) ? 2.1 : '()[]<>↑'.includes(label) ? 3.6 : 5.45, dark, '900')
    if (suit[label]) {
      text(c, suit[label], x, 5.4, 5.5, 4.35, dark)
    } else {
      const code = label === '←' ? 95 : ch < 64 ? ch + 64 : ch
      const d = 4.4, p = d / 8
      c.strokeStyle = dark
      c.lineWidth = .18
      c.strokeRect(x - d / 2, 3.05, d, d)
      c.fillStyle = dark
      glyph(code, false).forEach((byte, i) => {
        for (let j = 0; j < 8; j++)
          if (byte & (128 >> j)) c.fillRect(x + (j - 4) * p, 3.05 + i * p, p + .04, p + .04)
      })
    }
  }
}

export function keyboard(deck: T.Group) {
  const g = part(deck, 'Chiclet keyboard and separate numeric keypad')
  const beds = part(g, 'Recessed key frames')
  const points: number[] = [], uv: number[] = [], indices: number[] = []
  const keys: { action: string; first: number; end: number; down: number }[] = []
  // One dynamic surface, with a 17 × 5 atlas. A double-width or double-height
  // key consumes the adjacent cell, including its travel clearance.
  const tileW = 16, tileH = 18.4
  const atlasW = 17 * tileW, atlasH = 5 * tileH
  const map = artwork(atlasW, atlasH, 7, c => {
    const key = (col: number, row: number, label: string, color: string, wide = 1, tall = 1) => {
      const w = dx * wide - .5, h = dy * tall - .55
      const x = col < 11 ? 46 + (col - 5 + (wide - 1) / 2) * dx : 173 + (col - 14.5) * dx
      const y = (2 - row - (tall - 1) / 2) * dy
      const left = (col + wide / 2) * tileW, top = (row + tall / 2) * tileH
      const action = controls[label] ?? 'key-' + label.charCodeAt(0)
      target(g, action, x, y, 4.2, w + .36, h + .42, 8.5)
      c.save()
      c.translate(left - w / 2, top - h / 2)
      legend(c, label, w, h, color)
      c.restore()
      const first = points.length / 3, stride = 20
      const profile = [[0, 1.8, .7], [0, 4.8, .7], [.3, 5.4, 1.2], [.59, 6.9, 1.3],
        [.85, 7.23, 1.4], [1.23, 7.38, 1.35], [1.68, 7.4, 1.13]]
      for (const [inset, z, radius] of profile) {
        const start = points.length / 3
        for (let j = 0; j < stride; j++) {
          const q = Math.floor(j / 5), a = (q + (j % 5) / 4) * Math.PI / 2
          const u = (q === 1 || q === 2 ? -1 : 1) * (w / 2 - inset - radius) + radius * Math.cos(a)
          const v = (q > 1 ? -1 : 1) * (h / 2 - inset - radius) + radius * Math.sin(a)
          points.push(x + u, y + v, z)
          uv.push((left + u) / atlasW, 1 - (top - v) / atlasH)
          if (start === first) continue
          const p = start + j, next = start + (j + 1) % stride
          indices.push(p - stride, next - stride, p, p, next - stride, next)
        }
      }
      const end = points.length / 3
      for (let j = end - stride + 2; j < end; j++) indices.push(end - stride, j - 1, j)
      keys.push({ action, first, end, down: 0 })
    }
    const rows = ['!"#$%\'&\\()←', 'QWERTYUIOP↑', 'ASDFGHJKL:', 'ZXCVBNM,;?']
    rows.forEach((line, row) => Array.from(line).forEach((ch, col) =>
      key(col, row, ch, /[A-Z]/.test(ch) ? cream : sky)))
    key(10, 2, 'RETURN', red, 1, 2)
    key(0, 4, 'SHIFT', red)
    key(1, 4, 'OFF RVS', blue)
    for (const [i, ch] of Array.from('@[]').entries()) key(2 + i, 4, ch, sky)
    key(5, 4, 'SPACE', red, 2)
    key(7, 4, '<', sky)
    key(8, 4, '>', sky)
    key(9, 4, 'RUN STOP', blue)
    key(10, 4, 'SHIFT', red)
    key(13, 0, 'CLR HOME', red)
    key(14, 0, '↑ CRSR ↓', blue)
    key(15, 0, '← CRSR →', blue)
    key(16, 0, 'INST DEL', red)
    ;['789/', '456*', '123+', '0.-='].forEach((line, row) =>
      Array.from(line).forEach((ch, col) => key(13 + col, row + 1, ch, /[\d.]/.test(ch) ? cream : sky)))
  })
  for (const [x, w] of [[46, 11 * dx], [173, 4 * dx]]) {
    block(beds, base, x, 0, .55, w + 6, dy * 5 + 6, 2.2, 1)
    block(beds, black, x, 0, 1.6, w + 4.7, dy * 5 + 4.7, 2.6, .8)
    block(beds, recess, x, 0, 2.8, w + 1, dy * 5 + 1, .5, .23)
  }
  batch(beds)
  const geo = new T.BufferGeometry()
  const positions = new T.Float32BufferAttribute(points, 3).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position', positions)
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const caps = new T.Mesh(geo, new T.MeshStandardMaterial({ map, roughness: .39, emissiveMap: map,
    emissive: 0xffffff, emissiveIntensity: .09 }))
  caps.name = '73 calculator keys • printed graphic pairs'
  g.add(caps)
  return (state: MicroState, dt: number, instant: boolean) => {
    let moving = false
    const pressed = state.pressed === 'key-30' ? 'key-31' : state.pressed === 'key-28' ? 'key-29' : state.pressed
    for (const k of keys) {
      const goal = k.action === pressed ? 2.65 : 0
      if (goal === k.down) continue
      k.down = instant ? goal : T.MathUtils.damp(k.down, goal, goal ? 75 : 43, dt)
      if (Math.abs(k.down - goal) < .02) k.down = goal
      else moving = true
      for (let i = k.first; i < k.end; i++) positions.setZ(i, points[3 * i + 2] - k.down)
      positions.needsUpdate = true
    }
    return moving
  }
}
