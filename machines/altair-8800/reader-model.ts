import * as T from 'three'
import { surface } from '../../src/finishes'
import { artwork, batch, block, disc, finish, inch, place, plate, target } from '../../src/model-parts'
import { paperStrip } from '../../src/tape'
import type { TapeReader } from '../../src/workbench-view'
import { dSub, fuse, perforatedPanel, screw } from './hardware'

// Sweda / Litton Roytron 1560 family. See the two contemporary ads linked
// in README.md. Dimensions in inches estimated against one-inch tape.
// The punch is enclosed. Its strip leaves the black chute to the left.
// The optical reader runs fore-and-aft on the exposed bed to its left.
const shell = finish(0xd3d1c2, .62), trim = finish(0xb2b3a9, .48), base = finish(0x393632)
const black = finish(0x17191c), platen = finish(0x303236, .38)
const paper = surface(finish(0xfff1d4, .74), 'paper'), liner = finish(0x857e67)
const silver = finish(0xcac9c5, .33, .54), steel = finish(0x787976, .46, .42)
const blank = new Uint8Array()

function enclosure(frame: T.Group) {
  // Recessed plinth, two halves of the cover and the raised sound hood.
  block(frame, base, 0, .52, -6.1, 13.84, .88, 11.19, .08)
  block(frame, shell, 0, 2.60, -6.03, 15.5, 3.49, 11.96, .17)
  block(frame, steel, 0, 4.34, -6.84, 15.07, .08, 10.02)
  block(frame, shell, 0, 4.82, -6.81, 15.44, .92, 10.4, .15)
  block(frame, shell, 2.1, 6.34, -7.26, 11.10, 2.96, 9.49, .19)
  block(frame, shell, -5.41, 5.52, -9.95, 4.35, .68, 4.06, .1)
  for (const side of [-1, 1]) {
    for (const z of [-1.18, -11]) disc(frame, black, side * 6.21, .10, z, .37, .2).rotation.x = Math.PI / 2
    const wall = place(frame, new T.Group(), side * 7.74, 0, -6.15)
    wall.rotation.y = side * Math.PI / 2
    for (const x of [-4.82, 4.82]) screw(wall, x, 1.4, .01, .087, true)
    block(wall, trim, 0, 4.35, -.04, 10.08, .048, .02)
    for (const x of [-4.52, 4.52]) screw(wall, x, 4.81, -.013, .086, true)
  }
  const badge = plate(frame, 2.44, .53, artwork(488, 106, 1, c => {
    c.fillStyle = '#d6d7cc'
    c.fillRect(0, 0, 488, 106)
    c.fillStyle = '#222326'
    c.fillRect(20, 24, 56, 56)
    c.fillStyle = '#e3e4d9'
    c.fillRect(28, 31, 12, 38)
    c.fillRect(45, 53, 21, 16)
    c.beginPath()
    c.arc(56, 39, 9, 0, 2 * Math.PI)
    c.fill()
    c.fillStyle = '#1b1d1e'
    c.font = '900 57px Arial'
    c.fillText('ROYTRON', 276, 56)
  }), 2.4)
  badge.position.set(-4.22, 2.44, -.038)
  const rear = place(frame, new T.Group(), 0, 0, -12.13)
  rear.rotation.y = Math.PI
  const panel = place(rear, new T.Group(), 0, 2.9, 0)
  block(panel, black, 0, .92, -.06, 12, 1.42, .036)
  perforatedPanel(panel, trim, 14.85, 3.68, 0, .93, 44, 1, .26, 1.32, .033, .11)
  dSub(rear, -4.25, 2.75, 0, 1, 25, black)
  dSub(rear, -1.99, 2.75, 0, 1, 25, black, true)
  fuse(rear, 4.07, 2.14, 0, .266)
  disc(rear, black, 5.16, 2.14, .09, .34, .22)
  disc(rear, platen, 5.16, 2.14, .27, .204, .34)
  for (const x of [-7.12, 7.12]) for (const y of [1.34, 4.44]) screw(rear, x, y, 0, .088, true)
}

