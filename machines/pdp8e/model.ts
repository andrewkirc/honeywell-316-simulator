import * as T from 'three'
import { turnedFace } from './hardware'
import type { PanelState } from '../../src/computer'
import { artwork, batch, bezel, block, cabinet, disc, finish, lamps, place, plate, target } from '../../src/model-parts'

// Tabletop 8/E. Dimensions from DEC-8E-HMM1A-D-D §1.2.2.
// Panel reference: https://rcsri.org/collection/pdp-8e/
// Artwork and all geometry are generated here, including the screened legends.
const width = 1200, height = 520, mid = 398
const column = (i: number) => 308 + i * 37
const rust = '#963f1d', gold = '#bf8a18', white = '#f4efdf'
const columns = [rust, gold, rust, gold]
const positions = ['STATE', 'STATUS', 'AC', 'MD', 'MQ', 'BUS'].map((name, i) => ({
  name, x: [813, 801, 798, 798, 801, 813][i], y: 254 + 17 * i,
}))
const keys = [
  { x: 234, id: 'sw', words: ['SW'], color: gold },
  ...Array.from({ length: 12 }, (_, i) => ({
    x: column(i), id: 'bit' + (11 - i), words: [String(i)], color: columns[Math.floor(i / 3)],
  })),
  { x: 790, id: 'load', words: ['ADDR', 'LOAD'], color: rust },
  { x: 827, id: 'ext', words: ['EXTD', 'ADDR', 'LOAD'], color: gold },
  { x: 901, id: 'reset', words: ['CLEAR'], color: rust },
  { x: 938, id: 'run', words: ['CONT'], color: gold },
  { x: 975, id: 'exam', words: ['EXAM'], color: rust },
  { x: 1012, id: 'stop', words: ['HALT'], color: gold },
  { x: 1049, id: 'step', words: ['SING', 'STEP'], color: rust },
  { x: 1123, id: 'dep', words: ['DEP'], color: gold },
]

