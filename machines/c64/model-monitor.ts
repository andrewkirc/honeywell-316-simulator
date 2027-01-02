import * as T from 'three'
import { artwork, batch, block, disc, finish, place, target } from '../../src/model-parts'
import { black, cord, halfPi, ink, lettering, nameplate, part, rainbow, resin,
  screw, shell, slot, steel, type Point } from './model-parts'

const putty = resin(0xb9afa1, .52)
const joint = resin(0x71675e)
const brown = resin(0x382f2e)
const rear = resin(0x403e3c, .59)
const cy = 211.5

// The rim and glass share the same curved profile.
function glass(u: number, v: number): Point {
  const r = Math.min(1, (u * v) ** 10)
  const x = u * (1 - .023 * v ** 2 - .033 * r)
  const y = v * (1 - .035 * u ** 2 - .044 * r)
  return [144 * x, 108 * y, -8.5 - 11.4 * x * x - 8.3 * y * y]
}

function picture(base: T.Group, screen: HTMLCanvasElement) {
  const g = new T.PlaneGeometry(2, 2, 80, 60)
  const pos = g.getAttribute('position')
  const colors = []
  for (let i = 0; i < pos.count; ++i) {
    const u = pos.getX(i), v = pos.getY(i)
    const [x, y, z] = glass(u, v)
    pos.setXYZ(i, x, y, z)
    // The VIC already supplies a 32 × 24 pixel border. Sample by physical
    // position so only that border goes under the four rounded corners.
    g.attributes.uv.setXY(i, .5 + x / 288, .5 + y / 216)
    const falloff = 1 - .13 * (u ** 2 + v ** 2) - .15 * (u ** 14 + v ** 14)
    colors.push(falloff, falloff, falloff)
  }
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.computeVertexNormals()
  const map = new T.CanvasTexture(screen)
  map.colorSpace = T.SRGBColorSpace
  map.magFilter = T.NearestFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.anisotropy = 4
  const raster = new T.MeshBasicMaterial({ map, vertexColors: true, toneMapped: false })
  const tube = place(base, new T.Mesh(g, raster), 0, cy, 0)
  tube.name = '1702 • phosphor raster'
  tube.userData.action = 'screen'
  // At normal viewing distances the optical mask averages away. Mipmaps
  // keep the fine line pattern from beating against the display pixels.
  const mask = artwork(512, screen.height * 4, 1, c => {
    for (let i = 0; i < screen.height; i++) {
      c.fillStyle = '#0b0e2314'
      c.fillRect(0, 4 * i + 3, 512, 1)
    }
    const sky = c.createLinearGradient(0, 0, 155, screen.height * 2.8)
    sky.addColorStop(0, '#deedff30')
    sky.addColorStop(.45, '#dae9ff0a')
    sky.addColorStop(1, '#e4eeff00')
    c.fillStyle = sky
    c.fillRect(0, 0, 512, 4 * screen.height)
    // Narrow glints near the rim suggest the thickness of the tube.
    c.save()
    c.scale(1, screen.height / 96)
    c.filter = 'blur(3px)'
    c.fillStyle = '#e1f0ff32'
    c.beginPath()
    c.ellipse(65, 18, 27, 1.5, -.054, 0, Math.PI * 2)
    c.ellipse(490, 48, 2.2, 28, -.035, 0, Math.PI * 2)
    c.fill()
    c.restore()
  })
  const glaze = new T.MeshStandardMaterial({
    color: 0xf6faff, map: mask, transparent: true, depthWrite: false, roughness: .24,
    metalness: .12, envMapIntensity: 2.1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  })
  const cover = place(base, new T.Mesh(g, glaze), 0, cy, .18)
  cover.name = 'Anti-glare faceplate'
  cover.userData.action = 'screen'
  // Cold glass has its own mesh. The cabinet grain skips transparent materials.
  // It would otherwise replace the picture's texture coordinates.
  const off = new T.MeshStandardMaterial({
    color: 0x353b3b, roughness: .24, metalness: .18, vertexColors: true, transparent: true,
    depthWrite: false,
  })
  const cold = place(base, new T.Mesh(g, off), 0, cy, .06)
  cold.raycast = () => {}
  return { refresh() { map.needsUpdate = true }, power(glow: number) {
    tube.visible = glow > 0
    cold.visible = glow < 1
    off.opacity = 1 - glow
  } }
}

