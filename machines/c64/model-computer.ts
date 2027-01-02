import * as T from 'three'
import { batch, block, disc, place, target } from '../../src/model-parts'
import { black, cord, din, foot, gold, halfPi, ink, lamp, lettering, nameplate, part,
  rainbow, resin, screw, shell, slot, steel } from './model-parts'
import { keyboard } from './model-keys'

const biscuit = resin(0xb5a48d, .55)
const shade = resin(0x80705a, .61)
const slope = Math.atan(.145)

// The horizontal split runs right around the case just below the rounded
// nose. The lower tray curls back under the palm rest.
function mouldings(g: T.Group) {
  const tray = new T.Shape()
  tray.moveTo(-106.4, 20.7)
  tray.quadraticCurveTo(-105, 5.4, -90, 5.4)
  tray.lineTo(96, 5.4)
  tray.quadraticCurveTo(105.5, 5.4, 106, 20.7)
  tray.closePath()
  shell(g, biscuit, tray, 403.7, 1.45)
  block(g, shade, 0, 22.46, 0, 402.3, 1.21, 213.7, .56)
  const top = new T.Shape()
  top.moveTo(-106.4, 24.15)
  top.lineTo(-106.4, 24.7)
  top.quadraticCurveTo(-106.4, 37.4, -90, 39.94)
  top.lineTo(63, 62.12)
  top.quadraticCurveTo(66.5, 62.68, 70, 62.68)
  top.lineTo(98.8, 62.68)
  top.quadraticCurveTo(105.7, 62.68, 105.95, 55.3)
  top.lineTo(106.35, 24.15)
  top.closePath()
  shell(g, biscuit, top, 404, 1.45)
  // Five radiused ribs, with exposed ends at both sides of the shell.
  for (let i = 0; i < 6; i++) {
    const z = -95 + 4.92 * i
    block(g, shade, 0, 64.17, z, 402, .37, 2)
    for (const sign of [-1, 1])
      block(g, shade, 201.8 * sign, 62.47, z, .54, 3.7, 1.9, .24)
    if (i) block(g, biscuit, 0, 64.11, z - 2.46, 403.7, 2.68, 3.33, .86)
  }
  for (const x of [-168, 168]) for (const z of [-81, 82]) foot(g, x, z, 8, 5.8)
  const underside = part(g, 'Base screws', 0, 3.85)
  underside.rotation.x = halfPi
  for (const x of [-181, 0, 181]) screw(underside, x, 82, 0, 3.4)
}

function deckPanel(g: T.Group) {
  // On this plane, Y points away from the typist. The keyboard wells step
  // inward by 1/4 unit on the last two rows and follow the space bar.
  const panel = part(g, 'Keyboard surround', 0, 54.58, 0)
  panel.rotation.x = slope - halfPi
  const shape = new T.Shape()
  shape.moveTo(-190, 40)
  shape.lineTo(190, 40)
  shape.quadraticCurveTo(193, 40, 193, 37)
  shape.lineTo(193, -72)
  shape.quadraticCurveTo(193, -75, 190, -75)
  shape.lineTo(-190, -75)
  shape.quadraticCurveTo(-193, -75, -193, -72)
  shape.lineTo(-193, 37)
  shape.quadraticCurveTo(-193, 40, -190, 40)
  const well = new T.Path()
  well.moveTo(-187.4, 35.75)
  well.lineTo(120.25, 35.75)
  well.lineTo(120.25, -3.55)
  well.lineTo(115.55, -3.55)
  well.lineTo(115.55, -42.65)
  well.lineTo(34.25, -42.65)
  well.lineTo(34.25, -61.65)
  well.lineTo(-139.75, -61.65)
  well.lineTo(-139.75, -42.65)
  well.lineTo(-187.4, -42.65)
  well.closePath()
  const fns = new T.Path()
  fns.moveTo(143.7, 35.75)
  fns.lineTo(174.3, 35.75)
  fns.lineTo(174.3, -42.65)
  fns.lineTo(143.7, -42.65)
  fns.closePath()
  shape.holes.push(well, fns)
  const liner = new T.Shape(shape.getPoints())
  place(panel, new T.Mesh(new T.ShapeGeometry(liner), shade), 0, 0, .16).scale.set(1.006, 1.019, 1)
  block(panel, slot, -22, -10, .21, 338, 99, .05)
  block(panel, slot, -52, -54, .21, 178, 18, .05)
  block(panel, slot, 159, -3, .21, 33, 82, .05)
  const face = new T.ExtrudeGeometry(shape, {
    depth: .69, bevelSize: .38, bevelThickness: .38, bevelSegments: 3,
  })
  place(panel, new T.Mesh(face, biscuit), 0, 0, .6)
}

function badges(g: T.Group) {
  const trim = part(g, 'Foil badges', 0, 65.35, -82.65)
  trim.rotation.x = -halfPi
  for (const [x, w] of [[-118, 121], [151.5, 30]]) {
    const end = (w - 13.5) / 2
    for (const sign of [-1, 1]) disc(trim, biscuit, x + sign * end, 0, -.8, 7.75, 2.4)
    block(trim, biscuit, x, 0, -.8, end * 2, 15.5, 2.4)
    ink(trim, x, 0, .55, w, 13.5, c => {
      c.beginPath()
      c.roundRect(0, 0, w, 13.5, 6.75)
      c.fillStyle = '#827b6e'
      c.fill()
      c.fillStyle = '#fffbee'
      if (w > 50) {
        nameplate(c, 4.7, 6.7, 59, 8.1)
        lettering(c, '64', 108.1, 6.8, 15.7, 10)
        rainbow(c, 67, 2.1, 29.5, 10)
      } else lettering(c, 'POWER', 10.1, 6.7, 15.2, 3.7)
    }, 11)
  }
}

