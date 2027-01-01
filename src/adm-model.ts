import * as T from 'three'
import { dSub, screw } from '../machines/altair-8800/hardware'
import { admCase } from './adm-case'
import { admKeys } from './adm-keys'
import { printedSurface, surface } from './finishes'
import { artwork, batch, block, disc, finish, inch, place, plate } from './model-parts'

// DP104, figures 1-1, 2-4 and 3-1. One museum unit represents five inches.
// End of the strain relief on the MODEM lead, pointing towards negative Z.
export const admOutlet: [number, number, number] = [.30, .68, -4.24]
const nickel = finish(0xc9c8ba, .32, .66), black = finish(0x1a1b1d, .55)
const lead = surface(finish(0x353435, .56), 'rubber'), sky = finish(0xa3bec8, .48)
const satin = surface(finish(0xc3c5bf, .39, .29), 'brushed')

function label(parent: T.Group, x: number, y: number, z: number, w: number, h: number,
  paint: (c: CanvasRenderingContext2D) => void) {
  const sheet = plate(parent, w, h, artwork(800 * w, 800 * h, 1, paint), y)
  sheet.position.set(x, y, z)
  printedSurface(sheet.material, 'brushed', w / inch, h / inch)
}

// Interlocking letters on the terminal's two identification plates.
function badge(c: CanvasRenderingContext2D, x: number, y: number) {
  c.save()
  c.translate(x, y)
  c.lineWidth = 15
  c.strokeStyle = '#294a5b'
  c.beginPath()
  c.moveTo(-55, -29)
  c.lineTo(-55, 9)
  c.quadraticCurveTo(-55, 23, -41, 23)
  c.lineTo(8, 23)
  c.bezierCurveTo(25, 23, 25, 2, 8, 2)
  c.lineTo(-7, 2)
  c.bezierCurveTo(-24, 2, -24, -19, -7, -19)
  c.lineTo(42, -19)
  c.quadraticCurveTo(55, -19, 55, -5)
  c.lineTo(55, 28)
  c.stroke()
  c.restore()
}

function controls(g: T.Group) {
  // One screw between the switch banks secures the nameplate (DP104, fig. 1-5).
  const panel = place(g, new T.Group(), -1.37, .006, -.56)
  panel.rotation.x = -Math.PI / 2
  block(panel, black, 0, 0, 0, .275, .617, .008, .004)
  block(panel, nickel, 0, 0, .005, .266, .608, .008, .004)
  label(panel, 0, 0, .0095, .256, .598, c => {
    c.fillStyle = '#c7cfcd'
    c.fillRect(0, 0, 205, 480)
    badge(c, 102, 53)
    c.fillStyle = '#1d465c'
    c.font = '700 16px Arial, sans-serif'
    c.fillText('LEAR SIEGLER, INC.', 102, 104)
    c.font = 'bold 38px Arial, sans-serif'
    c.fillText('ADM-3A', 102, 438)
    c.translate(102, 297)
    c.rotate(-.37)
    c.font = 'bold italic 44px Georgia, serif'
    c.fillText('Dumb', 0, -27)
    c.fillText('Terminal', 0, 23, 179)
  })
  screw(panel, 0, .092, .011, .021, true)
  // Contrast control above the upper right key. The brass cap has a black index.
  const knob = place(g, new T.Group(), 1.133, .012, -.944)
  knob.rotation.x = -Math.PI / 2
  disc(knob, black, 0, 0, .001, .071, .017)
  disc(knob, nickel, 0, 0, .011, .057, .012, 6)
  disc(knob, black, 0, 0, .053, .044, .084)
  for (let j = 0; j < 22; j++) {
    const a = j * Math.PI / 11
    block(knob, black, .044 * Math.sin(a), .044 * Math.cos(a), .055,
      .007, .006, .073).rotation.z = -a
  }
  disc(knob, finish(0xc6a462, .34, .58), 0, 0, .096, .039, .004)
  disc(knob, black, 0, 0, .098, .032, .002)
  block(knob, nickel, .012, .017, .10, .005, .026, .003).rotation.z = -.62
}

