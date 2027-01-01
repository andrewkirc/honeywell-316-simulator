import * as T from 'three'
import { printedSurface, surface } from '../../src/finishes'
import type { DriveModel } from '../../src/drive-model'
import { artwork, batch, bezel, block, disc, finish, inch, place, plate, target } from '../../src/model-parts'
import { dSub, fuse, optima, perforatedPanel, screw, serialPlate, toggleMount } from './hardware'

// Early 88-DCDD, in hundredths of an inch. The Pertec bay stands proud of
// the 17 × 5½ × 17½ inch Optima case. The graphics are drawn locally.
// https://vtda.org/docs/computing/MITS/MITS_AltairFloppyDisk88-DCDD_Specs.pdf
// https://www.vintagecomputer.net/MITS/88-DCDD_rev0/
// https://www.vintagecomputer.net/MITS/88-DCDD/
const blue = finish(0x367fbd, .41, .11), enamel = finish(0xd3d4cc), graphite = finish(0x37383d)
const ivory = finish(0xe1d9c5, .46), putty = finish(0xbfb69f), dark = finish(0x17171a)
const alloy = finish(0xd4d1c7, .33, .55), steel = finish(0x787a79, .6, .35)

function casing(frame: T.Group) {
  bezel(frame, blue, 281, 1700, 538, 28, 102, 3, 0)
  block(frame, blue, 0, 99, -887, 1684, 170, 1574, 5)
  // The pan folds up the sides, leaving the space behind the fan open.
  for (const side of [-1, 1]) block(frame, blue, side * 836, 99, -1708, 12, 170, 76, 3)
  block(frame, blue, 0, 22, -1733, 1684, 16, 32, 3)
  optima(frame, enamel, 100, 1700, 550, -102, -1747, 184, 0, 28, 12)
  for (const side of [-1, 1]) {
    for (const z of [-192, -1560]) disc(frame, dark, side * 733, 8, z, 43, 16).rotation.x = Math.PI / 2
  }

  // The motor can be seen between two banks of thirteen vertical slots.
  // Rear-panel proportions follow the surviving cabinet in the Degnan archive.
  const rear = place(frame, new T.Group(), 0, 282, -1749)
  rear.rotation.y = Math.PI
  const gray = finish(0x5e5d5a, .63, .24)
  perforatedPanel(rear, gray, 1658, 498, -500, 0, 13, 2, 31, 169, 3.6, 15, 26)
  block(rear, dark, -500, 0, -49, 425, 393, 16)
  disc(rear, graphite, -500, 0, -20, 87, 29, 36)
  disc(rear, steel, -500, 0, -14, 42, 16, 24)
  const vanes = finish(0x363637, .45, .22)
  for (let i = 0; i < 5; i++) {
    const blade = place(rear, new T.Group(), -500, 0, -25)
    blade.rotation.z = 2 * Math.PI * i / 5
    block(blade, vanes, 16, 125, 0, 82, 99, 8, 4).rotation.set(.09, -.22, .34)
  }
  for (const x of [-736, -281, 787]) for (const y of [-215, 215]) screw(rear, x, y, .1, 12.2)
  for (const x of [-210, 301]) for (const y of [-118, -158]) disc(rear, dark, x, y, .2, 7, 1, 12)
  for (const x of [351, 414, 647]) disc(rear, dark, x, -188, .2, 10, 1, 16)
  for (const [x, y] of [[-180, 114], [161, 114], [-114, -149], [191, -149], [385, 137], [25, 122]]) {
    screw(rear, x, y, .1, 13.2)
  }
  const insert = finish(0x5197bf, .32)
  dSub(rear, 675, 104, .2, 100, 37, insert)
  dSub(rear, 675, -2, .2, 100, 37, insert, true)
  fuse(rear, 508, -189, 0, 31)
  disc(rear, dark, 708, -188, 6, 26, 15)
  disc(rear, graphite, 708, -188, 19, 16, 16)
  serialPlate(rear, 10, -189, .74, 198)
}

