import * as T from 'three'
import type { PanelState } from '../../src/computer'
import { artwork, batch, bezel, block, cabinet, disc, finish, lamps, place, plate, target } from '../../src/model-parts'

// Original 8800, before the 8800b revision. The dashed guides, spacing
// between octal groups and the split sense/data bus share the same grid
// as the actual toggle pivots and the LEDs.
// https://www.rrauction.com/auctions/lot-detail/347060706735052-mits-altair-8800-computer/
const width = 1200, height = 460, mid = 260
const status = ['INTE', 'PROT', 'MEMR', 'INP', 'M1', 'OUT', 'HLTA', 'STACK', 'WO', 'INT']
const statusX = (i: number) => 151 + 45 * i
const bits = Array.from({ length: 16 }, (_, i) => ({
  x: 286 + i * 45 + Math.ceil(i / 3) * 22.5, bit: 15 - i,
}))
const controls = [
  { x: 68, top: 'OFF', bottom: 'ON', up: 'power', down: 'power' },
  { x: 286, top: 'STOP', bottom: 'RUN', up: 'stop', down: 'run' },
  { x: 376, top: 'SINGLE STEP', bottom: '', up: 'step', down: 'step' },
  { x: 466, top: 'EXAMINE', bottom: 'EXAMINE NEXT', up: 'examine', down: 'next' },
  { x: 556, top: 'DEPOSIT', bottom: 'DEPOSIT NEXT', up: 'deposit', down: 'depositNext' },
  { x: 646, top: 'RESET', bottom: 'CLR', up: 'reset', down: 'clear' },
  { x: 736, top: 'PROTECT', bottom: 'UNPROTECT', up: 'protect', down: 'unprotect' },
  { x: 826, top: 'AUX 1', bottom: '', up: 'programs', down: 'tapes' },
  { x: 916, top: 'AUX 2', bottom: '', up: 'debug', down: 'guide' },
]

// Hand-letter the angular type on the brushed aluminium strip. Strokes
// follow a 20 × 28 grid, with the inline counters of the two eights.
function badge(c: CanvasRenderingContext2D) {
  const paths: Record<string, string> = {
    A: 'M0 28L8 0H12L20 28 M4 18H16',
    L: 'M0 0V28H20',
    T: 'M0 0H20 M10 0V28',
    I: 'M2 0V28',
    R: 'M0 28V0H17Q20 0 20 3V11Q20 14 17 14H0 M13 14L20 28',
    '8': 'M3 14Q0 14 0 11V3Q0 0 3 0H17Q20 0 20 3V11Q20 14 17 14H3Q0 14 0 17V25Q0 28 3 28H17Q20 28 20 25V17Q20 14 17 14',
    '0': 'M4 0H16Q20 0 20 4V24Q20 28 16 28H4Q0 28 0 24V4Q0 0 4 0Z',
    C: 'M20 6V0H0V28H20V22',
    O: 'M0 0H20V28H0Z',
    M: 'M0 28V0H8L10 16L12 0H20V28',
    P: 'M0 28V0H20V14H0',
    U: 'M0 0V28H20V0',
    E: 'M20 0H0V28H20 M0 14H14',
  }
  c.save()
  c.translate(164, 418)
  c.lineJoin = 'round'
  c.lineCap = 'square'
  c.strokeStyle = '#18191f'
  c.lineWidth = 5.6
  for (const letter of 'ALTAIR 8800') {
    if (paths[letter]) c.stroke(new Path2D(paths[letter]))
    c.translate(letter === 'I' ? 12 : letter === ' ' ? 16 : 30, 0)
  }
  c.translate(21, 3)
  c.scale(0.76, 0.8)
  for (const letter of 'COMPUTER') {
    c.stroke(new Path2D(paths[letter]))
    c.translate(30, 0)
  }
  c.restore()
  c.fillStyle = '#4b8cb7'
  c.fill(new Path2D('M72 417L137 413L94 454L100 437L101 446L126 418Z'))
  c.fillStyle = '#1b232e'
  c.font = '900 17px Arial, sans-serif'
  c.fillText('MITS', 92, 427, 37)
}