function rear(g: T.Group) {
  const insulator = finish(0x33353b, .41)
  block(g, black, 0, 0, 0, 1.35, .203, .028, .012)
  for (const sign of [-1, 1]) {
    dSub(g, sign * .3, 0, 0, inch, 25, insulator)
    block(g, sky, sign * .749, .087, -.059, .136, .21, .138, .036)
    disc(g, sky, sign * .749, 0, -.048, .069, .14).rotation.y = Math.PI / 2
    disc(g, nickel, sign * .749, 0, -.048, .031, .198).rotation.y = Math.PI / 2
  }
  block(g, satin, 0, -.132, -.035, 1.24, .066, .066)
  label(g, 0, -.132, 0, 1.23, .062, c => {
    c.fillStyle = '#e9e2ce'
    c.fillRect(0, 0, 984, 50)
    c.font = 'bold 32px Arial, sans-serif'
    c.fillStyle = '#444448'
    c.fillText('M O D E M', 252, 25)
    c.fillText('E X T E N S I O N', 732, 25)
  })
  const identification = place(g, new T.Group(), 0, -.248, -.048)
  identification.rotation.x = .38
  block(identification, satin, 0, 0, -.039, 1.24, .18, .073, .009)
  label(identification, 0, 0, .001, 1.222, .168, c => {
    c.fillStyle = '#566a79'
    c.fillRect(0, 0, 978, 135)
    c.fillStyle = '#dadad0'
    c.fillRect(10, 9, 219, 116)
    c.fillStyle = '#36566e'
    badge(c, 116, 48)
    c.font = 'bold 16px Arial, sans-serif'
    c.fillText('LEAR SIEGLER, INC.', 119, 95)
    c.font = 'bold 12px Arial, sans-serif'
    c.fillText('DATA PRODUCTS DIVISION', 119, 110)
    for (const [i, words] of ['MODEL NO.', 'MOD. NO.', 'SERIAL NO.'].entries()) {
      c.font = 'bold 22px Arial, sans-serif'
      c.fillStyle = '#e0e1d9'
      c.fillText(words, 320, 32 + 36 * i)
      c.fillRect(403, 16 + 36 * i, 268, 31)
      c.fillRect(817, 16 + 36 * i, 147, 31)
      c.fillText(['VOLTS', 'AMPS', 'WATTS'][i], 743, 32 + 36 * i)
      c.fillStyle = '#38424b'
      c.font = '26px monospace'
      c.fillText(['ADM 3A', '', ''][i], 532, 33 + 36 * i)
      c.fillText(['115V', '0.8', '60'][i], 890, 33 + 36 * i)
    }
  })
  // Inset power rocker, cord gland and fuse cap. Omit the mains lead, as
  // with the other equipment in the gallery.
  for (const sign of [-1, 1]) {
    const box = place(g, new T.Group(), sign * .84, -.437, -.148)
    block(box, black, 0, 0, -.043, .51, .175, .094, .013)
    if (sign < 0) {
      block(box, nickel, -.107, 0, .007, .193, .134, .018, .009)
      block(box, black, -.107, 0, .027, .173, .119, .043, .013).rotation.x = .22
      disc(box, black, .12, 0, .015, .067, .051, 8)
      disc(box, lead, .12, 0, .048, .046, .043)
    } else {
      disc(box, nickel, 0, 0, .011, .068, .018)
      disc(box, black, 0, 0, .045, .055, .064)
      block(box, nickel, 0, 0, .077, .084, .009, .002).rotation.z = -.48
    }
  }
}

// The cable plug mates with a female DB-25 on the logic board. A split hood
// tapers to the clamp and flexible strain relief outside the hinged cover.
function modem(g: T.Group) {
  const shell = surface(finish(0xbdb8a5, .43), 'resin')
  dSub(g, 0, 0, 0, inch, 25, black, true, false, true)
  const profile = [[-.155, 0], [-.155, .124], [-.06, .22], [-.06, .236],
    [.06, .236], [.06, .22], [.155, .124], [.155, 0]]
  const shape = new T.Shape(profile.map(([x, d]) => new T.Vector2(x, d)))
  const half = new T.ExtrudeGeometry(shape, {
    depth: .044, bevelSegments: 2, bevelThickness: .005, bevelSize: .005,
  }).rotateX(-Math.PI / 2)
  block(g, black, 0, 0, -.061, .316, .013, .126)
  for (const s of [-1, 1]) {
    place(g, new T.Mesh(half, shell), 0, s > 0 ? .007 : -.051, -.006)
    // Captive fasteners and knurled thumb screws.
    const x = s * .185
    block(g, shell, x, 0, -.02, .061, .096, .043, .008)
    disc(g, nickel, x, 0, -.072, .009, .176)
    disc(g, nickel, x, 0, -.15, .021, .095)
    const screwHead = place(g, new T.Group(), x, 0, -.197)
    screwHead.rotation.y = Math.PI
    block(screwHead, black, 0, 0, 0, .034, .004, .003).rotation.z = s * .67
    for (let i = 0; i < 14; i++) {
      const a = i * Math.PI / 7
      block(g, nickel, x + .021 * Math.sin(a), .021 * Math.cos(a), -.15, .004, .004, .079).rotation.z = -a
    }
    const cap = place(g, new T.Group(), s * .119, .056, -.08)
    cap.rotation.x = -Math.PI / 2
    screw(cap, 0, 0, 0, .02, true)
    block(g, nickel, 0, s * .055, -.23, .126, .008, .039, .004)
    for (let j = 0; j < 4; j++) {
      block(g, shell, 0, s * .059, -.115 - j * .023, .214 - j * .032, .006, .008)
    }
  }
  disc(g, lead, 0, 0, -.306, .03, .143)
  for (let i = 0; i < 5; i++) disc(g, lead, 0, 0, -.252 - i * .018, .043 - i * .002, .013)
}

export function makeADM(canvas: HTMLCanvasElement) {
  const group = new T.Group()
  group.name = 'Lear Siegler ADM-3A'
  const refresh = admCase(group, canvas)
  const deck = place(group, new T.Group(), .108, .35, 0)
  deck.rotation.x = Math.atan(.165)
  const keyboard = admKeys(deck)
  const trim = new T.Group()
  group.add(trim)
  const wrist = place(trim, new T.Group(), .108, .35, 0)
  wrist.rotation.x = deck.rotation.x
  controls(wrist)
  const ports = place(trim, new T.Group(), 0, .68, -3.793)
  ports.rotation.y = Math.PI
  rear(ports)
  modem(place(trim, new T.Group(), .3, .68, -3.865))
  batch(trim)
  return { group, refresh, ...keyboard }
}
