import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

export type PanelState = {
  word: number
  senses: number
  register: number
  power: boolean
  running: boolean
  mode: number
  pressed: string
  store?: boolean
  increment?: boolean
}

// Drawing coordinates are measured from the upper left. The keys are grouped
// as a sign bit and five octal digits, as on the pedestal model.
const width = 400
const height = 122
const bits = [18, 46, 63, 80, 112, 129, 146, 180, 197, 214, 248, 265, 282, 315, 332, 349]
const senses = [88, 104, 120, 136]
const registers = [168, 184, 200, 216, 232]
const controls = [261, 278, 295]
const dataY = 58
const controlY = 99
const clearX = 382
const modeX = 326
const startX = 361
const powerX = 40
const lampY = 20.4

function texture(w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  paint(canvas.getContext('2d')!)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  return map
}

// Silk screen, switch cutouts and soft contact shadows are one mipmapped
// texture. The keys, levers, lenses and fasteners themselves are all solid.
function faceTexture() {
  const scale = 9
  return texture(width * scale, height * scale, (ctx) => {
    ctx.scale(scale, scale)
    const rect = (x: number, y: number, w: number, h: number, radius: number, color: string) => {
      ctx.beginPath()
      ctx.roundRect(x - w / 2, y - h / 2, w, h, radius)
      ctx.fillStyle = color
      ctx.fill()
    }
    const ink = '#252426'
    function text(s: string, x: number, y: number, size = 4, color = ink) {
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(.097, .1)
      ctx.font = '500 ' + size * 10 + 'px Arial, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = color
      ctx.fillText(s, 0, 0.8)
      ctx.restore()
    }
    function slot(x: number, y: number, w: number, h: number, shadow = 1) {
      ctx.save()
      ctx.shadowColor = 'rgba(35,23,12,0.4)'
      ctx.shadowBlur = scale * 2.4 * shadow
      ctx.shadowOffsetX = scale * 1.4 * shadow
      ctx.shadowOffsetY = scale * 2.6 * shadow
      rect(x, y, w, h, 0.65, '#625f58')
      ctx.restore()
      rect(x, y + 0.23, w + 0.2, h + 0.25, 0.65, '#fffff1')
      rect(x, y, w, h, 0.6, '#978e7d')
      rect(x, y + 0.2, w - 0.55, h - 0.55, 0.45, '#1a1714')
      rect(x, y + 0.5, w - 1, h - 1.3, 0.4, '#0e0d0b')
    }
    const enamel = ctx.createLinearGradient(0, 30, 0, height)
    enamel.addColorStop(0, '#b5ac9b')
    enamel.addColorStop(0.025, '#ebebeb')
    enamel.addColorStop(0.16, '#fafaf8')
    enamel.addColorStop(0.95, '#f1f1ee')
    enamel.addColorStop(1, '#dfd9ca')
    ctx.fillStyle = enamel
    ctx.fillRect(0, 0, width, height)
    const hood = ctx.createLinearGradient(0, 0, 0, 30)
    hood.addColorStop(0, '#0e0d0d')
    hood.addColorStop(0.25, '#262425')
    hood.addColorStop(0.89, '#302d2c')
    hood.addColorStop(1, '#110f0e')
    ctx.fillStyle = hood
    ctx.fillRect(0, 0, width, 30)
    rect(200, 30.25, width, 0.45, 0, '#fffcee')
    rect(200, 29.9, width, 0.4, 0, '#0c0a09')
    rect(184, lampY, 348, 18.9, 1.2, '#0d0c0c')
    for (const x of bits) rect(x, lampY, 11.4, 18, .65, '#050504')
    rect(200, 38.6, 377, 0.55, 0, ink)
    const dividers = [32, 54.5, 137.5, 163, 365.5]
    for (const x of dividers) rect(x, 34.5, 0.55, 8.4, 0, ink)
    text('F', 18, 34.8)
    text('T', 46, 34.8)
    text('OP', 96, 34.8)
    text('S', 146, 34.8)
    text('ADDRESS', 264, 34.8)
    for (const [i, x] of [...bits, clearX].entries()) {
      text(i === bits.length ? 'CLEAR' : String(i + 1), x, 43, i === bits.length ? 4 : 4.5)
      slot(x, dataY, 13.6, 22.2)
    }
    text('SENSE', 112, 76, 4.2)
    for (const [i, x] of senses.entries()) {
      text(String(i + 1), x, 83)
      slot(x, controlY, 8.7, 22, 0.65)
    }
    text('REGISTER', 200, 76, 4.2)
    slot(200, controlY, 80.6, 22.6)
    for (const [i, x] of registers.entries()) {
      text(['A', 'B', 'OP', 'P/Y', 'M'][i], x, 83)
    }
    for (const [i, x] of controls.entries()) {
      text(['MSTR', 'FETCH', 'P+1'][i], x, 83, 3.85)
      text(['CLEAR', 'STORE', 'P'][i], x, 114.6, 3.85)
      slot(x, controlY, 8.7, 22, 0.65)
    }
    text('MA', modeX, 81.7)
    text('SI', modeX + 9.5, controlY)
    text('RUN', modeX, 115.5)
    slot(modeX, controlY, 8, 26, 0.5)
    text('START', startX, 81.7, 4.2)
    slot(startX, controlY, 21.3, 26.2, 0.45)
    for (const x of [powerX - 8, powerX + 8]) slot(x, controlY, 7.3, 24.5, 0.4)
    text('OFF', powerX - 21, 91)
    text('ON', powerX - 21, 107)
    // Very fine flecking of the painted metal. Use a fixed seed so the finish
    // stays the same across resets and configuration changes.
    const pixels = ctx.getImageData(0, 0, width * scale, height * scale)
    let seed = 316
    for (let i = 0; i < pixels.data.length; i += 4) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const grain = (seed >>> 29) - 3
      pixels.data[i] += grain
      pixels.data[i + 1] += grain
      pixels.data[i + 2] += grain
    }
    ctx.putImageData(pixels, 0, 0)
  })
}

