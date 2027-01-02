import * as T from 'three'
import type { MicroState } from '../../src/micro'
import { artwork, batch, block, disc, finish, place, target } from '../../src/model-parts'
import { black, dark, ease, group, ink, logo, rect, sheet, well } from './model-fittings'
import { driveX, driveY } from './model-face'

// The flexible medium travels between a pocket and the corresponding slot.
// The paper slip, index hole, write notch, head window and inner oxide disk
// are separate from the jacket. No external artwork is needed.
function diskette(parent: T.Group, unit: number) {
  const tray = group(parent, 0, 0, 0, unit ? 'Work disk' : 'System disk')
  const jacket = group(tray)
  jacket.rotation.x = -Math.PI / 2
  const vinyl = finish(0x2a292d, .53)
  const oxide = finish(0x483934, .33, .31)
  const hub = finish(0x6a6156, .4, .19)
  const outline = new T.Shape()
  outline.moveTo(-2.577, -2.625)
  outline.lineTo(2.577, -2.625)
  outline.lineTo(2.625, -2.577)
  outline.lineTo(2.625, -1.452)
  outline.lineTo(2.453, -1.452)
  outline.lineTo(2.453, -1.141)
  outline.lineTo(2.625, -1.141)
  outline.lineTo(2.625, 2.502)
  outline.lineTo(2.502, 2.625)
  outline.lineTo(-2.502, 2.625)
  outline.lineTo(-2.625, 2.502)
  outline.lineTo(-2.625, -2.577)
  outline.closePath()
  outline.holes.push(new T.Path().absarc(0, 0, .779, 0, Math.PI * 2, false))
  outline.holes.push(new T.Path().absarc(.973, -.174, .089, 0, Math.PI * 2, false))
  outline.holes.push(rect(new T.Path(), 0, 1.725, .468, 1.332, .23))
  sheet(jacket, vinyl, outline, [], .036, .072, .005, 24)
  const annulus = new T.RingGeometry(.584, 2.47, 56)
  oxide.side = T.DoubleSide
  jacket.add(new T.Mesh(annulus, oxide))
  for (const sign of [-1, 1]) {
    const rim = place(jacket, new T.Mesh(new T.RingGeometry(.583, .724, 48), hub), 0, 0, sign * .008)
    if (sign < 0) rim.rotation.y = Math.PI
  }
  ink(jacket, -.134, -1.919, .039, 4.555, 1.087, (c, w, h) => {
    c.fillStyle = '#ede6d9'
    c.fillRect(0, 0, w, h)
    c.fillStyle = unit ? '#347181' : '#b84d25'
    c.fillRect(0, 0, w, .136 * h)
    c.save()
    c.translate(.03 * w, .219 * h)
    logo(c, .42 * w, .34 * h, false, '#2f3034')
    c.restore()
    c.fillStyle = '#2e2e32'
    c.font = 'bold 30px Arial, sans-serif'
    c.fillText('5¼″    •    SINGLE DENSITY', w * .239, h * .775, w * .414)
    c.font = 'italic 56px Georgia, serif'
    c.fillText(unit ? 'Work disk' : 'Programs', w * .73, h * .55, w * .457)
    c.fillRect(.514 * w, .75 * h, .451 * w, 2)
  }, 160, 'paper')
  batch(jacket)
  tray.userData.action = 'media-' + unit
  return tray
}

const haloMap = () => artwork(64, 64, 1, c => {
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, '#ff6d2e')
  g.addColorStop(.21, '#ff330d83')
  g.addColorStop(.48, '#fe170824')
  g.addColorStop(1, '#ed120000')
  c.fillStyle = g
  c.fillRect(0, 0, 64, 64)
})

