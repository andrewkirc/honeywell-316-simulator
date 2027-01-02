import * as T from 'three'
import { printedSurface } from './finishes'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// The Model 33 has separate LINE FEED and RETURN keys and a short space bar.
// Key centres follow the stagger of the original keyboard, including the
// larger CTRL and SHIFT plungers and two isolated keys at the right.
const width = 2.2,
  depth = 0.84
// The key stems rise almost vertically through holes in the sloping plate.
// Keep the original picking centres at the tops of the plungers.
const rake = 0.31, offsetZ = Math.sin(rake) * .104
const keys: { x: number; z: number; label: string; char: string; width: number }[] = []
function key(x: number, row: number, label: string, char = '', width = 0.09) {
  keys.push({ x, z: -0.3 + row * 0.15, label, char, width })
}
function row(x: number, row: number, chars: string, secondary: string[]) {
  Array.from(chars).forEach((char, i) => key(x + i * 0.14, row, (secondary[i] || '') + '\n' + char, char))
}
row(-0.815, 0, '1234567890:-', ['!', '"', '#', '$', '%', '&', "'", '(', ')', '', '*', '='])
key(0.865, 0, 'HERE\nIS')
key(-0.885, 1, 'ESC', '\x1b')
row(-0.745, 1, 'QWERTYUIOP', ['X-ON', '', '', '', '', '', '', '', '←', '@'])
key(0.655, 1, 'LINE\nFEED', '\n')
key(0.795, 1, 'RE-\nTURN', '\r')
key(-0.865, 2, 'CTRL', '', 0.112)
row(-0.71, 2, 'ASDFGHJKL;', ['', 'X-OFF', '', '', 'BELL', '', '', '[', '\\', '+'])
key(0.69, 2, 'RUB\nOUT', '\x7f')
key(0.858, 2, 'REPT')
key(0.998, 2, 'BREAK')
key(-0.795, 3, 'SHIFT', '', 0.112)
row(-0.64, 3, 'ZXCVBNM,./', ['', '', '', '', '', '↑', ']', '<', '>', '?'])
key(0.775, 3, 'SHIFT', '', 0.112)
key(0.036, 4, '', ' ', 0.55)

// Keycaps that exist on the terminal but have nothing to do here. HERE IS
// needs the answerback drum and BREAK opens the line, which sends no character.
export const unfitted = ['HERE IS', 'REPT', 'BREAK']
const prefix = 'ttykey:'
export function ttyLabel(action: string) {
  const id = action.slice(prefix.length)
  return ({ '\r': 'Return', '\n': 'Line feed', ' ': 'Space', '\x7f': 'Rub out', '\x1b': 'Escape' } as Record<string, string>)[id] ??
    id.replace('-right', '')
}

