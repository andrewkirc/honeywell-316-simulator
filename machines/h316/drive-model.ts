import * as T from 'three'
import type { DriveModel } from '../../src/drive-model'
import { artwork, batch, block, disc, finish, inch, place, plate, target } from '../../src/model-parts'

// The envelope and general arrangement follow the 516-4130/4140 in
// Honeywell installation manual 130071625A, Table 1-4 and Fig. 1-8.
// Hardware detail, finishes and the six legends interpret the museum I/O.
// All dimensions below are inches, with the operator facing the +Z side.
const axle = 5.75, reelY = 48, tapeZ = -1.12
const guide = 9.55, guideY = 41.15, roller = .68
const tau = 2 * Math.PI

// Punched flanges with three broad, radiused windows. These are cut right
// through both plates so an empty take-up reel reveals the motor housing.
function flangeGeometry() {
  const face = new T.Shape()
  // Keep the long outer edge circular at close range without over-
  // tessellating every small radius on the windows.
  face.moveTo(5.19, 0)
  for (let i = 1; i < 96; i++) face.lineTo(5.19 * Math.cos(tau * i / 96), 5.19 * Math.sin(tau * i / 96))
  face.closePath()
  for (let i = 0; i < 3; i++) {
    const angle = tau * i / 3
    const a = Math.cos(angle), b = Math.sin(angle)
    const p = (x: number, y: number): [number, number] => [a*x - b*y, b*x + a*y]
    const hole = new T.Path()
    hole.moveTo(...p(1.9, 1.84))
    hole.quadraticCurveTo(...p(2.27, 2.31), ...p(2.9, 2.97))
    hole.quadraticCurveTo(...p(3.25, 3.36), ...p(2.77, 3.7))
    hole.bezierCurveTo(...p(1.17, 4.93), ...p(-1.17, 4.93), ...p(-2.77, 3.7))
    hole.quadraticCurveTo(...p(-3.25, 3.36), ...p(-2.9, 2.97))
    hole.lineTo(...p(-1.9, 1.84))
    hole.quadraticCurveTo(...p(-1.62, 1.53), ...p(-1.28, 1.79))
    hole.bezierCurveTo(...p(-.62, 2.3), ...p(.62, 2.3), ...p(1.28, 1.79))
    hole.quadraticCurveTo(...p(1.62, 1.53), ...p(1.9, 1.84))
    face.holes.push(hole)
  }
  const geo = new T.ExtrudeGeometry(face, {
    depth: .048, bevelThickness: .035, bevelSize: .04, bevelSegments: 2, curveSegments: 6,
  })
  const pos = geo.getAttribute('position'), uv = geo.getAttribute('uv')
  for (let i = 0; i < pos.count; i++) uv.setXY(i, .5 + pos.getX(i) / 10.5, .5 + pos.getY(i) / 10.5)
  return geo
}

// A half-inch ribbon between the packs, over the outboard guides and
// under the heads. As the packs change radius their tangents move too.
function tapePath(parent: T.Group) {
  const slices = 12
  const geometry = new T.BufferGeometry()
  const points = new T.BufferAttribute(new Float32Array((slices + 2) * 2 * 4 * 3), 3)
  geometry.setAttribute('position', points)
  const indices: number[] = []
  for (let j = 0; j < points.count - 4; j += 4) {
    for (let k = 0; k < 4; k++) {
      const a = j + k, b = j + (k + 1) % 4
      indices.push(a, b, a + 4, b, b + 4, a + 4)
    }
  }
  geometry.setIndex(indices)
  const stock = finish(0x96512e, .42, .1)
  stock.side = T.DoubleSide
  const mesh = place(parent, new T.Mesh(geometry, stock), 0, 0, tapeZ)
  mesh.name = 'Half-inch magnetic tape'
  mesh.visible = false
  // Tiny mesh inside the transport. Keep its bounds independent of the
  // current winding rather than recalculate them during every seek.
  geometry.boundingSphere = new T.Sphere(new T.Vector3(0, 45, 0), 14)
  const dx = guide - axle, dy = guideY - reelY
  function side(sign: number, radius: number) {
    const angle = Math.atan2(dy, dx) + Math.acos((radius - roller) / Math.hypot(dx, dy))
    function section(i: number, x: number, y: number, r: number, t: number) {
      const row = sign < 0 ? i : 2 * (slices + 2) - 1 - i
      for (let k = 0; k < 4; k++) {
        const d = r + (k < 2 ? .055 : 0)
        points.setXYZ(row * 4 + k, sign * (x + d * Math.cos(t)), y + d * Math.sin(t),
          k === 0 || k === 3 ? -.25 : .25)
      }
    }
    section(0, axle, reelY, radius - .025, angle)
    for (let i = 0; i <= slices; i++)
      section(i + 1, guide, guideY, roller, angle - (angle + Math.PI / 2) * i / slices)
  }
  return {
    mesh,
    wind(left: number, right: number) {
      side(-1, left)
      side(1, right)
      points.needsUpdate = true
      geometry.computeVertexNormals()
    },
  }
}

