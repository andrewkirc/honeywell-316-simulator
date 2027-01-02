import * as T from 'three'
import { printedSurface } from './finishes'
import { artwork, block, finish, target } from './model-parts'

// DP104, fig. 3-1. Fifteen pitches across, with ESC half a key to the left.
// HOME shares the caret. The four arrows are control legends, not shift symbols.
type Cap = { id: string; text: string; shift?: string; x: number; z: number; width: number }
const caps: Cap[] = []
const pitch = .15
function row(index: number, offset: number) {
  let x = offset - 7.5
  function add(id: string | number, text: string, span = 1, shift?: string) {
    caps.push({ id: String(id), text, shift, width: pitch * span - .009,
      x: (x + span / 2) * pitch, z: -.785 + index * pitch })
    x += span
  }
  function keys(chars: string, shifted = '') {
    for (const [i, ch] of [...chars].entries()) {
      const symbol = shifted[i]?.trim()
      const arrow = '←↓↑→'['HJKL'.indexOf(ch)]
      const label = ch === '^' ? 'HOME\n~\n^' : (symbol || arrow ? (symbol || arrow) + '\n' : '') + ch
      add(ch.charCodeAt(0), label, 1, symbol)
    }
  }
  return { add, keys }
}
const number = row(0, 0)
number.keys('1234567890:-[]^', '!"#$%&\'() *={}~')
const upper = row(1, -.5)
upper.add(27, 'ESC')
upper.keys('QWERTYUIOP')
upper.add(10, 'LINE\nFEED')
upper.add(13, 'RETURN', 2)
upper.add('here', 'HERE\nIS')
const home = row(2, 0)
home.add('ctrl', 'CTRL')
home.keys('ASDFGHJKL')
home.keys(';@\\', '+\x60|')
home.add(127, 'RUB\nOUT')
home.add('break', 'BREAK')
const lower = row(3, 0)
lower.add('shift', 'SHIFT', 1.5)
lower.keys('ZXCVBNM,./', '       <>?')
lower.add('shift-right', 'SHIFT', 1.5)
lower.add('repeat', 'RE-\nPEAT')
lower.add('clear', 'CLEAR')
row(4, 2).add(32, '', 8.5)

function legends() {
  const map = artwork(1024, 1024, 1, ctx => {
    ctx.fillStyle = '#222326'
    ctx.fillRect(0, 0, 1024, 1024)
    ctx.fillStyle = '#f5e8c7'
    caps.forEach(({ text, width }, i) => {
      const x = (i % 8) * 128 + 64, y = Math.floor(i / 8) * 128 + 64
      const lines = text.split('\n')
      const step = 72 / lines.length
      lines.forEach((line, j) => {
        const size = line.length > 1 ? 21 : Math.min(step, 46)
        ctx.font = '600 ' + size + 'px Arial, sans-serif'
        ctx.fillText(line, x, y + (j - (lines.length - 1) / 2) * step, 85 - 1.4 / width)
      })
    })
  })
  const mat = new T.MeshStandardMaterial({ map, roughness: .41 })
  printedSurface(mat, 'resin', 6, 6)
  return mat
}

// Tapered skirts and dished tops. Keep every cap in the same draw call, with
// its own vertex range for key travel and its own tile of the printed atlas.
export function admKeys(deck: T.Group) {
  const vertex: number[] = [], uv: number[] = [], faces: number[] = []
  const recess = finish(0x0e0f12, .75)
  const lengths = new Map<string, { start: number; end: number; held: number; depth: number }>()
  const stride = 20
  for (const [i, cap] of caps.entries()) {
    const { x, z, width, id } = cap
    const start = vertex.length / 3
    const w = width / 2, h = .07
    const action = 'crt-key-' + id
    block(deck, recess, x, .001, z, width + .012, .005, pitch + .002)
    target(deck, action, x, .047, z, width + .004, .095, pitch - .003)
    const ring = (inset: number, elevation: number, r: number, scale = 1) => {
      const base = vertex.length / 3
      const a = (w - inset) * scale, b = (h - inset) * scale
      for (let j = 0; j < stride; j++) {
        const quadrant = Math.floor(j / 5), angle = (quadrant + (j % 5) / 4) * Math.PI / 2
        const u = (quadrant === 1 || quadrant === 2 ? r - a : a - r) + r * Math.cos(angle)
        const v = (quadrant > 1 ? r - b : b - r) + r * Math.sin(angle)
        vertex.push(x + u, elevation, z - v)
        uv.push(((i % 8) + .5 + .48 * u / w) / 8, 1 - (Math.floor(i / 8) + .5 - .48 * v / h) / 8)
        if (base === start) continue
        const cur = base + j, next = base + (j + 1) % stride
        faces.push(cur - stride, next - stride, cur, cur, next - stride, next)
      }
    }
    ring(0, -.009, .009)
    ring(.002, .018, .01)
    ring(.013, .079, .012)
    ring(.016, .084, .012)
    ring(.021, .085, .012)
    ring(.021, id === '32' ? .089 : .078, .01, .55)
    ring(.021, id === '32' ? .09 : .076, .002, .10)
    const end = vertex.length / 3
    for (let j = end - stride + 2; j < end; j++) faces.push(end - stride, j - 1, j)
    lengths.set(id, { start, end, held: 0, depth: 0 })
  }
  const geo = new T.BufferGeometry()
  const position = new T.Float32BufferAttribute(vertex, 3)
  position.setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position', position)
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(faces)
  geo.computeVertexNormals()
  const keys = new T.Mesh(geo, legends())
  keys.name = 'ADM-3A · 59 keys'
  deck.add(keys)

  let shift = '', ctrl = false, previous: number | undefined
  function push(id: string) {
    const cap = lengths.get(id)
    if (cap) cap.held = .105
  }
  function press(code: number) {
    const ch = String.fromCharCode(code).toUpperCase()
    const key = caps.find(k => k.shift === ch)
    push(key?.id ?? String(ch.charCodeAt(0)))
  }
  function key(action: string, lowerCase = false) {
    const cap = caps.find(k => 'crt-key-' + k.id === action)
    if (!cap) return
    const { id } = cap
    push(id)
    // Latch modifiers for the next click so touch users can type chords.
    if (id.startsWith('shift')) { shift = shift ? '' : id; return }
    if (id === 'ctrl') { ctrl = !ctrl; return }
    const code = ctrl && Number(id) >= 64 && Number(id) <= 95 ? Number(id) & 31 :
      shift && id === 'clear' ? 26 : shift && cap.shift ? cap.shift.charCodeAt(0) :
      id === 'repeat' ? previous : lowerCase && !shift && Number(id) >= 65 && Number(id) <= 90 ? Number(id) + 32 : Number(id)
    shift = ''
    ctrl = false
    // BREAK is a line condition. HERE IS requires the answerback option.
    if (code === undefined || !Number.isFinite(code)) return
    previous = code
    return code
  }
  function update(dt: number) {
    let moving = false
    for (const [id, cap] of lengths) {
      const locked = id === shift || (id === 'ctrl' && ctrl)
      cap.held = Math.max(0, cap.held - dt)
      const depth = locked || cap.held > .045 ? .033 : .033 * cap.held / .045
      if (depth !== cap.depth) {
        for (let j = cap.start; j < cap.end; j++) position.setY(j, vertex[j * 3 + 1] - depth)
        position.needsUpdate = true
        cap.depth = depth
      }
      if (cap.held) moving = true
    }
    return moving
  }
  return { key, press, update }
}
