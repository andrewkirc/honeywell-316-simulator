import * as T from 'three'
import { printedSurface, surface } from '../../src/finishes'
import { artwork, batch, bezel, block, cabinet, disc, finish, lamps, place, plate, target } from '../../src/model-parts'
import type { Cabinet } from '../../src/workbench-view'
import type { PanelState } from '../../src/computer'
import { serialHeader, wire } from './harness'

// KY11-D programmer's console on the 21-inch BA11-F chassis. DEC Processor
// Handbook (1973), §§8.2, 9.3. EK-11040-TM-002 figures 6-1 through 6-4.
// Layout, module pulls, fans, and distribution loom drawn from reference
// photographs at https://www.vintagecomputer.net/digital/pdp11-40/ and
// https://www.vintagecomputer.net/digital/PDP11-40_full-height/.
// The rack slides are shown outside the rack to expose the service side.
const point = 1260 / 19
const w = 1164, h = 414, top = 21 * point - 101
const x = (i: number) => -486 + 36 * i
const keyX = -505
const slots = ['', 'M7238', 'M7232', 'M7231', 'M7233', 'M7235', 'M7234', 'M7236', 'M7800']
const white = '#fff9ee', red = '#ac3452', plum = '#81536b'
const keys = [
  ...Array.from({ length: 18 }, (_, i) => ({
    i, id: 'bit' + (17 - i), text: String(17 - i), dark: !!(Math.floor(i / 3) % 2),
  })),
  { i: 20, id: 'load', text: 'LOAD ADRS', dark: false },
  { i: 21, id: 'exam', text: 'EXAM', dark: true },
  { i: 22, id: 'cont', text: 'CONT', dark: false },
  { i: 23, id: 'enable', text: 'ENABLE HALT', dark: true },
  { i: 24, id: 'start', text: 'START', dark: false },
  { i: 27, id: 'dep', text: 'DEP', dark: false },
]
const flags = ['run', 'bus', 'user', 'proc', 'console', 'virtual']
const flagX = (i: number) => 253 + (i % 3) * 78
const flagY = (i: number) => 215 + 37 * Math.floor(i / 3)

// The narrow outlined wordmark has three touching circular bowls and stems.
function wordmark(c: CanvasRenderingContext2D) {
  c.save()
  c.translate(234, 122)
  const ink = '#25212a'
  const paths = new Path2D()
  for (const [i, a] of [17, 49, 81, 176].entries()) {
    paths.moveTo(a + 13.8, 0)
    paths.arc(a, 0, 13.8, 0, Math.PI * 2)
    if (i === 3) continue
    const side = i === 1 ? -1 : 1
    paths.moveTo(a - 13.8 * side, -16 * side)
    paths.lineTo(a - 13.8 * side, 29 * side)
  }
  paths.moveTo(139, -27)
  paths.lineTo(121, 29)
  paths.moveTo(149, 16)
  paths.lineTo(149, -14)
  paths.lineTo(130, 8)
  paths.lineTo(159, 8)
  c.lineJoin = 'round'
  c.strokeStyle = white
  c.lineWidth = 6.6
  c.stroke(paths)
  c.strokeStyle = ink
  c.lineWidth = 3.3
  c.stroke(paths)
  c.fillStyle = white
  for (const a of [98, 114]) {
    c.beginPath()
    c.moveTo(a - 5, -11)
    c.quadraticCurveTo(a + 1, -11, a + 3, -16)
    c.lineTo(a + 9, -16)
    c.lineTo(a + 9, 16)
    c.lineTo(a + 1, 16)
    c.lineTo(a + 1, -6)
    c.lineTo(a - 5, -6)
    c.fill()
  }
  c.restore()
}

