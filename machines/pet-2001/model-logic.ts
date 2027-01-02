import * as T from 'three'
import { artwork, batch, block, disc, finish, place, target } from '../../src/model-parts'
import { base, black, brass, chrome, cream, quarterTurn, part, print, recess, rect,
  rubber, screw, steel, text, wire, type Point } from './model-parts'
import { hingeY, hingeZ } from './model-case'

const phenolic = finish(0x305e4f, .5)
const ceramic = finish(0xba622a, .58)
const epoxy = finish(0x242329, .46)
const jacket = finish(0x365287, .37)
const red = finish(0x982b22, .46)
const yellow = finish(0xd9a43e, .56)
const tin = finish(0xc3bfb0, .46, .51)

// Layout of assembly 320081. Coordinates are measured on the top of the
// board, from the rear left corner. The drawing is procedural, including
// the silkscreen, lands, parallel runs and component markings.
function boardSurface(board: T.Group) {
  block(board, phenolic, 127, -177, -1.1, 254, 354, 2.1, .9)
  print(board, 127, -177, .08, 253, 353, c => {
    rect(c, 0, 0, 254, 354, 0, '#326257')
    c.strokeStyle = '#c4c7a6'
    c.lineWidth = 1.25
    c.strokeRect(3, 3, 247, 347)
    for (let row = 0; row < 10; row++) {
      const y = [16, 45, 83, 116, 157, 184, 212, 239, 282, 325][row]
      text(c, 'ABCDEFGHIJ'[row], 244, y, 3.2, 2.4, '#f4e5bb')
      text(c, 'ABCDEFGHIJ'[row], 36, y, 3.2, 2.4, '#f4e5bb')
      const count = [11, 9, 6, 12, 7, 13, 5, 6, 8, 8][row]
      for (let j = 0; j < count; j++) {
        const start = 19 + ((j * 7 + row * 9) % 6) * 6, a = y + j * 1.22
        const mid = start + 17 + j * 2.7, end = 230 - (j % 4) * 11.5
        c.lineWidth = .54
        c.strokeStyle = j % 3 ? '#aab5a0' : '#cfccb0'
        c.beginPath()
        c.moveTo(start, a + 11)
        c.lineTo(mid, a + 11)
        c.lineTo(mid + 11, a)
        c.lineTo(end, a)
        c.lineTo(end + 4, a + 4)
        c.stroke()
        c.fillStyle = '#e3d5af'
        for (const [x, v] of [[start, a + 11], [end + 4, a + 4]]) {
          c.beginPath()
          c.arc(x, v, .92, 0, Math.PI * 2)
          c.fill()
        }
      }
    }
    c.lineWidth = .65
    for (let j = 0; j < 12; j++) {
      const x = 43 + j * 3.8
      c.beginPath()
      c.moveTo(x, 0)
      c.lineTo(x, 10 + j * 1.25)
      c.lineTo(x + 11, 21 + j * 1.25)
      c.lineTo(x + 11, 68)
      c.stroke()
    }
    for (let i = 0; i < 8; i++) {
      const x = 81 + i * 20.5
      text(c, String(8 - i), x, 345, 3, 2, '#f0ebd1')
      for (let j = 0; j < 10; j++) {
        const yy = 318.5 + j * 2.49
        c.fillRect(x + 5.5, yy, 10, .48)
        c.fillRect(x + 5.5, yy - 32, 10, .48)
      }
    }
    text(c, 'PET MAIN LOGIC', 44, 293, 4.3, 39, '#e4dec6')
    text(c, 'ASSY 320081', 44, 299, 4, 31, '#e4dec6')
    text(c, 'commodore', 200, 8, 4.3, 40, '#e4dec6')
    rect(c, 33, 307, 24, 19, 2, '#e6dbb5')
    text(c, 'TESTED', 45, 312, 3.8, 17, '#37445c')
    text(c, 'OK', 45, 320, 7, 11, '#37445c', 'italic')
  }, 4, .16)
  for (const x of [8, 243]) for (const d of [9, 181, 345]) {
    disc(board, brass, x, -d, -7.6, 3.8, 10.8, 6)
    screw(board, x, -d, .16, 3.3)
  }
}

