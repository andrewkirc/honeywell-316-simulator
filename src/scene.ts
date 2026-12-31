import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { makeCabinet, panelCenter, panelTilt, counterHeight, shadowPlane } from './cabinet'
import { makePanel, type PanelState } from './panel'
import { makeCookbook, type CoverId } from './cookbook'
import type { Menu } from '../machines/h316/programs/lessons'
import { makeTeletype } from './teletype'
import type { TapeState } from './tape'
import type { Paper } from './paper'
import { makeConnection, placeTeletype, placement, cableShadow } from './connection'

export type View = 'overview' | 'panel' | 'book' | 'printer' | 'cable' | 'tape'

export function createViewer(
  canvas: HTMLCanvasElement,
  click: (action: string) => void,
  hover: (action: string, x: number, y: number) => void,
  changed: (view: View) => void,
) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' })
  const camera = new T.PerspectiveCamera(26)
  // Both machines and the cable fit within this distance of any orbit
  // target. Move the clipping planes with the camera to retain depth
  // precision on small details even at maximum zoom-out on narrow screens.
  const sceneRadius = 16
  const scene = new T.Scene()
  const cabinet = makeCabinet(),
    panel = makePanel(),
    book = makeCookbook()
  panel.group.rotation.x = panelTilt
  panel.group.position.copy(panelCenter)
  book.group.position.set(0, counterHeight + 0.001, 2.93)
  book.group.visible = false
  const computer = new T.Group()
  computer.add(cabinet, panel.group, book.group, shadowPlane())
  const tty = makeTeletype()
  const standShadow = shadowPlane()
  standShadow.scale.set(0.63, 0.48, 1)
  standShadow.material.opacity = 0.46
  tty.group.add(standShadow)
  const { x: tx, z: tz, yaw: angle } = placement
  placeTeletype(tty.group)
  const cable = makeConnection()
  cable.add(cableShadow(cable))
  scene.add(computer, tty.group, cable)

  const pmrem = new T.PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  const reflections = pmrem.fromScene(room, 0.04)
  scene.environment = reflections.texture
  scene.environmentIntensity = 0.24
  room.dispose()
  pmrem.dispose()
  const light = (x: number, y: number, z: number, c: number, power: number) => {
    const l = new T.DirectionalLight(c, power)
    l.position.set(x, y, z)
    scene.add(l)
    return l
  }
  scene.add(new T.HemisphereLight(0xfff9ed, 0xf0e3d9, 0.49))
  const key = light(-5, 8, 4, 0xfffbf6, 1.28)
  // Keep the small cast shadows on the keyboard and hand-built mechanisms.
  key.target.position.set(tx, 5.8, tz)
  scene.add(key.target)
  key.position.add(key.target.position)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  key.castShadow = true
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -6, near: 1, far: 22 })
  key.shadow.mapSize.set(1024, 1024)
  key.shadow.normalBias = 0.008
  key.shadow.bias = -0.00035
  key.shadow.intensity = 0.66
  tty.group.traverse((obj) => {
    if (obj instanceof T.Mesh && obj.material.visible && !obj.material.transparent) {
      obj.castShadow = obj.receiveShadow = true
    }
  })
  light(4, 5, -5, 0xf1f5ff, 0.59)
  light(1, 1, 6, 0xfff8ee, 0.18)
  const bounce = new T.PointLight(0xfff7e6, 6, 11)
  bounce.position.set(-5.5, 1.15, 5.9)
  scene.add(bounce)
  const highlight = new T.PointLight(0xf1f4ff, 15, 10)
  highlight.position.set(4.2, 9.4, -4)
  scene.add(highlight)

  const presets = {
    overview: { yaw: -0.299, pitch: 0.38, x: 2.55, y: 3.46, z: 0.22, height: 11.57, width: 13.75 },
    panel: { x: 0, yaw: 0, pitch: 0.883, y: panelCenter.y, z: panelCenter.z, height: 2.7, width: 4.7 },
    cable: { x: 4.14, yaw: Math.PI - 0.115, pitch: 0.31, y: 2.71, z: -2.82, height: 9.25, width: 11.3 },
    tape: {
      x: tx - 1.82 * Math.cos(angle) + 0.85 * Math.sin(angle),
      yaw: angle - 0.29,
      pitch: 0.96,
      y: 5.89,
      z: tz + 1.82 * Math.sin(angle) + 0.85 * Math.cos(angle),
      height: 3.12,
      width: 1.75,
    },
    printer: {
      x: tx - 0.085,
      yaw: angle - 0.15,
      pitch: 0.55,
      y: 6.37,
      z: tz + 0.26,
      height: 4.75,
      width: 5.35,
    },
    book: { x: 0, yaw: 0, pitch: 1.37, y: 6.2, z: 2.83, height: 3.85, width: 5.45 },
  }
  let view: View = 'overview'
  let state = { ...presets.overview },
    goal = { ...state }
  let dirty = true,
    pending = 0,
    kitchen = false,
    lastMenu: Menu | undefined
  const instant = matchMedia('(prefers-reduced-motion: reduce)').matches
  let lastFrame = 0
  function draw(time: number) {
    pending = 0
    const dt = Math.min(0.036, (time - lastFrame) / 1000)
    lastFrame = time
    let moving = tty.update(dt)
    for (const key of Object.keys(goal) as (keyof typeof state)[]) {
      const delta = goal[key] - state[key]
      if (Math.abs(delta) > 0.0001 && !instant) {
        state[key] += delta * 0.19
        moving = true
      } else state[key] = goal[key]
    }
    const { yaw, pitch, x, y, z, height, width } = state
    const between = Math.abs(goal.x - x) > 0.1
    const terminal = view === 'printer' || view === 'tape'
    computer.visible = !terminal || between
    tty.group.visible = view === 'overview' || terminal || view === 'cable' || between
    cable.visible = tty.group.visible && computer.visible
    if (dirty || moving) {
      const radius = (0.5 * Math.max(height, width / camera.aspect)) / Math.tan((camera.fov * Math.PI) / 360)
      if (camera.far !== radius + sceneRadius) {
        camera.near = Math.max(0.05, radius - sceneRadius)
        camera.far = radius + sceneRadius
        camera.updateProjectionMatrix()
      }
      const xz = Math.cos(pitch) * radius
      camera.position.set(x + Math.sin(yaw) * xz, y + Math.sin(pitch) * radius, z + Math.cos(yaw) * xz)
      camera.lookAt(x, y, z)
      renderer.render(scene, camera)
      dirty = false
    }
    if (moving) invalidate()
  }
  function invalidate() {
    dirty = true
    if (!pending) pending = requestAnimationFrame(draw)
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return
    // Fit the model between the view controls while rendering right to
    // the stage edges, including at high magnification.
    const mobile = matchMedia('(max-width:800px)').matches
    const short = !mobile && innerHeight <= 750
    const safe = mobile ? 0.79 : short ? 0.83 : 0.86
    const inset = mobile ? 0.095 : short ? 0.06 : 0.04
    camera.setViewOffset(w, h * safe, 0, -h * inset, w, h)
    renderer.setPixelRatio(Math.min(Math.max(devicePixelRatio, 1.55), 2))
    renderer.setSize(w, h, false)
    camera.updateProjectionMatrix()
    invalidate()
  }
  new ResizeObserver(resize).observe(canvas)
  resize()
  function lookAt(name: View) {
    view = name
    goal = { ...presets[name] }
    canvas.parentElement?.classList.toggle('close', name !== 'overview')
    state.yaw = Math.atan2(Math.sin(state.yaw - goal.yaw), Math.cos(state.yaw - goal.yaw)) + goal.yaw
    changed(view)
    invalidate()
  }
  function zoom(factor: number) {
    const scale = T.MathUtils.clamp((goal.height * factor) / presets[view].height, 0.54, 1.85)
    canvas.parentElement?.classList.toggle('close', view !== 'overview' || scale < 0.94)
    goal.height = presets[view].height * scale
    goal.width = presets[view].width * scale
    if (view === 'overview') {
      const closeness = T.MathUtils.clamp((1 - scale) * 2.16, 0, 1)
      goal.x = presets.overview.x * (1 - closeness)
      goal.y = presets.overview.y + 2.65 * closeness
      goal.z = presets.overview.z + 0.45 * closeness
    } else if (view === 'printer') {
      const closeness = T.MathUtils.clamp((1 - scale) * 2.2, 0, 1)
      goal.y = presets.printer.y + 0.6 * closeness
      goal.z = presets.printer.z - 0.4 * closeness
    } else if (view === 'tape') {
      const closeness = T.MathUtils.clamp((1 - scale) * 2.2, 0, 1)
      goal.y = presets.tape.y - 0.2 * closeness
      goal.z = presets.tape.z + 0.43 * closeness
    }
    invalidate()
  }
  const ray = new T.Raycaster()
  function hit(e: PointerEvent) {
    const b = canvas.getBoundingClientRect()
    ray.setFromCamera(
      new T.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2),
      camera,
    )
    const targets: T.Object3D[] = []
    if (computer.visible) {
      targets.push(panel.group, cabinet)
      if (kitchen) targets.push(book.group)
    }
    if (tty.group.visible) targets.push(tty.group)
    if (cable.visible) targets.push(cable)
    const object = ray
      .intersectObjects(targets, true)
      .find((v) => v.object.visible && v.object !== standShadow)?.object
    if (view !== 'printer' && view !== 'tape' && object && tty.group.getObjectById(object.id))
      return 'printer'
    let obj: T.Object3D | null | undefined = object
    while (obj) {
      if (obj.userData.action) {
        const action = String(obj.userData.action)
        return view !== 'tape' && action.startsWith('tape-') ? 'tape' : action
      }
      if (obj === panel.group && view !== 'panel') return 'panel'
      obj = obj.parent
    }
    return ''
  }
  const touches = new Map<number, [number, number]>()
  let dragged = false,
    dist = 0
  function pinchDistance() {
    const [a, b] = Array.from(touches.values())
    return Math.hypot(a[0] - b[0], a[1] - b[1])
  }
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId)
    touches.set(e.pointerId, [e.clientX, e.clientY])
    dragged = touches.size > 1
    if (dragged) dist = pinchDistance()
    hover('', 0, 0)
    canvas.style.cursor = 'grabbing'
  })
  canvas.addEventListener('pointermove', (e) => {
    const touch = touches.get(e.pointerId)
    if (!touch) {
      if (e.pointerType === 'touch') return
      const action = hit(e)
      canvas.style.cursor = action ? 'pointer' : 'grab'
      hover(action, e.clientX, e.clientY)
      return
    }
    const dx = e.clientX - touch[0],
      dy = e.clientY - touch[1]
    if (!dragged && Math.hypot(dx, dy) < 4) return
    touches.set(e.pointerId, [e.clientX, e.clientY])
    dragged = true
    if (touches.size > 1) {
      const next = pinchDistance()
      if (next && dist) zoom(dist / next)
      dist = next
    } else {
      goal.yaw -= dx * 0.008
      goal.pitch = T.MathUtils.clamp(goal.pitch + dy * 0.006, 0.055, 1.53)
      invalidate()
    }
  })
  canvas.addEventListener('pointerup', (e) => {
    if (!dragged && touches.has(e.pointerId)) {
      const action = hit(e)
      if (action === 'panel') lookAt('panel')
      else if (action) click(action)
    }
    touches.delete(e.pointerId)
    canvas.style.cursor = 'grab'
  })
  canvas.addEventListener('pointerleave', () => hover('', 0, 0))
  canvas.addEventListener('pointercancel', (e) => touches.delete(e.pointerId))
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      zoom(Math.exp(T.MathUtils.clamp(e.deltaY * 0.0015, -0.3, 0.3)))
    },
    { passive: false },
  )
  let previous = ''
  function update(panelState: PanelState, isKitchen: boolean, menu?: Menu) {
    const key = JSON.stringify(panelState)
    if (previous !== key) {
      previous = key
      panel.update(panelState)
      invalidate()
    }
    if (kitchen !== isKitchen || menu !== lastMenu) {
      kitchen = isKitchen
      book.group.visible = kitchen
      if (!kitchen && view === 'book') lookAt('overview')
      if (menu !== lastMenu) book.setMenu(menu)
      lastMenu = menu
      invalidate()
    }
  }
  async function setCover(id: CoverId) {
    await book.setCover(id)
    invalidate()
  }
  function paper(p: Paper) {
    if (tty.setPaper(p, instant)) invalidate()
  }
  function tape(state: TapeState) {
    if (tty.setTape(state, instant)) invalidate()
  }
  function press(key: string) {
    if (!instant) tty.press(key)
    invalidate()
  }
  function selector(mode: 'line' | 'local' | 'off') {
    tty.selector(mode)
    invalidate()
  }
  return { lookAt, zoom, update, setCover, paper, tape, press, selector, reset: () => lookAt(view) }
}