function face() {
  return artwork(width, height, 3, (c) => {
    const glass = c.createLinearGradient(0, 0, 200, height)
    glass.addColorStop(0, '#141215')
    glass.addColorStop(.12, '#1e1b1e')
    glass.addColorStop(.64, '#161317')
    glass.addColorStop(1, '#0f0d10')
    c.fillStyle = glass
    c.fillRect(0, 0, width, height)
    c.lineWidth = 2
    c.strokeStyle = white
    function cell(x: number, y: number, w: number, h: number, color: string) {
      c.fillStyle = color
      c.fillRect(x, y, w, h)
      c.strokeRect(x, y, w, h)
    }
    function label(s: string, x: number, y: number, size = 11, max = width) {
      c.font = 'bold ' + size + 'px Arial, sans-serif'
      c.fillStyle = white
      c.fillText(s, x, y + 0.6, max)
    }
    cell(57, 50, 1086, 50, rust)
    cell(57, 100, 1086, 16, gold)
    for (const [i, letter] of [...'digital'].entries()) {
      cell(116 + i * 28, 50, 28, 50, rust)
      label(letter, 130 + i * 28, 73, 42, 24)
    }
    // Circular strokes of the outlined PDP logotype.
    for (const [i, x] of [349, 373, 397].entries()) {
      c.beginPath()
      c.arc(x, 75, 10.8, 0, 2 * Math.PI)
      c.stroke()
      c.beginPath()
      c.arc(x, 75, 7.2, 0, 2 * Math.PI)
      c.stroke()
      cell(i === 1 ? x + 10 : x - 14, i === 1 ? 55 : 64, 3.5, 31, rust)
    }
    label('8', 418, 75, 37)
    label('e', 442, 73, 43)
    c.beginPath()
    c.moveTo(425, 95)
    c.lineTo(435, 57)
    c.stroke()
    c.font = '14px "Century Gothic", Arial, sans-serif'
    c.fillText('digital equipment corporation · maynard, massachusetts', 285, 108, 338)

    label('MEMORY  ADDRESS', 511.5, 147, 12)
    cell(174, 157, 110, 16, gold)
    label('EMA', 229, 165)
    cell(843, 157, 39, 16, rust)
    label('RUN', 862.5, 165)
    columns.forEach((color, i) => {
      const x = column(3 * i) - 18.5
      cell(x, 157, 111, 16, color)
      c.strokeRect(x, 173, 111, 73)
    })
    const state = ['F', 'D', 'E', 'IR0', 'IR1', 'IR2', 'MD DIR', 'DATA CONT', 'SW', 'PAUSE', 'BRK PROG', 'BRK']
    const status = ['LINK', 'GT', 'INT BUS', 'NO INT', 'ION', 'UM', 'IF0', 'IF1', 'IF2', 'DF0', 'DF1', 'DF2']
    for (let i = 0; i < 12; i++) {
      const x = column(i), color = columns[Math.floor(i / 3)]
      for (const [row, s] of [state[i], status[i]].entries()) {
        const y = 246 + 19 * row
        cell(x - 18.5, y, 37, 19, color)
        const lines = s.split(' ')
        lines.forEach((line, j) => label(line, x, y + (lines.length === 1 ? 10 : 5 + 9 * j), 9.5, 31))
      }
      cell(x - 18.5, 284, 37, 63, color)
      label(String(i), x, 295, 13)
    }
    // Opaque mask behind the glass with individual lamp apertures.
    for (const [x, y] of [[195, 188], [232, 188], [269, 188], [862.5, 188],
      ...Array.from({ length: 24 }, (_, i) => [column(i % 12), i < 12 ? 188 : 227])]) {
      c.fillStyle = '#0b0a0b'
      c.beginPath()
      c.arc(x, y, 9.6, 0, Math.PI * 2)
      c.fill()
    }
    c.textAlign = 'left'
    for (const { name, x, y } of positions) {
      label(name, 739, y, 10, 32)
      c.beginPath()
      c.moveTo(773, y)
      c.lineTo(x, y)
      c.lineTo(824, 298)
      c.stroke()
    }
    c.textAlign = 'center'
    for (const [i, s] of ['OFF', 'POWER', 'PANEL'].entries()) {
      cell(65.5 + i * 37, 383, 37, 90, i === 1 ? gold : rust)
      label(s, 84 + i * 37, 393, 9.5, 34)
    }
    label('LOCK', 158, 403, 9.5)
    c.strokeRect(60, 382, 122, 96)
    for (const [x, y, radius] of [[121, 442, 33], [824, 298, 30]]) {
      const contact = c.createRadialGradient(x, y, radius * .65, x, y, radius)
      contact.addColorStop(0, '#010101ef')
      contact.addColorStop(1, '#01010100')
      c.fillStyle = contact
      c.fillRect(x - radius, y - radius, radius * 2, radius * 2)
    }
    for (const [x, n] of [[234, 1], [308, 12], [790, 2], [901, 5], [1123, 1]]) {
      c.strokeRect(x - 24, 382, 37 * n + 11, 96)
    }
    cell(289.5, 382, 444, 15, rust)
    label('SWITCH REGISTER', 511.5, 390, 12.5)
    cell(882.5, 382, 74, 15, rust)
    label('START', 919.5, 390, 12.5)
    for (const { x, id, words, color } of keys) {
      const bit = id.startsWith('bit')
      const top = bit || id === 'reset' || id === 'run' ? 397 : 382
      cell(x - 18.5, top, 37, 416 - top, color)
      words.forEach((s, j) => label(s, x, top + 5 + (bit ? 4 : 1) + j * 10, bit ? 13 : 9.5, 32))
      const shade = c.createLinearGradient(0, 416, 0, 473)
      shade.addColorStop(0, '#090608')
      shade.addColorStop(1, '#3c3024')
      c.fillStyle = shade
      c.fillRect(x - 18, 417, 36, 55)
      c.fillStyle = '#837a6a'
      c.fillRect(x - 18, 472, 36, .8)
    }
  })
}