// Molded rocker profiles. Each (y, z) pair describes the side of a key in
// panel space relative to its pivot, with a small rounded edge on the mold.
function rocker(width: number, profile: [number, number][], bevel: number) {
  const shape = new THREE.Shape(profile.map(([y, z]) => new THREE.Vector2(z, -y)))
  const body = width - 2 * bevel
  return new THREE.ExtrudeGeometry(shape, {
    depth: body,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
  })
    .translate(0, 0, -body / 2)
    .rotateY(-Math.PI / 2)
}

function lightMaps() {
  const lens = texture(96, 192, (ctx) => {
    const gradient = ctx.createRadialGradient(48, 94, 8, 48, 94, 106)
    gradient.addColorStop(0, '#fffbd1')
    gradient.addColorStop(0.42, '#ffdc73')
    gradient.addColorStop(0.81, '#ffa32e')
    gradient.addColorStop(1, '#ff6313')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 96, 192)
    const edge = ctx.createLinearGradient(0, 0, 96, 0)
    edge.addColorStop(0, '#ff6519')
    edge.addColorStop(0.22, '#ff980c00')
    edge.addColorStop(0.78, '#ff980c00')
    edge.addColorStop(1, '#ff6519')
    ctx.fillStyle = edge
    ctx.fillRect(0, 0, 96, 192)
  })
  const halo = texture(128, 128, (ctx) => {
    const gradient = ctx.createRadialGradient(64, 64, 1, 64, 64, 64)
    gradient.addColorStop(0, '#ffb738d8')
    gradient.addColorStop(0.3, '#ff720c94')
    gradient.addColorStop(0.57, '#ff4a032c')
    gradient.addColorStop(1, '#ff4a0000')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 128, 128)
  })
  return { lens, halo }
}