function io(g: T.Group) {
  const side = part(g, 'Control ports and power', 201.78, 23, 0)
  side.rotation.y = halfPi
  block(side, shade, 34, 0, .05, 127, 31.5, 1.45, .7)
  block(side, black, 34, 0, .74, 123, 28.4, 1.65, .82)
  ink(side, 34, 9.3, 1.76, 118, 5, c => {
    c.fillStyle = '#b3aa99'
    lettering(c, 'CONTROL PORT 1', 15.2, 2.6, 22, 2.65)
    lettering(c, 'CONTROL PORT 2', 46.1, 2.6, 22, 2.65)
    lettering(c, 'OFF  POWER  ON', 76, 2.6, 22, 2.65)
    lettering(c, 'POWER', 105, 2.6, 14, 2.65)
  })
  for (const x of [-10, 21]) {
    const socket = new T.Shape()
    socket.moveTo(-10.4, 5)
    socket.lineTo(10.4, 5)
    socket.lineTo(8.4, -5)
    socket.lineTo(-8.4, -5)
    socket.closePath()
    const metal = new T.ExtrudeGeometry(socket, { depth: 2.7, bevelSegments: 2, bevelSize: .73, bevelThickness: .63 })
    place(side, new T.Mesh(metal, steel), x, -3, 1.6)
    place(side, new T.Mesh(new T.ShapeGeometry(socket), slot), x, -3, 5.06)
    for (let i = 0; i < 9; i++) {
      disc(side, gold, x + 3 * (i < 5 ? i - 2 : i - 6.5), i < 5 ? -1.5 : -4.5, 6.2, .53, 2.25, 10)
    }
  }
  block(side, cord, 21, -3, 17, 28, 16, 24, 2.3)
  block(side, cord, 21, -3, 30, 19, 13.5, 9, 2.2)
  for (let i = 0; i < 5; i++) {
    block(side, black, 21, -3, 9 + i * 4, 28.65, 16.6, 1.7, .7)
    disc(side, cord, 21, -3, 35 + i * 2.3, 5 - i * .29, 1.9)
  }
  block(side, slot, 51, -2, 2, 18, 16, 3, 1.2)
  din(side, 80, -1.8, 1.7, true)
  const rear = part(g, 'Expansion, RF, A/V, serial, cassette and user ports', 0, 24, -107.61)
  rear.rotation.y = Math.PI
  ink(rear, 0, 18.3, .54, 377, 6, c => {
    c.fillStyle = '#786853'
    for (const [x, name] of [[53, 'CARTRIDGE'], [111, '3   CHANNEL   4'], [147, 'TV'], [183, 'VIDEO'],
      [217, 'SERIAL'], [262, 'CASSETTE'], [327, 'USER PORT']] as const)
      lettering(c, name, x, 3, name.length * 2.64, 4)
  }, 5)
  for (const [x, w, count] of [[-135, 94, 22], [73.5, 43, 6], [138.5, 72, 12]]) {
    block(rear, shade, x, 0, .26, w + 4, 18.5, 1, .48)
    block(rear, slot, x, 0, .95, w, 15, .9)
    const spacing = (w - 7) / count
    block(rear, x < 0 ? black : resin(0x466448), x, -1.5, 1.54, w - 5, 2.3, .8)
    for (let i = 0; i < count; i++)
      disc(rear, gold, x + spacing * (i - (count - 1) / 2), -.5, 2, spacing * .23, .7, 8).scale.y = .57
  }
  block(rear, black, -77, .5, .7, 14, 7, 1.8)
  block(rear, cord, -80, .5, 3.7, 5.5, 4, 5)
  disc(rear, slot, -41, 1, 1, 7.6, 2)
  disc(rear, steel, -41, 1, 4, 5, 6)
  disc(rear, slot, -41, 1, 7.1, 3, .4)
  din(rear, -5.5, 0, 1, true)
  din(rear, 28.5, 0, 1, true)
}

export function computer(root: T.Group) {
  const g = part(root, 'Commodore 64 • 1982 breadbin', -97, 0, 143)
  const fixed = part(g, 'Two-piece ABS case')
  mouldings(fixed)
  deckPanel(fixed)
  badges(fixed)
  io(fixed)
  batch(fixed)
  const led = part(g, 'Power lamp', 159.8, 66.24, -82.65)
  led.rotation.x = -halfPi
  const power = lamp(led, 0, 0, 0, 3.25)
  target(led, 'power', -5, 0, 1, 27, 14, 7)
  const toggle = part(g, 'Rocker', 206.5, 21, -51)
  toggle.rotation.y = halfPi
  const button = block(toggle, resin(0x393531), 0, 0, 0, 15, 13.4, 5.8, 1.3)
  target(toggle, 'power', 0, 0, 1, 22, 19, 9)
  const deck = part(g, 'Sloped key plate', 0, 56.22, 0)
  deck.rotation.x = slope
  const keyTravel = keyboard(deck)
  return (s: Parameters<typeof keyTravel>[0], dt: number, instant: boolean) => {
    button.rotation.y = s.power ? .27 : -.27
    power(s.power)
    return keyTravel(s, dt, instant)
  }
}
