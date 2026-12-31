import * as T from 'three'
import type { PanelState } from '../../src/computer'
import { artwork, batch, bezel, block, cabinet, disc, finish, lamps, place, plate, target } from '../../src/model-parts'

// Tabletop 8/E. Dimensions from DEC-8E-HMM1A-D-D §1.2.2.
// Panel reference: https://rcsri.org/collection/pdp-8e/
// Artwork and all geometry are generated here, including the screened legends.
const width = 1200, height = 520, mid = 398
const column = (i: number) => 308 + i * 37
const rust = '#ac4318', gold = '#cd8a0d', white = '#fffae7'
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
    glass.addColorStop(0, '#292529')
    glass.addColorStop(0.48, '#1b171a')
    glass.addColorStop(1, '#110e11')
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
    label('8/e', 430, 74, 38, 48)
    label('digital equipment corporation · maynard, massachusetts', 283, 108, 13)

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
    }
  })
}

function chassis(frame: T.Group) {
  const ivory = finish(0xf6f0db), base = finish(0x24242a), dark = finish(0x100f14)
  const steel = finish(0x88847c, 0.56, 0.4), screw = finish(0xe4ded0, 0.26, 0.55)
  block(frame, base, 0, 74, -814, 1228, 142, 1532, 6)
  block(frame, base, 0, 403, -816, 1216, 517, 1524, 3)
  block(frame, steel, 0, 675, -819, 1230, 42, 1544, 4)
  block(frame, dark, 0, mid, -35, 1254, 586, 64, 12)
  bezel(frame, finish(0xe1dbcc), mid, 1260, 596, 31, 76, 28, 21)
  bezel(frame, ivory, mid, 1260, 596, 12, 4, 22, 25)
  // Perforated sheet over the backplane. Tiled holes and small reflected
  // lips keep this to two textured quads instead of thousands of meshes.
  const grille = artwork(32, 32, 2, (c) => {
    c.fillStyle = '#434142'
    c.fillRect(0, 0, 32, 32)
    for (let y = 4; y < 32; y += 8) for (let x = 4; x < 32; x += 8) {
      c.fillStyle = '#77726a'
      c.fillRect(x - 3, y - 1, 6, 5)
      c.fillStyle = '#100f11'
      c.fillRect(x - 3, y - 2, 6, 5)
    }
  })
  grille.wrapS = grille.wrapT = T.RepeatWrapping
  grille.repeat.set(44, 15)
  const perforated = new T.MeshStandardMaterial({ map: grille })
  for (const side of [-1, 1]) {
    const wall = place(frame, new T.Group(), side * 609, 398, -816)
    wall.rotation.y = side * Math.PI / 2
    block(wall, base, 0, 0, 0, 1510, 507, 8)
    place(wall, new T.Mesh(new T.PlaneGeometry(1494, 490), perforated), 0, 0, 4.5)
    for (const x of [-695, -374, -40, 295, 659]) {
      disc(wall, dark, x, -312, 6, 10, 3)
      disc(wall, screw, x, -312, 7, 6, 3)
      block(wall, base, x, -312, 9, 9, 2, 1).rotation.z = x
    }
    for (const x of [-743, 743]) block(wall, base, x, 0, 7, 21, 508, 7)
  }
  const back = place(frame, new T.Group(), 0, 400, -1578)
  back.rotation.y = Math.PI
  block(back, base, 0, 0, 1, 1220, 514, 6)
  place(back, new T.Mesh(new T.PlaneGeometry(881, 390), perforated), 118, 0, 5)
  for (const x of [-588, -347, 588]) {
    for (const y of [-226, 226]) disc(back, screw, x, y, 7, 8, 5)
  }
  for (const y of [105, -62]) {
    disc(back, dark, -470, y, 6, 74, 4, 40)
    for (let i = -4; i <= 4; i++) {
      block(back, base, -470, y + i * 15, 10, 2 * Math.sqrt(74 ** 2 - (i * 15) ** 2), 5, 3)
    }
  }
  block(back, dark, -470, -190, 8, 88, 51, 7, 3)
  for (const x of [-489, -451]) block(back, screw, x, -190, 13, 5, 14, 4)
  for (const x of [-500, 500]) for (const z of [-155, -1410]) disc(frame, dark, x, 5, z, 30, 10).rotation.x = -Math.PI / 2
}

// An injection-moulded paddle with a wide hinge and a tapered, rounded toe.
function toggle() {
  const profile = new T.Shape()
  profile.moveTo(-17.3, 0)
  profile.lineTo(-17.3, 17)
  profile.lineTo(-12.8, 57)
  profile.quadraticCurveTo(-12.4, 59, -10.8, 59)
  profile.lineTo(10.8, 59)
  profile.quadraticCurveTo(12.4, 59, 12.8, 57)
  profile.lineTo(17.3, 17)
  profile.lineTo(17.3, 0)
  return new T.ExtrudeGeometry(profile, {
    depth: 4, bevelThickness: 1.1, bevelSize: 0.9, bevelSegments: 3,
  }).translate(0, 0, -2).rotateX(Math.PI / 2)
}

export function makeModel() {
  const { group, body } = cabinet('DEC PDP-8/E')
  const fixed = place(body, new T.Group(), 0, 0, 0)
  chassis(fixed)
  plate(body, width, height, face(), mid)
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
  const alloy = finish(0xe8ddc0, 0.3, 0.52), steel = finish(0xe0dcd6, 0.27, 0.4)
  const black = finish(0x181519, 0.4), flutes = finish(0x484245)
  // Key switch and removable brass key.
  const lock = place(hardware, new T.Group(), 121, -442, 0)
  disc(lock, black, 0, 0, 1, 26, 3, 36)
  disc(lock, steel, 0, 0, 6, 23, 8, 36)
  disc(lock, black, 0, 0, 11, 17, 3)
  disc(lock, alloy, 0, 0, 14, 15, 4)
  const key = place(live, new T.Group(), 121, -442, 16)
  block(key, black, 0, 0, 0, 5, 23, 2)
  block(key, alloy, 0, 0, 10, 3, 14, 23, 1)
  block(key, alloy, 0, 0, 31, 5, 31, 29, 2)
  target(live, 'power', 121, -430, 32, 116, 93, 64)

  const knob = place(hardware, new T.Group(), 824, -298, 0)
  disc(knob, black, 0, 0, 18, 22, 35, 40)
  for (let i = 0; i < 32; i++) {
    const a = i * Math.PI / 16
    disc(knob, flutes, 22 * Math.sin(a), 22 * Math.cos(a), 18, 1.25, 33, 6)
  }
  disc(knob, steel, 0, 0, 36, 19, 4, 40)
  disc(knob, alloy, 0, 0, 38, 17.3, 1, 40)
  const dial = place(live, new T.Group(), 824, -298, 39)
  disc(dial, black, 0, 12.5, 0, 3.2, 1)
  block(dial, black, 0, 17, 0, 2, 6, 1)
  target(live, 'select', 797, -298, 22, 126, 103, 45)

  const paddle = toggle()
  const orange = finish(0xef5816, 0.46), yellow = finish(0xffaf0e, 0.46)
  const paddles = keys.map(({ x, id, color }) => {
    const plastic = color === gold ? yellow : orange
    block(hardware, plastic, x, -442, 1, 36, 50, 6, 2)
    disc(hardware, plastic, x, -421, 6, 7, 35).rotation.y = Math.PI / 2
    const lever = place(live, new T.Mesh(paddle, plastic), x, -420, 7)
    lever.userData.action = id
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
