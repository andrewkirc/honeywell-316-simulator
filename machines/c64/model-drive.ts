import * as T from 'three'
import type { MicroState } from '../../src/micro'
import { batch, block, disc, finish, place, target } from '../../src/model-parts'
import { black, chickenHead, cord, din, foot, halfPi, ink, lamp, lettering, nameplate,
  part, rainbow, resin, shell, slot, steel, umber } from './model-parts'

const shellColor = resin(0xb1a08a, .54)
const crease = resin(0x675a4d)
const latchColor = resin(0x382d2a, .39)

function cabinet(g: T.Group) {
  // Front at z=0. The mechanism's face stands a few mm proud of the tray.
  const tray = new T.Shape()
  tray.moveTo(8, 36.5)
  tray.lineTo(9, 14)
  tray.quadraticCurveTo(9, 7, 17, 7)
  tray.lineTo(362, 7)
  tray.quadraticCurveTo(368, 7, 368, 15)
  tray.lineTo(368.5, 36.5)
  tray.closePath()
  shell(g, shellColor, tray, 199.7, 2.2)
  block(g, crease, 0, 39, -188.3, 198.7, 1, 364.3, .4)
  const lid = new T.Shape()
  lid.moveTo(8, 41.6)
  lid.lineTo(10.7, 85)
  lid.quadraticCurveTo(11.6, 94.7, 23.6, 94.7)
  lid.lineTo(359, 94.7)
  lid.quadraticCurveTo(368, 94.7, 368, 86)
  lid.lineTo(368.5, 41.6)
  lid.closePath()
  shell(g, shellColor, lid, 200, 2.2)
  for (const x of [-78, 78]) for (const z of [-33, -338]) foot(g, x, z, 9, 6)
  for (let i = 0; i < 23; ++i) {
    const z = -247 - i * 4.2
    block(g, crease, 0, 96.97, z, 197, .45, 2)
    for (const s of [-1, 1]) block(g, crease, 99.85 * s, 92.5, z, .55, 7.7, 1.86)
    block(g, shellColor, 0, 97.12, z + 2.07, 199.96, 1.38, 2.55, .55)
  }
  ink(g, 0, 97.15, -210, 29, 25, c => {
    c.beginPath()
    c.roundRect(.8, .8, 27.4, 23.4, 2.6)
    c.fillStyle = '#a0907c'
    c.fill()
    c.strokeStyle = '#c9b8a1'
    c.lineWidth = .74
    c.stroke()
    c.fillStyle = '#796954'
    chickenHead(c, 14.1, 13.2, 19)
    c.fillStyle = '#c3b4a0'
    chickenHead(c, 14.5, 12.43, 19)
  }).rotation.x = -halfPi
  const trim = part(g, 'Front label', 0, 72, -7.03)
  trim.rotation.x = -.062
  block(trim, crease, 0, 0, -.27, 188, 20.5, 1.63, .8)
  ink(trim, 0, 0, .61, 187.6, 20, c => {
    c.fillStyle = '#574d47'
    c.beginPath()
    c.roundRect(0, 0, 187.6, 20, 1.25)
    c.fill()
    c.fillStyle = '#eee2d1'
    nameplate(c, 5.4, 10.2, 65.8, 9.6)
    lettering(c, '1541', 161.6, 10.3, 23.3, 11.5)
    rainbow(c, 76.9, 2.35, 45.4, 16.1)
  })
  block(g, latchColor, 0, 33.1, -3.42, 150.5, 51.8, 6.7, 1.1)
  block(g, slot, 0, 38, .02, 143, 9.3, .81)
  block(g, black, 0, 28, .05, 46, 30, .85)
  block(g, umber, 0, 50.5, .54, 150.4, 15.6, 3, .77)
  for (const s of [-1, 1]) {
    block(g, umber, s * 49.1, 20.1, .65, 52.2, 25.9, 3.1, .82)
    block(g, latchColor, s * 49.1, 33, .27, 52.1, 3.23, 2.44, .65).rotation.x = -.32
  }
  block(g, umber, 0, 10.5, .43, 47.5, 6.8, 2.47, .59)
}