function consoleMask() {
  return artwork(w, h, 3, c => {
    c.translate(w / 2, 0)
    const glass = c.createLinearGradient(-510, 0, 320, h)
    glass.addColorStop(0, '#1b1921')
    glass.addColorStop(.46, '#2d2631')
    glass.addColorStop(.81, '#27202a')
    glass.addColorStop(1, '#1b171e')
    c.fillStyle = glass
    c.fillRect(-w / 2, 0, w, h)
    function tile(a: number, b: number, width: number, height: number, color: string, corners: number | number[]) {
      c.beginPath()
      c.roundRect(a, b, width, height, corners)
      c.fillStyle = color
      c.fill()
    }
    function label(name: string, a: number, b: number, size: number, width = 90) {
      c.font = 'bold ' + size + 'px Arial, sans-serif'
      c.fillStyle = white
      c.fillText(name, a, b + .9, width)
    }
    wordmark(c)
    for (const row of [0, 1]) {
      const a = row ? 2 : 0, y = row ? 200 : 87
      for (let i = a; i < 18; i++) {
        const left = x(i) - 16.5
        const color = Math.floor(i / 3) % 2 ? plum : red
        tile(left, y, 33, 66, '#141318', 6)
        tile(left + 2, y + 27, 29, 35, '#1c151c', 6)
        const start = i === a || !(i % 3)
        tile(left - (start ? 0 : 2), y, start ? 33 : 35, 17, color,
          [i === a ? 7 : 0, i === 17 ? 7 : 0, 0, 0])
      }
      // Low byte, operand fields and the leading single bit on DATA.
      if (row) for (const i of [4, 7, 10]) {
        const a = x(i) - 18
        c.fillStyle = '#17141b'
        c.beginPath()
        c.moveTo(a - 7, y + 17)
        c.quadraticCurveTo(a, y + 17, a, y + 6)
        c.quadraticCurveTo(a, y + 17, a + 7, y + 17)
        c.fill()
      }
      label(row ? 'DATA' : 'ADDRESS', row ? 112 : 102, y + 8, 12)
    }
    tile(215, 196, 278, 75, '#18151b', 8)
    for (const [i, name] of flags.entries()) {
      const a = flagX(i), b = flagY(i)
      tile(a - 11.5, b - 12, 23, 24, '#21151a', 6)
      label(name.toUpperCase(), a + (i === 4 || i === 5 ? 38 : 31), b, 10.3, 50)
    }
    label('POWER', keyX - 38, 201, 8.8)
    label('LOCK', keyX + 39, 201, 8.8)
    label('OFF', keyX - 36, 261, 8.8)
    const shade = c.createRadialGradient(keyX, 231, 17, keyX, 231, 31)
    shade.addColorStop(0, '#060407')
    shade.addColorStop(1, '#06040700')
    c.fillStyle = shade
    c.fillRect(keyX - 32, 199, 64, 64)
    for (const { i, id, text, dark } of keys) {
      const a = x(i), fill = dark ? plum : red
      const start = i < 18 ? !(i % 3) : i === 20 || i === 27
      const end = i < 18 ? i % 3 === 2 : i === 24 || i === 27
      const l = start ? 7 : 0, r = end ? 7 : 0
      tile(a - 16.6, 351, 33.2, 44, fill, [l || (i >= 20 ? 6 : 0), r || (i >= 20 ? 6 : 0), r, l])
      if (id === 'enable') tile(a - 17, 371, 34, 4, '#251e27', 0)
      const words = text.split(' ')
      words.forEach((word, j) => label(word, a, 373 + (j - (words.length - 1) / 2) *
        (id === 'enable' ? 23 : 10), i < 18 ? 12 : 9.2, 30))
    }
  })
}

function castMark() {
  return artwork(797, 55, 2, c => {
    c.fillStyle = '#ded9ce'
    c.fillRect(0, 0, 797, 55)
    for (const d of [1, -1, 0]) {
      c.fillStyle = c.strokeStyle = d < 0 ? '#fff9ef' : d ? '#857f77' : '#ded9ce'
      c.lineWidth = 1.4
      for (const [i, glyph] of [...'digital'].entries()) {
        c.strokeRect(36 + i * 17, 10 + d, 17, 34)
        c.font = 'bold 24px Arial'
        c.fillText(glyph, 44.5 + i * 17, 27 + d, 14)
      }
      c.font = '26px "Century Gothic", Arial'
      c.fillText('digital equipment corporation · maynard, massachusetts', 459, 29 + d, 565)
    }
  })
}