function chassis(frame: T.Group) {
  // DEC-8E-HMM1A, figs 1-1 and 2-1, and DEC-PDP8E-IPB-1, fig 3.
  // The removable super cover wraps the top, sides and back. Its two
  // framed filter mats sit below the shoulder of the cover.
  const ivory = finish(0xe4dfcb, .43), base = finish(0x211f22), dark = finish(0x0e0d0f)
  const steel = finish(0x908f89, .5, .4), screw = finish(0xe4ded0, .26, .55)
  const rim = finish(0xc3bdab, .45, .17)
  const depth = 1260 * 24 / 19
  const rear = 25 - depth
  function fastener(parent: T.Group, x: number, y: number, z: number) {
    disc(parent, dark, x, y, z, 10, 3, 12)
    disc(parent, screw, x, y, z + 2, 7, 3, 12)
    for (const a of [.4, .4 + Math.PI / 2])
      block(parent, dark, x, y, z + 4, 10, 2, .7).rotation.z = a + x
  }
  block(frame, base, 0, 54, (rear - 38) / 2, 1220, 96, -rear - 53, 4)
  block(frame, dark, 0, 101, (rear - 53) / 2, 1200, 9, -rear - 78)
  block(frame, ivory, 0, 399, (rear - 68) / 2, 1220, 594, -rear - 68, 9)
  block(frame, dark, 0, mid, -35, 1254, 586, 64, 12)
  // Cast console rim, inner bevel and the thin gasket against the mask.
  bezel(frame, rim, mid, 1257, 590, 29, 57, 29, 3)
  bezel(frame, ivory, mid, 1260, 596, 13, 72, 24, 25)
  bezel(frame, finish(0xd3cebd), mid, 1239, 575, 13, 34, 26, 14)
  bezel(frame, finish(0x373330), mid, 1218, 546, 10, 6, 25, 1)
  // The filter is a fine expanded screen over dark fibrous stock. Repeating
  // its small punched lozenges avoids thousands of separate meshes.
  const screen = artwork(64, 48, 1, c => {
    c.fillStyle = '#141416'
    c.fillRect(0, 0, 64, 48)
    for (let row = -1; row <= 8; row++) {
      for (let col = -1; col <= 4; col++) {
        const x = 16 * col + (row % 2) * 8, y = 6 * row
        c.fillStyle = '#08080a'
        c.beginPath()
        c.moveTo(x - 7, y)
        c.lineTo(x, y - 5)
        c.lineTo(x + 7, y)
        c.lineTo(x, y + 5)
        c.fill()
        c.strokeStyle = '#49494b'
        c.beginPath()
        c.moveTo(x - 7, y)
        c.lineTo(x, y + 5)
        c.lineTo(x + 7, y)
        c.stroke()
      }
    }
  })
  screen.wrapS = screen.wrapT = T.RepeatWrapping
  screen.repeat.set(22, 8)
  const media = new T.MeshStandardMaterial({ map: screen, roughness: .88 })
  for (const side of [-1, 1]) {
    const wall = place(frame, new T.Group(), side * 609.5, 326, -798)
    wall.rotation.y = side * Math.PI / 2
    block(wall, dark, 0, 0, 1, 1228, 350, 6, 3)
    block(wall, rim, 0, 0, 7, 1222, 343, 9, 4)
    block(wall, dark, 0, 0, 12, 1187, 309, 2)
    bezel(wall, ivory, 0, 1218, 340, 17, 5, 18, 18)
    place(wall, new T.Mesh(new T.PlaneGeometry(1186, 307), media), 0, 0, 13.5)
    for (const x of [-600, 600]) {
      block(wall, steel, x, 0, 19, 10, 71, 2)
      block(wall, base, x, 0, 20, 5, 55, 1)
    }
    for (const x of [-460, 460]) fastener(wall, x, -257, 1)
  }
  // No rear fan bank on the tabletop model. The two museum leads emerge
  // along the lower rear edge of the cover, aligned to the shared desk.
  const back = place(frame, new T.Group(), 0, 0, rear)
  back.rotation.y = Math.PI
  block(back, rim, 0, 112, -2, 1192, 18, 6, 2)
  block(back, base, 0, 86, -3, 1187, 31, 6)
  for (const x of [-562, 562]) fastener(back, x, 85, 2)
  for (const x of [-369, 314]) {
    block(back, dark, x, 140, 2, 140, 91, 5, 2)
    block(back, steel, x, 151, 6, 137, 33, 12, 3)
    block(back, dark, x, 170, 9, 52, 19, 16, 3)
    for (const offset of [-54, 54]) fastener(back, x + offset, 152, 14)
    disc(back, dark, x, 179, 9, 23, 19)
    disc(back, base, x, 179, 19, 19, 11)
    disc(back, dark, x, 179, 25, 16, 2)
  }
  for (const x of [-500, 500]) for (const z of [-142, -1410])
    disc(frame, dark, x, 5, z, 30, 10).rotation.x = -Math.PI / 2
}