function connections(g: T.Group) {
  const back = part(g, '1541 • rear panel', 0, 0, -370.69)
  back.rotation.y = Math.PI
  for (const x of [35, 57.5]) din(back, x, 72, .16, x === 35)
  block(back, black, -62, 39, .2, 17, 31, 2, .76)
  block(back, cord, -62, 39, 1.97, 14, 15, 5, .8).rotation.x = -.22
  block(back, shellColor, -21, 30, 1.62, 54, 29, 4.1, 2)
  block(back, slot, -21, 30, 3, 31.5, 19.5, 3, 1.4)
  block(back, cord, -21, 30, 18, 29.3, 17.6, 31, 3.5)
  for (let i = 0; i < 6; i++) {
    disc(back, cord, -21, 30, 34 + i * 2.6, 7 - .48 * i, 2.2)
    disc(back, black, 23, 35, i * 2.1, 9.5 - .15 * i, 2.2)
  }
  block(back, steel, 23, 35, 12, 9, 1.2, .8)
  ink(back, -12, 68, .49, 49, 37, c => {
    c.fillStyle = '#c2bbaa'
    c.fillRect(0, 0, 49, 37)
    c.strokeStyle = c.fillStyle = '#322c29'
    c.lineWidth = .27
    c.strokeRect(1.4, 1.4, 46.2, 34.2)
    nameplate(c, 9, 5, 31, 4)
    lettering(c, 'SINGLE FLOPPY DISK', 24.5, 10, 29, 2.4)
    lettering(c, 'MODEL   1541', 24.5, 15, 28, 4)
    lettering(c, 'POWER   120V AC   60Hz', 24.5, 21, 38, 2.7)
    lettering(c, 'SERIAL NO.   BA  041271', 24.5, 26, 38, 2.7)
    lettering(c, 'MADE IN JAPAN', 24.5, 32, 23, 2.4)
  })
  ink(back, 64, 44, .37, 46, 15, c => {
    c.fillStyle = '#3e362d'
    lettering(c, 'WARNING', 23, 2, 21, 4)
    lettering(c, 'FOR CONTINUED PROTECTION', 23, 7, 43, 2.8)
    lettering(c, 'REPLACE ONLY WITH SAME', 23, 10, 42, 2.8)
    lettering(c, 'TYPE AND RATING OF FUSE', 23, 13, 41, 2.8)
  })
}