function chips(board: T.Group) {
  const ink = artwork(256, 512, 1, c => {
    const lines = ['MPS 6502', 'MPS 6520', 'MPS 6522', 'MPS 6550', 'C2816M', '901447', '74LS04', '74LS74']
    lines.forEach((line, i) => {
      text(c, line, 128, i * 64 + 22, 28, 161, '#d3cdbf')
      text(c, '77' + (27 + i), 128, i * 64 + 46, 15, 51, '#bdb9ab')
    })
  })
  const mark = new T.MeshStandardMaterial({ map: ink, alphaTest: .3, roughness: .52 })
  function dip(x: number, d: number, pins: number, stamp: number, across = false) {
    const chip = part(board, 'DIP ' + pins, x, -d, 0)
    if (across) chip.rotation.z = quarterTurn
    const n = pins / 2, length = n * 2.54, w = pins === 40 || stamp === 4 || stamp === 5 ? 14.1 : pins >= 22 ? 10.4 : 6.4
    const socket = pins > 20
    if (socket) block(chip, recess, 0, 0, 1.42, w + 2.3, length + .9, 2.5)
    const z = socket ? 4.5 : 2.9
    block(chip, epoxy, 0, 0, z, w, length, 3.9, .46)
    for (let i = 0; i < n; i++) {
      const y = (i - (n - 1) / 2) * 2.54
      for (const s of [-1, 1]) block(chip, tin, s * (w / 2 + .47), y, z * .54, 1.35, .93, z + .32)
    }
    disc(chip, black, 1.7 - w/2, length/2 - 2.3, z + 1.96, .8, .13, 10)
    const geo = new T.PlaneGeometry(Math.min(length - 4, w * 2.05), w * .7)
    const uv = geo.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setY(i, (7 - stamp + uv.getY(i)) / 8)
    place(chip, new T.Mesh(geo, mark), 0, 0, z + 2.03).rotation.z = -quarterTurn
  }
  dip(183, 192, 40, 0, true)
  dip(85, 68, 40, 1, true)
  dip(85, 212, 40, 1, true)
  dip(145, 37, 40, 2, true)
  dip(195, 37, 24, 5, true)
  for (let i = 0; i < 8; i++) {
    const x = 83 + 20.25 * i
    for (const d of [297, 329]) dip(x, d, 22, 3)
    if (i) dip(x, 254, 24, 4)
    for (const [j,d] of [37, 69, 104, 138, 172, 214].entries()) {
      if ((j === 0 && i > 1 && i !== 7) || ((j === 1 || j === 5) && i < 2) ||
        (j === 4 && i > 3) || (j === 3 && i === 5)) continue
      if (j === 2 && (i === 4 || i === 5)) dip(x, d, 22, 3)
      else dip(x, d, i % 2 ? 16 : 14, 6 + ((i + j) % 2))
    }
  }
  dip(56, 254, 20, 6)
  dip(82, 254, 20, 7)
}

function discreteParts(g: T.Group) {
  // Four black U-channel regulator heat sinks, separate from the large
  // transformer and reservoir capacitor mounted directly to the steel pan.
  for (let i = 0; i < 4; i++) {
    const y = -39 - i * 52
    block(g, black, 13, y, 2, 24, 39, 2)
    for (const s of [-1, 1]) block(g, black, 13, y + s * 19.5, 20, 24, 1.4, 38)
    block(g, steel, 13, y + 2, 3.5, 13, 20, 1)
    block(g, epoxy, 13, y, 6.5, 11.6, 10.5, 5.7)
    for (let j = -1; j <= 1; j++) block(g, chrome, 13 + j * 3, y - 10, 5, 1.1, 10, 1.2)
    screw(g, 13, y + 9, 4.1, 3.3)
    disc(g, jacket, 12, y - 25.5, 7, 4.65, 14, 16)
    disc(g, steel, 12, y - 25.5, 14.1, 4.1, .5, 16)
  }
  for (let i = 0; i < 34; i++) {
    const x = i < 8 ? 73 + i * 20.25 : 49 + (i % 9) * 21.7
    const y = i < 8 ? -348 : -80 - Math.floor((i - 8) / 9) * 67
    const cap = part(g, 'Disc ceramic', x, y, 6)
    cap.rotation.z = Math.sin(i) * .55
    for (const sign of [-1,1]) block(cap, steel, sign * 1.7, 0, -3, .55, .55, 6)
    disc(cap, ceramic, 0, 0, 1.65, i < 8 ? 5.6 : 4.45, 2.6, 16).rotation.x = 1.29
  }
  for (let i = 0; i < 18; i++) {
    const x = 51 + (i % 9) * 4.3, y = i < 9 ? -231 : -123
    const resistor = part(g, 'Carbon film', x, y, 3)
    resistor.rotation.x = quarterTurn
    disc(resistor, tin, 0, 0, 0, .37, 14, 8)
    disc(resistor, cream, 0, 0, 0, 1.45, 8, 10)
    ;[red, black, ceramic, brass].forEach((m,j) => disc(resistor, m, 0, 0, j * 1.61 - 2.6, 1.53, .75, 10))
  }
}