export function makeReel(): DriveModel {
  const group = new T.Group()
  group.name = 'Honeywell seven-track magnetic tape transport'
  group.userData.action = 'drive-open'
  const body = place(group, new T.Group(), 0, 0, 0)
  body.scale.setScalar(inch)
  const shell = place(body, new T.Group(), 0, 0, 0)
  const ivory = finish(0xe4ddc8, .46), putty = finish(0xbeb9aa, .51)
  const charcoal = finish(0x343537, .46, .14), black = finish(0x161618)
  const steel = finish(0xbcbcb7, .35, .64), alloy = finish(0xe1dfd4, .36, .39)
  const scarlet = finish(0xb92d17, .33, .1), rubber = finish(0x242323, .78)
  function screw(g: T.Group, x: number, y: number, z: number, r = .12) {
    disc(g, steel, x, y, z, r, .061, 12)
    block(g, black, x, y, z + .032, r * 1.48, r * .28, .012).rotation.z = Math.sin(x + y) * 2
  }

  // Folded side covers, recessed plinth and rear service door.
  block(shell, rubber, 0, .68, -14.2, 24.45, 1.36, 24.8, .12)
  block(shell, charcoal, 0, 30.29, -14.9, 26.62, 58.4, 25.62, .18)
  block(shell, ivory, 0, 59.56, -14.09, 27, .88, 27.7, .15)
  block(shell, ivory, 0, 1.5, -14.09, 27, .82, 27.7, .13)
  for (const sign of [-1, 1]) {
    block(shell, ivory, sign * 13.21, 30.52, -14.1, .58, 57.03, 27.29, .1)
    block(shell, ivory, sign * 12.95, 30.57, -1.19, 1.08, 57.26, 1.98, .13)
    block(shell, steel, sign * 12.49, 30.57, -.18, .09, 57.2, .055)
  }
  const rear = place(shell, new T.Group(), 0, 30.54, -27.52)
  rear.rotation.y = Math.PI
  block(rear, putty, 0, 0, .1, 25.3, 56.9, .31, .1)
  for (const x of [-5.64, 5.64]) for (const y of [-20, 20]) {
    for (let i = 0; i < 11; i++) {
      block(rear, black, x, y + i * .44, .269, 10.4, .24, .045)
      block(rear, steel, x, y + i * .44 + .08, .312, 10.46, .09, .13).rotation.x = .44
    }
  }
  for (const x of [-12.1, 12.1]) for (const y of [-27.8, 0, 27.8]) screw(rear, x, y, .27)
  block(rear, charcoal, 0, -27.24, .271, 7.28, 1.97, .06)
  disc(rear, steel, 0, -27.24, .34, .8, .17)
  disc(rear, black, 0, -27.24, .43, .57, .1)

  // Lower access door with a recessed pull and formed ventilation slots.
  block(shell, black, 0, 18.99, -1.14, 25.46, 34.36, 2.12)
  block(shell, putty, 0, 19, -.35, 24.52, 33.74, .69, .11)
  block(shell, charcoal, 0, 33.95, -.015, 6.92, 1.24, .08, .035)
  block(shell, black, 0, 33.95, .025, 6.55, 1, .06)
  block(shell, steel, 0, 34.28, .071, 6.55, .29, .12, .05)
  screw(shell, 10.61, 33.97, .04, .32)
  for (let i = 0; i < 9; i++) for (const x of [-7.12, 0, 7.12]) {
    block(shell, black, x, 4.1 + i * .51, .006, 6.4, .33, .052)
    block(shell, putty, x, 4.2 + i * .51, .05, 6.45, .19, .22).rotation.x = .54
  }

  // Transport well, extruded surround, and two banks of illuminated caps.
  block(shell, ivory, 0, 36.68, -1.19, 25.24, 1.19, 2.02, .11)
  block(shell, steel, 0, 45.95, -2.02, 25.31, 17.65, .51, .18)
  block(shell, charcoal, 0, 45.95, -1.795, 24.56, 17.05, .15, .07)
  block(shell, ivory, 0, 54.91, -1.15, 25.24, .63, 1.84, .08)
  block(shell, black, 0, 57.1, -1.2, 25.08, 4.01, 1.89)
  block(shell, scarlet, 0, 57.1, -.25, 24.55, 3.74, .24, .1)
  const badge = artwork(748, 184, 1, c => {
    c.fillStyle = '#222325'
    c.fillRect(0, 0, 748, 184)
    c.fillStyle = '#fff9ea'
    c.font = 'bold 96px Arial'
    c.fillText('HONEYWELL', 374, 66, 662)
    c.font = 'bold 37px monospace'
    c.fillText('7 TRACK   /   UNIT 0', 374, 145)
  })
  block(shell, alloy, 0, 57.1, -.097, 7.69, 2.02, .11, .048)
  plate(shell, 7.48, 1.84, badge, 57.1).position.z = -.033
  const lamps = ['DRIVE', 'REWIND', 'PROTECT', 'READY', 'ACTIVE', 'WRITE'].map((label, i) => {
    const x = (i < 3 ? i - 4 : i - 1) * 2.56
    const color = ['#f7e7c9', '#f7e7c9', '#ffbd4e', '#7ce8a5', '#ffe27a', '#ff7254'][i]
    block(shell, black, x, 57.1, -.04, 2.18, 2.21, .29, .11)
    block(shell, steel, x, 57.1, .075, 1.98, 2.04, .15, .06)
    const cap = finish(i < 2 ? 0xf7e7c9 : 0x474447, .35)
    cap.emissive.set(color)
    block(shell, cap, x, 57.1, .173, 1.84, 1.86, .22, .1)
    const map = artwork(184, 184, 1, c => {
      c.fillStyle = color
      c.fillRect(0, 0, 184, 184)
      c.fillStyle = '#151618'
      c.font = 'bold 36px Arial'
      c.fillText(label, 92, 96, 173)
    })
    const legend = plate(shell, 1.66, 1.68, map, 57.1)
    legend.position.set(x, 57.1, .291)
    legend.material.color.setScalar(i < 2 ? .96 : .44)
    if (i < 3) target(body, ['drive-open', 'drive-home', 'drive-protect'][i], x, 57.1, .2, 2.53, 3.58, .5)
    return (on: boolean) => {
      cap.emissiveIntensity = on ? 1.2 : 0
      legend.material.emissiveIntensity = on ? 1 : i < 2 ? .21 : .06
    }
  })

  // Fixed heads and guides. The straight run bears on the underside of
  // the capstans, with rubber rollers against its other face.
  for (const sign of [-1, 1]) {
    for (const x of [guide * sign, 4.04 * sign]) {
      disc(shell, black, x, guideY, -1.54, .91, .31)
      disc(shell, alloy, x, guideY, tapeZ, roller, .73)
      disc(shell, steel, x, guideY, -.76, .76, .13)
      disc(shell, rubber, x, guideY, -.65, .48, .14)
      screw(shell, x, guideY, -.56, .19)
    }
    disc(shell, rubber, sign * 4.04, 39.81, tapeZ, .61, .85)
    disc(shell, steel, sign * 4.04, 39.81, -.64, .4, .12)
    screw(shell, sign * 4.04, 39.81, -.56)
    disc(shell, black, axle * sign, reelY, -1.69, 5.45, .08, 72)
    disc(shell, charcoal, axle * sign, reelY, -1.63, 5.29, .066, 72)
    disc(shell, black, axle * sign, reelY, -1.587, 2.4, .024, 48)
    for (let j = 0; j < 6; j++)
      screw(shell, axle * sign + 2.15 * Math.cos(j * tau / 6), reelY + 2.15 * Math.sin(j * tau / 6), -1.58, .16)
    for (const y of [38.06, 53.87]) screw(shell, sign * 11.79, y, -1.68)
  }
  block(shell, black, 0, 40.56, -1.51, 5.32, 3.42, .52, .22)
  block(shell, steel, 0, 41.25, tapeZ, 4.65, 1.55, .77, .15)
  block(shell, alloy, 0, 39.88, tapeZ, 3.9, 1.09, .72, .11)
  block(shell, black, 0, 40.63, -.7, 2.61, 2.48, .55, .25)
  block(shell, steel, 0, 40.63, -.431, 2.28, 2.14, .3, .14)
  disc(shell, charcoal, 0, 40.63, -.24, .66, .32)
  disc(shell, alloy, 0, 40.63, -.06, .42, .11)
  for (const x of [-1.89, 1.89]) screw(shell, x, 41.36, -.71)
  batch(shell)

  const flanges = flangeGeometry()
  const brushed = finish(0xffffff, .34, .38)
  brushed.map = artwork(512, 512, 1, c => {
    const highlight = c.createConicGradient(0, 256, 256)
    const colors = ['#ceccc5', '#acaea9', '#ece9dc', '#fdfdf6', '#d4d5d2', '#b5b6b6', '#e4e2d8', '#ceccc5']
    colors.forEach((color, i) => highlight.addColorStop(i / (colors.length - 1), color))
    c.fillStyle = highlight
    c.fillRect(0, 0, 512, 512)
    for (const r of [101, 239, 247]) {
      c.beginPath()
      c.arc(256, 256, r, 0, tau)
      c.strokeStyle = '#625f58'
      c.lineWidth = 1.5
      c.stroke()
    }
  })
  const oxide = finish(0xffffff, .43)
  oxide.map = artwork(512, 512, 1, c => {
    c.fillStyle = '#4b3024'
    c.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 256; i += 2) {
      c.strokeStyle = i % 6 ? '#724839' : '#9d7054'
      c.beginPath()
      c.arc(256, 256, i, 0, tau)
      c.stroke()
    }
  })
  const spools = [-1, 1].map(sign => {
    const shaft = place(body, new T.Group(), sign * axle, reelY, tapeZ)
    const hub = place(shaft, new T.Group(), 0, 0, 0)
    disc(hub, steel, 0, 0, .02, 1.6, .96, 48)
    disc(hub, black, 0, 0, .52, 1.42, .18, 48)
    disc(hub, charcoal, 0, 0, .63, .96, .16, 48)
    block(hub, alloy, 0, 0, .81, 2.15, .51, .33, .12)
    block(hub, black, 0, 0, .975, 1.66, .126, .019)
    batch(hub)
    const reel = place(shaft, new T.Group(), 0, 0, 0)
    reel.name = sign < 0 ? 'Supply reel' : 'Take-up reel'
    for (const z of [-.38, .31]) place(reel, new T.Mesh(flanges, brushed), 0, 0, z)
    disc(reel, steel, 0, 0, 0, 1.96, .84, 64)
    for (let i = 0; i < 3; i++)
      screw(reel, 1.8 * Math.sin(i * tau / 3), -1.8 * Math.cos(i * tau / 3), .445, .126)
    // A contrasting inventory stripe makes direction visible at small scale.
    block(reel, scarlet, 0, -3.72, .403, 1.56, .59, .065, .028)
    block(reel, ivory, 0, -3.72, .44, .94, .13, .038)
    shaft.rotation.z = sign < 0 ? -.31 : .7
    batch(reel)
    const pack = disc(body, oxide, sign * axle, reelY, tapeZ, 1, .5, 80)
    return { shaft, reel, pack }
  })
  const tape = tapePath(body)
  spools[0].reel.visible = false
  for (const { pack } of spools) pack.visible = false
  for (const set of lamps) set(false)
  let wound = 0
  return {
    group,
    update(s, dt) {
      lamps[1](s.mounted && s.motion < 0)
      lamps[2](s.mounted && s.protected)
      lamps[3](s.mounted)
      lamps[4](s.mounted && s.active)
      lamps[5](s.mounted && s.writing)
      spools[0].reel.visible = s.mounted
      for (const { pack } of spools) pack.visible = s.mounted
      if (!s.mounted) {
        tape.mesh.visible = false
        return false
      }
      const difference = s.fraction - wound
      const easing = !s.instant && tape.mesh.visible && Math.abs(difference) > .0005
      if (!tape.mesh.visible || difference) {
        tape.mesh.visible = true
        wound = easing ? wound + difference * (1 - Math.exp(-dt * 12)) : s.fraction
        // The cross-sectional area of the pack follows the tape length.
        for (let i = 0; i < 2; i++) {
          const amount = i ? wound : 1 - wound
          const radius = Math.sqrt(1.98 ** 2 + amount * (4.94 ** 2 - 1.98 ** 2))
          spools[i].pack.scale.set(radius, radius, 1)
        }
        tape.wind(spools[0].pack.scale.x, spools[1].pack.scale.x)
      }
      // Equal linear tape speed means the fuller reel turns more slowly.
      if (!s.instant && s.motion)
        for (const { shaft, pack } of spools) shaft.rotation.z += dt * 26 * s.motion / pack.scale.x
      return easing
    },
  }
}
