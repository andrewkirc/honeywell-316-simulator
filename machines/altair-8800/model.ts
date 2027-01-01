import * as T from 'three'
import { printedSurface } from '../../src/finishes'
import type { PanelState } from '../../src/computer'
import { artwork, batch, bezel, block, cabinet, disc, finish, lamps, place, plate, target } from '../../src/model-parts'
import { dSub, fuse, optima, perforatedPanel, screw, serialPlate, toggleMount } from './hardware'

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
  { x: 826, top: 'AUX', bottom: '', up: 'programs', down: 'tapes' },
  { x: 916, top: 'AUX', bottom: '', up: 'debug', down: 'guide' },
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
  c.fillStyle = '#2277aa'
  c.fill(new Path2D('M67 418L135 410L88 456L99 428L98 440L119 417Z'))
  c.fillStyle = '#1b232e'
  c.save()
  c.translate(73, 422)
  c.scale(.51, .45)
  c.strokeStyle = '#172331'
  c.lineWidth = 4.8
  c.lineJoin = 'round'
  c.stroke(new Path2D('M0 25V0H8L10 11L12 0H20V25M29 0V25M36 0H54M45 0V25M78 0H61V12H78V25H61'))
  c.restore()
}

function face() {
  return artwork(width, height, 3, (c) => {
    const grey = c.createLinearGradient(0, 0, 80, 410)
    grey.addColorStop(0, '#35383b')
    grey.addColorStop(0.45, '#38393c')
    grey.addColorStop(1, '#414347')
    c.fillStyle = grey
    c.fillRect(0, 0, width, height)
    const edge = c.createLinearGradient(0, 0, 0, 26)
    edge.addColorStop(0, '#121416ba')
    edge.addColorStop(1, '#12141600')
    c.fillStyle = edge
    c.fillRect(0, 0, width, 26)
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
    c.fillStyle = '#191a1f88'
    c.fillRect(0, 402.5, width, 1.5)
    c.fillStyle = '#ffffffe0'
    c.fillRect(0, 404, width, .8)
    const ink = '#fffdef'
    c.strokeStyle = ink
    c.lineWidth = 1.73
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
    text('STATUS', 398, 102, 12, 65)
    text('WAIT', statusX(0), 147)
    text('HLDA', statusX(1), 147)
    for (const { x, bit } of bits) {
      if (bit < 8) text('D' + bit, x, 58)
      text('A' + bit, x, 147)
      text(String(bit), x, 232, 13)
      c.setLineDash([7, 6])
      if (bit < 8) line(x, 101, x, 137)
      line(x, 185, x, 220)
      c.setLineDash([])
      // The lower line groups octal digits. The upper line splits the
      // high byte (sense) and low byte (data) at the A8/A7 boundary.
      if (bit === 15 || bit % 3 === 2) line(x - 17, 282, bit === 15 ? x + 17 : x + 107, 282)
      if (bit === 7 || bit === 5 || bit === 2) line(x - 14, 276, bit === 7 ? x + 60 : x + 107, 276)
    }
    text('SENSE   SW.', 194, 234, 11, 70)
    line(231, 234, 244, 234)
    line(244, 234, 269, 276)
    line(269, 276, 691, 276)
    for (const x of [376, 533.5, 691]) line(x, 259, x, 276)
    for (const y of [276, 282]) {
      line(1076, y, 1088, y)
      line(1088, y, 1095, y - 5)
      line(1095, y - 5, 1143, y - 5)
    }
    text('Data', 1119, 264, 11)
    text('Address', 1119, 286, 11, 47)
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
  // 17 × 7 × 18 inch original Optima case. The blue pan rises behind the
  // bezel and wraps over the lower edge of the removable pale grey lid.
  const blue = finish(0x367fbd, .41, .11), enamel = finish(0xd3d4cc, .55, .04)
  const granite = finish(0x515153, .57, .22), dark = finish(0x191a1d)
  const unit = 1260 / 17
  bezel(frame, blue, mid, 1260, 516, 24, 84, 3, 16)
  block(frame, granite, 0, mid, -42, 1248, 506, 79, 6)
  block(frame, dark, 0, mid, -1.4, 1227, 483, 1.4, .6)
  block(frame, blue, 0, 95, -691, 1250, 177, 1253, 3)
  optima(frame, enamel, unit, 1260, 518, -68, -1317, 183.5, 16, 24, 2)
  for (const side of [-1, 1]) {
    for (const z of [-183, -1225])
      disc(frame, dark, side * 546, 5, z, 33, 10).rotation.x = -Math.PI / 2
  }

  // The two banks of four I/O punches and split bank of thirteen slots
  // are visible from inside the open case in the DVQ archive photo.
  const rear = place(frame, new T.Group(), 0, 265, -1318)
  rear.rotation.y = Math.PI
  perforatedPanel(rear, granite, 1235, 488, 54, 53, 13, 2, 22, 111, 3.9, 9.4, 26)
  block(rear, dark, 54, 53, -18, 392, 332, 4)
  for (const x of [-591, -362, -159, 240, 589]) for (const y of [-224, 224]) screw(rear, x, y, .12, 6.8)
  for (const x of [332, 496]) for (const y of [-41, 38, 117]) {
    if (x === 496 && (y === -41 || y === 38)) {
      dSub(rear, x, y, .13, unit, 25, enamel, false, y === 38)
    } else {
      // Spare apertures, recessed with a contrasting inner rolled edge.
      block(rear, dark, x, y, .32, 122, 31, .56)
      for (const d of [-1, 1]) {
        block(rear, granite, x + d * 60, y - 1, .8, 5.7, 35, .5).rotation.z = -.146 * d
        disc(rear, dark, x + d * 68, y, .79, 2.8, .65, 10)
      }
    }
  }
  // MITS supplied a bracket spanning two of the original I/O apertures.
  const bracket = finish(0xa4a49c, .42, .61)
  block(rear, bracket, 414, -120, 11.6, 323, 53, 3, 1.2)
  for (const side of [-1, 1]) {
    block(rear, bracket, 414, -120 + side * 25, 5.1, 323, 3, 10.4)
    screw(rear, 414 + side * 150, -120, 13.1, 6.2)
  }
  dSub(rear, 414, -120, 13.1, unit, 37, finish(0x437ba7))
  // Separate mains inlet, slotted fuse cap and an unnumbered period
  // identification tag. No serial number from a surviving kit is copied.
  serialPlate(rear, -350, -162, .58, 190)
  fuse(rear, -329, 147, 0, 19)
  disc(rear, dark, -478, 156, 5, 21, 11)
  disc(rear, granite, -478, 156, 14, 12.5, 13)
  for (const y of [97, 199]) screw(rear, -210, y, .15, 8.7)
  for (const x of [-532, -421]) for (const y of [-3, 64]) screw(rear, x, y, .15, 7.5)
}

function switchHandle() {
  const radii = [[0, 0], [4.35, 0], [3.65, 4], [2.36, 7], [3.11, 20], [4.1, 31], [4.08, 33], [3.69, 34], [2.92, 34.8], [1.39, 35.4], [0, 35.5]]
  return new T.LatheGeometry(radii.map(([r, z]) => new T.Vector2(r, z)), 18).rotateX(Math.PI / 2)
}

export function makeModel() {
  const { group, body } = cabinet('MITS Altair 8800')
  const fixed = place(body, new T.Group(), 0, 0, 0)
  chassis(fixed)
  const front = plate(body, width + 10, height + 10, face(), mid)
  // Keep legends on the switch grid even under the front extrusion.
  const frontUV = front.geometry.getAttribute('uv')
  for (let i = 0; i < frontUV.count; i++) frontUV.setXY(i,
    frontUV.getX(i) * (width + 10) / width - 5 / width, frontUV.getY(i) * (height + 10) / height - 5 / height)
  front.name = 'Rev. 1 switch and indicator legends'
  front.material.metalness = .12
  front.material.roughness = .39
  front.material.emissiveIntensity = .215
  printedSurface(front.material, 'enamel', 16.2, 6.2)
  // The nameplate has its own edge bevel and brushed aluminium response.
  block(fixed, finish(0xafb3b5, .33, .48), 0, 55, .51, 1209, 61, 1.8, .76)
  const strip = plate(body, width + 9, 60, front.material.map!, 55)
  strip.position.z = 1.59
  strip.material.metalness = .53
  strip.material.roughness = .36
  strip.material.emissiveIntensity = .12
  printedSurface(strip.material, 'brushed', 16.2, 6.2)
  const uv = strip.geometry.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * 60 / height - 5 / height)
  strip.name = 'MITS brushed aluminium badge'
  const hardware = place(fixed, new T.Group(), -width / 2, mid + height / 2, 0)
  const live = place(body, new T.Group(), -width / 2, mid + height / 2, 0)
  const bulbs = lamps(live, 7.7, 'red')
  const black = finish(0x250d10), rim = finish(0x5e1424, .24, .11)
  function light(x: number, y: number, lit: (s: PanelState) => boolean) {
    disc(hardware, black, x, -y, .43, 8.58, 1)
    disc(hardware, rim, x, -y, 1.4, 7.81, 1.7)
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
    toggleMount(hardware, x, -y, 0)
    return place(live, new T.Mesh(shaft, alloy), x, -y, 6.03)
  }
  const data = bits.map(({ x, bit }) => {
    const toggle = lever(x, 254)
    toggle.userData.action = 'bit' + bit
    target(live, 'bit' + bit, x, -254, 5, 44, 80, 10)
    return { bit, toggle }
  })
  const functions = controls.map(({ x, up, down }) => {
    const toggle = lever(x, 345)
    toggle.name = up + (up !== down ? ' / ' + down : '')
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
