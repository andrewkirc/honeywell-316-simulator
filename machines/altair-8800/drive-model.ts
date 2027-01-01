import * as T from 'three'
import type { DriveModel } from '../../src/drive-model'
import { artwork, batch, bezel, block, disc, finish, inch, place, plate, target } from '../../src/model-parts'

// Early 88-DCDD, in hundredths of an inch. The Pertec bay stands proud of
// the 17 × 5½ × 17½ inch Optima case. The graphics are drawn locally.
// https://vtda.org/docs/computing/MITS/MITS_AltairFloppyDisk88-DCDD_Specs.pdf
// https://www.vintagecomputer.net/MITS/88-DCDD_rev0/
// https://www.vintagecomputer.net/MITS/88-DCDD/
const blue = finish(0x2472bb, .42, .14), enamel = finish(0xd7d5cb), graphite = finish(0x37383d)
const ivory = finish(0xe0d7be, .46), putty = finish(0xbfb69f), dark = finish(0x17171a)
const alloy = finish(0xd4d1c7, .33, .55), steel = finish(0x787a79, .6, .35)

function casing(frame: T.Group) {
  bezel(frame, blue, 281, 1700, 538, 28, 102, 3, 0)
  block(frame, blue, 0, 99, -910, 1684, 170, 1620, 5)
  block(frame, blue, 0, 22, -1733, 1684, 16, 32, 3)
  block(frame, enamel, 0, 541, -922, 1683, 12, 1640, 4)
  for (const side of [-1, 1]) {
    const wall = place(frame, new T.Group(), side * 840, 0, -922)
    wall.rotation.y = side * Math.PI / 2
    block(wall, enamel, 0, 359, -5, 1640, 355, 12, 3)
    block(wall, steel, 0, 184, 1, 1638, 6, 3)
    for (let i = -24; i <= 24; i++) {
      block(wall, putty, i * 31, 415, 2, 12, 145, 3)
      block(wall, dark, i * 31, 416, 3, 9, 141, 3)
    }
    for (const x of [-470, 470]) {
      disc(wall, steel, x, 118, 4, 15, 5)
      disc(wall, alloy, x, 118, 8, 12, 4)
      block(wall, graphite, x, 118, 10, 19, 3, 1).rotation.z = .4
    }
    for (const z of [-192, -1560]) disc(frame, dark, side * 733, 8, z, 43, 16).rotation.x = Math.PI / 2
  }

  const rear = place(frame, new T.Group(), 0, 0, -1720)
  rear.rotation.y = Math.PI
  block(rear, steel, 0, 280, 3, 1660, 510, 10)
  // Two banks of punched louvers over the fan, fuse holder and pair of
  // 37-pin connectors for the cable from the controller and the next unit.
  block(rear, dark, -513, 281, 9, 366, 350, 3)
  disc(rear, graphite, -513, 281, 11, 147, 3, 40)
  disc(rear, dark, -513, 281, 14, 68, 3)
  for (let i = -6; i <= 6; i++) block(rear, steel, i * 29 - 513, 281, 15, 14, 350, 6)
  block(rear, steel, -513, 281, 15, 366, 28, 6)
  for (const y of [275, 375]) {
    block(rear, graphite, 500, y, 11, 234, 49, 7, 3)
    block(rear, blue, 500, y, 17, 221, 41, 12, 5)
    for (let i = 0; i < 37; i++) {
      const x = 401 + (i % 19) * 11 + (i < 19 ? 0 : 5.5)
      disc(rear, y === 375 ? dark : alloy, x, y + (i < 19 ? 6 : -6), 24, 3.1, y === 375 ? 3 : 9, 7)
    }
    for (const x of [374, 626]) disc(rear, alloy, x, y, 15, 10, 16, 6)
  }
  for (const x of [-767, -302, 166, 776]) for (const y of [67, 497]) {
    disc(rear, alloy, x, y, 12, 11, 7)
    block(rear, graphite, x, y, 16, 15, 2, 2).rotation.z = x
  }
  for (const x of [350, 651]) {
    disc(rear, graphite, x, 94, 14, 29, 9)
    disc(rear, dark, x, 94, 21, 23, 15)
    disc(rear, steel, x, 94, 29, 10, 2)
  }
  const id = plate(rear, 226, 85, artwork(226, 85, 2, c => {
    c.fillStyle = '#e6decd'
    c.fillRect(0, 0, 226, 85)
    c.fillStyle = '#2a2c34'
    c.font = '900 23px Arial'
    c.fillText('MITS, INC.', 113, 18)
    c.font = 'bold 13px Arial'
    c.fillText('ALBUQUERQUE, NEW MEXICO', 113, 40)
    c.font = 'bold 20px monospace'
    c.fillText('88-DCDD', 113, 65)
  }), 99)
  id.position.z = 10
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
    c.fillText('OFF', 122, 166)
    c.fillText('ON', 122, 241)
    for (const [i, legend] of ['PWR', 'DISK ENABLE', 'HEAD LOAD'].entries()) {
      const lines = legend.split(' ')
      lines.forEach((text, j) => c.fillText(text, 220 + 95 * i, 298 + (j + 1 - lines.length) * 17))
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
    c.translate(226, 432)
    c.strokeStyle = '#191a1c'
    c.lineWidth = 7.2
    c.lineJoin = 'round'
    c.lineCap = 'square'
    for (const letter of 'ALTAIR DISK') {
      if (letters[letter]) c.stroke(new Path2D(letters[letter]))
      c.translate(letter === ' ' ? 20 : letter === 'I' ? 15 : 36, 0)
    }
  })
  plate(frame, 580, 480, lettering, 281).position.set(-532, 281, -22)
  block(frame, alloy, 290, 72, -23, 1064, 62, 3)
  disc(frame, dark, -700, 316, -21, 20, 4)
  disc(frame, alloy, -700, 316, -14, 17, 12, 6)
  disc(frame, dark, -700, 316, -6, 11, 7)
  const toggle = place(frame, new T.Group(), -700, 316, -5)
  toggle.rotation.x = .48
  disc(toggle, steel, 0, 0, 32, 6, 66)
  disc(toggle, dark, 0, 0, 68, 9, 27)
  disc(toggle, alloy, 0, 0, 82, 7, 2)
}