function panel(frame: T.Group) {
  // Leave an open throat for the jacket, with separate top and bottom guides.
  for (const [y, h] of [[174, 284], [431, 184]]) block(frame, graphite, 0, y, -50, 1658, h, 52)
  for (const [x, w] of [[-519, 622], [734, 192]]) block(frame, graphite, x, 327.5, -50, w, 23, 52)
  const lettering = artwork(580, 480, 2, c => {
    c.fillStyle = '#34353b'
    c.fillRect(0, 0, 580, 480)
    c.fillStyle = '#fffcef'
    c.font = 'bold 16px Arial'
    c.fillText('OFF', 158, 166)
    c.fillText('ON', 158, 241)
    for (const [i, legend] of ['PWR', 'DISK ENABLE', 'HEAD LOAD'].entries()) {
      const lines = legend.split(' ')
      lines.forEach((text, j) => c.fillText(text, 268 + 97 * i, 298 + (j + 1 - lines.length) * 17))
    }
    const band = c.createLinearGradient(0, 410, 580, 480)
    for (const [i, color] of ['#8f969d', '#eeefef', '#a7adb1', '#edece8', '#b3b7bb'].entries())
      band.addColorStop(i / 4, color)
    c.fillStyle = band
    c.fillRect(0, 418, 580, 62)
    for (let i = 0; i < 99; i++) {
      c.fillStyle = i % 3 === 0 ? '#1e263126' : '#ffffff30'
      c.fillRect((i * 127) % 820 - 270, 418 + i * .62, 270, .5)
    }
    const letters: Record<string, string> = {
      A: 'M0 32L10 0H14L24 32M5 21H19', L: 'M0 0V32H24', T: 'M0 0H24M12 0V32',
      I: 'M0 0V32', R: 'M0 32V0H24V16H0M14 16L24 32', D: 'M0 0H20Q24 0 24 4V28Q24 32 20 32H0Z',
      S: 'M24 0H0V16H24V32H0', K: 'M0 0V32M0 23L24 0M9 15L24 32',
    }
    c.translate(208, 432)
    c.scale(1.04, 1)
    c.strokeStyle = '#191a1c'
    c.lineWidth = 7.9
    c.lineJoin = 'round'
    c.lineCap = 'square'
    for (const letter of 'ALTAIR DISK') {
      if (letters[letter]) c.stroke(new Path2D(letters[letter]))
      c.translate(letter === ' ' ? 20 : letter === 'I' ? 15 : 36, 0)
    }
  })
  plate(frame, 580, 480, lettering, 281).position.set(-532, 281, -22)
  block(frame, alloy, 290, 72, -23, 1064, 62, 3)
  toggleMount(frame, -664, 316, -22, 1.54)
  const toggle = place(frame, new T.Group(), -664, 316, -12)
  toggle.rotation.x = .48
  disc(toggle, steel, 0, 0, 31, 5.3, 64)
  const outline = [[0, 40], [5.4, 40], [6.1, 54], [9.8, 81], [9.2, 83], [6, 84], [0, 84]]
  const grip = new T.LatheGeometry(outline.map(([r, h]) => new T.Vector2(r, h)), 20)
  toggle.add(new T.Mesh(grip.rotateX(Math.PI / 2), dark))
  disc(toggle, alloy, 0, 0, 84, 6, 1.4)
}