function hopper(frame: T.Group) {
  // Folded stock under a wire bail. The open bin and its returns are
  // separate walls so the layers stay visible from high camera angles.
  const tray = place(frame, new T.Group(), 2.04, 7.83, -7.18)
  block(tray, steel, 0, .02, 0, 7.29, .11, 8.13, .045)
  block(tray, trim, 0, .15, 0, 7.24, .19, 8.02, .045)
  for (const side of [-1, 1]) {
    block(tray, shell, 0, 1.95, side * 3.99, 7.3, 3.86, .10, .04)
    block(tray, shell, side * 3.59, 1.95, 0, .12, 3.86, 7.99, .05)
    block(tray, shell, 0, 3.88, side * 3.97, 7.35, .075, .154, .035)
    block(tray, shell, side * 3.59, 3.88, 0, .16, .075, 7.96, .035)
    screw(tray, 2.74 * side, .55, 4.046, .098)
    const wall = place(tray, new T.Group(), side * 3.654, 0, 0)
    wall.rotation.y = Math.PI / 2 * side
    for (const x of [-3.57, 3.57]) screw(wall, x, 1.75, .01, .112)
  }
  // Paper stacks have rounded fold ends set back from the gate.
  block(tray, liner, 1.04, 1.10, 0, 1.01, 1.81, 6.2)
  for (let i = 0; i < 20; i++) {
    const y = .27 + .09 * i
    block(tray, paper, 1.04, y, (i % 2) * .04, 1.0, .082, 6.32)
    disc(tray, paper, 1.04, y, i % 2 ? 3.2 : -3.16, .044, 1, 10).rotation.y = Math.PI / 2
  }
  block(tray, black, 1.04, .257, 3.67, 1.20, .04, .29)
  const upper = new T.CatmullRomCurve3([
    [1.04, 2.03, -2.85], [1.04, 2.14, .25], [1.04, 2.05, 3.08],
    [1.04, 1.88, 3.51], [1.04, 1.38, 3.67], [1.04, .23, 3.67],
  ].map(p => new T.Vector3(...p)))
  const sheet = new T.PlaneGeometry(1, 1, 1, 32)
  const points = sheet.getAttribute('position')
  for (let i = 0; i <= 32; i++) {
    const p = upper.getPointAt(i / 32)
    for (let j = 0; j < 2; j++) points.setXYZ(i * 2 + j, p.x + j - .5, p.y, p.z)
  }
  sheet.computeVertexNormals()
  tray.add(new T.Mesh(sheet, paper))
  const wire = new T.CatmullRomCurve3([
    [-3.68, 1.73, 3.56], [-3.75, 3.42, 3.54], [-3.38, 3.54, 3.52],
    [3.38, 3.54, 3.52], [3.75, 3.42, 3.54], [3.68, 1.73, 3.56],
  ].map(p => new T.Vector3(...p)))
  tray.add(new T.Mesh(new T.TubeGeometry(wire, 38, .032, 7), silver))
}

function frontControls(frame: T.Group, body: T.Group) {
  // The four live controls use museum legends for the available actions.
  const lines = [['READER', 'PUNCH', 'LINE'], ['FEED', 'FEED', 'MAN']]
  const panel = place(frame, new T.Group(), 3.36, 3.20, 0)
  block(panel, black, 0, 0, -.045, 4.95, 2.39, .26, .071)
  block(panel, black, 0, 1.145, -1.34, 4.95, .145, 2.74, .04)
  const print = artwork(493, 235, 2, c => {
    c.fillStyle = '#24252a'
    c.fillRect(0, 0, 493, 235)
    c.fillStyle = '#f7f2df'
    c.font = 'bold 19px Arial'
    c.fillText('POWER', 70, 38)
    c.fillText('ON', 70, 199)
    for (const [row, labels] of lines.entries()) {
      for (const [i, label] of labels.entries()) c.fillText(label, 186 + i * 113, row * 111 + 20, 100)
    }
  })
  plate(panel, 4.93, 2.35, print, 0).position.z = .093
  block(panel, steel, -1.76, 0, .125, .99, 1.32, .13, .046)
  block(panel, black, -1.76, 0, .196, .89, 1.22, .09, .035)
  block(panel, shell, -1.76, 0, .246, .77, 1.12, .25, .065).rotation.x = -.21
  block(panel, base, -1.76, -.013, .382, .65, .032, .024)
  const controls = [
    ['reader-toggle', 'punch-toggle', ''],
    ['reader-feed', 'punch-feed', ''],
  ]
  const keys = []
  for (let row = 0; row < 2; row++) for (let col = 0; col < 3; col++) {
    const x = -.605 + col * 1.13, y = .445 - row * 1.11
    block(panel, steel, x, y, .14, .79, .765, .11, .034)
    block(panel, black, x, y, .21, .73, .709, .11, .034)
    const name = controls[row][col]
    if (!name) {
      // Serial mode indicators stay fixed for this installation.
      block(panel, trim, x, y, .29, .55, .52, .21, .043)
      continue
    }
    const cap = finish(row ? 0xd7d6c7 : 0xb78338, .34)
    const button = block(body, cap, 3.36 + x, 3.2 + y, .322, .57, .54, .28, .046)
    button.name = button.userData.action = name
    target(body, name, button.position.x, button.position.y + .09, .31, 1.09, 1.09, .32)
    keys.push({ name, cap, button })
  }
  return keys
}