function face() {
  return artwork(width, height, 3, (c) => {
    const grey = c.createLinearGradient(0, 0, 80, 410)
    grey.addColorStop(0, '#282931')
    grey.addColorStop(0.45, '#34363b')
    grey.addColorStop(1, '#414347')
    c.fillStyle = grey
    c.fillRect(0, 0, width, height)
    const metal = c.createLinearGradient(0, 0, width, 90)
    metal.addColorStop(0, '#acb1b9')
    metal.addColorStop(0.21, '#eae9e6')
    metal.addColorStop(0.52, '#bbbfc1')
    metal.addColorStop(0.76, '#f6f5ef')
    metal.addColorStop(1, '#c6c9ce')
    c.fillStyle = metal
    c.fillRect(0, 404, width, 56)
    for (let i = 0; i < 167; i++) {
      c.fillStyle = i % 5 === 0 ? '#69727d33' : '#ffffff1a'
      c.fillRect((i * 221) % 1450 - 250, 404 + i / 3, 533, 0.34)
    }
    badge(c)
    const ink = '#fffdef'
    c.strokeStyle = ink
    c.lineWidth = 1.35
    function line(x: number, y: number, endX: number, endY: number) {
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(endX, endY)
      c.stroke()
    }
    function text(s: string, x: number, y: number, size = 12, max = 43) {
      c.font = 'bold ' + size + 'px Arial, sans-serif'
      c.fillStyle = ink
      c.fillText(s, x, y, max)
    }
    status.forEach((s, i) => text(s, statusX(i), 58))
    line(225, 91, 571, 91)
    text('S T A T U S', 398, 102, 11, 65)
    text('WAIT', statusX(0), 147)
    text('HLDA', statusX(1), 147)
    for (const { x, bit } of bits) {
      if (bit < 8) text('D' + bit, x, 58)
      text('A' + bit, x, 147)
      text(String(bit), x, 232, 13)
      c.setLineDash([7, 7])
      if (bit < 8) line(x, 101, x, 137)
      line(x, 185, x, 220)
      c.setLineDash([])
      // Fine ruled lines follow the data, address and sense groups.
      const from = x - 22, to = x + 22
      if (bit > 7) line(from, 276, to, 276)
      else line(from, 276, bit === 0 ? 1106 : to, 276)
      if (bit === 15 || bit % 3 === 2) line(from, 282, bit === 15 ? to : x + 112, 282)
    }
    text('SENSE  SW.', 194, 233, 11, 74)
    line(231, 233, 244, 233)
    line(244, 233, 264, 276)
    line(1074, 282, 1108, 282)
    line(1106, 276, 1113, 270)
    line(1108, 282, 1115, 287)
    text('Data', 1132, 269, 11)
    text('Address', 1141, 288, 11, 48)
    for (const { x, top, bottom } of controls) {
      const head = top === 'SINGLE STEP' ? ['SINGLE', 'STEP'] : [top]
      head.forEach((line, i) => text(line, x, 319 + (i - head.length + 1) * 13, 12, 76))
      bottom.split(' ').forEach((line, i) => text(line, x, 372 + i * 13, 12, 76))
    }
    for (const { x, y } of [...bits.map(({ x }) => ({ x, y: 254 })), ...controls.map(({ x }) => ({ x, y: 345 }))]) {
      const shadow = c.createRadialGradient(x + 2, y + 4, 3, x + 3, y + 5, 15)
      shadow.addColorStop(0, '#000000cc')
      shadow.addColorStop(1, '#00000000')
      c.fillStyle = shadow
      c.fillRect(x - 14, y - 11, 32, 32)
    }
  })
}

function chassis(frame: T.Group) {
  const blue = finish(0x2472bb, 0.42, 0.14), enamel = finish(0xe6e3d9), graphite = finish(0x46484a)
  const dark = finish(0x161a20), silver = finish(0xdddddc, 0.32, 0.55)
  const trim = finish(0xaaa79d), brass = finish(0xe0b76b, 0.3, 0.45)
  bezel(frame, blue, mid, 1260, 516, 31, 84, 3, 16)
  block(frame, graphite, 0, mid, -40, 1248, 506, 77, 7)
  block(frame, blue, 0, 95, -698, 1250, 177, 1270, 3)
  block(frame, graphite, 0, 341, -685, 1226, 338, 1245, 4)
  block(frame, enamel, 0, 510, -701, 1248, 8, 1266, 3)
  for (const side of [-1, 1]) {
    const wall = place(frame, new T.Group(), 624 * side, 0, -701)
    wall.rotation.y = side * Math.PI / 2
    block(wall, enamel, 0, 347, -4, 1266, 329, 8, 2)
    block(wall, trim, 0, 180, 1, 1264, 6, 3)
    for (let i = -23; i <= 23; i++) {
      const x = i * 25
      block(wall, trim, x, 403, 0, 9, 114, 1)
      block(wall, dark, x, 404, 0.7, 6.5, 111, 1)
    }
    for (const x of [-343, 343]) {
      disc(wall, graphite, x, 123, 2, 10, 3)
      disc(wall, silver, x, 123, 5, 8, 4)
      for (const a of [0.4, 0.4 + Math.PI / 2]) {
        block(wall, graphite, x, 123, 7, 11, 2, 1).rotation.z = a
      }
    }
    for (const z of [-183, -1225]) {
      disc(frame, dark, side * 546, 5, z, 33, 10).rotation.x = -Math.PI / 2
    }
  }
  // Steel rear bulkhead, punched grille, DB-25 sockets and terminal block.
  const rear = place(frame, new T.Group(), 0, 0, -1310)
  rear.rotation.y = Math.PI
  block(rear, graphite, 0, 271, 1, 1239, 472, 4)
  block(rear, blue, 0, 90, 4, 1239, 164, 5)
  block(rear, graphite, 0, 155, 7, 1236, 280, 3)
  block(rear, enamel, 0, 489, 5, 1215, 34, 5)
  for (let i = 0; i < 14; i++) for (const y of [246, 398]) {
    block(rear, dark, -95 + 22 * i, y, 10, 8, 125, 3)
  }
  for (const x of [-599, -338, -133, 227, 594]) for (const y of [50, 480]) {
    disc(rear, silver, x, y, 11, 7, 5)
    block(rear, graphite, x, y, 14, 9, 2, 1).rotation.z = x
  }
  for (const y of [164, 251, 338, 425]) {
    block(rear, brass, 491, y, 13, 138, 41, 13, 5)
    block(rear, enamel, 491, y, 20, 126, 33, 9, 4)
    for (let i = 0; i < 25; i++) {
      disc(rear, graphite, 439 + (i % 13) * 8.6 + (i >= 13 ? 4.3 : 0), y + (i >= 13 ? 5 : -5), 25, 1.8, 2, 6)
    }
    for (const x of [408, 574]) disc(rear, silver, x, y, 16, 9, 15, 6)
  }
  block(rear, dark, 307, 278, 13, 134, 69, 12, 3)
  for (let i = 0; i < 4; i++) {
    block(rear, brass, 260 + i * 31, 278, 18, 20, 61, 7)
    for (const y of [260, 296]) disc(rear, silver, 260 + i * 31, y, 23, 7, 8, 10)
  }
  disc(rear, dark, -370, 175, 11, 23, 15)
  disc(rear, graphite, -370, 175, 19, 15, 8)
}

