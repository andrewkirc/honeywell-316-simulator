import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// The Model 33 has separate LINE FEED and RETURN keys and a short space bar.
// Key centres follow the stagger of the original keyboard, including the
// larger CTRL and SHIFT plungers and two isolated keys at the right.
const width = 2.2,
  depth = 0.84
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
    c.fillStyle = '#c4aa83'
    c.fillRect(-width / 2, -depth / 2, width, depth)
    // Soft shadows and a dark reveal around each plunger are baked into
    // the top plate so that the viewer doesn't need a shadow map.
    for (const { x, z, width: w, char } of keys) {
      const h = char === ' ' ? 0.09 : w
      c.beginPath()
      c.roundRect(x - w / 2 - 0.005, z - h / 2 - 0.005, w + 0.01, h + 0.01, h / 2 + 0.005)
      c.shadowColor = 'rgba(35,24,12,.62)'
      c.shadowOffsetX = 9
      c.shadowOffsetY = 7
      c.shadowBlur = 15
      c.fillStyle = '#241e19'
      c.fill()
    }
  })
}

// Eight by eight atlas. Both the molded bodies and their ivory legends
// use the same UV projection so the lettering survives glTF export.
function legends() {
  return paint(1024, 1024, (c) => {
    c.fillStyle = '#909ca0'
    c.fillRect(0, 0, 1024, 1024)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = '#fff5d8'
    keys.forEach(({ label, char }, i) => {
      const x = (i % 8) * 128 + 64,
        y = Math.floor(i / 8) * 128 + 64
      const lines = label.split('\n')
      lines.forEach((line, j) => {
        const main = j === 1 && char === line
        c.font = '600 ' + (main ? 49 : line.length === 1 ? 38 : 26) + 'px Arial, sans-serif'
        c.fillText(line, x, y + (lines.length === 1 ? 1 : j ? 18 : -20), lines.length === 1 ? 90 : 77)
      })
    })
  })
}

function plunger(r: number, cell: number) {
  const geometry = new T.LatheGeometry(
    [
      new T.Vector2(r, -0.003),
      new T.Vector2(r, 0.046),
      new T.Vector2(r - 0.001, 0.099),
      new T.Vector2(r - 0.002, 0.103),
      new T.Vector2(r - 0.005, 0.105),
      new T.Vector2(r * 0.62, 0.103),
      new T.Vector2(r * 0.3, 0.102),
      new T.Vector2(0, 0.102),
    ],
    24,
  )
  geometry.normalizeNormals()
  const { position, uv } = geometry.attributes
  const colors = []
  for (let n = 0; n < position.count; n++) {
    const shade = T.MathUtils.clamp(0.54 + 6 * position.getY(n), 0.5, 1)
    colors.push(shade, shade, shade)
    const u = (cell % 8) + 0.5 + (position.getX(n) / r) * 0.48
    const v = Math.floor(cell / 8) + 0.5 + (position.getZ(n) / r) * 0.48
    uv.setXY(n, u / 8, 1 - v / 8)
  }
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  return geometry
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
    const cap = plunger(width / 2, i).translate(x, 0, z)
    caps.push(cap)
    const end = offset + cap.attributes.position.count
    if (char) {
      const hit = new T.Mesh(target, pick)
      hit.name = 'Key ' + label.trim().replace('\n', ' ')
      hit.position.set(x, 0.054, z)
      hit.userData.action = 'ttykey:' + char
      group.add(hit)
      ranges.set(char, [offset, end])
    }
    offset = end
  })
  const keyboard = new T.Mesh(
    mergeGeometries(caps),
    new T.MeshStandardMaterial({
      map: legends(),
      vertexColors: true,
      roughness: 0.36,
    }),
  )
  keyboard.name = 'Key plungers'
  keyboard.raycast = () => {}
  group.add(keyboard)
  const space = keys[keys.length - 1]
  const barY = 0.032
  const bar = new T.Mesh(
    new RoundedBoxGeometry(space.width, 0.12, 0.09, 4, 0.032),
    new T.MeshStandardMaterial({ color: 0x9fa9ab, roughness: 0.4 }),
  )
  bar.name = 'Space bar'
  bar.position.set(space.x, barY, space.z)
  bar.userData.action = 'ttykey: '
  group.add(bar)

  const vertices = keyboard.geometry.getAttribute('position') as T.BufferAttribute
  const resting = vertices.array.slice()
  const active = new Map<string, number>()
  function depress(char: string, distance: number) {
    if (char === ' ') {
      bar.position.y = barY - distance
      return
    }
    const [start, end] = ranges.get(char)!
    for (let i = start; i < end; i++) vertices.setY(i, resting[i * 3 + 1] - distance)
    vertices.addUpdateRange(3 * start, 3 * (end - start))
    vertices.needsUpdate = true
  }
  function press(char: string) {
    char = char.toUpperCase()
    if (!ranges.has(char) && char !== ' ') return
    active.set(char, 0)
    depress(char, 0.048)
  }
  function update(dt: number) {
    for (const [char, elapsed] of active) {
      const t = elapsed + dt
      const lift = T.MathUtils.smoothstep(t, 0.05, 0.145)
      depress(char, 0.048 * (1 - lift))
      if (lift === 1) active.delete(char)
      else active.set(char, t)
    }
    return active.size > 0
  }
  return { group, press, update }
}
