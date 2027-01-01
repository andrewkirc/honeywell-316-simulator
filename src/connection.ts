import * as T from 'three'
import { makeInlinePlug, makeSample, makeTerminalPlug, makeHarness } from '../machines/h316/harness'
import { skirtClamp, type Wiring } from './wiring'

// Location of the companion ASR-33 in the complete installation.
export const placement = { x: 6.13, z: 0.47, yaw: -0.145 }
export function placeTeletype(group: T.Group) {
  group.position.set(placement.x, 0, placement.z)
  group.rotation.y = placement.yaw
}

export const honeywellWiring: Wiring = {
  makeHarness, makeSample,
  guide: 'The coupling is a period reconstruction.',
  views: [
    { label: 'Signal line', focus: { x: 4.14, yaw: Math.PI - .115, pitch: .31, y: 2.71, z: -2.82, height: 9.25, width: 11.3 } },
    { label: 'Inline coupling', focus: { x: 7.88, y: 3.84, z: -1.82, yaw: 2.54, pitch: .16, width: 1.6, height: 1.65 } },
    { label: 'Plug and socket', sample: 'Two-wire coupling · reconstructed', focus: { x: -.016, y: 0, z: -.15, yaw: -.47, pitch: .32, width: .67, height: .55 } },
    { label: '316 connections', focus: { x: .1, y: 1.5, z: -2.26, yaw: 2.78, pitch: .1, width: 3.65, height: 2.7 } },
    { label: 'Drive leads', focus: { x: -.8, y: 1.4, z: -2.3, yaw: 3.9, pitch: .61, width: 1.54, height: 1.14 } },
    { label: 'ASR-33 clamp', focus: { x: 7.78, y: 5.25, z: -1.38, yaw: 2.43, pitch: .27, width: 1.18, height: 1.03 } },
    { label: 'Tape transport', focus: { x: -5.08, y: .61, z: -5.19, yaw: 2.87, pitch: .25, width: 2.55, height: 1.86 } },
  ],
}

// Later serial replacement, reconstructed at the captive ASR lead.
// The interface conversion is functional, not a claim about a factory kit.
export function monitorLead(end: number[]) {
  const g = makeTerminalPlug()
  const path = new T.CatmullRomCurve3([
    [1.095, 1.73, -2.36], [1.095, 1.76, -2.68], [1.25, 1.07, -3.26],
    [1.88, .105, -3.88], [3.35, .051, -4.05], [5.49, .074, -4.19],
    [6.17, .66, -4.21], [6.38, 3.57, -3.6], [6.43, 5.78, -3.32],
    [6.43, 6.28, -2.77], end,
  ].map(p => new T.Vector3(...p)))
  g.add(new T.Mesh(new T.TubeGeometry(path, 144, .03, 12), new T.MeshStandardMaterial({ color: 0x373430 })))
  return g
}

// A short ASR lead couples to the longer twisted pair from the pedestal.
export function makeConnection() {
  const group = new T.Group()
  group.name = 'ASR-33 signal circuit'
  group.userData.action = 'cable'
  const black = new T.MeshStandardMaterial({ color: 0x211e1a, roughness: 0.66 })
  const red = new T.MeshStandardMaterial({ color: 0x942c1a, roughness: 0.48 })
  group.add(makeTerminalPlug())
  const tty = new T.Group()
  placeTeletype(tty)
  group.add(tty)
  const outlet = skirtClamp()
  tty.add(outlet)
  const toWorld = (y: number, z: number) => outlet.localToWorld(new T.Vector3(0, y, -z))
  const path = new T.CatmullRomCurve3(
    [
      [1.095, 1.73, -2.36],
      [1.095, 1.76, -2.68],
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
        toWorld(-2.78, -.668),
        toWorld(-2.15, -.668),
        toWorld(-.76, -.668),
        toWorld(-.49, -.63),
        toWorld(-0.118, -0.473),
        toWorld(0, -0.335),
        toWorld(0, -.166),
      ]),
  )
  const plug = makeInlinePlug()
  plug.position.copy(toWorld(-1.44, -.668))
  plug.rotation.x = -Math.PI / 2
  group.add(plug)
  // Parallel-transported normals keep the twist continuous around the bends.
  const steps = 1280
  path.arcLengthDivisions = steps
  const frames = path.computeFrenetFrames(steps, false)
  for (const sign of [-1, 1]) {
    const helix = path.getSpacedPoints(steps).map((p, i) => {
      const phase = (i * 2 * Math.PI * 62) / steps
      return p
        .addScaledVector(frames.normals[i], sign * 0.014 * Math.cos(phase))
        .addScaledVector(frames.binormals[i], sign * 0.014 * Math.sin(phase))
    })
    const strand = new T.CatmullRomCurve3(helix)
    strand.arcLengthDivisions = steps * 2
    group.add(new T.Mesh(new T.TubeGeometry(strand, steps, 0.014, 9, false), sign < 0 ? black : red))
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