function switchHandle() {
  const radii = [[0, 0], [4, 0], [3, 6], [3.6, 25], [4.4, 31], [4.4, 33], [3, 35], [0, 35.5]]
  return new T.LatheGeometry(radii.map(([r, z]) => new T.Vector2(r, z)), 18).rotateX(Math.PI / 2)
}

export function makeModel() {
  const { group, body } = cabinet('MITS Altair 8800')
  const fixed = place(body, new T.Group(), 0, 0, 0)
  chassis(fixed)
  plate(body, width, height, face(), mid)
  const hardware = place(fixed, new T.Group(), -width / 2, mid + height / 2, 0)
  const live = place(body, new T.Group(), -width / 2, mid + height / 2, 0)
  const bulbs = lamps(live, 7.7, 'red')
  const black = finish(0x100f12), rim = finish(0x57575d, 0.3, 0.3)
  function light(x: number, y: number, lit: (s: PanelState) => boolean) {
    disc(hardware, rim, x, -y, 0.4, 9.4, 1)
    disc(hardware, black, x, -y, 1.3, 8.9, 1.5)
    bulbs.add(x, y, lit)
  }
  status.forEach((label, i) => light(statusX(i), 77, (s) => !!s.lights[label]))
  light(statusX(0), 166, (s) => !!s.lights.WAIT)
  light(statusX(1), 166, (s) => !!s.lights.HLDA)
  for (const { x, bit } of bits) {
    light(x, 166, (s) => !!(s.address & (1 << bit)))
    if (bit < 8) light(x, 77, (s) => !!(s.data & (1 << bit)))
  }
  const illuminate = bulbs.build()
  const alloy = finish(0xf4f3e9, 0.21, 0.68), shaft = switchHandle()
  function lever(x: number, y: number) {
    disc(hardware, black, x, -y, 1, 10.7, 2)
    disc(hardware, rim, x, -y, 3, 9.5, 4, 6)
    disc(hardware, black, x, -y, 5.5, 6.2, 3)
    return place(live, new T.Mesh(shaft, alloy), x, -y, 6)
  }
  const data = bits.map(({ x, bit }) => {
    const toggle = lever(x, 254)
    toggle.userData.action = 'bit' + bit
    target(live, 'bit' + bit, x, -254, 5, 44, 80, 10)
    return { bit, toggle }
  })
  const functions = controls.map(({ x, up, down }) => {
    const toggle = lever(x, 345)
    const latching = up === 'power' || up === 'stop' || up === 'protect'
    const d = latching ? 10 : 44
    target(live, up, x, -322, d / 2, 86, 46, d)
    target(live, down, x, -368, d / 2, 86, 46, d)
    return { toggle, up, down, latching }
  })
  batch(fixed)
  function update(state: PanelState) {
    illuminate(state)
    for (const { bit, toggle } of data) toggle.rotation.x = state.switches & (1 << bit) ? -0.48 : 0.48
    for (const { toggle, up, down, latching } of functions) {
      const direction = up === 'power' ? state.power ? 1 : -1
        : up === 'stop' ? state.running ? 1 : -1
        : up === 'protect' ? state.lights.PROT ? -1 : 1
        : state.pressed === up ? -1 : state.pressed === down ? 1 : 0
      toggle.rotation.x = direction * 0.48
      // A tap on the handle throws it the other way, while either printed
      // legend still commands the direction it names.
      if (latching) toggle.userData.action = direction === 1 ? up : down
    }
  }
  return { group, update }
}