function transport(frame: T.Group, body: T.Group) {
  const bed = place(frame, new T.Group(), -5.15, 5.32, -5.20)
  block(bed, trim, 0, .049, 0, 3.12, .24, 5.98, .081)
  block(bed, platen, 0, .18, 0, 2.43, .18, 5.75, .06)
  block(bed, silver, 0, .28, 0, 1.39, .10, 5.67)
  for (const side of [-1, 1]) {
    block(bed, steel, side * .59, .38, 0, .11, .17, 5.31, .035)
    block(bed, silver, side * .96, .41, -.22, .32, .39, 2.44, .05)
    block(bed, platen, side * .97, .67, .05, .20, .37, 1.23, .08)
    for (const z of [-2.37, 2.37]) {
      const mount = place(bed, new T.Group(), side * .91, .3, z)
      mount.rotation.x = -Math.PI / 2
      screw(mount, 0, 0, 0, .10)
    }
    for (const z of [-.74, .86]) disc(bed, silver, side * .82, .58, z, .147, .39).rotation.y = Math.PI / 2
  }
  block(bed, black, 0, .77, .21, 1.57, .43, .56, .067)
  block(bed, steel, 0, .99, .21, 1.28, .05, .38)
  for (let i = 0; i < 9; i++) block(bed, black, -.4 + .1 * i, .55, .44, .06, .09, .09)
  disc(bed, platen, 0, .69, -.73, .229, 1.14).rotation.y = Math.PI / 2
  const wheel = place(body, new T.Group(), -5.15, 5.72, -4.34)
  wheel.name = 'Optical reader feed sprocket'
  disc(wheel, steel, 0, 0, 0, .18, 1.23).rotation.y = Math.PI / 2
  // 14 teeth at a tenth of an inch per character.
  const r = 1.4 / (2 * Math.PI)
  disc(wheel, silver, -.108, 0, 0, r, .056).rotation.y = Math.PI / 2
  for (let i = 0; i < 14; i++) {
    const angle = i * Math.PI / 7
    block(wheel, silver, -.108, Math.cos(angle) * r, Math.sin(angle) * r, .028, .115, .023).rotation.x = angle
  }
  for (const x of [-.76, .76]) {
    disc(wheel, black, x, 0, 0, .267, .27).rotation.y = Math.PI / 2
    disc(wheel, silver, x, 0, 0, .17, .31).rotation.y = Math.PI / 2
    block(wheel, black, x, 0, 0, .322, .056, .27)
  }
  batch(wheel)

  // Black exit chute with a recessed die face and two formed lips.
  block(frame, black, 3.18, 6.28, -2.5, 4.76, 2.81, .33, .11)
  block(frame, platen, 3.34, 6.93, -2.04, 4.07, 1.21, 1.10, .11)
  block(frame, black, 3.34, 5.68, -1.99, 4.15, 1.24, 1.31, .12)
  block(frame, black, 3.34, 6.36, -1.36, 4.09, .73, .29, .066)
  block(frame, steel, 3.34, 6.75, -1.26, 4.13, .078, .24, .032)
  block(frame, steel, 3.34, 5.93, -1.24, 4.13, .065, .17, .025)
  block(frame, platen, 3.34, 5.08, -2.04, 4.55, 1.35, 1.04, .11)
  block(frame, black, 3.34, 5.7, -1.31, 4.28, .33, .16, .032)
  for (const x of [1.51, 5.24]) screw(frame, x, 6.34, -1.204, .092)
  return { wheel, r }
}