function bay(frame: T.Group, moving: T.Group) {
  // The finger catch stays above the slot as the two ribbed shoulders
  // swing out and down. The disk slides label up between the guides.
  bezel(frame, ivory, 280, 940, 446, 30, 101, 5, 77)
  bezel(frame, putty, 280, 881, 389, 7, 82, 3, 60)
  bezel(frame, dark, 280, 865, 377, 6, 39, 2, 35)
  // A sprung gate and the tapered metal guide lips in the open throat.
  for (const side of [-1, 1]) {
    block(frame, steel, 412 * side, 327, -158, 15, 42, 351, 5)
    block(frame, dark, 421 * side, 327, -397, 12, 48, 750)
    block(frame, alloy, 403 * side, 327, -35, 5, 14, 112, 1.5)
    screw(frame, 416 * side, 392, 31, 6.3)
  }
  for (const [y, h] of [[207, 218], [401, 124]]) block(frame, putty, 0, y, -16, 866, h, 19)
  for (const [y, a] of [[249, .48], [399, -.48]]) {
    block(frame, ivory, 0, y, 6, 862, 132, 13, 2).rotation.x = -a
  }
  block(frame, ivory, 0, 139, 31, 865, 88, 19)
  block(frame, dark, 0, 327, -820, 840, 71, 10)
  for (const y of [311, 343]) block(frame, dark, 0, y, -421, 836, 8, 810)
  for (const y of [313, 341]) {
    block(frame, steel, 0, y, -7, 814, 6, 59, 2)
    block(frame, dark, 0, y, -137, 819, 4, 206)
  }
  // Raised spindle clamp over the jacket and the lower bearing, recessed
  // just behind the slot. The open drive retains a clear central channel.
  disc(frame, steel, 0, 364, -410, 83, 37, 44).rotation.x = Math.PI / 2
  disc(frame, alloy, 0, 291, -410, 106, 32, 44).rotation.x = Math.PI / 2
  block(frame, dark, 393, 236, 30, 60, 81, 28, 3)
  for (const x of [-411, 411]) disc(frame, steel, x, 107, 40, 11, 32).rotation.y = Math.PI / 2
  const catchTab = place(moving, new T.Group(), 0, 433, 47)
  block(catchTab, ivory, 0, 0, 0, 269, 57, 31, 5)
  for (let i = 0; i < 4; i++) block(catchTab, ivory, 0, -21 + i * 8, 17, 265, 3, 7)
  const catchOutline = new T.Shape()
  catchOutline.moveTo(-132, 22)
  catchOutline.lineTo(132, 22)
  catchOutline.lineTo(132, 14)
  catchOutline.quadraticCurveTo(111, 14, 109, 4)
  catchOutline.lineTo(-109, 4)
  catchOutline.quadraticCurveTo(-111, 14, -132, 14)
  catchOutline.closePath()
  const pull = new T.ExtrudeGeometry(catchOutline, {
    depth: 19, bevelThickness: 2, bevelSize: 1.4, bevelSegments: 2, curveSegments: 5,
  })
  place(catchTab, new T.Mesh(pull, ivory), 0, 0, 15)
  block(catchTab, putty, 0, 3, 24, 208, 1.7, 19)
  batch(catchTab)
  const door = place(moving, new T.Group(), 0, 106, 47)
  door.name = 'Pertec FD-400 door'
  block(door, ivory, 0, 147, 0, 856, 294, 16, 4)
  block(door, alloy, 0, 83, 9, 838, 83, 5, 2)
  const strip = artwork(834, 79, 1, c => {
    const metal = c.createLinearGradient(0, 0, 834, 37)
    for (const [i, color] of ['#474648', '#88888b', '#dcdbda', '#717272', '#414348', '#303135'].entries())
      metal.addColorStop(i / 5, color)
    c.fillStyle = metal
    c.fillRect(0, 0, 834, 79)
    for (let i = 0; i < 220; i++) {
      c.fillStyle = i % 4 === 0 ? '#11111121' : '#ffffff17'
      c.fillRect(i * 419 % 1060 - 230, i * 79 / 220, 230, .65)
    }
  })
  const accent = plate(door, 834, 79, strip, 83)
  accent.position.z = 12
  accent.material.metalness = .69
  accent.material.roughness = .24
  accent.material.emissiveIntensity = .16
  printedSurface(accent.material, 'brushed', 8.34, .79)
  for (const x of [-331, 331]) {
    block(door, putty, x, 129, -13, 36, 191, 10, 3)
    block(door, ivory, x, 129, -17, 11, 207, 9, 3)
    block(door, putty, x, 208, -20, 34, 17, 8)
  }
  for (const x of [-395, 395]) {
    disc(door, steel, x, 8, -3, 10, 51).rotation.y = Math.PI / 2
    block(door, ivory, x, 21, -5, 22, 45, 16, 5)
  }
  block(door, putty, 0, 22, -6, 804, 15, 10)
  for (const x of [-284, 284]) {
    block(door, ivory, x, 323, 0, 288, 63, 16, 3)
    for (let i = 0; i < 9; i++) block(door, ivory, x, 282 + i * 8, 9, 286, 3, 7)
  }
  for (let i = 0; i < 2; i++) block(door, ivory, 0, 282 + i * 8, 9, 284, 3, 7)
  batch(door)
  return { door, catchTab }
}