export function drive(body: T.Group, unit: number) {
  const drive = group(body, unit ? driveX : -driveX, driveY, 0, 'Drive ' + (unit ? 'B' : 'A'))
  const face = group(drive)
  face.userData.action = 'media-' + unit
  const slot = -.088
  sheet(face, well, [0, 0, 5.938, 3.393, .063], [[0, slot, 5.468, .234, .04]], -.29, .14)
  sheet(face, dark, [0, 0, 5.945, 3.39, .094], [[0, 0, 5.798, 3.257, .081]], -.062, .31)
  // A recessed thumb well on the centre line separates the two halves of
  // the bevelled mouth. The hinged clamp bridges the gap in the closed state.
  for (const sign of [-1, 1]) {
    const x = sign * 1.803
    block(face, black, x, .845, -.188, 2.168, 1.513, .258, .036)
    block(face, black, x, -.962, -.188, 2.168, 1.278, .258, .036)
    block(face, black, x, .109, -.031, 2.138, .131, .181, .017).rotation.x = -.58
    block(face, black, x, -.306, -.031, 2.138, .137, .177, .017).rotation.x = .58
    block(face, black, sign * 2.823, slot, -.166, .137, .591, .215, .023)
  }
  block(face, black, 0, 1.395, -.184, 1.514, .414, .239, .024)
  block(face, black, 0, -1.391, -.184, 1.514, .418, .239, .024)
  block(face, dark, 0, -.857, -.258, 1.476, .927, .137, .025).rotation.x = -.22
  disc(face, dark, -1.95, -.946, -.039, .129, .087)
  batch(face)
  target(face, 'media-' + unit, 1.826, 0, -.119, 2.18, 3.292, .284)
  target(face, 'media-' + unit, -1.826, .536, -.119, 2.18, 2.12, .284)

  const latch = group(drive, 0, 1.123, -.034, 'Hinged disk clamp')
  block(latch, black, 0, -.748, .02, 1.399, 1.624, .168, .043)
  block(latch, black, 0, -1.251, .123, 1.411, .577, .161, .031)
  block(latch, dark, 0, -1.543, .107, 1.34, .03, .137)
  for (let i = 0; i < 5; i++) block(latch, black, 0, -1.47 + i * .051, .204, 1.334, .021, .017)
  disc(latch, dark, 0, -.026, 0, .09, 1.42, 16).rotation.y = Math.PI / 2
  batch(latch)
  const release = target(latch, 'eject-' + unit, 0, -.777, .065, 1.516, 1.704, .323)

  const ruby = finish(0x841515, .207, .098)
  const light = place(drive, new T.Mesh(new T.SphereGeometry(.093, 20, 12), ruby), -1.95, -.946, .001)
  const halo = place(drive, new T.Mesh(new T.PlaneGeometry(.759, .759), new T.MeshBasicMaterial({
    map: haloMap(), blending: T.AdditiveBlending, transparent: true, depthWrite: false,
  })), -1.95, -.946, .096)
  const run = target(drive, 'play-' + unit, -1.86, -.942, .034, 1.743, .994, .172)
  const tray = diskette(drive, unit)
  const emptyY = 3.037 - driveY
  let position = 0, glow = 0
  return (state: MicroState, dt: number, instant: boolean, packed: number) => {
    const media = state.media[unit]
    const mounted = !!media?.mounted
    const end = mounted ? 1 : 0
    // Seat the disk before locking, or lift the bail first before removal.
    const step = dt * (packed > 0 ? 3.5 : 1 / 1.414)
    position = instant || packed > .29 ? end : T.MathUtils.clamp(end, position - step, position + step)
    const t = position
    const swing = ease(t, .274, .534)
    const slide = ease(t, .005, .299) - ease(t, .511, .837)
    tray.position.set(0, T.MathUtils.lerp(emptyY, slot, swing) + .152 * Math.sin(Math.PI * swing),
      -2.751 + slide * 5.869 + .018 * swing)
    tray.rotation.x = -.106 * Math.sin(Math.PI * swing)
    latch.rotation.x = -1.225 * (1 - ease(t, .822, .997)) * (1 - ease(packed, .16, .31))
    release.userData.action = latch.userData.action = (mounted ? 'eject-' : 'media-') + unit
    run.userData.action = light.userData.action = halo.userData.action = (mounted ? 'play-' : 'media-') + unit
    const active = state.power && mounted && (media.active || media.writing || (t > .812 && t < 1))
    glow = instant ? Number(active) : active ? 1 : Math.max(0, glow - dt * 5)
    ruby.emissive.setHex(media?.writing ? 0xff3c09 : 0xff1306)
    ruby.emissiveIntensity = glow * 2
    halo.visible = glow > 0
    halo.material.opacity = glow * .64
    return t !== end || (!active && glow > 0)
  }
}