// Faceted inner chamfers trace the curved CRT edge on one side and the
// nearly square moulded lip on the other. No flat frame across the glass.
function rim(g: T.Group) {
  const loops: Point[][] = [[], [], [], [], [], [], [], []]
  for (let side = 0; side < 4; side++) {
    const n = side % 2 ? 60 : 80
    for (let j = 0; j < n; j++) {
      const t = j / n * 2 - 1
      const u = [t, 1, -t, -1][side], v = [-1, t, 1, -t][side]
      const [x, y, z] = glass(u, v)
      loops[0].push([x * .9995, y * .9995, z - .68])
      loops[1].push([x * 1.005, y * 1.007, z + 1.4])
      loops[2].push([150 * u * (1 - v * v * .014), 114 * v * (1 - u * u * .029), -14])
      loops[3].push([156 * u, 119.5 * v, -14])
      loops[4].push([162 * u, 126 * v, -3])
      loops[5].push([162.8 * u, 126.8 * v, -2.2])
      loops[6].push([178.5 * u, 143 * v, -2.2])
      loops[7].push([179.8 * u, 144.3 * v, -3.7])
    }
  }
  const recess = resin(0x302826, .37)
  for (let j = 1; j < loops.length; ++j) {
    const a = loops[j - 1], b = loops[j]
    const pts = []
    for (let i = 0; i < a.length; i++) {
      const next = (i + 1) % a.length
      pts.push(...a[i], ...b[i], ...a[next], ...a[next], ...b[i], ...b[next])
    }
    const geom = new T.BufferGeometry()
    geom.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
    geom.setAttribute('uv', new T.BufferAttribute(new Float32Array(pts.length / 3 * 2), 2))
    geom.computeVertexNormals()
    place(g, new T.Mesh(geom, [slot, black, recess, brown, black, brown, brown][j - 1]), 0, cy, 0)
  }
  block(g, black, 0, cy, -37, 365, 297, 15, 2)
  for (const s of [-1, 1]) {
    block(g, black, 181 * s, cy, -19, 4.6, 291, 30, 1)
    block(g, putty, 183.9 * s, cy, -21, 5.2, 302, 42, 1.55)
    block(g, black, 0, cy + 145.2 * s, -19, 362.8, 2.6, 30, .7)
    block(g, putty, 0, cy + 148.8 * s, -21, 367.8, 5.35, 42, 1.4)
  }
  block(g, recess, 0, 75, -2, 49, 11, .8, .34)
}