function diskette(parent: T.Group) {
  const disk = place(parent, new T.Group(), 0, 327, 0)
  disk.name = '8-inch hard-sectored diskette'
  disk.rotation.x = -Math.PI / 2
  const jacket = new T.Shape()
  jacket.moveTo(-400, -400)
  jacket.lineTo(400, -400)
  jacket.lineTo(400, 400)
  jacket.lineTo(-400, 400)
  jacket.closePath()
  const spindle = new T.Path(), index = new T.Path(), slot = new T.Path(), protect = new T.Path()
  spindle.absarc(0, 0, 107, 0, Math.PI * 2)
  index.absarc(0, -150, 12.5, 0, Math.PI * 2)
  protect.absarc(-361, 364, 12.5, 0, Math.PI * 2)
  slot.absarc(0, 201, 24, Math.PI, 2 * Math.PI)
  slot.absarc(0, 358, 24, 0, Math.PI)
  slot.closePath()
  jacket.holes.push(spindle, index, slot, protect)
  const plastic = surface(finish(0x232327, .56), 'resin')
  const shell = new T.ExtrudeGeometry(jacket, { depth: 1.5, bevelEnabled: false })
  const oxide = finish(0x453330, .33, .25)
  oxide.side = T.DoubleSide
  // One extra index pulse between sectors 31 and 0. Only the portion
  // under the jacket aperture is visible, even with the door open.
  const film = new T.Shape(), hub = new T.Path()
  film.absarc(0, 0, 390, 0, 2 * Math.PI)
  hub.absarc(0, 0, 75, 0, Math.PI * 2)
  film.holes.push(hub)
  for (let n = -1; n < 32; n++) {
    const angle = -Math.PI / 2 + (n < 0 ? -.5 : n) * Math.PI / 16
    const hole = new T.Path()
    hole.absarc(Math.cos(angle) * 150, Math.sin(angle) * 150, 5, 0, Math.PI * 2)
    film.holes.push(hole)
  }
  disk.add(new T.Mesh(new T.ShapeGeometry(film, 16), oxide))
  for (const z of [-3, 1.5]) place(disk, new T.Mesh(shell, plastic), 0, 0, z)
  for (const x of [-397, 397]) block(disk, plastic, x, 0, 0, 6, 800, 6)
  for (const y of [-397, 397]) block(disk, plastic, 0, y, 0, 800, 6, 6)
  for (const x of [-354, 354]) block(disk, plastic, x, -21, -3.75, 79, 728, 1.5)
  block(disk, plastic, 0, -361, -4.4, 779, 68, 1.4)
  const label = artwork(472, 150, 2, c => {
    c.fillStyle = '#ede5c9'
    c.fillRect(0, 0, 472, 150)
    c.fillStyle = '#275380'
    c.fillRect(0, 0, 472, 40)
    c.fillStyle = '#fffbf1'
    c.font = 'bold 21px monospace'
    c.fillText('8 INCH     •     32 SECTOR', 236, 21)
    c.fillStyle = '#7990a6'
    for (const y of [87, 130]) c.fillRect(20, y, 432, 2)
    c.fillStyle = '#243765'
    c.font = 'italic 30px Georgia'
    c.fillText('Altair 8800', 116, 68)
    c.font = 'italic 22px Georgia'
    c.fillText('Drive 0', 397, 68)
  })
  plate(disk, 472, 150, label, -283).position.set(-127, -283, 4)
  batch(disk)
  return disk
}