function fingers(g: T.Group, x: number, n: number, step: number) {
  const w = n * step
  block(g, phenolic, x, -6, -1.1, w + 1.6, 15.3, 2.1)
  for (let j = 0; j < n; j++) {
    const px = x + (j - (n - 1) / 2) * step
    block(g, brass, px, -5.9, .045, step - .73, 13.8, .26)
    block(g, brass, px, -5.9, -2.23, step - .73, 13.8, .26)
  }
}

function boardAssembly(g: T.Group) {
  const board = part(g, 'PET main logic • 320081', -63, 23, -222)
  board.rotation.x = -quarterTurn
  boardSurface(board)
  chips(board)
  discreteParts(board)
  for (const [x, n] of [[7,12], [95,12], [171,6]]) fingers(part(board, 'Card edge', 63, 15, 0), x, n, 3.96)
  const side = part(board, 'Expansion bus', 266, -103, 0)
  side.rotation.z = -quarterTurn
  fingers(side, 0, 40, 2.54)
  block(board, cream, 13, -268, 5.4, 20, 9, 10, 1)
  block(board, red, 61, -238, 5.4, 51, 6, 10, 1)
  for (let i = 0; i < 19; i++) block(board, brass, 38 + 2.54 * i, -238, 12, .9, 1.1, 5)
  for (let i = 0; i < 3; i++) {
    block(board, steel, 19, -294 - i * 22, .6, 30, 20, .85)
    disc(board, black, 19, -294 - i * 22, 4.3, 3.7, 15, 16).rotation.y = quarterTurn
  }
}

function supply(g: T.Group) {
  const iron = finish(0x666459, .51, .7)
  const coils = finish(0xad7436, .56, .16)
  block(g, steel, -139, 13, -146, 108, 5, 136, 2)
  block(g, coils, -139, 59, -146, 89, 78, 111, 12)
  for (let i = 0; i < 14; i++) {
    block(g, iron, -139, 62, -183 + i * 5.6, 107, 92, 5.43)
  }
  for (const s of [-1,1]) {
    block(g, tin, -139, 61, -146 + s * 40, 108, 93, 2)
    for (const end of [-1,1]) disc(g, chrome, -139 + 45 * end, 97, -146, 3, 87, 10)
  }
  const can = part(g, 'Reservoir capacitor', -139, 45, -25)
  can.rotation.y = quarterTurn
  disc(can, jacket, 0, 0, 0, 32, 90, 40)
  for (const s of [-1,1]) {
    disc(can, tin, 0, 0, s * 33, 33, 6, 36)
    disc(can, steel, 0, 0, s * 44, 31.4, 2.4, 36)
    disc(can, black, 0, 0, s * 45, 28, 2, 32)
    disc(can, brass, 0, s * 13, 50, 4.4, 10, 6)
  }
  for (let i = 0; i < 4; i++) {
    const y = 43 + i * 3
    wire(g, [red,black,yellow,cream][i], 2, [[-121+i*5,60,-105], [-80,y+12,-83],
      [-76,y,-25], [-79,y,33], [-57+i*5,34,46]])
  }
  wire(g, red, 2.5, [[-89,58,-25], [-77,57,-27], [-70,54,30], [-53,33,46]])
  wire(g, black, 2.5, [[-89,32,-25], [-79,40,-25], [-73,44,30], [-50,33,46]])
  wire(g, rubber, 3.5, [[-122,37,-235], [-117,46,-223], [-134,56,-213], [-144,63,-196]])
}

