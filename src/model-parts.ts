import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { PanelState } from './computer'

// Shared ASR-33 and museum exports use a five-inch world unit.
export const inch = 1 / 5

// The tube is convex, but the beam scans a rectangular field inside the
// rounded mask. Perspective supplies the slight bow without pinching cells.
export function crtRaster(width: number, height: number, depth: (x: number, y: number) => number) {
  const geo = new T.PlaneGeometry(width, height, 64, 48)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) pos.setZ(i, depth(pos.getX(i), pos.getY(i)))
  geo.computeVertexNormals()
  return geo
}

export function cabinetScale(widthInches: number) {
  return widthInches * inch / 6.3
}

// The cabinets use a 1260-unit drawing grid. The enclosing group remains in
// scene units so other equipment can be added without inheriting this scale.
export function cabinet(name: string) {
  const group = new T.Group()
  group.name = name
  const body = place(group, new T.Group(), 0, 0, 0)
  body.scale.setScalar(0.005)
  return { group, body }
}

export function place<M extends T.Object3D>(parent: T.Object3D, part: M, x: number, y: number, z: number) {
  part.position.set(x, y, z)
  parent.add(part)
  return part
}

export function finish(color: number, roughness = 0.56, metalness = 0) {
  return new T.MeshStandardMaterial({ color, roughness, metalness })
}

export function block(parent: T.Object3D, mat: T.Material, x: number, y: number, z: number,
  w: number, h: number, d: number, radius = 0) {
  const geo = radius ? new RoundedBoxGeometry(w, h, d, 2, radius) : new T.BoxGeometry(w, h, d)
  return place(parent, new T.Mesh(geo, mat), x, y, z)
}

// Positive Z faces the operator.
export function disc(parent: T.Object3D, mat: T.Material, x: number, y: number, z: number,
  r: number, length: number, segments = 24) {
  const geo = new T.CylinderGeometry(r, r, length, segments).rotateX(Math.PI / 2)
  return place(parent, new T.Mesh(geo, mat), x, y, z)
}

function round<TPath extends T.Path>(path: TPath, w: number, h: number, r: number) {
  const x = w / 2, y = h / 2
  path.moveTo(-x + r, y)
  path.lineTo(x - r, y)
  path.quadraticCurveTo(x, y, x, y - r)
  path.lineTo(x, -y + r)
  path.quadraticCurveTo(x, -y, x - r, -y)
  path.lineTo(-x + r, -y)
  path.quadraticCurveTo(-x, -y, -x, -y + r)
  path.lineTo(-x, y - r)
  path.quadraticCurveTo(-x, y, -x + r, y)
  return path
}

export function bezel(parent: T.Object3D, mat: T.Material, y: number, w: number, h: number,
  inset: number, depth: number, corner: number, lip: number) {
  const shape = round(new T.Shape(), w - 3, h - 3, 4)
  shape.holes.push(round(new T.Path(), w - 2 * inset, h - 2 * inset, corner))
  const geo = new T.ExtrudeGeometry(shape, { depth, bevelThickness: 1.5, bevelSize: 1.5, bevelSegments: 3 })
  return place(parent, new T.Mesh(geo, mat), 0, y, lip - depth)
}

export function artwork(width: number, height: number, scale: number, paint: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  const c = canvas.getContext('2d')!
  c.scale(canvas.width / width, canvas.height / height)
  c.textBaseline = 'middle'
  c.textAlign = 'center'
  paint(c)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return map
}

export function plate(parent: T.Object3D, w: number, h: number, map: T.Texture, y: number) {
  const geo = new T.PlaneGeometry(w, h)
  const mat = new T.MeshStandardMaterial({
    map, roughness: 0.56, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.3,
  })
  return place(parent, new T.Mesh(geo, mat), 0, y, 0)
}

// Separate hit areas make the printed legends clickable even when a small
// lever is edge-on. Invisible materials still participate in raycasting.
const invisible = new T.MeshBasicMaterial({ visible: false })
export function target(parent: T.Object3D, action: string, x: number, y: number, z: number,
  w: number, h: number, d: number) {
  const hit = block(parent, invisible, x, y, z, w, h, d)
  hit.userData.action = action
  hit.name = action
  return hit
}

