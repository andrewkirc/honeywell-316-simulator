import * as T from 'three'
import { cameraGestures } from './camera-gestures'
import { shadeHardware, studio } from './studio'
import { contactShading } from './contact'
import { driveMotion, visiblePart, type DrivePreview } from './drive-model'
import { shadowPlane } from './cabinet'
import type { MicroDrive } from './micro-drive'
import type { MicroModel, MicroState, View } from './micro'

export const cameras: Record<string,string> = {
  crt: 'screen', cable: 'rear', transport: 'media0', cabinet: 'computer',
}

export function pose(camera: T.PerspectiveCamera, view: View) {
  const { x, y, z, yaw, pitch, width, height } = view
  const distance = Math.max(height, width / camera.aspect) / (2 * Math.tan(camera.fov * Math.PI / 360))
  camera.near = Math.max(.025, distance - 15)
  camera.far = distance + 23
  camera.position.set(x + distance * Math.sin(yaw) * Math.cos(pitch), y + distance * Math.sin(pitch),
    z + distance * Math.cos(yaw) * Math.cos(pitch))
  camera.lookAt(x, y, z)
  camera.updateProjectionMatrix()
}

export function microView(canvas: HTMLCanvasElement, model: MicroModel, state: MicroState, drives: MicroDrive[],
  action: (key: string) => void, hover: (action: string, x: number, y: number) => void,
  grab?: (action: string) => ((dx: number, dy: number) => void) | undefined) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' })
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(25)
  const light = studio(renderer, scene, 0)
  const render = contactShading(renderer, scene, camera)
  const { group, views } = model
  model.update(state, 0, true)
  // Include loose controllers near the lens in the opening camera frame.
  // Compute the required width and height once, independently of aspect ratio.
  const frame = views.computer
  pose(camera, frame)
  camera.updateMatrixWorld()
  group.updateMatrixWorld(true)
  const v = new T.Vector3(), transform = new T.Matrix4()
  const span = Math.tan(camera.fov * Math.PI / 360)
  const distance = Math.max(frame.width, frame.height) / (2 * span)
  group.traverseVisible(o => {
    if (!(o instanceof T.Mesh) || !o.material.visible) return
    transform.multiplyMatrices(camera.matrixWorldInverse, o.matrixWorld)
    const positions = o.geometry.attributes.position
    for (let i = 0; i < positions.count; i++) {
      v.fromBufferAttribute(positions, i).applyMatrix4(transform)
      const depth = 2 * span * (distance + v.z)
      frame.width = Math.max(frame.width, Math.abs(v.x) * 2.17 + depth)
      frame.height = Math.max(frame.height, Math.abs(v.y) * 2.17 + depth)
    }
  })
  shadeHardware(group)
  scene.add(group)
  const shadow = shadowPlane()
  const bounds = new T.Box3().setFromObject(group, true)
  const size = bounds.getSize(new T.Vector3())
  bounds.getCenter(shadow.position)
  shadow.position.y = .002
  shadow.scale.set(size.x / 5.4, size.z / 6.4, 1)
  shadow.raycast = () => {}
  shadow.material.opacity = .41
  scene.add(shadow)
  const instant = matchMedia('(prefers-reduced-motion: reduce)').matches
  const drivesInMotion = drives.map(d => driveMotion(d, instant))
  let view = 'computer', raf = 0, previous = 0, narrow = false
  const framing = (name: string) => narrow && views[name].narrow || views[name]
  const current = { ...views.computer }
  let goal = { ...current }
  let mirror: CanvasRenderingContext2D | null = null
  function paint(now: number) {
    raf = 0
    if (!canvas.clientWidth) return
    const dt = Math.min(.05, (now - previous) / 1000)
    previous = now
    let moving = false
    for (const key of ['x','y','z','width','height','yaw','pitch'] as const) {
      const delta = goal[key] - current[key]
      if (instant || Math.abs(delta) < .0003) current[key] = goal[key]
      else {
        current[key] += delta * .22
        moving = true
      }
    }
    drivesInMotion.forEach((motion, i) => {
      motion.sample()
      const d = motion.advance(dt)
      const m = state.media[i]
      m.mounted = d.mounted
      m.active = d.active
      m.writing = d.writing
      m.position = d.fraction
      moving ||= d.active
    })
    if (model.update(state, dt, instant)) moving = true
    pose(camera, current)
    light(view, framing(view), Math.max(1.55, framing(view).width * .76), true)
    render()
    if (mirror) {
      const target = mirror.canvas, focus = framing(view)
      if (target.clientWidth && target.clientHeight) {
        const w = Math.round(target.clientWidth * Math.min(devicePixelRatio, 2))
        const h = Math.round(target.clientHeight * Math.min(devicePixelRatio, 2))
        if (target.width !== w || target.height !== h) { target.width = w; target.height = h }
        const scale = Math.min(canvas.width / focus.width, canvas.height / focus.height) *
          Math.max(focus.width / w, focus.height / h)
        mirror.clearRect(0, 0, w, h)
        mirror.drawImage(canvas, (canvas.width - w * scale) / 2, (canvas.height - h * scale) / 2,
          w * scale, h * scale, 0, 0, w, h)
      }
    }
    if (moving) invalidate()
  }
  function invalidate() { if (!raf) raf = requestAnimationFrame(paint) }
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h) return
    renderer.setPixelRatio(Math.min(Math.max(devicePixelRatio, 1.3), 2))
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    const small = w < 600
    if (small !== narrow) {
      narrow = small
      if (views[view].narrow) look(view)
    }
    invalidate()
  }
  new ResizeObserver(resize).observe(canvas)
  resize()
  function look(name: string, cut = false) {
    const key = cameras[name] ?? name
    view = views[key] ? key : 'computer'
    goal = { ...framing(view) }
    current.yaw = goal.yaw + Math.atan2(Math.sin(current.yaw - goal.yaw), Math.cos(current.yaw - goal.yaw))
    if (cut || Math.abs(current.yaw - goal.yaw) > 1.6) Object.assign(current, goal)
    invalidate()
  }
  function zoom(factor: number) {
    const base = framing(view)
    const scale = T.MathUtils.clamp(goal.height * factor / base.height, .28, 2.4)
    goal.width = base.width * scale
    goal.height = base.height * scale
    invalidate()
  }
  function orbit(dx: number, dy: number) {
    goal.yaw -= dx * .008
    goal.pitch = T.MathUtils.clamp(goal.pitch + dy * .006, -.45, 1.55)
    invalidate()
  }
  const ray = new T.Raycaster()
  function hit(e: PointerEvent) {
    const b = canvas.getBoundingClientRect()
    ray.setFromCamera(new T.Vector2(2 * (e.clientX - b.x) / b.width - 1, 1 - 2 * (e.clientY - b.y) / b.height), camera)
    let node: T.Object3D | null = ray.intersectObject(group).find(visiblePart)?.object ?? null
    while (node) {
      if (node.userData.action) return String(node.userData.action)
      node = node.parent
    }
    return ''
  }
  cameraGestures(canvas, hit, hover, action, zoom, orbit, grab)
  function preview(unit: number, select: () => void): DrivePreview {
    const observer = new ResizeObserver(invalidate)
    const reset = () => look('media' + unit, true)
    return {
      show(target) { mirror = target.getContext('2d'); observer.observe(target); select(); reset() },
      hide() { mirror = null; observer.disconnect(); invalidate() },
      reveal() { canvas.parentElement!.scrollIntoView({ block: 'nearest' }) },
      refresh: invalidate, reset, orbit, zoom,
    }
  }
  return { look, zoom, preview, invalidate, refresh() { model.refresh(); invalidate() } }
}