function jacket(parent: T.Group) {
  const disk = part(parent, '5¼-inch diskette')
  const vinyl = resin(0x29282a, .57)
  const sleeve = new T.Shape()
  sleeve.moveTo(-66.2, -66.2)
  for (const [x, y] of [[66.2,-66.2], [66.2,-26], [61,-26], [61,-18],
    [66.2,-18], [66.2,66.2], [-66.2,66.2]]) sleeve.lineTo(x, y)
  sleeve.closePath()
  function hole(x: number, y: number, radius: number) {
    const path = new T.Path()
    path.absarc(x, y, radius, 0, Math.PI * 2, false)
    return path
  }
  const aperture = new T.Path()
  aperture.absarc(0, 30, 6.2, 0, Math.PI, true)
  aperture.absarc(0, 56, 6.2, Math.PI, 0, true)
  aperture.closePath()
  sleeve.holes.push(hole(0, 0, 19.5), hole(-22, -4, 3.3), aperture)
  const film = new T.Shape()
  film.absarc(0, 0, 63.5, 0, Math.PI * 2, false)
  film.holes.push(hole(0, 0, 13.35), hole(-22, -4, 1.75))
  const outer = new T.ExtrudeGeometry(sleeve, {
    depth: 1.2, bevelSize: .31, bevelThickness: .33, bevelSegments: 2, curveSegments: 24,
  })
  const oxide = new T.ExtrudeGeometry(film, { depth: .26, bevelEnabled: false, curveSegments: 32 })
  place(disk, new T.Mesh(outer.rotateX(-halfPi), vinyl), 0, -.6, 0)
  place(disk, new T.Mesh(oxide.rotateX(-halfPi), finish(0x543d30, .24, .41)), 0, -.13, 0)
  const ring = new T.RingGeometry(13.35, 16.52, 56)
  place(disk, new T.Mesh(ring.rotateX(-halfPi), crease), 0, .24, 0)
  for (const s of [-1, 1]) {
    block(disk, black, 65.1 * s, .96, 12, .34, .16, 57)
    block(disk, black, 65.1 * s, .96, -46, .34, .16, 35)
  }
  ink(disk, -17, 1.15, 43, 85, 33, c => {
    c.fillStyle = '#f5eedc'
    c.fillRect(0, 0, 85, 33)
    c.fillStyle = '#45403d'
    c.fillRect(0, 0, 85, 10)
    c.fillStyle = '#f8f0dc'
    nameplate(c, 3, 5, 41, 5.4)
    rainbow(c, 46, 1.3, 20, 7.8)
    c.fillStyle = '#2a3865'
    lettering(c, 'MUSEUM  PROGRAMS', 34, 18.5, 59, 5.7)
    lettering(c, 'C64     /     DISK  01', 19, 27, 29, 3.6)
  }).rotation.x = -halfPi
  batch(disk)
  return disk
}

export function drive(root: T.Group) {
  const g = part(root, '1541 single floppy disk • Alps', 242, 0, 5)
  const fixed = part(g, 'Case and mechanism')
  fixed.userData.action = 'media-0'
  cabinet(fixed)
  connections(fixed)
  batch(fixed)
  const power = lamp(g, -86.2, 23, -6.1, 3.1, true)
  const busy = lamp(g, -49.1, 22.1, 2.12, 2.75)
  const latch = part(g, 'Push-down door', 0, 49.23)
  block(latch, latchColor, 0, 0, 3.3, 44.7, 15.2, 4.8, .81)
  block(latch, umber, 0, 5, 7.4, 45.6, 4.8, 8.4, .86)
  for (let i = 0; i < 3; i++) block(latch, latchColor, 0, 7.47, 6 + 2 * i, 42, .4, .87)
  batch(latch)
  latch.userData.action = 'eject-0'
  const load = target(g, 'play-0', -48, 29, 3.2, 51, 39, 8)
  target(g, 'media-0', 48, 29, 3.2, 51, 39, 8)
  const disk = jacket(g)
  disk.position.set(0, 99.1, -106)
  disk.userData.action = 'media-0'
  let progress = -1
  return (s: MicroState, dt: number, instant: boolean) => {
    const unit = s.media[0]
    const mounted = !!unit?.mounted
    power(s.power)
    busy(s.power && !!unit?.active)
    load.visible = mounted
    latch.userData.action = mounted ? 'eject-0' : 'media-0'
    const end = mounted ? 1 : 0
    if (instant || progress < 0) progress = end
    else progress += T.MathUtils.clamp(end - progress, -dt / .96, dt / .96)
    const phase = (a: number, b: number) => T.MathUtils.smoothstep(progress, a, b)
    // Pull clear of the slot, lift past the brow, and leave the removable
    // medium on the lid. The gate cannot descend until the jacket clears it.
    const lift = phase(0, .17), approach = phase(.1, .43), align = phase(.39, .59)
    const insert = phase(.59, .89)
    disk.position.set(0, 99.1 + 33 * lift - 94 * align, -106 + 182 * approach - 141 * insert)
    disk.rotation.y = -.13 * (1 - approach)
    disk.rotation.x = .137 * Math.sin(approach * Math.PI)
    latch.position.y = 49.23 - 19 * phase(.88, 1)
    return progress !== end
  }
}