export function makeReader(): TapeReader {
  const group = new T.Group()
  group.name = 'Roytron 1560-AS serial reader and punch'
  group.userData.action = 'tape'
  const body = place(group, new T.Group(), 0, 0, 0)
  body.scale.setScalar(inch)
  const frame = place(body, new T.Group(), 0, 0, 0)
  enclosure(frame)
  hopper(frame)
  const controls = frontControls(frame, body)
  const { wheel, r } = transport(frame, body)
  batch(frame)

  const path = (points: number[][]) => new T.CatmullRomCurve3(
    points.map(([x, y, z]) => new T.Vector3(x * inch, y * inch, z * inch)))
  const lead = [[-5.15, 5.89, -11.91], [-5.15, 5.95, -9.48], [-5.15, 5.94, -7.15],
    [-5.15, 5.93, -5.93], [-5.15, 5.93, -4.99]]
  const offset = Math.round(path(lead).getLength() / .02)
  const reader = paperStrip(path([...lead, [-5.15, 5.96, -4.34], [-5.15, 5.89, -2.96],
    [-5.15, 5.67, -2.11], [-5.12, 5.39, -1.63], [-5.09, 4.86, -1.19],
    [-5.12, 4.56, -.81], [-5.11, 4.48, -.12], [-5.13, 4.34, .16], [-5.18, 3.8, .36], [-5.38, 2.6, .55],
    [-5.37, 1.74, .54], [-5.15, .43, .97], [-5.23, .12, 1.64], [-5.54, .09, 2.38]]), offset, false, .105)
  const punch = paperStrip(path([[1.42, 5.98, -1.93], [.67, 5.72, -1.93], [-.5, 5.08, -1.57],
    [-1.53, 4.53, -.83], [-3.33, 4.53, -.62], [-5.20, 5.16, -.58], [-6.91, 4.59, -.56],
    [-7.69, 4.37, -.56], [-8.09, 3.66, -.59], [-8.24, 2.24, -.72],
    [-8.19, 1.12, -.86], [-8.41, .41, -1.05], [-8.96, .12, -1.26]]), 0, true, .3)
  group.add(reader.mesh, punch.mesh)
  group.traverse(o => {
    if (o instanceof T.Mesh && o.material.visible) o.castShadow = o.receiveShadow = true
  })
  reader.set({ bytes: new TextEncoder().encode(':100000003E41D31176000000000000000000000017'),
    position: 16, mode: 'read', running: false }, true)
  punch.set({ bytes: blank, position: 0, mode: 'punch', running: false }, true)
  let last = '', previous = 0, remaining = 0
  return {
    group,
    set(s, held, instant) {
      const punching = s.activity === 'punch' || s.recording === 'device'
      const keys: Record<string, boolean> = {
        'reader-toggle': s.readerEnabled, 'reader-feed': held === 'reader-feed',
        'punch-toggle': punching, 'punch-feed': held === 'punch-feed',
      }
      const identity = Object.values(keys).join()
      const pressed = identity !== last
      if (pressed) {
        last = identity
        controls.forEach(({ name, button, cap }) => {
          button.position.z = keys[name] ? .244 : .322
          cap.emissive.setHex(keys[name] ? 0xffb339 : 0)
        })
      }
      const distance = remaining + (s.readerPosition - previous) * .1
      previous = s.readerPosition
      remaining = instant ? 0 : distance % 1.4
      wheel.rotation.x = (wheel.rotation.x + (distance - remaining) / r) % (2 * Math.PI)
      const read = reader.set({ bytes: s.activity === 'punch' ? blank : s.tape.bytes,
        position: previous, running: s.busy && s.activity === 'load', mode: 'read' }, instant)
      const wrote = punch.set({ bytes: punching ? s.frames : blank, position: punching ? s.cursor : 0,
        running: punching && !s.paused, mode: 'punch' }, instant)
      return pressed || read || wrote
    },
    update(dt) {
      const step = T.MathUtils.clamp(remaining, -10 * dt, 10 * dt)
      remaining -= step
      wheel.rotation.x = (wheel.rotation.x + step / r) % (2 * Math.PI)
      const reading = reader.update(dt)
      return punch.update(dt) || reading || Math.abs(remaining) > .0001
    },
  }
}