// Only for rigid groups without interactive parts. One draw per finish even
// for the punched ventilation slots, screw heads and switch ferrules.
export function batch(group: T.Group) {
  const batches = new Map<T.Material, T.BufferGeometry[]>()
  group.updateWorldMatrix(true, true)
  const inverse = group.matrixWorld.clone().invert()
  group.traverse((object) => {
    if (!(object instanceof T.Mesh)) return
    const geo = object.geometry.index ? object.geometry.toNonIndexed() : object.geometry.clone()
    geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse, object.matrixWorld))
    if (!batches.has(object.material)) batches.set(object.material, [])
    batches.get(object.material)!.push(geo)
  })
  group.clear()
  for (const [mat, pieces] of batches) group.add(new T.Mesh(mergeGeometries(pieces), mat))
}

interface Lamp {
  position: T.Matrix4
  lit: (state: PanelState) => boolean
}

// Cast epoxy LED lenses stand proud of the Altair. The PDP bulbs are recessed
// behind a smoked sheet. The radial textures provide highlights at small sizes.
export function lamps(parent: T.Group, radius: number, style: 'red' | 'amber') {
  const red = style === 'red'
  const items: Lamp[] = []
  const lens = new T.SphereGeometry(radius, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2)
    .rotateX(Math.PI / 2).scale(1, 1, red ? 0.83 : 0.08)
  const positions = lens.getAttribute('position'), uv = lens.getAttribute('uv')
  for (let i = 0; i < positions.count; i++) {
    uv.setXY(i, 0.5 + positions.getX(i) / (2 * radius), 0.5 + positions.getY(i) / (2 * radius))
  }
  function lensMap(on: boolean) {
    return artwork(100, 100, 1, (c) => {
      const light = c.createRadialGradient(44, 36, 0, 50, 50, 50)
      const colors = red
        ? on ? ['#fff9c2', '#ff6c25', '#ff1e0a', '#ec0909', '#9e0b03']
          : ['#65242a', '#4d161c', '#2c0b0d', '#160a0c', '#170e0f']
        : on ? ['#fffbe0', '#ffde87', '#ffaf49', '#e8782c', '#8d4520']
          : ['#48413e', '#423936', '#3b322e', '#332c2b', '#251f1c']
      colors.forEach((color, i) => light.addColorStop(i / 4, color))
      c.fillStyle = light
      c.fillRect(0, 0, 100, 100)
      if (red) {
        c.fillStyle = '#ffefe7aa'
        c.beginPath()
        c.ellipse(31, 24, 12, 5, -0.57, 0, 2 * Math.PI)
        c.fill()
      }
    })
  }
  function add(x: number, y: number, lit: Lamp['lit']) {
    items.push({ position: new T.Matrix4().makeTranslation(x, -y, red ? 2 : 0.5), lit })
  }
  function build() {
    const glowMap = artwork(100, 100, 1, (c) => {
      const halo = c.createRadialGradient(50, 50, 0, 50, 50, 50)
      halo.addColorStop(0, red ? '#ff210b99' : '#ff8a2055')
      halo.addColorStop(0.38, red ? '#ff1d0944' : '#ff771e31')
      halo.addColorStop(1, '#00000000')
      c.fillStyle = halo
      c.fillRect(0, 0, 100, 100)
    })
    const halo = new T.MeshBasicMaterial({
      map: glowMap, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    })
    function bank(geo: T.BufferGeometry, mat: T.Material) {
      const mesh = new T.InstancedMesh(geo, mat, items.length)
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.frustumCulled = false
      mesh.raycast = () => {}
      parent.add(mesh)
      return mesh
    }
    const unlit = bank(lens, new T.MeshBasicMaterial({ map: lensMap(false) }))
    const lit = bank(lens, new T.MeshBasicMaterial({ map: lensMap(true) }))
    const glow = bank(new T.PlaneGeometry(6 * radius, 6 * radius).translate(0, 0, red ? radius : 1), halo)
    return (state: PanelState) => {
      lit.count = unlit.count = glow.count = 0
      for (const item of items) {
        if (state.power && item.lit(state)) {
          lit.setMatrixAt(lit.count++, item.position)
          glow.setMatrixAt(glow.count++, item.position)
        } else unlit.setMatrixAt(unlit.count++, item.position)
      }
      for (const mesh of [lit, unlit, glow]) mesh.instanceMatrix.needsUpdate = true
    }
  }
  return { add, build }
}