const black = finish(0x121215), slate = finish(0x303035), silver = finish(0xbdbdb7, .36, .62)
const ivory = finish(0xe1ddd0, .48), zinc = finish(0x938d80, .43, .55)
const ruby = finish(0x922346, .34), ink = finish(0x282428)
const shell = surface(finish(0x252427, .65), 'rubber')

function screw(part: T.Group, x: number, y: number, z: number) {
  disc(part, black, x, y, z, .117, .027, 12)
  disc(part, silver, x, y, z + .025, .095, .047, 12)
  for (const a of [.45, .45 + Math.PI / 2])
    block(part, slate, x, y, z + .05, .145, .025, .014).rotation.z = a + x
}

function chassis(base: T.Group) {
  // Local dimensions in inches. Each folded steel rail sits slightly
  // inboard of the 19-inch overlay, leaving clearance for slide travel.
  block(base, ink, 0, 10.5, -11.45, 16.8, 20.7, 22.7, .06)
  block(base, slate, 0, 10.5, -23.15, 16.97, 20.85, .84, .06)
  block(base, black, 0, .105, -11.9, 17.05, .21, 22.75, .05)
  // Front filler fastened below the KY11-D. A narrow warm-coloured
  // return surrounds the slightly inset, grained black face.
  block(base, finish(0xc5a775, .46), 0, 5.24, -.29, 18.94, 10.4, .52, .08)
  block(base, shell, 0, 5.24, -.034, 18.52, 9.98, .12, .055)
  for (const side of [-1, 1]) {
    const wall = place(base, new T.Group(), side * 8.4, 10.5, -11.85)
    wall.rotation.y = side * Math.PI / 2
    for (const y of [-9.15, 9.15]) {
      block(wall, zinc, 0, y, .01, 22.6, 1.98, .16)
      block(wall, silver, 0, y, .145, 21.65, 1.65, .18)
      block(wall, slate, 0, y, .244, 21.35, 1.41, .04)
      block(wall, zinc, .15, y, .315, 21.14, 1.14, .16)
      for (const k of [-9.93, -3.6, 3.6, 9.93]) screw(wall, k, y, .409)
    }
    for (const z of [-11, 11]) {
      block(wall, slate, z, 0, .11, .64, 16.34, .26)
      for (const y of [-7.76, -5.8, 5.8, 7.76]) screw(wall, z, y, .25)
    }
    if (side === -1) cards(wall)
    else {
      block(wall, zinc, 0, 0, .11, 21.26, 16.2, .15, .06)
      for (let i = 0; i < 5; i++) {
        const x = i * 4.06 - 8.12
        block(wall, slate, x, 0, .191, 3.98, 15.93, .1)
        block(wall, black, x, 0, .233, 3.62, 14.73, .05)
        for (let j = 0; j < 23; j++) {
          block(wall, ink, x, -7.32 + .66 * j, .275, 3.65, .36, .102).rotation.x = -.29
        }
        for (const y of [-7.58, 7.58]) screw(wall, x, y, .25)
      }
    }
  }
  const back = place(base, new T.Group(), 0, 0, -23.57)
  back.rotation.y = Math.PI
  for (const side of [-1, 1]) {
    block(back, zinc, side * 8.12, 10.5, .079, .64, 20.7, .16)
    for (let j = 0; j < 5; j++) screw(back, side * 8.12, .59 + j * 4.94, .16)
  }
  const supply = place(back, new T.Group(), -5.16, 0, 0)
  block(supply, ink, 0, 10.51, .06, 5.05, 20.4, .18)
  for (let k = 0; k < 4; k++) {
    const y = 2.38 + 4.03 * k
    block(supply, black, 0, y, .15, 4.97, 3.92, .12)
    for (let i = 0; i < 8; i++) {
      block(supply, slate, 0, y - 1.58 + i * .44, .219, 4.95, .25, .11)
      for (const x of [-1.1, 0, 1.1]) block(supply, slate, x, y - 1.35 + .44 * i, .221, .24, .23, .108)
    }
    for (const x of [-2.29, 2.29]) screw(supply, x, y, .23)
  }
  const label = plate(supply, 4.94, 3.83, artwork(494, 383, 1, c => {
    c.fillStyle = '#252429'
    c.fillRect(0, 0, 494, 383)
    c.fillStyle = '#f4efe2'
    c.font = 'bold 33px Arial'
    c.fillText('power supply', 117, 62)
    c.font = 'bold 29px Arial'
    c.fillText('h742 a', 81, 108)
    c.font = '18px Arial'
    c.fillText('115 VAC   50/60 HZ', 103, 142)
    c.fillText('1.1 KVA', 55, 171)
    c.fillText('ON', 309, 65)
    c.strokeStyle = c.fillStyle
    c.lineWidth = 2
    c.strokeRect(378, 20, 109, 339)
    c.font = 'bold 16px Arial'
    for (const [i, s] of ['CAUTION', 'AC & DC', 'OUTPUTS', 'PRESENT', 'WHEN LITE', 'IS ON', '', 'POWER ON'].entries())
      c.fillText(s, 432.5, 42 + i * 24, 98)
  }), 18.62)
  label.position.z = .19
  for (const x of [.34, .94]) {
    disc(supply, silver, x, 19.18, .24, .29, .08, 6)
    disc(supply, black, x, 19.18, .327, .226, .26)
    block(supply, black, x, 19, .481, .161, .43, .22).rotation.x = -.45
    for (const y of [18.49, 19.81]) screw(supply, x, y, .203)
  }
  block(supply, zinc, .64, 18.84, .6, .87, .129, .13)
  disc(supply, silver, 1.855, 17.8, .22, .313, .12)
  disc(supply, ruby, 1.855, 17.8, .32, .226, .17)
  const hatch = place(back, new T.Group(), 2.53, 10.5, 0)
  block(hatch, black, 0, 0, .079, 9.97, 20.38, .16)
  for (let k = 0; k < 2; k++) {
    const part = place(hatch, new T.Group(), 0, k ? 4.94 : -4.94, .16)
    block(part, ink, 0, 0, 0, 9.71, 9.76, .14, .04)
    for (const x of [-4.53, 4.53]) for (const y of [-4.5, 4.5]) screw(part, x, y, .1)
    for (let i = 0; i < 15; i++) {
      block(part, black, 0, 3.78 - .54 * i, .089, 8.1, .256, .05)
      block(part, slate, 0, 3.88 - .54 * i, .145, 8.1, .11, .115).rotation.x = -.21
    }
  }
  fanTray(base)
}