function housing(g: T.Group) {
  block(g, joint, 0, 184.1, -42.5, 367.6, 352.8, 7, 2)
  block(g, putty, 0, 184.7, -162.4, 371.8, 356.4, 240, 4)
  block(g, putty, 0, 211, -38, 372.8, 303.4, 8, 2.1)
  block(g, joint, 0, 183.8, -282.8, 365, 349.5, 7, 2.1)
  for (const x of [-164, 164]) for (const z of [-32, -261]) {
    block(g, joint, x, 4, z, 26, 8, 27, 3.4)
  }
  // Shallow louvres over the speaker recess and the matching opposite grip.
  for (const s of [-1, 1]) {
    const side = part(g, 'Recessed grip', 185.97 * s, 273, -161.2)
    side.rotation.y = halfPi * s
    block(side, joint, s * 21, 0, 0, 113, 46, .65, .32)
    block(side, brown, s * 21, 0, .46, 104, 43, .55, .26)
    for (let i = 0; i < 13; i++) {
      const y = (i - 6) * 5.15
      if (Math.abs(y) < 22) {
        for (let j = 0; j < 5; j++) block(side, slot, (j * 20 - 19) * s, y, .82, 17, 3.7, .4)
        block(side, putty, 21 * s, y, 1.08, 108, 1.9, 1)
      }
      for (const [x, w] of [[-78, 78], [95, 44]]) {
        block(side, putty, x * s, y, .09, w, 3.25, 2.8, .64)
      }
      if (Math.abs(y) > 22) block(side, putty, 19 * s, y, .09, 119, 3.25, 2.8, .64)
    }
  }
  block(g, joint, 0, 362.88, -177, 344, .42, 191)
  for (let i = 0; i < 33; i++) {
    const z = -269 + 5.77 * i
    for (let j = 0; j < 6; j++) block(g, brown, 55.8 * (j - 2.5), 363.17, z, 53.6, .33, 3)
    block(g, putty, 0, 363.25, z + 2.83, 341, .86, 2.98)
  }

  const profile = new T.Shape()
  profile.moveTo(276, 15)
  profile.lineTo(276, 351)
  profile.lineTo(289, 351)
  profile.lineTo(369, 309)
  profile.quadraticCurveTo(374, 306, 374, 299)
  profile.lineTo(374, 25)
  profile.quadraticCurveTo(374, 15, 365, 15)
  profile.closePath()
  shell(g, rear, profile, 350, 4)
  block(g, rear, 0, 176, -382.5, 194, 242, 53, 11)
  const grille = part(g, 'Flyback ventilation', 0, 333.5, -330)
  grille.rotation.x = -Math.atan2(42, 80)
  for (let i = 0; i < 35; i++) {
    for (let j = 0; j < 3; j++) block(grille, slot, (i - 17) * 8.68, .92, (j - 1) * 28, 4.55, .54, 24)
  }
  for (let i = 0; i < 18; i++) {
    block(g, black, (i - 8.5) * 9.4, 297.58, -387, 5.4, .5, 21)
    for (let j = 0; j < 2; j++)
      block(g, slot, (i - 8.5) * 9.4, 95 + 156 * j, -409.06, 5.15, 46, .45)
  }
  const back = part(g, 'Rear plate', 0, 0, -378)
  back.rotation.y = Math.PI
  for (const x of [-134, 134]) for (const y of [36, 295]) screw(back, x, y, .42, 5)
  screw(back, 0, 353.5, -93, 5.2)
  ink(back, 0, 177, 31.3, 144, 87, c => {
    c.fillStyle = '#211f1f'
    c.fillRect(0, 0, 144, 87)
    c.strokeStyle = c.fillStyle = '#eeeade'
    c.lineWidth = .55
    c.strokeRect(2, 2, 140, 83)
    nameplate(c, 7, 11, 75, 10)
    lettering(c, 'MODEL    NO.   1702', 63, 25, 111, 10)
    lettering(c, 'AC  120V         60Hz    0.85A', 66, 36, 118, 9.4)
    lettering(c, 'WARNING: SHOCK HAZARD - DO NOT OPEN.', 72, 50, 130, 6.1)
    lettering(c, 'AVIS: RISQUE DE CHOC ÉLECTRIQUE - NE PAS OUVRIR.', 72, 58, 130, 5.1)
    lettering(c, 'COMMODORE BUSINESS MACHINES, INC.', 65, 70, 112, 5.4)
    lettering(c, 'COLOR VIDEO MONITOR                    MADE IN JAPAN', 72, 78, 130, 4.4)
  }, 5)
  const inputs = part(back, 'Separate luma, chroma and audio', -133, 224, .45)
  block(inputs, black, 0, 0, 1, 68, 106, 3.4, 1.6)
  ink(inputs, 0, 0, 2.87, 65, 101, c => {
    c.fillStyle = c.strokeStyle = '#f0ecd9'
    c.lineWidth = .47
    c.strokeRect(2, 7, 61, 25)
    c.strokeRect(2, 39, 61, 25)
    for (const [s, y, w] of [['AUDIO', 7, 16], ['COMMODORE VIDEO', 39, 44]] as const) {
      c.fillStyle = '#211f20'
      c.fillRect(31 - w / 2, y - 3, w + 3, 6)
      c.fillStyle = '#f0ecd9'
      lettering(c, s, 32.5, y, w, 4.3)
    }
    lettering(c, 'LUMA', 15, 46, 12, 4)
    lettering(c, 'CHROMA', 50, 46, 19, 4)
    lettering(c, 'SIGNAL  SELECT', 32.5, 72, 36, 4)
    lettering(c, 'FRONT                REAR', 32.5, 80, 53, 4)
  })
  block(inputs, slot, 0, -29, 3, 13, 6, 1.7)
  block(inputs, cord, 3, -29, 4, 6, 5, 4)
  for (const [x, y, col] of [[0, 29, 0xe3dac7], [-17.5, -5, 0xe6b537], [17.5, -5, 0xbf3727]]) {
    const boot = resin(col)
    disc(inputs, steel, x, y, 6, 5.2, 8)
    disc(inputs, boot, x, y, 17, 5.94, 17)
    for (let j = 0; j < 5; j++) disc(inputs, boot, x, y, 10 + j * 3.2, 6.36, 1.6)
    disc(inputs, boot, x, y, 29, 3.84, 8)
  }
  block(back, cord, 119, 52, 2, 14, 12, 7, 2)
  for (let j = 0; j < 5; j++) disc(back, cord, 119, 52, 6 + 2.3 * j, 6.3 - .51 * j, 2)
}