function paint(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

function deckTexture() {
  return paint(1540, 588, (c) => {
    c.translate(770, 294)
    c.scale(700, 700)
    const lacquer = c.createLinearGradient(0, -.42, 0, .42)
    lacquer.addColorStop(0, '#99846a')
    lacquer.addColorStop(.18, '#bda37f')
    lacquer.addColorStop(.83, '#c6ac88')
    lacquer.addColorStop(1, '#bca27e')
    c.fillStyle = lacquer
    c.fillRect(-width / 2, -depth / 2, width, depth)
    // Soft shadows and a dark reveal around each plunger are baked into
    // the top plate so that the viewer doesn't need a shadow map.
    for (const { x, z, width: w, char } of keys) {
      const h = (char === ' ' ? 0.09 : w) / Math.cos(rake)
      const cz = z + offsetZ
      c.save()
      c.beginPath()
      c.roundRect(x - w / 2 - .004, cz - h / 2 - .004, w + .008, h + .008, h / 2 + .004)
      c.shadowColor = 'rgba(35,24,12,.62)'
      c.shadowOffsetX = 9
      c.shadowOffsetY = 7
      c.shadowBlur = 15
      c.fillStyle = '#241e19'
      c.fill()
      c.restore()
      c.lineWidth = .0025
      c.strokeStyle = '#e1c6a2'
      c.stroke()
    }
  })
}

// Eight by eight atlas. Both the molded bodies and their ivory legends
// use the same UV projection so the lettering survives glTF export.
function legends() {
  return paint(1024, 1024, (c) => {
    c.fillStyle = '#9caeb6'
    c.fillRect(0, 0, 1024, 1024)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = '#fff8e5'
    keys.forEach(({ label, char }, i) => {
      const x = (i % 8) * 128 + 64,
        y = Math.floor(i / 8) * 128 + 64
      const lines = label.split('\n')
      lines.forEach((line, j) => {
        const main = j === 1 && char === line
        c.font = '600 ' + (main ? 46 : line.length === 1 ? 34 : 23) + 'px Arial, sans-serif'
        c.fillText(line, x, y + (lines.length === 1 ? 1 : j ? 19 : -21), lines.length === 1 ? 102 : 80)
      })
    })
  })
}

function plunger(r: number, cell: number) {
  const geometry = new T.LatheGeometry(
    [
      new T.Vector2(r, -0.021),
      new T.Vector2(r, 0.026),
      new T.Vector2(r - 0.001, 0.098),
      new T.Vector2(r - 0.0013, 0.102),
      new T.Vector2(r - 0.0025, 0.1045),
      new T.Vector2(r - 0.004, 0.105),
      new T.Vector2(r * 0.60, 0.1034),
      new T.Vector2(r * 0.28, 0.1027),
      new T.Vector2(0, 0.1025),
    ],
    24,
  )
  geometry.normalizeNormals()
  const { position, uv } = geometry.attributes
  const colors = []
  for (let n = 0; n < position.count; n++) {
    const shade = T.MathUtils.clamp(0.38 + 8 * position.getY(n), 0.28, 1)
    colors.push(shade, shade, shade)
    const u = (cell % 8) + 0.5 + (position.getX(n) / r) * 0.48
    const v = Math.floor(cell / 8) + 0.5 + (position.getZ(n) / r) * 0.48
    uv.setXY(n, u / 8, 1 - v / 8)
  }
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  return geometry.rotateX(-rake)
}

export function makeKeys() {
  const group = new T.Group()
  group.name = 'ASR-33 keyboard'
  const plate = new RoundedBoxGeometry(width, 0.035, depth, 2, 0.012)
  const { position, uv } = plate.attributes
  for (let i = 0; i < position.count; i++) {
    uv.setXY(i, 0.5 + position.getX(i) / width, 0.5 - position.getZ(i) / depth)
  }
  const deck = new T.Mesh(plate, new T.MeshStandardMaterial({ map: deckTexture(), roughness: 0.53 }))
  deck.position.y = -0.0175
  printedSurface(deck.material, 'resin', 11, 4.2)
  deck.name = 'Keyboard escutcheon'
  group.add(deck)

  // Three draw calls for the whole keyboard. Separate pick targets enlarge
  // the small circular keytops slightly without changing their silhouettes.
  const pick = new T.MeshBasicMaterial({ visible: false })
  const target = new T.BoxGeometry(0.12, 0.108, 0.12)
  const caps: T.BufferGeometry[] = []
  const ranges = new Map<string, [number, number]>()
  let offset = 0
  keys.forEach(({ x, z, width, label, char }, i) => {
    if (char === ' ') return
    const cap = plunger(width / 2, i).translate(x, 0, z + offsetZ)
    caps.push(cap)
    const end = offset + cap.attributes.position.count
    const id = char || (label === 'SHIFT' && x > 0 ? 'SHIFT-right' : label.replace('\n', ' '))
    const hit = new T.Mesh(target, pick)
    hit.name = 'Key ' + label.trim().replace('\n', ' ')
    hit.position.set(x, 0.054, z + .014)
    hit.rotation.x = -rake
    hit.userData.action = prefix + id
    group.add(hit)
    ranges.set(id, [offset, end])
    offset = end
  })
  const keyboard = new T.Mesh(
    mergeGeometries(caps),
    new T.MeshStandardMaterial({
      map: legends(),
      vertexColors: true,
      roughness: 0.39,
    }),
  )
  keyboard.name = 'Key plungers'
  keyboard.raycast = () => {}
  group.add(keyboard)
  const space = keys[keys.length - 1]
  const barY = 0.032
  const bar = new T.Mesh(
    new RoundedBoxGeometry(space.width, 0.12, 0.09, 4, 0.032),
    new T.MeshStandardMaterial({ color: 0x9caeb6, roughness: 0.37 }),
  )
  bar.name = 'Space bar'
  bar.rotation.x = -rake
  bar.position.set(space.x, barY, space.z + offsetZ - barY * Math.tan(rake))
  bar.userData.action = 'ttykey: '
  group.add(bar)

  const vertices = keyboard.geometry.getAttribute('position') as T.BufferAttribute
  const resting = vertices.array.slice()
  const active = new Map<string, number>()
  function depress(char: string, distance: number) {
    const dy = distance * Math.cos(rake), dz = distance * Math.sin(rake)
    if (char === ' ') {
      bar.position.y = barY - dy
      bar.position.z = space.z + offsetZ - barY * Math.tan(rake) + dz
      return
    }
    const [start, end] = ranges.get(char)!
    for (let i = start; i < end; i++)
      vertices.setXYZ(i, resting[i * 3], resting[i * 3 + 1] - dy, resting[i * 3 + 2] + dz)
    vertices.addUpdateRange(3 * start, 3 * (end - start))
    vertices.needsUpdate = true
  }
  function strike(id: string) {
    active.set(id, 0)
    depress(id, 0.048)
  }
  // SHIFT and CTRL stay down for the next tapped key, as on the ADM-3A.
  let shift = '', ctrl = false
  function latch(id: string, down: boolean) {
    active.delete(id)
    depress(id, down ? .048 : 0)
  }
  function key(action: string) {
    const id = action.slice(prefix.length)
    if (id.startsWith('SHIFT')) {
      latch(shift || id, !shift)
      shift = shift ? '' : id
      return
    }
    if (id === 'CTRL') { latch(id, ctrl = !ctrl); return }
    if (id.length > 1) { strike(id); return }
    // X-ON, X-OFF and BELL are CTRL legends. Single characters belong to SHIFT.
    const symbol = keys.find(k => k.char === id)!.label.split('\n')[0]
    let char = shift && symbol.length === 1 ? ({ '↑': '^', '←': '_' } as Record<string, string>)[symbol] ?? symbol : id
    const code = char.charCodeAt(0)
    if (ctrl && code > 63 && code < 96) char = String.fromCharCode(code & 31)
    if (shift) latch(shift, false)
    if (ctrl) latch('CTRL', false)
    shift = ''
    ctrl = false
    return char
  }
  function press(char: string) {
    char = char.toUpperCase()
    if (char < ' ' && !ranges.has(char)) {
      strike('CTRL')
      char = String.fromCharCode(char.charCodeAt(0) + 64)
    }
    const symbol = char === '^' ? '↑' : char === '_' ? '←' : char
    const shifted = keys.find(k => k.char && k.label.startsWith(symbol + '\n'))
    if (shifted && symbol.length === 1) {
      char = shifted.char
      strike('SHIFT')
    }
    if (!ranges.has(char) && char !== ' ') return
    strike(char)
  }
  function update(dt: number) {
    for (const [char, elapsed] of active) {
      if (char === shift || (char === 'CTRL' && ctrl)) { active.delete(char); continue }
      const t = elapsed + dt
      const lift = T.MathUtils.smoothstep(t, 0.05, 0.145)
      depress(char, 0.048 * (1 - lift))
      if (lift === 1) active.delete(char)
      else active.set(char, t)
    }
    return active.size > 0
  }
  return { group, press, key, update }
}
