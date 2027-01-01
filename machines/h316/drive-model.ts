import * as T from 'three'
import type { DriveModel } from '../../src/drive-model'
import { artwork, batch, block, disc, finish, inch, place, plate, target } from '../../src/model-parts'

// The envelope and general arrangement follow the 516-4130/4140 in
// Honeywell installation manual 130071625A, Table 1-4 and Fig. 1-8.
// Finish and reel types follow the configuration photograph on p.4 of
// the H316 Summary Brochure. Unreadable switch legends are museum aids.
// All dimensions below are inches, with the operator facing the +Z side.
const axle = 5.65, reelY = 46.88, tapeZ = -1.12
const guide = 9.12, guideY = 40.84, roller = .57
const tau = 2 * Math.PI

// The permanent take-up has two opposed sight holes. The removable
// supply reel has clear cheeks with contrasting write-on sectors.
function flangeGeometry() {
  const face = new T.Shape()
  face.absarc(0, 0, 5.21, 0, tau, false)
  for (const sign of [-1, 1]) {
    const x = 3.3 * sign
    const hole = new T.Path()
    hole.moveTo(x - .26, -.415)
    hole.lineTo(x + .26, -.415)
    hole.absarc(x + .26, 0, .415, -Math.PI / 2, Math.PI / 2, false)
    hole.lineTo(x - .26, .415)
    hole.absarc(x - .26, 0, .415, Math.PI / 2, 1.5 * Math.PI, false)
    face.holes.push(hole)
  }
  const geo = new T.ExtrudeGeometry(face, {
    depth: .062, bevelThickness: .019, bevelSize: .026, bevelSegments: 2, curveSegments: 48,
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
  const ivory = finish(0xe4e0d8, .43), putty = finish(0x843524, .45, .09)
  // Low-sheen enamel, stippled just enough to catch grazing light.
  const stipple = artwork(384, 384, 1, c => {
    let seed = 4130
    const img = c.createImageData(384, 384)
    for (let i = 0; i < img.data.length; i += 4) {
      seed = (Math.imul(seed, 1664525) + 1013904223) | 0
      const v = 240 + (seed >>> 28)
      img.data.set([v, v, v, 255], i)
    }
    c.putImageData(img, 0, 0)
  })
  putty.map = stipple
  const charcoal = finish(0x232427, .46, .14), black = finish(0x161618)
  const steel = finish(0xbcbcb7, .35, .64), alloy = finish(0xe1dfd4, .36, .39)
  const enamel = finish(0x632b22, .41, .12), rubber = finish(0x242323, .78)
  function screw(g: T.Group, x: number, y: number, z: number, r = .12) {
    disc(g, steel, x, y, z, r, .061, 12)
    block(g, black, x, y, z + .032, r * 1.48, r * .28, .012).rotation.z = Math.sin(x + y) * 2
  }

  // Folded side covers, recessed plinth and rear service door.
  for (const x of [-11.8, 11.8]) for (const z of [-2.35, -25.85]) {
    disc(shell, rubber, x, .18, z, 1.04, .36).rotation.x = Math.PI / 2
    disc(shell, steel, x, .45, z, .79, .22).rotation.x = Math.PI / 2
    disc(shell, charcoal, x, .86, z, .55, .91).rotation.x = Math.PI / 2
  }
  block(shell, black, 0, .98, -14.2, 25.59, .59, 26.8, .09)
  block(shell, charcoal, 0, 30.29, -14.9, 26.62, 58.4, 25.62, .18)
  block(shell, enamel, 0, 59.56, -14.09, 27, .88, 27.7, .15)
  block(shell, black, 0, 1.5, -14.09, 27, .82, 27.7, .13)
  for (const sign of [-1, 1]) {
    block(shell, putty, sign * 13.21, 30.52, -14.1, .58, 57.03, 27.29, .1)
    block(shell, enamel, sign * 12.95, 30.57, -1.19, 1.08, 57.26, 1.98, .13)
    block(shell, steel, sign * 12.49, 30.57, -.18, .09, 57.2, .055)
    // Inset side ventilation panel and seam between the return and side.
    const side = place(shell, new T.Group(), 13.497 * sign, 43.8, -19.4)
    side.rotation.y = sign * Math.PI / 2
    block(side, enamel, 0, 0, .001, 9.43, 7.06, .014)
    block(side, black, 0, 0, .003, 9.05, 6.81, .02)
    for (let i = 0; i < 24; i++) block(side, charcoal, 0, 3.13 - i * .27, .016, 8.87, .087, .015).rotation.x = -.31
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

  // Plain russet door, continuous aluminum pull and double return.
  block(shell, black, 0, 20.21, -1.14, 25.4, 37.38, 2.12)
  block(shell, putty, 0, 19.73, -.35, 24.46, 36.29, .69, .081)
  block(shell, steel, 0, 38.29, -.36, 24.6, .84, .55, .043)
  block(shell, charcoal, 0, 38.32, -.057, 24.31, .55, .079)
  block(shell, alloy, 0, 38.55, .013, 24.54, .22, .33, .033)
  block(shell, steel, 0, 38.91, -.39, 25.12, .32, .92, .035)
  for (const x of [-12.14, 12.14]) {
    block(shell, steel, x, 19.89, .004, .092, 36.38, .039)
    screw(shell, x, 38.32, -.014, .079)
  }

  // Recessed transport, removable clear guard and black door gasket.
  block(shell, black, 0, 46.96, -2, 25.05, 16.44, .52, .18)
  block(shell, charcoal, 0, 46.9, -1.795, 24.56, 15.12, .15, .07)
  for (const y of [39.24, 54.19]) {
    block(shell, black, 0, y, -.928, 25.02, .305, 1.69, .063)
    block(shell, steel, 0, y, -.076, 24.93, .105, .09, .023)
  }
  for (const x of [-12.28, 12.28]) {
    block(shell, rubber, x, 46.7, -.98, .29, 14.93, 1.71, .085)
    for (const y of [40.37, 53.14]) screw(shell, x, y, -.087, .113)
  }
  const guard = finish(0x69747d, .13, .12)
  guard.opacity = .085
  guard.depthWrite = false
  guard.transparent = true
  const window = block(body, guard, 0, 46.71, .06, 24.62, 14.95, .093, .041)
  window.name = 'Transport door · inspection window'
  window.raycast = () => {}
  window.renderOrder = 4
  block(shell, black, 0, 56.79, -1.2, 25.04, 4.86, 1.89)
  block(shell, ivory, 0, 56.78, -.25, 24.63, 4.51, .24, .083)
  const badge = artwork(320, 160, 1, c => {
    c.fillStyle = '#e4e0d8'
    c.fillRect(0, 0, 320, 160)
    c.fillStyle = '#251e1d'
    c.font = 'bold 77px Georgia, serif'
    c.fillText('Honeywell', 160, 94, 306)
  })
  const logo = plate(shell, 3.34, 1.65, badge, 55.67)
  logo.position.set(-9.96, 55.48, -.118)
  logo.material.emissiveIntensity = 0
  // The period photo resolves four keys, a rotary selector, three keys
  // and a dark switch on the far left. Small legends interpret the I/O.
  for (const x of [-10.01, .21]) {
    disc(shell, steel, x, 56.99, -.063, .925, .188, 48)
    disc(shell, black, x, 56.99, .082, .795, .234, 48)
    disc(shell, charcoal, x, 56.99, .283, .692, .284, 48)
    for (let i = 0; i < 28; i++) {
      const angle = i * tau / 28
      disc(shell, black, x + .671 * Math.sin(angle), 56.99 + .671 * Math.cos(angle), .295, .047, .282, 8)
    }
    block(shell, ivory, x, 57.41, .439, .084, .431, .028)
  }
  const dial = artwork(400, 400, 1, c => {
    c.fillStyle = '#e4e0d8'
    c.fillRect(0, 0, 400, 400)
    c.fillStyle = '#211e1c'
    c.font = 'bold 41px Arial'
    for (let i = 0; i < 8; i++) {
      const a = i * tau / 8
      c.fillText(String(i), 200 + 164 * Math.sin(a), 200 - 164 * Math.cos(a))
    }
  })
  const index = plate(shell, 3.07, 3.07, dial, 56.99)
  index.position.set(.21, 56.99, -.114)
  index.material.emissiveIntensity = 0
  for (const x of [-11.89, 11.89]) for (const y of [54.94, 58.55]) screw(shell, x, y, -.1, .101)
  const lamps = ['LOAD', 'REWIND', 'PROTECT', 'READY', 'ACTIVE', 'WRITE', 'LOCAL'].map((label, i) => {
    const x = [-7.49, -6.18, -4.87, 2.73, 4.04, 5.35, -3.56][i]
    const color = ['#eee6cf', '#eee6cf', '#ffca65', '#b7e7aa', '#ffe5b1', '#ff9774', '#eee6cf'][i]
    block(shell, black, x, 56.82, -.04, 1.236, 1.85, .28, .065)
    block(shell, steel, x, 56.82, .075, 1.154, 1.758, .15, .069)
    const cap = finish(0xc8c2b7, .26)
    cap.emissive.set(color)
    block(shell, cap, x, 56.82, .173, 1.063, 1.663, .22, .073)
    const map = artwork(189, 296, 1, c => {
      c.fillStyle = '#f1ecdf'
      c.fillRect(0, 0, 189, 296)
      c.fillStyle = '#201e20'
      c.font = 'bold 38px Arial'
      c.fillText(label, 94.5, 148, 177)
    })
    const legend = plate(shell, .963, 1.537, map, 56.82)
    legend.position.set(x, 56.82, .295)
    legend.material.emissive.set(color)
    if (i < 3) target(body, ['drive-open', 'drive-home', 'drive-protect'][i], x, 56.82, .346, 1.305, 3.56, .21)
    return (on: boolean) => {
      cap.emissiveIntensity = on ? .88 : 0
      legend.material.emissiveIntensity = on ? .85 : 0
      legend.material.color.setScalar(on ? .32 : .69)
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
    disc(shell, rubber, sign * 4.04, 39.64, tapeZ, .61, .85)
    disc(shell, steel, sign * 4.04, 39.64, -.64, .4, .12)
    screw(shell, sign * 4.04, 39.64, -.56)
    disc(shell, black, axle * sign, reelY, -1.69, 5.45, .08, 72)
    disc(shell, charcoal, axle * sign, reelY, -1.63, 5.29, .066, 72)
    disc(shell, black, axle * sign, reelY, -1.587, 2.4, .024, 48)
    for (let j = 0; j < 6; j++)
      screw(shell, axle * sign + 2.15 * Math.cos(j * tau / 6), reelY + 2.15 * Math.sin(j * tau / 6), -1.58, .16)
    for (const y of [39.68, 53.87]) screw(shell, sign * 11.79, y, -1.68)
  }
  block(shell, black, 0, 40.56, -1.51, 5.32, 3.42, .52, .22)
  block(shell, steel, 0, 41.25, tapeZ, 4.65, 1.55, .77, .15)
  block(shell, alloy, 0, 39.88, tapeZ, 3.9, 1.09, .72, .11)
  block(shell, black, 0, 40.63, -.7, 2.61, 2.48, .51, .25)
  block(shell, steel, 0, 40.63, -.431, 2.28, 2.14, .3, .14)
  disc(shell, charcoal, 0, 40.63, -.24, .66, .32)
  disc(shell, alloy, 0, 40.63, -.06, .42, .11)
  for (const x of [-1.89, 1.89]) screw(shell, x, 41.36, -.71)
  for (const x of [-7.31, 7.31]) {
    // Head shield, tension arm and grooved idler support.
    const mount = place(shell, new T.Group(), x, 40.54, -1.446)
    block(mount, black, 0, 0, 0, 2.83, 1.99, .43, .12)
    block(mount, steel, 0, .14, .095, 2.37, 1.43, .38, .123)
    block(mount, charcoal, 0, .14, .315, 2.17, 1.26, .08, .053)
    block(mount, alloy, 0, -.11, .49, 2.21, .36, .11, .07)
    for (const dx of [-.86, .86]) screw(mount, dx, -.11, .564, .128)
  }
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
  const acrylic = finish(0xb5ced9, .186, .14)
  acrylic.transparent = true
  acrylic.depthWrite = false
  acrylic.opacity = .18
  const blue = finish(0x455e8a, .38)
  const oxide = finish(0xffffff, .43)
  oxide.map = artwork(512, 512, 1, c => {
    c.fillStyle = '#4b3024'
    c.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 256; i += 2) {
      c.strokeStyle = i % 6 ? '#513326' : '#714937'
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
    reel.name = sign > 0 ? 'Supply reel' : 'Take-up reel'
    for (const z of [-.38, .31]) {
      if (sign < 0) place(reel, new T.Mesh(flanges, brushed), 0, 0, z)
      else {
        disc(reel, acrylic, 0, 0, z + .036, 5.21, .081, 96)
        place(reel, new T.Mesh(new T.TorusGeometry(5.174, .054, 8, 100), alloy), 0, 0, z + .06)
      }
    }
    for (const [radius, ring] of [[2.08, alloy], [2.257, steel], [2.35, alloy]] as const)
      place(reel, new T.Mesh(new T.TorusGeometry(radius, .056, 9, 64), ring), 0, 0, .432)
    disc(reel, alloy, 0, 0, .376, 2.37, .106, 72)
    disc(reel, steel, 0, 0, 0, 1.96, .84, 64)
    for (let i = 0; i < 3; i++)
      screw(reel, 1.8 * Math.sin(i * tau / 3), -1.8 * Math.cos(i * tau / 3), .445, .126)
    if (sign > 0) {
      for (const [i, mat] of [ivory, blue].entries()) {
        const arc = new T.RingGeometry(2.47, 5.087, 20, 1, i * .516, .51)
        place(reel, new T.Mesh(arc, mat), 0, 0, .416)
      }
      for (let i = 0; i < 3; i++) {
        const line = block(reel, steel, 3.76 * Math.cos(.15 + i * .097), 3.76 * Math.sin(.15 + i * .097), .419, 1.96, .022, .007)
        line.rotation.z = .15 + i * .097
      }
    }
    shaft.rotation.z = sign < 0 ? .081 : -.098
    batch(reel)
    const pack = disc(body, oxide, sign * axle, reelY, tapeZ, 1, .5, 80)
    return { shaft, reel, pack }
  })
  const tape = tapePath(body)
  spools[1].reel.visible = false
  for (const { pack } of spools) pack.visible = false
  for (const set of lamps) set(false)
  let wound = 0
  return {
    group,
    update(s, dt) {
      lamps[1](s.mounted && s.motion < 0)
      lamps[2](s.mounted && s.protected)
      lamps[3](s.mounted)
      lamps[6](!s.mounted)
      lamps[4](s.mounted && s.active)
      lamps[5](s.mounted && s.writing)
      spools[1].reel.visible = s.mounted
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
          const amount = i ? 1 - wound : wound
          const radius = Math.sqrt(1.98 ** 2 + amount * (4.94 ** 2 - 1.98 ** 2))
          spools[i].pack.scale.set(radius, radius, 1)
        }
        tape.wind(spools[0].pack.scale.x, spools[1].pack.scale.x)
      }
      // Equal linear tape speed means the fuller reel turns more slowly.
      if (!s.instant && s.motion)
        for (const { shaft, pack } of spools) shaft.rotation.z -= dt * 26 * s.motion / pack.scale.x
      return easing
    },
  }
}
