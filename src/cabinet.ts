import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// One model unit is roughly five inches. The top and skirt are lofted
// surfaces so the red lip, writing surface and recessed controls meet.
export const panelCenter = new T.Vector3(0, 6.47, 0.63)
export const panelTilt = -0.98
export const counterHeight = 6.028
const pi = Math.PI

function surface(rows: number[][][], mat: T.Material, reverse = false) {
  const width = rows[0].length
  const indices: number[] = [],
    uvs: number[] = []
  for (let j = 0; j < rows.length; j++)
    for (let i = 0; i < width; i++) {
      uvs.push(i / (width - 1), j / (rows.length - 1))
      if (!i || !j) continue
      const n = j * width + i
      indices.push(n - width - 1, n - width, n, n - width - 1, n, n - 1)
    }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(rows.flat(2), 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(reverse ? indices.reverse() : indices)
  geometry.computeVertexNormals()
  return new T.Mesh(geometry, mat)
}

function paint(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

function grain() {
  const n = 256
  const data = new Uint8Array(n * n)
  for (let i = 0; i < data.length; i++) data[i] = 255 * Math.random()
  const tex = new T.DataTexture(data, n, n, T.RedFormat)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.magFilter = T.LinearFilter
  tex.generateMipmaps = tex.needsUpdate = true
  tex.repeat.set(6, 6)
  return tex
}

const paintMetal = (color: number, roughness = 0.38, metalness = 0) =>
  new T.MeshStandardMaterial({ color, roughness, metalness })
function block(mat: T.Material, x: number, y: number, z: number, w: number, h: number, d: number, r = 0) {
  const box = new T.Mesh(r ? new RoundedBoxGeometry(w, h, d, 4, r) : new T.BoxGeometry(w, h, d), mat)
  box.position.set(x, y, z)
  return box
}

function plaque(text: string, sub = '') {
  const texture = paint(1024, 216, (c) => {
    const bg = c.createLinearGradient(0, 0, 0, 216)
    bg.addColorStop(0, '#fffaec')
    bg.addColorStop(0.52, '#d2cec1')
    bg.addColorStop(1, '#fff8e8')
    c.fillStyle = bg
    c.fillRect(0, 0, 1024, 216)
    c.fillStyle = '#191915'
    c.fillRect(10, 10, 1004, 196)
    c.fillStyle = bg
    c.font = 'bold 125px Arial'
    c.textAlign = 'center'
    c.fillText(text, 512, sub ? 127 : 152, 945)
    if (sub) {
      c.font = 'bold 44px monospace'
      c.fillText(sub, 512, 188)
    }
  })
  return new T.MeshStandardMaterial({ map: texture, roughness: 0.38, metalness: 0.34 })
}

function grilleTexture() {
  return paint(1024, 1024, (c) => {
    // Shadowed louvres cut into the access panels.
    for (let i = 0; i < 18; i++)
      for (let j = 0; j < 3; j++) {
        const x = 341 * j + 6,
          y = 56 * i
        const slot = c.createLinearGradient(0, y, 0, y + 51)
        slot.addColorStop(0, '#1f1d1d')
        slot.addColorStop(0.17, '#050506')
        slot.addColorStop(0.58, '#0d0d0e')
        slot.addColorStop(0.6, '#666464')
        slot.addColorStop(0.99, 'rgba(105,101,93,0)')
        c.beginPath()
        c.roundRect(x, y, 326, 51, 16)
        c.fillStyle = slot
        c.fill()
      }
  })
}

function base() {
  const part = new T.Group()
  const m = paintMetal(0x28292a, 0.395, 0.19)
  const noise = grain()
  m.bumpMap = noise
  m.bumpScale = 0.014
  const trim = paintMetal(0x101011, 0.4, 0.32),
    sole = paintMetal(0x181818, 0.74)
  const dark = paintMetal(0x0e0e0e, 0.8),
    steel = paintMetal(0xc7bcaa, 0.28, 0.78)
  const door = paintMetal(0x303133, 0.41, 0.26)
  const grille = new T.MeshStandardMaterial({ map: grilleTexture(), transparent: true, depthWrite: false })
  const fastener = (p: T.Object3D, x: number, y: number, z: number, sz: number) => {
    const face = new T.Mesh(new T.CylinderGeometry(sz, sz, 0.024, 24), steel)
    face.rotation.x = pi / 2
    face.position.set(x, y, z)
    const cut = block(dark, x, y, z + 0.0125, sz * 1.55, sz * 0.22, 0.001)
    cut.rotation.z = Math.sin(x * 23 + y) * 2
    p.add(face, cut)
  }
  part.add(
    block(sole, 0, 0.087, 0, 4.94, 0.17, 6.99, 0.065),
    block(trim, 0, 0.19, 0, 5.22, 0.135, 7.25, 0.058),
    block(m, 0, 0.282, 0, 5.22, 0.105, 7.25, 0.048),
  )
  // Radiused corners of each horizontal cross-section. Varying the
  // fore/aft flare independently gives the characteristic pedestal waist.
  const sections = [
    [0.323, 2.57, 3.58, 0.13],
    [0.34, 2.56, 3.54, 0.13],
    [0.362, 2.43, 3.2, 0.13],
    [0.39, 2.33, 2.91, 0.14],
    [0.438, 2.23, 2.66, 0.16],
    [0.52, 2.15, 2.47, 0.17],
    [0.64, 2.09, 2.34, 0.18],
    [0.81, 2.054, 2.27, 0.18],
    [1, 2.04, 2.25, 0.18],
    [1.32, 2.04, 2.25, 0.18],
    [2.75, 2.04, 2.25, 0.18],
    [3.64, 2.04, 2.25, 0.18],
    [4.5, 2.04, 2.25, 0.18],
    [4.75, 2.042, 2.255, 0.18],
    [4.98, 2.06, 2.28, 0.18],
    [5.14, 2.092, 2.335, 0.18],
    [5.28, 2.15, 2.422, 0.19],
    [5.41, 2.245, 2.56, 0.19],
    [5.54, 2.366, 2.775, 0.2],
    [5.69, 2.55, 3.1, 0.2],
    [5.76, 2.62, 3.28, 0.2],
  ]
  const loft = surface(
    sections.map(([y, w, d, r]) => {
      const row: number[][] = []
      for (let j = 0; j < 4; j++)
        for (let i = 0; i <= 16; i++) {
          const t = (pi / 2) * (j + i / 16)
          row.push([
            (j === 0 || j === 3 ? 1 : -1) * (w - r) + r * Math.cos(t),
            y,
            (j < 2 ? 1 : -1) * (d - r) + r * Math.sin(t),
          ])
        }
      row.push(row[0])
      return row
    }),
    m,
    true,
  )
  // Baked contact shading beneath the overhanging deck
  const colors: number[] = []
  sections.forEach(([y]) => {
    const ao = 1 - 0.87 * Math.exp(-(5.76 - y) * 0.755) - 0.29 * Math.exp(-((y - 0.61) ** 2) / 0.05)
    for (let i = 0; i < 69; i++) colors.push(ao, ao, ao)
  })
  loft.geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  loft.material = m.clone()
  ;(loft.material as T.MeshStandardMaterial).vertexColors = true
  part.add(loft)
  const label = block(plaque('H O N E Y W E L L   3 1 6'), -1.0, 4.08, 2.264, 1.52, 0.307, 0.03, 0.008)
  part.add(label)
  for (const side of [-1, 1]) {
    const p = new T.Group()
    part.add(p)
    p.rotation.y = (side * pi) / 2
    p.position.set(2.039 * side, 2.91, 0)
    p.add(block(dark, 0, 0, 0, 3.82, 3.64, 0.021, 0.009), block(door, 0, 0, 0.015, 3.78, 3.6, 0.044, 0.019))
    for (const x of [-1.76, 1.76]) for (const y of [-1.66, 1.66]) fastener(p, x, y, 0.04, 0.034)
    for (const y of [-0.97, 0.97]) {
      const vents = new T.Mesh(new T.PlaneGeometry(3.18, 1.12), grille)
      vents.position.set(0, y, 0.041)
      p.add(vents)
    }
    fastener(p, 1.68, 0, 0.04, 0.11)
    p.add(
      block(
        plaque('SERIES   16', 'HONEYWELL INC.     •     MODEL 316'),
        -1.13,
        -0.005,
        0.046,
        1.01,
        0.214,
        0.016,
      ),
    )
  }
  const back = new T.Group()
  back.position.set(0, 2.9, -2.25)
  back.rotation.y = pi
  part.add(back)
  back.add(block(dark, 0, 0, 0, 3.52, 3.62, 0.025), block(door, 0, 0, 0.012, 3.48, 3.59, 0.047, 0.021))
  const exhaust = new T.Mesh(new T.PlaneGeometry(3, 2.13), grille)
  exhaust.position.set(0, 0.43, 0.043)
  back.add(exhaust)
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.73
    back.add(
      block(steel, x, -1.2, 0.04, 0.59, 0.29, 0.066, 0.03),
      block(dark, x, -1.2, 0.066, 0.5, 0.21, 0.07, 0.03),
    )
    for (let k = 0; k < 6; k++) fastener(back, x + 0.071 * (k - 2.5), -1.2, 0.103, 0.014)
  }
  for (const x of [-1.58, 1.58]) for (const y of [-1.65, 1.65]) fastener(back, x, y, 0.043, 0.04)
  return part
}

function shell() {
  const g = new T.Group()
  const red = paintMetal(0xc12309, 0.266, 0.07)
  const porcelain = paintMetal(0xe7e0ce, 0.27, 0.04)
  const gasket = paintMetal(0x181718, 0.48)
  red.side = porcelain.side = T.DoubleSide
  g.add(block(gasket, 0, 5.754, 0, 5.5, 0.135, 8.12, 0.06))
  // z, top, bottom half width, top half width, edge radius
  const stations = [
    [4.11, 5.837, 2.68, 2.66, 0.015],
    [4.095, 5.875, 2.73, 2.7, 0.03],
    [4.03, 5.95, 2.764, 2.68, 0.043],
    [3.98, 6.012, 2.77, 2.668, 0.054],
    [3.91, 6.022, 2.77, 2.667, 0.055],
    [3.78, 6.022, 2.77, 2.667, 0.055],
    [2.02, 6.022, 2.77, 2.667, 0.055],
    [1.83, 6.029, 2.77, 2.667, 0.057],
    [1.66, 6.044, 2.77, 2.66, 0.06],
    [1.43, 6.09, 2.77, 2.645, 0.061],
    [1.22, 6.172, 2.77, 2.63, 0.065],
    [1.1, 6.23, 2.77, 2.62, 0.067],
    [0.85, 6.38, 2.77, 2.6, 0.071],
    [0.48, 6.63, 2.77, 2.57, 0.077],
    [0.26, 6.777, 2.77, 2.55, 0.085],
    [0.04, 6.915, 2.77, 2.53, 0.09],
    [-0.14, 7.038, 2.77, 2.51, 0.1],
    [-0.26, 7.096, 2.77, 2.505, 0.1],
    [-0.38, 7.11, 2.77, 2.5, 0.1],
    [-0.57, 7.11, 2.77, 2.5, 0.105],
    [-3.01, 7.11, 2.77, 2.5, 0.105],
    [-3.18, 7.09, 2.77, 2.505, 0.12],
    [-3.3, 7.025, 2.77, 2.52, 0.14],
    [-3.4, 6.91, 2.77, 2.55, 0.15],
    [-3.9, 6.12, 2.77, 2.635, 0.09],
    [-4.02, 5.968, 2.761, 2.65, 0.065],
    [-4.09, 5.875, 2.72, 2.68, 0.028],
    [-4.11, 5.83, 2.68, 2.65, 0.015],
  ]
  const rails = stations.map(([z, y, w, t, r]) => {
    const right = [
      [w - 0.065, 5.793, z],
      [w - 0.02, 5.798, z],
      [w, 5.816, z],
      [w, 5.824, z],
      [t + r * 0.36, y - r * 1.04, z],
      [t + r * 0.19, y - r * 0.5, z],
      [t - r * 0.025, y - r * 0.19, z],
      [t - r * 0.34, y - r * 0.044, z],
      [t - r * 0.64, y, z],
    ]
    return [...right.map(([x, y1, z1]) => [-x, y1, z1]), ...right.slice().reverse()]
  })
  // Control recess continues behind the bezel, so the sloped panel can
  // be viewed end-on without any enamel showing through its switches.
  for (let i = 0; i < rails.length; i++) {
    const [z, y] = stations[i]
    const h = Math.min(y, 6.47 - (z - 0.63) * 0.67 - 0.12)
    const dip = i >= 9 && i <= 16 ? (i === 9 ? 6.04 : h) : y
    const w = rails[i][9][0]
    rails[i].splice(
      9,
      0,
      [-w + 0.03, y, z],
      [-2.3, y, z],
      [-2.25, dip, z],
      [2.25, dip, z],
      [2.3, y, z],
      [w - 0.03, y, z],
    )
  }
  g.add(surface(rails, red))
  for (const end of [0, rails.length - 1]) {
    const ring = rails[end]
    g.add(surface([ring, ring.map(([x, , z]) => [x, 5.793, z])], red))
  }
  // Cream writing surface and curved cheeks around the metal panel.
  const tops = stations.slice(3, 15).map(([z, y, , t], i) => {
    const w = t - 0.042 - (i === 0 ? 0.076 : 0)
    const row = [
      [-w - 0.016, y - 0.003, z],
      [-w, y + 0.005, z],
      [-w + 0.02, y + 0.006, z],
      [-2.32, y + 0.006, z],
    ]
    const rim = Math.max(y + 0.007, 6.47 - (z - 0.63) * 0.67 + 0.014)
    row.push(
      [-2.255, rim, z],
      [-2.21, rim + 0.019, z],
      [-2.18, rim + 0.025, z],
      [-2.033, rim + 0.025, z],
      [-2.001, rim + 0.012, z],
      [-2.001, 6.47 - (z - 0.63) * 0.67 - 0.053, z],
    )
    if (i < 7)
      for (const p of row) {
        if (p[0] > -2.32) p[1] = y + 0.006
      }
    return [
      ...row,
      ...row
        .slice()
        .reverse()
        .map(([x, yy, zz]) => [-x, yy, zz]),
    ]
  })
  g.add(surface(tops, porcelain))
  const panelSocket = new T.Group()
  panelSocket.position.copy(panelCenter)
  panelSocket.rotation.x = panelTilt
  g.add(panelSocket)
  panelSocket.add(
    block(gasket, 0, 0.08, -0.081, 4.48, 1.375, 0.111, 0.03),
    block(porcelain, 0, -0.63, -0.035, 4.39, 0.137, 0.093, 0.041),
    block(gasket, 0, 0.64, -0.046, 4.97, 0.53, 0.067, 0.03),
  )
  const dark = paintMetal(0x1e1c1a, 0.22, 0.24)
  panelSocket.add(block(dark, 0, 0.732, 0.026, 5.0, 0.226, 0.091, 0.044))
  panelSocket.add(block(plaque('H O N E Y W E L L   3 1 6'), 1.67, 0.721, 0.074, 1.049, 0.167, 0.015, 0.003))
  const chrome = paintMetal(0xb5aca1, 0.24, 0.75)
  panelSocket.add(block(chrome, 0, 0.838, 0.067, 4.89, 0.018, 0.012, 0.005))
  return g
}

export function makeCabinet() {
  const group = new T.Group()
  group.add(base(), shell())
  return group
}

export function shadowPlane() {
  const tex = paint(1024, 1024, (c) => {
    function shade(x: number, y: number, w: number, h: number, blur: number, opacity: number) {
      c.filter = 'blur(' + blur + 'px)'
      c.fillStyle = 'rgba(34,23,10,' + opacity + ')'
      c.beginPath()
      c.roundRect(512 + x - w / 2, 512 + y - h / 2, w, h, 11)
      c.fill()
    }
    shade(42, -33, 359, 478, 65, 0.21)
    shade(24, -22, 295, 406, 27, 0.25)
    shade(3, -3, 299, 411, 11, 0.46)
    shade(1, 0, 293, 407, 4, 0.76)
  })
  const shadow = new T.Mesh(
    new T.PlaneGeometry(17.4, 17.4),
    new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }),
  )
  shadow.rotation.x = -pi / 2
  return shadow
}