// An injection-moulded paddle with a wide hinge and a tapered, rounded toe.
function toggle() {
  // Cross-sections through the broad root, chamfered shoulders and narrower
  // finger end. Each edge has its own normal to preserve the molding flats.
  const sections = [[0, 16.5, 4.8], [15, 17, 4.7], [48, 13.9, 3.1], [57, 12.6, 3.1], [59, 11.2, 1.9]]
  const points = sections.flatMap(([z, w, h]) => [
    [-w + 1, h, z], [-w, h - 1, z], [-w, 1 - h, z], [-w + 1, -h, z],
    [w - 1, -h, z], [w, 1 - h, z], [w, h - 1, z], [w - 1, h, z],
  ])
  const indices: number[] = []
  for (let j = 0; j < sections.length - 1; j++) {
    for (let k = 0; k < 8; k++) {
      const a = 8 * j + k, b = 8 * j + (k + 1) % 8
      indices.push(a, b, b + 8, a, b + 8, a + 8)
    }
  }
  const last = points.length - 8
  for (let i = 1; i < 7; i++) indices.push(0, i + 1, i, last, last + i, last + i + 1)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(indices.flatMap(i => points[i]), 3))
  geo.computeVertexNormals()
  return geo
}

export function makeModel() {
  const { group, body } = cabinet('DEC PDP-8/E')
  const fixed = place(body, new T.Group(), 0, 0, 0)
  chassis(fixed)
  const mask = plate(body, width, height, face(), mid)
  mask.material.roughness = .39
  mask.material.emissiveIntensity = .22
  const hardware = place(fixed, new T.Group(), -width / 2, mid + height / 2, 0)
  const live = place(body, new T.Group(), -width / 2, mid + height / 2, 0)
  const bulbs = lamps(live, 9, 'amber')
  for (let i = 0; i < 3; i++) bulbs.add(195 + i * 37, 188, () => false) // No extended memory in this machine.
  bulbs.add(862.5, 188, (s) => s.running)
  for (let i = 0; i < 12; i++) {
    const bit = 1 << (11 - i)
    bulbs.add(column(i), 188, (s) => !!(s.address & bit))
    bulbs.add(column(i), 227, (s) => !!(s.data & bit))
  }
  const illuminate = bulbs.build()
  const alloy = finish(0xd3ccb6, .3, .56), steel = finish(0xe0dcd6, .27, .55)
  const black = finish(0x171417, .37), flutes = finish(0x363336)
  // Tubular lock. The key bow lies edge-on when vertical and has a real
  // opening through it, visible when the cabinet is rotated off-axis.
  const lock = place(hardware, new T.Group(), 121, -442, 0)
  disc(lock, black, 0, 0, 1, 26, 3, 36)
  disc(lock, steel, 0, 0, 6, 23, 8, 36)
  disc(lock, alloy, 0, 0, 10, 20, 3, 36)
  disc(lock, black, 0, 0, 12, 14, 2)
  disc(lock, steel, 0, 0, 13, 10, 2)
  const key = place(live, new T.Group(), 121, -442, 13)
  key.name = 'Console key'
  block(key, black, 0, -13, 0, 4, 6, 3)
  disc(key, alloy, 0, 0, 7, 12, 13)
  disc(key, steel, 0, 0, 15, 13, 4)
  disc(key, alloy, 0, 0, 19, 10, 5)
  const bow = new T.Shape()
  bow.moveTo(15, -7)
  bow.lineTo(31, -15)
  bow.lineTo(48, -15)
  bow.lineTo(54, -9)
  bow.lineTo(54, 9)
  bow.lineTo(48, 15)
  bow.lineTo(31, 15)
  bow.lineTo(15, 7)
  bow.closePath()
  const hole = new T.Path()
  hole.absellipse(45, 0, 3.8, 8.5, 0, Math.PI * 2, true, 0)
  bow.holes.push(hole)
  const bowShape = new T.ExtrudeGeometry(bow, {
    depth: 2, curveSegments: 8, bevelSize: .6, bevelThickness: .6, bevelSegments: 2,
  }).translate(0, 0, -1).rotateY(-Math.PI / 2)
  place(key, new T.Mesh(bowShape, alloy), 0, 0, 0)
  batch(key)
  target(live, 'power', 121, -430, 32, 116, 93, 64)

  const knob = place(hardware, new T.Group(), 824, -298, 0)
  disc(knob, black, 0, 0, 18, 22, 35, 40)
  for (let i = 0; i < 32; i++) {
    const a = i * Math.PI / 16
    disc(knob, flutes, 22 * Math.sin(a), 22 * Math.cos(a), 18, 1.25, 33, 6)
  }
  disc(knob, steel, 0, 0, 36, 19, 4, 40)
  place(knob, new T.Mesh(new T.CircleGeometry(17.6, 40), turnedFace()), 0, 0, 38.4)
  const dial = place(live, new T.Group(), 824, -298, 39)
  dial.name = 'Display selector'
  disc(dial, black, 0, 12.5, 0, 3.4, 1)
  disc(dial, steel, 0, 12.5, .6, 2.1, .6)
  target(live, 'select', 797, -298, 22, 126, 103, 45)

  const paddle = toggle()
  const orange = finish(0xd25a22, .36), yellow = finish(0xedab19, .35)
  const terra = finish(0xad461c, .44), amber = finish(0xcf8711, .44)
  const paddles = keys.map(({ x, id, color }) => {
    const plastic = color === gold ? yellow : orange
    block(hardware, black, x, -443, 1, 36.8, 54, 6)
    block(hardware, color === gold ? amber : terra, x, -443, 4, 35, 49, 8, 2)
    disc(hardware, plastic, x, -422, 7, 6, 34, 12).rotation.y = Math.PI / 2
    const lever = place(live, new T.Mesh(paddle, plastic), x, -420, 7)
    lever.userData.action = id
    lever.name = id
    // Keep the printed legend target behind the lever. Otherwise a paddle
    // on the far side may catch taps on its neighbour in the oblique view.
    target(live, id, x, -432, 7, 36.8, 91, 14)
    return { lever, id }
  })
  batch(fixed)
  function update(state: PanelState) {
    illuminate(state)
    key.rotation.z = state.power ? 0 : Math.PI / 3
    const { x, y } = positions[state.lights.select] || positions[0]
    dial.rotation.z = Math.atan2(824 - x, 298 - y)
    for (const { lever, id } of paddles) {
      const up = id.startsWith('bit') ? !!(state.switches & (1 << Number(id.slice(3))))
        : id === 'sw' ? !!state.lights.sw
        : id === 'dep' ? state.pressed === id
        : id === 'stop' ? !state.running
        : state.pressed !== id
      lever.rotation.x = up ? 0.09 : 0.82
    }
  }
  return { group, update }
}