// The nine-slot KD11-A at the front, then core and peripheral cards.
// Only the visible edges and extractor handles are modelled, not a netlist.
function cards(wall: T.Group) {
  const green = finish(0x48573b), blue = finish(0x376398, .39), olive = finish(0x888844)
  block(wall, black, 0, 0, .025, 21.24, 16.51, .079)
  for (const side of [-1, 1]) {
    block(wall, ivory, 0, side * 7.78, .16, 21.2, .54, .343)
    disc(wall, silver, 0, side * 7.795, .361, .041, 21.2, 8).rotation.y = Math.PI / 2
  }
  const numbers = plate(wall, 4.93, .205, artwork(986, 41, 1, c => {
    c.font = 'bold 25px "Courier New", monospace'
    slots.forEach((part, i) => {
      if (!part) return
      c.fillStyle = '#bbb8ac'
      c.fillRect(891 - 111 * i, 0, 94, 41)
      c.fillStyle = '#652830'
      c.fillText(part, 938 - 111 * i, 22, 83)
    })
  }), 2.71)
  numbers.material.alphaTest = .15
  numbers.position.set(7.79, 2.71, .674)
  for (let i = 0; i < 36; i++) {
    const x = 10.01 - i * .555
    for (const y of [-7.78, 7.78]) block(wall, ivory, x - .217, y, .32, .074, .72, .35)
    if (i === 0 || i === 27 || i === 29) continue
    const bank = i < 8 ? 0 : i < 26 ? 1 : 2
    const hand = bank === 0 ? silver : i % 7 === 0 ? olive : ruby
    block(wall, green, x, 0, .211, .09, 15.4, .31)
    block(wall, zinc, x, 0, .38, .068, 15.32, .045)
    for (const y of [-5.68, 0, 5.68]) {
      block(wall, hand, x, y, .46, .126, 3.1, .211)
      block(wall, hand, x, y, .565, .353, .239, .203)
      for (const s of [-1, 1])
        block(wall, hand, x, y + s * 1.4, .47, .23, .16, .271).rotation.x = s * .3
    }
    for (let k = 0; k < 9; k++) {
      block(wall, k % 3 ? slate : black, x + .134, k * 1.55 - 6.1, .186, .22, .833, .14)
      block(wall, silver, x + .08, k * 1.55 - 6.1, .266, .079, .51, .035)
    }
    if (i < 9) block(wall, zinc, x, 2.71, .538, .482, .212, .235)
    if (i > 8 && i % 6 === 2) block(wall, blue, x, -3.08, .389, .33, 1.4, .147)
  }
  // Console ribbon, retained by the upper plastic comb.
  const ribbon = finish(0x95948f, .52)
  const strip = new T.CatmullRomCurve3([[10.56, 3.92, .08], [9.98, 3.92, .765], [8.95, 3.92, .813],
    [8.26, 3.92, .704], [7.9, 3.92, .441]].map(p => new T.Vector3(...p)))
  for (let i = 0; i < 16; i++) {
    const strand = new T.Mesh(new T.TubeGeometry(strip, 18, .054, 4), ribbon)
    place(wall, strand, 0, i * .104, 0)
  }
  serialHeader(wall, 5.57, 1.2)
  serialHeader(wall, -4.39, 1.2)
}