function underside(deck: T.Group) {
  const under = part(deck, 'Underside of deck', 0, 0, -4)
  under.rotation.y = Math.PI
  // Two small key matrices on a pressed support.
  block(under, steel, -84, 0, 2.5, 258, 106, 5.6, 1.3)
  for (const [x,n] of [[-173,4], [-46,11]]) {
    const w = n * 15 + 5
    block(under, phenolic, x, 0, 6.6, w, 93, 3, .8)
    print(under, x, 0, 8.2, w, 93, c => {
      rect(c, 0, 0, w, 93, 1, '#526c49')
      for (let i = 0; i < n; i++) for (let j = 0; j < 5; j++) {
        const left = 10 + i * 15, top = 11 + j * 17.4
        c.fillStyle = '#bcb17d'
        c.fillRect(left - 3.5, top - 8.7, .6, 17.5)
        c.fillRect(left - 7.5, top, 15, .75)
        for (const sign of [-1, 1]) rect(c, left + sign * 3 - 1.1, top - 1, 2.2, 2.2, 1, '#e5dabc')
      }
    }, 4)
  }
  for (const x of [-203, -138, -43, 31]) for (const y of [-49,49]) screw(under, x, y, 5.27, 2.7)
  block(under, black, -46, -47, 9, 45, 8, 10, .8)
  // Steel cassette mounting cradle with a belt drive under the recorder.
  block(under, steel, 129, 0, 14, 126, 145, 29, 2)
  block(under, base, 129, 0, 28.7, 118, 136, 2, .9)
  for (const x of [76,182]) for (const y of [-62,62]) screw(under, x, y, 30, 3.3)
  disc(under, steel, 153, 8, 33, 25, 6, 36)
  disc(under, black, 153, 8, 36, 19, 1, 32)
  disc(under, brass, 153, 8, 37, 5, 3)
  disc(under, steel, 99, -29, 34, 14, 9)
  disc(under, brass, 99, -29, 40, 5.1, 5)
  wire(under, rubber, 1.15, [[95,-25,40], [139,21,38], [154,27,38], [172,10,38],
    [165,-7,38], [100,-34,40], [94,-32,40], [95,-25,40]], 48)
  const gland = part(under, 'Recorder loom grommet', 141, 53, 30)
  disc(gland, rubber, 0, 0, 2, 6.4, 5)
  batch(under)
  target(deck, 'open', 84, 0, -18, 256, 106, 10)
}

// Flex the loom about the same hinge as the lid. Attachment points at each
// end remain on the corresponding connector throughout the lift.
function loom(body: T.Group, mat: T.Material, radius: number, path: Point[]) {
  const tube = wire(body, mat, radius, path)
  tube.frustumCulled = false
  const pos = tube.geometry.attributes.position
  const source = new Float32Array(pos.array)
  return (angle: number) => {
    for (let i = 0; i < pos.count; i++) {
      const v = Math.floor(i / 9) / 32
      const a = angle * v * v * (3 - 2 * v)
      const y = source[3 * i + 1] - hingeY, z = source[3 * i + 2] - hingeZ
      pos.setY(i, hingeY + y * Math.cos(a) - z * Math.sin(a))
      pos.setZ(i, hingeZ + z * Math.cos(a) + y * Math.sin(a))
    }
    pos.needsUpdate = true
    tube.geometry.computeVertexNormals()
  }
}

export function interior(body: T.Group, deck: T.Group) {
  const tray = part(body, 'Main logic, transformer and reservoir capacitor')
  boardAssembly(tray)
  supply(tray)
  block(tray, base, 201, 61, -59, 12, 36, 21, 1)
  block(tray, steel, 201, 78, -59, 12, 2, 17)
  block(tray, recess, 201, 79, -59, 7, 1, 10)
  const pivot = part(deck, 'Retaining bracket', 201, 124, -17)
  block(pivot, steel, 0, -16, -1.2, 4, 42, 29.7, 1)
  block(pivot, steel, 0, -20, 13, 15, 16, 2, .5)
  batch(tray)
  underside(deck)
  const leads = [red, cream, rubber, yellow, jacket, cream, red].map((m, i) => {
    const x = i * 3
    return loom(body, m, 1.36, [[x-12,34,16], [x-8,50,17], [x-19,52,84],
      [x-6,44,147], [x+15,36,184], [x+39,39,184], [x+39,55,178]])
  })
  leads.push(loom(body, rubber, 3.1, [[-54,29,-58], [-66,56,-40], [-68,65,8], [-126,46,82], [-141,55,77.5]]))
  leads.push(loom(body, cream, 3.2, [[-28,30,-78], [-32,72,-56], [-41,116,-106], [-30,162,-121]]))
  const stay = part(body, 'Folding prop')
  block(stay, steel, 0, -117, 0, 3.3, 234, 8, 1)
  for (const y of [0,-234]) disc(stay, chrome, 0, y, 0, 5.2, 8).rotation.y = quarterTurn
  batch(stay)
  let last = NaN
  return (a: number) => {
    if (last === a) return
    last = a
    const c = Math.cos(a), s = Math.sin(a)
    stay.position.set(201, hingeY - 59 * c - 246 * s, hingeZ + 246 * c - 59 * s)
    stay.rotation.x = Math.acos(T.MathUtils.clamp((stay.position.y - 79) / 234, 0, 1))
    for (const flex of leads) flex(a)
  }
}