function bay(frame: T.Group, moving: T.Group) {
  // The finger catch stays above the slot as the two ribbed shoulders
  // swing out and down. The disk slides label up between the guides.
  bezel(frame, ivory, 280, 940, 446, 30, 101, 5, 77)
  bezel(frame, putty, 280, 881, 389, 7, 82, 3, 60)
  for (const [y, h] of [[207, 218], [401, 124]]) block(frame, putty, 0, y, -16, 866, h, 19)
  for (const [y, a] of [[249, .48], [399, -.48]]) {
    block(frame, ivory, 0, y, 6, 862, 132, 13, 2).rotation.x = -a
  }
  block(frame, ivory, 0, 139, 31, 865, 88, 19)
  block(frame, dark, 0, 327, -820, 840, 71, 10)
  for (const y of [311, 343]) block(frame, dark, 0, y, -421, 836, 8, 810)
  block(frame, dark, 393, 236, 30, 60, 81, 28, 3)
  for (const x of [-411, 411]) disc(frame, steel, x, 107, 40, 11, 32).rotation.y = Math.PI / 2
  const catchTab = place(moving, new T.Group(), 0, 433, 47)
  block(catchTab, ivory, 0, 0, 0, 269, 57, 31, 5)
  for (let i = 0; i < 4; i++) block(catchTab, ivory, 0, -21 + i * 8, 17, 265, 3, 7)
  block(catchTab, ivory, 0, 16, 23, 266, 11, 25, 4)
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
  plate(door, 834, 79, strip, 83).position.z = 12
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
  const spindle = new T.Path(), index = new T.Path(), slot = new T.Path()
  spindle.absarc(0, 0, 92, 0, Math.PI * 2)
  index.absarc(-98, 85, 11, 0, Math.PI * 2)
  slot.absarc(0, 201, 24, Math.PI, 2 * Math.PI)
  slot.absarc(0, 358, 24, 0, Math.PI)
  slot.closePath()
  jacket.holes.push(spindle, index, slot)
  const plastic = finish(0x232327, .56)
  const shell = new T.ExtrudeGeometry(jacket, { depth: 1.5, bevelEnabled: false })
  const oxide = finish(0x453330, .33, .25)
  oxide.side = T.DoubleSide
  disk.add(new T.Mesh(new T.RingGeometry(76, 389, 72), oxide))
  for (const z of [-3, 1.5]) place(disk, new T.Mesh(shell, plastic), 0, 0, z)
  for (const x of [-397, 397]) block(disk, plastic, x, 0, 0, 6, 800, 6)
  for (const y of [-397, 397]) block(disk, plastic, 0, y, 0, 800, 6, 6)
  const label = artwork(472, 150, 1, c => {
    c.fillStyle = '#ede5c9'
    c.fillRect(0, 0, 472, 150)
    c.fillStyle = '#275380'
    c.fillRect(0, 0, 472, 40)
    c.fillStyle = '#fffbf1'
    c.font = 'bold 21px monospace'
    c.fillText('ALTAIR   /   32 SECTOR', 236, 21)
    c.fillStyle = '#7990a6'
    for (const y of [87, 130]) c.fillRect(20, y, 432, 2)
    c.fillStyle = '#243765'
    c.font = 'italic 30px Georgia'
    c.fillText('Drive 0', 93, 68)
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
    const x = -602 + 95 * i
    disc(fixed, dark, x, 190, -20, 14, 5)
    const lens = finish(0x5c1716, .24)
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
    disk.visible = loading > 0 && loading < 1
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