function fascia(g: T.Group) {
  const base = new T.Shape()
  base.moveTo(-1, 11)
  base.lineTo(-1, 38)
  base.lineTo(10, 56)
  base.lineTo(10, 65)
  base.lineTo(46, 65)
  base.lineTo(46, 8)
  base.lineTo(4, 8)
  base.lineTo(4, 11)
  base.closePath()
  shell(g, putty, base, 369.5, 1.3)
  block(g, joint, -34.2, 23.8, 2.4, 298, 28.7, 1)
  block(g, putty, -34.2, 23.5, 2.99, 296.6, 27.7, 2.26, .7)
  block(g, joint, 0, 38, 2.2, 366.5, .92, .7)
  for (const [x, color] of [[128, 0xeab72c], [149, 0xece5d9]]) {
    disc(g, joint, x, 27, 2.5, 8.8, 1)
    disc(g, black, x, 27, 3.15, 7.75, .77)
    disc(g, steel, x, 27, 4.45, 5.3, 2.53)
    disc(g, resin(color), x, 27, 5.85, 4.54, .52)
    disc(g, slot, x, 27, 6.21, 2.35, .44)
  }
  ink(g, 139, 15, 2.69, 43, 4.5, c => {
    c.fillStyle = '#50433e'
    lettering(c, 'VIDEO', 10.5, 2.25, 11, 3.2)
    lettering(c, 'AUDIO', 31.5, 2.25, 11, 3.2)
  })
  block(g, joint, 0, 50.2, -2, 106, 22.4, 11.65, .76)
  ink(g, 0, 50.3, 3.92, 104, 21, c => {
    c.fillStyle = '#787166'
    c.fillRect(0, 0, 104, 21)
    c.fillStyle = '#fffef3'
    nameplate(c, 4, 10.5, 59.7, 9.4)
    rainbow(c, 66, 3.2, 20, 15.5)
    c.fillStyle = '#3b3431'
    c.fillRect(88, 0, 12, 21)
    c.fillStyle = '#f1ebdb'
    lettering(c, 'POWER', 94, 14.5, 8, 2.4)
  }, 9)
  const panel = part(g, 'Model and mains switch', 0, 49.27, -4.02)
  panel.rotation.x = -.543
  block(panel, joint, 129, 1, 1, 54, 15.4, 2, .79)
  ink(panel, 129, 1, 2.12, 53, 15, c => {
    c.fillStyle = '#c0b5a5'
    c.fillRect(0, 0, 53, 15)
    c.fillStyle = '#302624'
    lettering(c, 'VIDEO MONITOR', 24, 5, 38, 4.5)
    lettering(c, 'MODEL  1702', 21, 10.3, 32, 4.5)
  }, 10)
  block(panel, brown, 168, 1, 1.4, 15, 13, 3, 1)
  block(panel, joint, 168, 1, 4, 12.5, 10.6, 6.5, 1)
  ink(panel, 168, -8.3, 1.44, 20, 4, c => {
    c.fillStyle = '#433834'
    lettering(c, 'POWER', 10, 2, 13, 3.35)
  })
}

export function monitor(root: T.Group, screen: HTMLCanvasElement) {
  const g = part(root, '1702 color video monitor', -97, 0, -62)
  const fixed = part(g, 'Cabinet and controls')
  housing(fixed)
  rim(fixed)
  fascia(fixed)
  batch(fixed)
  const video = picture(g, screen)
  const pilot = finish(0x2c2b20)
  block(g, pilot, 42, 51.25, 4.55, 4.8, 2.9, 1.17, .47)
  target(g, 'power', 168, 49, .5, 22, 20, 15)
  return {
    refresh: video.refresh,
    power(on: boolean, glow: number) {
      video.power(glow)
      pilot.emissive.setHex(on ? 0x95fa66 : 0)
    },
  }
}
