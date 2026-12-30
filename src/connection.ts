import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// Location of the companion ASR-33 in the complete installation.
export const placement = { x: 6.13, z: 0.47, yaw: -0.145 }
export function placeTeletype(group: T.Group) {
  group.position.set(placement.x, 0, placement.z)
  group.rotation.y = placement.yaw
}

/** The Series 16 signal pair is captive. Its two conductors terminate inside
 * the ASR cover. The service loop and strain relief positions are illustrative. */
export function makeConnection() {
  const group = new T.Group()
  group.name = 'ASR-33 signal circuit'
  group.userData.action = 'cable'
  const black = new T.MeshStandardMaterial({ color: 0x211e1a, roughness: 0.66 })
  const red = new T.MeshStandardMaterial({ color: 0x942c1a, roughness: 0.48 })
  const nickel = new T.MeshStandardMaterial({ color: 0xa69e89, roughness: 0.33, metalness: 0.67 })
  function end(parent: T.Group, x: number, y: number, z: number, computer: boolean) {
    const g = new T.Group()
    g.position.set(x, y, z)
    parent.add(g)
    const plate = new T.Mesh(new RoundedBoxGeometry(0.585, 0.288, 0.079, 2, 0.026), nickel)
    g.add(plate)
    for (const sign of [-1, 1]) {
      const screw = new T.Mesh(new T.CylinderGeometry(0.026, 0.026, 0.028, 12), black)
      screw.position.set(0.24 * sign, 0, -0.041)
      screw.rotation.x = Math.PI / 2
      g.add(screw)
    }
    for (let i = 0; i < 6; i++) {
      const r = i === 0 ? 0.11 : 0.082 - i * 0.007
      const collar = new T.Mesh(
        new T.CylinderGeometry(r, r, i === 0 ? 0.069 : 0.037, 24),
        i === 1 ? nickel : black,
      )
      collar.position.z = -0.07 - 0.039 * i
      collar.rotation.x = Math.PI / 2
      g.add(collar)
    }
    const canvas = document.createElement('canvas')
    canvas.width = 480
    canvas.height = 100
    const c = canvas.getContext('2d')!
    c.fillStyle = '#211f1c'
    c.fillRect(0, 0, 480, 100)
    c.fillStyle = c.strokeStyle = '#eadfc6'
    c.lineWidth = 5
    c.strokeRect(5, 5, 470, 90)
    c.font = 'bold 63px monospace'
    c.textAlign = 'center'
    c.fillText(computer ? 'ASR-33' : 'TELETYPE', 240, 72)
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    const tag = new T.Mesh(new T.PlaneGeometry(0.592, 0.123), new T.MeshStandardMaterial({ map }))
    tag.position.set(0, 0.238, -0.015)
    tag.rotation.y = Math.PI
    g.add(tag)
    return g
  }
  end(group, 1.095, 1.7, -2.352, true)
  const tty = new T.Group()
  placeTeletype(tty)
  group.add(tty)
  const outlet = end(tty, 1.397, 5.28, -1.854, false)
  const toWorld = (y: number, z: number) => outlet.localToWorld(new T.Vector3(0, y, z))
  const path = new T.CatmullRomCurve3(
    [
      [1.095, 1.7, -2.554],
      [1.095, 1.7, -2.79],
      [1.14, 1.61, -3.06],
      [1.23, 1.12, -3.29],
      [1.41, 0.49, -3.78],
      [1.77, 0.114, -4.135],
      [2.33, 0.046, -4.22],
      [3.75, 0.041, -4.04],
      [4.85, 0.048, -4.26],
      [5.56, 0.052, -4.77],
      [5.46, 0.059, -5.68],
      [4.37, 0.063, -5.93],
      [3.71, 0.068, -5.21],
      [4.03, 0.128, -4.46],
      [4.96, 0.166, -4.22],
      [6.49, 0.052, -4.08],
      [7.41, 0.085, -3.71],
      [7.83, 0.452, -3.17],
      [7.91, 1.18, -2.87],
    ]
      .map((p) => new T.Vector3(...p))
      .concat([
        toWorld(-2.57, -0.785),
        toWorld(-0.602, -0.548),
        toWorld(-0.118, -0.473),
        toWorld(0, -0.335),
        toWorld(0, -0.223),
      ]),
  )
  // Parallel-transported normals keep the twist continuous around the bends.
  const steps = 960
  path.arcLengthDivisions = steps
  const frames = path.computeFrenetFrames(steps, false)
  for (const sign of [-1, 1]) {
    const helix = path.getSpacedPoints(steps).map((p, i) => {
      const phase = (i * 2 * Math.PI * 62) / steps
      return p
        .addScaledVector(frames.normals[i], sign * 0.017 * Math.cos(phase))
        .addScaledVector(frames.binormals[i], sign * 0.017 * Math.sin(phase))
    })
    const strand = new T.CatmullRomCurve3(helix)
    strand.arcLengthDivisions = steps * 2
    group.add(new T.Mesh(new T.TubeGeometry(strand, steps, 0.017, 7, false), sign < 0 ? black : red))
  }
  return group
}

// The cable casts a narrow shadow where the slack rests on the studio floor.
export function cableShadow(cable: T.Group) {
  const strand = cable.children.find(
    (part) => part instanceof T.Mesh && part.geometry instanceof T.TubeGeometry,
  ) as T.Mesh<T.TubeGeometry>
  const c = document.createElement('canvas')
  c.width = 1536
  c.height = 768
  const ctx = c.getContext('2d')!
  const path = strand.geometry.parameters.path
  ctx.lineCap = ctx.lineJoin = 'round'
  ctx.translate(768, 384)
  ctx.scale(153.6, 153.6)
  for (const [blur, width, opacity] of [
    [3, 0.072, 0.3],
    [10, 0.13, 0.19],
  ]) {
    ctx.beginPath()
    for (const p of path.getSpacedPoints(360)) if (p.y < 0.24) ctx.lineTo(p.x - 4.46, p.z + 4.51)
    ctx.strokeStyle = 'rgba(43,30,14,' + opacity + ')'
    ctx.filter = 'blur(' + blur + 'px)'
    ctx.lineWidth = width
    ctx.stroke()
  }
  const shadow = new T.Mesh(
    new T.PlaneGeometry(10, 5),
    new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false }),
  )
  shadow.position.set(4.5, 0.003, -4.5)
  shadow.rotation.x = -Math.PI / 2
  shadow.raycast = () => {}
  return shadow
}