function fanTray(base: T.Group) {
  const tray = place(base, new T.Group(), 0, 20.86, -11.92)
  tray.rotation.x = -Math.PI / 2
  block(tray, ink, 0, 0, -.084, 17, 22.48, .159)
  const chart = plate(tray, 20.88, 4.88, artwork(2088, 488, 1, c => {
    c.fillStyle = '#d6d1b9'
    c.fillRect(0, 0, 2088, 488)
    c.fillStyle = c.strokeStyle = '#423e36'
    c.lineWidth = 1.3
    c.font = '18px Arial'
    for (let n = 0; n < 36; n++) {
      const x = 1992 - 55 * n
      c.strokeRect(x, 66, 55, 378)
      c.fillText(String(n + 1), x + 27.5, 87)
      c.fillRect(x, 106, 55, 1.5)
      c.fillRect(x, 385, 55, 1.5)
      c.save()
      c.translate(x + 27, 245)
      c.rotate(-Math.PI / 2)
      if (n < 9) c.fillText(n === 2 ? 'M7232    M7237    M787' : slots[n], 0, 0)
      else if (n % 3 === 0) c.fillText(n < 27 ? 'MEMORY   FROM ______ TO ______' : 'BUS ADRS  ________', 0, 0, 247)
      c.restore()
    }
    c.font = 'bold 21px Arial'
    for (const [text, x] of [['KD11-A  (CPU)', 1789], ['MEMORY', 1148], ['PERIPHERAL MODULES', 369]] as const)
      c.fillText(text, x, 39)
    c.font = '18px Arial'
    c.fillText('DIGITAL EQUIPMENT CORPORATION     ·     MODULE UTILIZATION AND CONFIGURATION', 475, 467)
  }), 0)
  chart.position.set(-5.34, 0, .018)
  chart.rotation.z = -Math.PI / 2
  chart.material.emissiveIntensity = .04
  for (let i = 0; i < 4; i++) {
    const y = 5.31 * i - 7.965
    const mat = i > 0 ? finish(0x376059) : finish(0x99968c)
    block(tray, black, 0, y, .017, 5.31, 5.24, .04)
    for (let j = 0; j < 7; j++) {
      const vane = place(tray, new T.Group(), 0, y, .045)
      vane.rotation.z = 2 * Math.PI * j / 7
      block(vane, slate, 0, 1.57, 0, 1.22, 1.24, .058).rotation.z = .38
    }
    disc(tray, mat, 0, y, .079, 1.12, .04, 32)
    for (let k = -15; k <= 15; k++) block(tray, ink, 0, y + k * .163, .129, 5.22, .074, .08)
    for (const u of [-2.52, -.83, .83, 2.52]) block(tray, ink, u, y, .13, .1, 5.1, .08)
    for (const u of [-2.41, 2.41]) for (const v of [-2.37, 2.37]) screw(tray, u, y + v, .165)
  }
  // The later horizontal power distribution panel with removable power
  // plugs and service loops visible above the steelwork.
  const cable = [0xa13e3c, 0x404247, 0xce9a40, 0x355b90, 0xdbd3bd].map(n => surface(finish(n), 'rubber'))
  for (let i = 0; i < 8; i++) {
    const y = -9.16 + i * 2.61
    const x = i % 2 ? 4.94 : 4.13
    block(tray, black, 5.35, y, .015, 4.79, 2.49, .04)
    block(tray, ivory, x, y, .171, 1.26, 1.03, .29)
    block(tray, ivory, x, y, .37, 1.09, .851, .236)
    block(tray, zinc, x + .51, y, .4, .216, .51, .229)
    for (const [j, mat] of cable.entries()) {
      const d = (j - 2) * .156
      wire(tray, mat, .07, [[x + d, y, .49], [x + d, y - .04, .88], [x + .49 + d, y - .18 + d, 1.11],
        [6.29, y - .17 + d, .97], [6.84 + d, y - .78, .64], [6.93 + d, y - 1.02, .32],
        [6.93 + d, y - 1.39, .12]], 18)
    }
    block(tray, ivory, 6.24, y - .186, .973, .115, .913, .215)
    screw(tray, 7.77, y, .08)
  }
}

