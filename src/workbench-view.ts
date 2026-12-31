import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { makeTeletype } from './teletype'
import { shadowPlane } from './cabinet'
import { cameraGestures } from './camera-gestures'
import { cabinetScale, inch } from './model-parts'
import type { PanelState } from './computer'
import type { Session } from './session'
import type { Definition } from './workbench'

export interface Cabinet {
  group: T.Group
  update(state: PanelState): void
}

export type Camera = 'cabinet' | 'panel' | 'desk' | 'printer' | 'tape'

// The existing Model 33 is 4.4 units wide (22 inches). The cabinets are
// drawn on a common 1260 point grid, 6.3 model units from left to right.
const floorY = -28 * inch
const tx = 28 * inch, tz = -7 * inch

/** Illustrative 30-inch square desk, with the cable routed behind it. */
function installation(depth: number) {
  const desk = new T.Group()
  function block(w: number, h: number, d: number, x: number, y: number, z: number, color: number) {
    const mesh = new T.Mesh(new RoundedBoxGeometry(w, h, d, 2, .035),
      new T.MeshStandardMaterial({ color, roughness: .59 }))
    mesh.position.set(x, y, z)
    desk.add(mesh)
  }
  block(6, .27, 6, 0, -.15, -2.4, 0x855438)
  block(5.98, .05, 5.99, 0, -.025, -2.4, 0xcfb695)
  for (const x of [-2.65, 2.65]) {
    block(.32, .28, 5.54, x, -.39, -2.4, 0x433f39)
    for (const z of [.06, -4.86]) {
      block(.27, -floorY - .55, .27, x, (floorY - .25) / 2, z, 0x767675)
      block(.29, .15, .29, x, floorY + .075, z, 0x302f30)
    }
  }
  block(5.52, .38, .18, 0, -.46, .05, 0x46413c)
  block(5.52, .38, .18, 0, -.46, -4.85, 0x46413c)
  const curve = new T.CatmullRomCurve3([
    new T.Vector3(1.1, .57, -depth + .14), new T.Vector3(1.28, .39, -5.56),
    new T.Vector3(1.52, -3.7, -5.86), new T.Vector3(2.2, floorY + .1, -5.52),
    new T.Vector3(3.9, floorY + .09, -4.7), new T.Vector3(tx, floorY + .55, -4.28),
    new T.Vector3(tx, -.06, tz - 1.99), new T.Vector3(tx, .16, tz - 1.42),
  ])
  const cable = new T.Mesh(new T.TubeGeometry(curve, 64, .043, 10),
    new T.MeshStandardMaterial({ color: 0x34312d }))
  cable.userData.action = 'printer'
  desk.add(cable)
  return desk
}