export function makePanel() {
  const group = new THREE.Group()
  group.name = 'Honeywell 316 operator panel'
  const face = new THREE.Group()
  face.scale.setScalar(0.01)
  face.position.set(-width / 200, height / 200, 0)
  group.add(face)

  const plastic = (color: number, roughness = 0.42, metalness = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness })
  const ivory = plastic(0xe4e3da, .325)
  const opal = plastic(0xf3efe0, .26)
  const cream = plastic(0xe1d8ba)
  const black = plastic(0x171619, .213)
  const darkMetal = plastic(0x393530, 0.43, 0.56)
  const rounded = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, 2, r)
  function part(
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    x: number,
    y: number,
    z: number,
    action = '',
  ) {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.set(x, -y, z)
    if (action) mesh.userData.action = action
    face.add(mesh)
    return mesh
  }
  // Increase the usable area of narrow toggles without enlarging the model.
  // Three.js still raycasts a mesh that uses a non-rendering material.
  const hitMaterial = new THREE.MeshBasicMaterial({ visible: false })
  function hit(x: number, y: number, w: number, h: number, z: number, action: string) {
    part(new THREE.PlaneGeometry(w, h), hitMaterial, x, y, z, action)
  }
  // Print directly on the metal. A decal just above the plate competes with
  // it for the same depth samples when viewed from across the room.
  const thickness = 3.4
  const plate = rounded(width, height, thickness, 0.75)
  const { position, uv } = plate.attributes
  for (const side of plate.groups) {
    for (let i = side.start; i < side.start + side.count; i++) {
      // Project the +Z face in the switches' coordinate system, including
      // its bevel. The sides and back sample a bare patch of enamel.
      if (side.materialIndex === 4) uv.setXY(i, 0.5 + position.getX(i) / width, 0.5 + position.getY(i) / height)
      else uv.setXY(i, 4 / width, 1 - 90 / height)
    }
  }
  const enamel = new THREE.MeshStandardMaterial({ map: faceTexture(), roughness: 0.59, metalness: 0.06 })
  part(plate, enamel, width / 2, height / 2, -thickness / 2).name = 'Printed operator plate'
  // The pedestal has a smoked acrylic shield over projecting rectangular
  // amber indicators. Each sits in a recess on a light molded carrier.
  const carrier = rounded(9.45, 16.9, 5, .39)
  const holder = plastic(0x766952, .49)
  const glassEdge = plastic(0x161318, .33)
  part(rounded(347, 18, 2.8, .6), glassEdge, 184, lampY, 1.4)
  const { lens, halo } = lightMaps()
  const lit = new THREE.MeshBasicMaterial({ map: lens, toneMapped: false })
  const dark = plastic(0x9a4614, .245)
  const glow = new THREE.MeshBasicMaterial({
    map: halo,
    toneMapped: false,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: 0.74,
  })
  const bulb = rounded(8.23, 15.8, 1.45, .45)
  const bloom = new THREE.PlaneGeometry(34, 44)
  const lamps = bits.map((x, i) => {
    part(carrier, holder, x, lampY, 4.05)
    const glass = part(bulb, dark, x, lampY, 6.26)
    glass.name = 'Lamp ' + (i + 1)
    const aura = part(bloom, glow, x, lampY, 7.15)
    aura.name = 'Glow ' + (i + 1)
    aura.renderOrder = 2
    aura.visible = false
    aura.raycast = () => {}
    return { glass, aura }
  })

  const key = rocker(
    12.5,
    [
      [-6.3, -11.2],
      [-9.72, -2.45],
      [-9.68, -.84],
      [-9.12, .05],
      [-7.81, .38],
      [0, .08],
      [8.37, .35],
      [9.31, .12],
      [9.72, -.65],
      [9.65, -2.8],
      [6.3, -11.2],
    ],
    .295,
  )
  const data = [...bits, clearX].map((x, i) => {
    const action = i === bits.length ? 'clear' : 'bit' + i
    hit(x, dataY, 16, 29, 5, action)
    return part(key, i === 0 ? black : ivory, x, dataY, 5.84, action)
  })
  const lever = rocker(
    7.25,
    [
      [-8.4, -8.4],
      [-10.1, 1.8],
      [-9.7, 2.2],
      [-7.7, 2.2],
      [-1, 0],
      [1, 0],
      [7.7, 2.2],
      [9.7, 2.2],
      [10.1, 1.8],
      [8.4, -8.4],
    ],
    0.41,
  )
  const switches = senses.map((x, i) => {
    hit(x, controlY, 15, 32, 4, 'sense' + i)
    return part(lever, cream, x, controlY, 3, 'sense' + i)
  })
  const auxiliary = controls.map((x, i) => {
    const action = ['master', 'fetch', 'increment'][i]
    if (action === 'fetch') {
      hit(x, controlY - 8.5, 16, 17, 9, 'fetch')
      hit(x, controlY + 8.5, 16, 17, 9, 'store')
    } else hit(x, controlY, 16, 34, 4, action)
    return part(lever, cream, x, controlY, 3, action)
  })

  const bezel = rounded(15.7, 19.5, 10.4, .72)
  const cap = rounded(12.88, 16.67, 1.26, .54)
  const selected = plastic(0xffe8a9, 0.28)
  selected.emissive.setHex(0xffac34)
  selected.emissiveIntensity = 0.44
  const registerKeys = registers.map((x, index) => {
    const action = 'reg' + index
    hit(x, controlY, 15.9, 28, 3, action)
    return {
      frame: part(bezel, black, x, controlY, 3.7, action),
      inset: part(cap, opal, x, controlY, 7.48, action),
    }
  })

  const arm = rounded(5.9, 8, 6.5, 0.95)
  const poles = [powerX - 8, powerX + 8].map((x) => part(arm, black, x, controlY, 3, 'power'))
  const handle = part(rounded(22.8, 7.6, 6.3, .72), cream, powerX, controlY, 8.2, 'power')
  // Visible ends of the pin linking the two poles of the breaker.
  const spindle = new THREE.CylinderGeometry(1.2, 1.2, 23.7, 16).rotateZ(Math.PI / 2)
  handle.add(new THREE.Mesh(spindle, darkMetal))
  hit(powerX, controlY, 29, 29, 5, 'power')
  const selector = part(
    rocker(
      6,
      [
        [-12, -2],
        [-10, 0],
        [-6, 1.3],
        [-2, 1.8],
        [2, 1.8],
        [6, 1.3],
        [10, 0],
        [12, -2],
        [12, -6],
        [-12, -6],
      ],
      0.28,
    ),
    cream,
    modeX,
    controlY,
    1,
    'mode',
  )
  const tab = part(rounded(6.3, 3.5, 10.6, 0.44), ivory, modeX, controlY, 6.6, 'mode')
  hit(modeX, controlY, 18, 35, 5, 'mode')
  part(rounded(20.92, 25.6, 1.8, .72), ivory, startX, controlY, .2, 'start')
  const startGlass = rounded(19.9, 11.95, 2.39, .58)
  const stopped = plastic(0x898a86, .33)
  const ready = plastic(0xf0d39a, 0.28)
  ready.emissive.setHex(0xffad40)
  ready.emissiveIntensity = 0.66
  const run = plastic(0xffd298, 0.27)
  run.emissive.setHex(0xff6013)
  run.emissiveIntensity = 1.55
  const startUpper = part(startGlass, stopped, startX, controlY - 6.25, 2, 'start')
  const startLower = part(startGlass, stopped, startX, controlY + 6.25, 2, 'start')
  hit(startX, controlY, 24, 32, 2, 'start')

  function update(state: PanelState) {
    const { word, senses, register, power, running, mode, pressed } = state
    for (const [i, lamp] of lamps.entries()) {
      const on = power && (word & (0x8000 >> i)) !== 0
      lamp.glass.material = on ? lit : dark
      lamp.aura.visible = on
    }
    for (const button of data) {
      button.rotation.x = button.userData.action === pressed ? 0.32 : -0.32
    }
    for (const [i, lever] of switches.entries()) lever.rotation.x = senses & (1 << i) ? 0.31 : -0.31
    for (const [i, key] of registerKeys.entries()) {
      const down = register === i
      key.frame.position.z = down ? -.47 : 4.55
      key.inset.position.z = key.frame.position.z + 5.09
      key.inset.material = down && power ? selected : opal
    }
    auxiliary[0].rotation.x = pressed === 'master' ? 0.31 : -0.24
    auxiliary[1].rotation.x = state.store ? 0.31 : -0.31
    auxiliary[2].rotation.x = state.increment ? -0.31 : 0.31
    handle.position.y = -controlY + (power ? -7 : 7)
    for (const pole of poles) pole.position.y = handle.position.y
    selector.rotation.x = (1 - mode) * 0.1
    tab.position.y = -controlY + (mode - 1) * 7
    tab.rotation.x = (1 - mode) * 0.18
    startUpper.material = power ? ready : stopped
    startLower.material = power && running ? run : stopped
    startUpper.position.z = startLower.position.z = pressed === 'start' ? .14 : 1.28
  }
  update({ word: 0, senses: 0, register: 0, power: false, running: false, mode: 0, pressed: '' })
  return { group, update }
}