export function makeFloppy(): DriveModel {
  const group = new T.Group()
  group.name = 'MITS Altair 88-DCDD'
  group.userData.action = 'drive-open'
  const body = place(group, new T.Group(), 0, 0, 0)
  body.scale.setScalar(inch / 100)
  const fixed = place(body, new T.Group(), 0, 0, 0)
  casing(fixed)
  panel(fixed)
  const housing = place(fixed, new T.Group(), 228, 0, 0)
  const moving = place(body, new T.Group(), 228, 0, 0)
  const { door, catchTab } = bay(housing, moving)
  const disk = diskette(moving)
  const bulbs = ['Power', 'Disk enable', 'Head load'].map((name, i) => {
    const x = -554 + 97 * i
    disc(fixed, dark, x, 190, -20, 14, 5)
    disc(fixed, graphite, x, 190, -17, 11.9, 4.4)
    const lens = finish(0x631114, .19)
    const bulb = place(body, new T.Mesh(new T.SphereGeometry(10, 16, 10), lens), x, 190, -15)
    bulb.name = name
    return lens
  })
  batch(fixed)
  // A removable museum label keeps disk protection visually distinct from
  // both the three original indicators and the computer's RAM protection.
  const tags = ['WRITE ENABLED', 'READ ONLY'].map((name, i) => {
    const tag = plate(body, 256, 45, artwork(256, 45, 2, c => {
      c.fillStyle = i ? '#af3e21' : '#1e2122'
      c.fillRect(0, 0, 256, 45)
      c.fillStyle = '#fffbea'
      c.font = 'bold 21px monospace'
      c.fillText('0 / ' + name, 128, 23)
    }), 424)
    tag.position.set(-513, 424, -20)
    tag.userData.action = 'drive-protect'
    return tag
  })
  const protect = target(body, 'drive-protect', -513, 424, -16, 282, 76, 12)
  let loading = 0, changing = false, mounts = 0
  return { group, update(state, dt) {
    // Insertion precedes latching. Reversing at any point follows the same
    // path back out, with the door clear before the jacket moves again.
    if (mounts !== state.mounts) {
      changing = !state.instant && loading > 0 && state.mounted
      mounts = state.mounts ?? 0
    }
    const end = +(state.mounted && !changing)
    loading = state.instant ? end : T.MathUtils.clamp(loading + Math.sign(end - loading) * dt / 1.35, 0, 1)
    const slide = T.MathUtils.smoothstep(loading, .025, .67)
    const latched = T.MathUtils.smoothstep(loading, .67, .99)
    disk.visible = loading > 0
    disk.position.z = disk.visible ? 425 - 839 * slide : -414
    door.rotation.x = 1.37 * (1 - latched)
    catchTab.rotation.x = -.28 * (1 - latched) + .16 * Math.sin(Math.PI * latched)
    for (let i = 0; i < tags.length; i++) tags[i].visible = state.mounted && i === +state.protected
    protect.userData.action = state.mounted ? 'drive-protect' : 'drive-open'
    const enable = state.mounted && state.selected
    const head = state.mounted && state.headLoaded
    bulbs[0].emissive.setHex(0xe12e16)
    bulbs[1].emissive.setHex(enable ? state.active ? 0xff5c20 : 0xe12e16 : 0)
    bulbs[2].emissive.setHex(head ? state.writing ? 0xff9921 : 0xff3011 : 0)
    if (!loading) changing = false
    return loading !== +state.mounted || changing
  } }
}