export function workbenchView(
  canvas: HTMLCanvasElement, model: Cabinet, { panelY, widthInches, depthInches }: Definition,
  action: (name: string) => void, hover: (name: string, x: number, y: number) => void,
) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' })
  const camera = new T.PerspectiveCamera(25)
  const scene = new T.Scene()
  const tty = makeTeletype()
  const cabinet = model.group
  const scale = cabinetScale(widthInches)
  const depth = depthInches * inch
  cabinet.scale.setScalar(scale)
  const desk = installation(depth)
  const shadow = shadowPlane()
  shadow.position.set(0, .004, -depth / 2)
  shadow.scale.set(1.19 * scale, depth / 7, 1)
  shadow.material.opacity = .78
  const floor = shadowPlane()
  floor.position.set(0, floorY - .01, -2.4)
  floor.scale.set(1.36, .96, 1)
  floor.material.opacity = .17
  const feet = shadowPlane()
  feet.scale.set(.68, .51, 1)
  feet.material.opacity = .46
  feet.raycast = () => {}
  tty.group.add(feet)
  tty.group.position.set(tx, floorY, tz)
  scene.add(cabinet, tty.group, desk, shadow, floor)

  const pmrem = new T.PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  scene.environment = pmrem.fromScene(room, .04).texture
  scene.environmentIntensity = .33
  pmrem.dispose()
  room.dispose()
  scene.add(new T.HemisphereLight(0xfffbf0, 0xf7ece2, .63))
  function sun(x: number, y: number, z: number, color: number, intensity: number) {
    const l = new T.DirectionalLight(color, intensity)
    l.position.set(x, y, z)
    scene.add(l)
    return l
  }
  const key = sun(-4, 7, 5, 0xfffaf2, 1.48)
  sun(5, 4, -6, 0xe5f1ff, 1)
  sun(2, 1, 6, 0xfffbf9, .3)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  key.castShadow = true
  Object.assign(key.shadow.camera, { left: -6, right: 10, top: 6, bottom: -7, near: .1, far: 24 })
  key.shadow.mapSize.set(1024, 1024)
  key.shadow.normalBias = .008
  key.shadow.bias = -.00025
  key.shadow.intensity = .62
  for (const root of [cabinet, tty.group, desk]) root.traverse(o => {
    if (o instanceof T.Mesh && o.material.visible && !o.material.transparent)
      o.castShadow = o.receiveShadow = true
  })
  const poses = {
    cabinet: { yaw: -.39, pitch: .32, x: 0, y: scale * (panelY - (panelY > 1.5 ? .49 : .23)),
      z: -depth * .4, width: 10.65 * scale, height: 7.25 * scale },
    panel: { yaw: 0, pitch: .013, x: 0, y: panelY * scale, z: .04 * scale,
      width: 6.75 * scale, height: Math.min(3.72, 2 * panelY + .35) * scale },
    desk: { yaw: -.235, pitch: .29, x: 2.34, y: -1.92, z: -1.96, width: 12.9, height: 10.9 },
    printer: { yaw: -.17, pitch: .55, x: tx - .08, y: floorY + 6.37, z: tz + .26, width: 5.35, height: 4.75 },
    tape: { yaw: -.32, pitch: .96, x: tx - 1.85, y: floorY + 5.89, z: tz + .85, width: 2, height: 3.12 },
  }
  let view: Camera = 'cabinet'
  const current = { ...poses[view] }
  let goal = { ...current }
  const instant = matchMedia('(prefers-reduced-motion: reduce)').matches
  let queued = 0, previous = 0
  function paint(now: number) {
    queued = 0
    if (!canvas.clientWidth) return
    let moving = tty.update(Math.min(.04, (now - previous) / 1000))
    previous = now
    for (const prop of Object.keys(goal) as (keyof typeof goal)[]) {
      const delta = goal[prop] - current[prop]
      if (instant || Math.abs(delta) < .0002) current[prop] = goal[prop]
      else {
        current[prop] += delta * .22
        moving = true
      }
    }
    const { width, height, yaw, pitch, x, y, z } = current
    const r = Math.max(height, width / camera.aspect) / (2 * Math.tan(camera.fov * Math.PI / 360))
    camera.near = Math.max(.04, r - 18)
    camera.far = r + 25
    camera.updateProjectionMatrix()
    camera.position.set(x + r * Math.sin(yaw) * Math.cos(pitch), y + r * Math.sin(pitch),
      z + r * Math.cos(yaw) * Math.cos(pitch))
    camera.lookAt(x, y, z)
    const terminal = view === 'printer' || view === 'tape'
    cabinet.visible = shadow.visible = !terminal
    desk.visible = floor.visible = view === 'desk'
    tty.group.visible = terminal || view === 'desk'
    renderer.render(scene, camera)
    if (moving) invalidate()
  }
  function invalidate() {
    if (!queued) queued = requestAnimationFrame(paint)
  }
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h) return
    camera.aspect = w / h
    renderer.setPixelRatio(Math.min(Math.max(devicePixelRatio, 1.5), 2))
    renderer.setSize(w, h, false)
    invalidate()
  }
  new ResizeObserver(resize).observe(canvas)
  resize()
  const ray = new T.Raycaster()
  function hit(e: PointerEvent) {
    const b = canvas.getBoundingClientRect()
    ray.setFromCamera(new T.Vector2(2 * (e.clientX - b.x) / b.width - 1, 1 - 2 * (e.clientY - b.y) / b.height), camera)
    const targets = [cabinet, tty.group, desk].filter(o => o.visible)
    let obj: T.Object3D | null = ray.intersectObjects(targets)[0]?.object
    if (obj && view === 'desk' && tty.group.getObjectById(obj.id)) return 'printer'
    while (obj) {
      if (obj.userData.action) return String(obj.userData.action)
      if (obj === cabinet && view !== 'panel') return 'panel'
      obj = obj.parent
    }
    return ''
  }
  function look(name: Camera) {
    view = name
    goal = { ...poses[view] }
    current.yaw = Math.atan2(Math.sin(current.yaw - goal.yaw), Math.cos(current.yaw - goal.yaw)) + goal.yaw
    invalidate()
  }
  function zoom(factor: number) {
    const scale = T.MathUtils.clamp(goal.height * factor / poses[view].height, .42, 2)
    goal.height = poses[view].height * scale
    goal.width = poses[view].width * scale
    invalidate()
  }
  cameraGestures(canvas, hit, hover, action, zoom, (dx, dy) => {
    goal.yaw -= dx * .008
    goal.pitch = T.MathUtils.clamp(goal.pitch + dy * .006, -.02, 1.53)
    invalidate()
  })
  let previousPanel = '', mode = ''
  function update(s: Session, pressed?: string) {
    const state = s.cpu.panel()
    state.pressed = pressed
    const key = JSON.stringify(state)
    if (key !== previousPanel) {
      previousPanel = key
      model.update(state)
      if (cabinet.visible) invalidate()
    }
    if (mode !== s.mode) {
      mode = s.mode
      tty.selector(s.mode)
      invalidate()
    }
    if (view === 'desk' || view === 'printer' || view === 'tape') {
      if (tty.setPaper(s.paper, instant)) invalidate()
      if (tty.setTape({ bytes: s.frames, position: s.cursor, mode: s.punching ? 'punch' : 'read',
        running: s.busy || !!s.recording }, instant)) invalidate()
    }
  }
  return { look, zoom, update, press: (key: string) => { if (!instant) tty.press(key); invalidate() } }
}