// Solid wedge-shaped switch, with a broad pivot shoulder, curved front edge
// and a chamfer at the end. The unmarked spacers stay fixed in their slots.
function keycap() {
  const shape = new T.Shape()
  shape.moveTo(-4, 0)
  shape.lineTo(54, 0)
  shape.quadraticCurveTo(63, 0, 64, -5)
  shape.lineTo(65, -9)
  shape.quadraticCurveTo(66, -14, 61, -18)
  shape.lineTo(25, -44)
  shape.lineTo(-4, -43)
  shape.closePath()
  const geo = new T.ExtrudeGeometry(shape, { depth: 30, bevelThickness: 1.21, bevelSize: 1.23, bevelSegments: 2, curveSegments: 5 })
    .translate(0, 0, -15).rotateY(-Math.PI / 2)
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (1 - .111 * Math.max(0, p.getZ(i)) / 65))
  geo.computeVertexNormals()
  return geo
}

export function makeModel(): Cabinet {
  const { group, body } = cabinet('DEC PDP-11/40 · BA11-F')
  const fixed = place(body, new T.Group(), 0, 0, 0)
  const metal = place(fixed, new T.Group(), 0, 0, 0)
  metal.scale.setScalar(point)
  chassis(metal)
  const mid = top - h / 2
  const glass = plate(fixed, w, h, consoleMask(), mid)
  glass.material.roughness = .405
  glass.material.emissiveIntensity = .19
  printedSurface(glass.material, 'resin', w / point, h / point)
  block(fixed, ink, 0, mid, -41, 1256, 586, 80, 3)
  bezel(fixed, ivory, mid - 49, 1260, 569, 33, 102, 23, 57)
  bezel(fixed, finish(0xd5d1c1), mid - 49, 1228, 555, 36, 58, 20, 17)
  block(fixed, ivory, 0, 21 * point - 40, 8, 1260, 81, 100, 3)
  const mark = plate(fixed, 797, 55, castMark(), 21 * point - 40)
  mark.position.set(-215, 21 * point - 40, 58.4)
  mark.material.emissiveIntensity = .045
  printedSurface(mark.material, 'enamel', 12.02, .83)
  const shelf = 10.5 * point
  block(fixed, ivory, 0, shelf + 31, -27, 1258, 61, 73, 3)
  block(fixed, ivory, 0, shelf + 75, 14, 1258, 72, 45, 3).rotation.x = .62
  for (const side of [-1, 1]) block(fixed, ivory, side * 561, top - h - 31, 18, 40, 66, 60, 3)
  block(fixed, black, 0, top - h - 25, -7, 1092, 64, 16)
  const live = place(body, new T.Group(), 0, top, 0)
  const lampGroup = place(live, new T.Group(), 0, 0, 0)
  lampGroup.scale.z = .16
  const bank = lamps(lampGroup, 8.2, 'red')
  for (let i = 0; i < 18; i++) {
    const bit = 1 << (17 - i)
    bank.add(x(i), 133, p => !!(p.address & bit))
    if (i >= 2) bank.add(x(i), 246, p => !!(p.data & bit))
  }
  flags.forEach((name, i) => bank.add(flagX(i), flagY(i),
    // The processor clock keeps looping in the console microcode after a halt.
    p => name === 'run' ? p.power : !!p.lights[name]))
  const illuminate = bank.build()
  // The LED glow is seen through a dark printed acrylic sheet.
  lampGroup.traverse(part => {
    if (part instanceof T.InstancedMesh && part.material instanceof T.MeshBasicMaterial) {
      part.material.color.setHex(0xecbdaf)
      if (part.material.transparent) part.material.opacity = .66
    }
  })
  const lock = place(fixed, new T.Group(), keyX, top - 231, 0)
  disc(lock, black, 0, 0, 4, 23.5, 8, 36)
  disc(lock, slate, 0, 0, 8, 20.5, 6, 36)
  disc(lock, zinc, 0, 0, 11, 14.5, 3, 36)
  disc(lock, black, 0, 0, 13, 11, 3, 36)
  const key = place(live, new T.Group(), keyX, -231, 14)
  disc(key, silver, 0, 0, 7, 11.7, 14)
  disc(key, zinc, 0, 0, 15, 13, 4)
  const bow = new T.Shape()
  bow.moveTo(17, 6)
  bow.lineTo(30, 14)
  bow.lineTo(47, 14)
  bow.lineTo(52, 9)
  bow.lineTo(52, -9)
  bow.lineTo(47, -14)
  bow.lineTo(30, -14)
  bow.lineTo(17, -6)
  bow.closePath()
  const hole = new T.Path()
  hole.absellipse(44, 0, 3.5, 8, 0, Math.PI * 2, true, 0)
  bow.holes.push(hole)
  const shape = new T.ExtrudeGeometry(bow, { depth: 2.7, bevelSize: .65, bevelThickness: .48, bevelSegments: 2 })
    .translate(0, 0, -1.35).rotateY(-Math.PI / 2)
  place(key, new T.Mesh(shape, silver), 0, 0, 0)
  batch(key)
  target(live, 'power', keyX, -231, 34, 112, 102, 70)
  const cap = keycap(), cranberry = finish(0xc42342, .32), wine = finish(0x742144, .32)
  for (const i of [-1, 18, 19, 25, 26, 28]) {
    place(fixed, new T.Mesh(cap, ivory), x(i), top - h + 2, 3).rotation.x = .37
  }
  const toggles = keys.map(({ i, id, dark }) => {
    const plastic = dark ? wine : cranberry
    block(fixed, plastic, x(i), top - h - 25, 3, 34, 51, 13)
    const toggle = place(live, new T.Mesh(cap, plastic), x(i), -h + 2, 3)
    toggle.name = toggle.userData.action = id
    target(live, id, x(i), -401, 6, 35.95, 111, 12)
    return { toggle, i, id }
  })
  batch(fixed)
  function update(p: PanelState) {
    illuminate(p)
    key.rotation.z = p.power ? .72 : 2.28
    for (const { toggle, i, id } of toggles) {
      const up = i < 18 ? !!(p.switches & (1 << (17 - i))) :
        id === 'dep' ? p.pressed === 'dep' :
        id === 'enable' ? !!(p.lights.enable ?? p.running) :
        p.pressed !== id && !(id === 'cont' && (p.pressed === 'run' || p.pressed === 'step'))
      toggle.rotation.x = up ? -.16 : .42
    }
  }
  return { group, update }
}
