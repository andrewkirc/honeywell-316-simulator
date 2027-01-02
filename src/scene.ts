import { cameraGestures } from './camera-gestures'
import { contactShading } from './contact'
import * as T from 'three'
import { shadeHardware, studio } from './studio'
import { makeCabinet, panelCenter, panelScale, panelTilt, counterHeight, shadowPlane } from './cabinet'
import { makePanel, type PanelState } from './panel'
import { makeCookbook, type CoverId } from './cookbook'
import type { Menu } from '../machines/h316/programs/lessons'
import { makeTeletype } from './teletype'
import type { TapeState } from './tape'
import type { Paper } from './paper'
import { installMonitor } from './crt-view'
import { monitorLead, honeywellWiring, makeConnection, placeTeletype, placement, cableShadow } from './connection'
import { installDrive, visiblePart } from './drive-model'
import type { RemovableDrive } from './storage'
import { makeReel } from '../machines/h316/drive-model'

export type View = 'overview' | 'pedestal' | 'panel' | 'book' | 'printer' | 'cable' | 'tape' | 'transport' | 'crt'

export function createViewer(
  canvas: HTMLCanvasElement,
  click: (action: string) => void,
  hover: (action: string, x: number, y: number) => void,
  changed: (view: View) => void,
  drive: RemovableDrive,
  screen = document.createElement('canvas'),
) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' })
  const camera = new T.PerspectiveCamera(26)
  // Both machines and the cable fit within this distance of any orbit
  // target. Move the clipping planes with the camera to retain depth
  // precision on small details even at maximum zoom-out on narrow screens.
  const sceneRadius = 21
  const scene = new T.Scene()
  const cabinet = makeCabinet(),
    panel = makePanel(),
    book = makeCookbook()
  panel.group.scale.setScalar(panelScale)
  panel.group.rotation.x = panelTilt
  panel.group.position.copy(panelCenter)
  book.group.position.set(0, counterHeight + 0.001, 2.93)
  book.group.visible = false
  const computer = new T.Group()
  const pedestalShadow = shadowPlane()
  pedestalShadow.scale.set(.95, .926, 1)
  computer.add(cabinet, panel.group, book.group, pedestalShadow)
  const tty = makeTeletype()
  const standShadow = shadowPlane()
  standShadow.scale.set(0.63, 0.48, 1)
  standShadow.material.opacity = 0.46
  tty.group.add(standShadow)
  const { x: tx, z: tz, yaw: angle } = placement
  placeTeletype(tty.group)
  const cable = makeConnection()
  cable.add(cableShadow(cable))
  const sample = honeywellWiring.makeSample()
  scene.add(computer, tty.group, cable, sample)

  const lighting = studio(renderer, scene, 0)
  const render = contactShading(renderer, scene, camera)
  for (const root of [computer, tty.group, cable, sample]) shadeHardware(root)

  let dirty = true, pending = 0
  const instant = matchMedia('(prefers-reduced-motion: reduce)').matches
  const deck = installDrive(scene, canvas, {
    makeHarness: honeywellWiring.makeHarness,
    name: 'Magnetic tape', make: makeReel, x: -6.65, y: 0, z: .4, width: 5.4, depth: 5.6,
    focus: { x: 0, y: 9.53, z: -.24, yaw: -.13, pitch: .09, width: 6.7, height: 6.57 },
    cable: [[-6.65, 0, .4]],
  }, drive, invalidate, () => { lookAt('transport'); Object.assign(state, goal) }, orbit, zoom, instant)
  let detail = 0
  const display = installMonitor(scene, screen, { lead: monitorLead }, invalidate, 0)
  let connected = false
  const presets = {
    crt: display.focus,
    transport: deck.focus,
    overview: { yaw: -.17, pitch: .245, x: -.35, y: 5.67, z: -.42, height: 16.8, width: 21.15 },
    pedestal: { yaw: -.58, pitch: .34, x: .02, y: 3.12, z: 0, height: 9.88, width: 10.65 },
    panel: { x: 0, yaw: 0, pitch: 0.883, y: panelCenter.y, z: panelCenter.z, height: 2.7 * panelScale, width: 4.7 * panelScale },
    cable: honeywellWiring.views[0].focus,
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
    book: { x: 0, yaw: 0, pitch: 1.37, y: counterHeight + .15, z: 2.83, height: 3.85, width: 5.45 },
  }
  let view: View = 'overview'
  let state = { ...presets.overview },
    goal = { ...state }
  let kitchen = false,
    lastMenu: Menu | undefined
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
    const inspecting = view === 'cable'
    sample.visible = inspecting && !!honeywellWiring.views[detail].sample
    const wide = view === 'overview' || (inspecting && !sample.visible)
    computer.visible = (view !== 'crt' && !terminal && view !== 'transport' && !sample.visible) || between
    const monitorOnDesk = connected && view === 'overview'
    if (display.show(monitorOnDesk, view === 'crt', dt)) moving = true
    tty.group.visible = (wide && !monitorOnDesk) || terminal || between
    cable.visible = tty.group.visible && computer.visible
    if (deck.update(dt, wide || view === 'transport', wide)) moving = true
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
      const solo = view === 'pedestal'
      lighting(inspecting ? 'cable' + detail : view, presets[view], inspecting ? presets.cable.width * .84 : wide ? 15 : solo ? 7 : view === 'transport' ? 5 : terminal ? 4.3 : 3.2, wide || solo)
      render()
      deck.copyFrame(camera)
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
    // On a landscape phone the controls stand beside the model.
    const beside = mobile && innerHeight <= 500
    const safe = beside ? 0.95 : mobile ? 0.79 : short ? 0.83 : 0.86
    const inset = beside ? 0.03 : mobile ? 0.095 : short ? 0.06 : 0.04
    camera.setViewOffset(w, h * safe, 0, -h * inset, w, h)
    renderer.setPixelRatio(Math.min(Math.max(devicePixelRatio, 1.55), 2))
    renderer.setSize(w, h, false)
    camera.updateProjectionMatrix()
    invalidate()
  }
  new ResizeObserver(resize).observe(canvas)
  resize()
  function lookAt(name: View, index = 0) {
    const cut = view === 'cable' || name === 'cable' || name === 'crt' || view === 'crt'
    view = name
    detail = index
    if (name === 'cable') presets.cable = honeywellWiring.views[index].focus
    goal = { ...presets[name] }
    if (cut) Object.assign(state, goal)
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
      goal.y = presets.overview.y + .22 * closeness
      goal.z = presets.overview.z + 0.45 * closeness
    } else if (view === 'pedestal') {
      goal.y = presets.pedestal.y + 2.51 * T.MathUtils.smoothstep(1 - scale, 0, .46)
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
    if (view === 'cable') return ''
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
    if (display.unit.visible) targets.push(display.unit)
    if (display.cable.visible) targets.push(display.cable)
    if (tty.group.visible) targets.push(tty.group)
    if (cable.visible) targets.push(cable)
    if (deck.group.visible) targets.push(deck.group)
    if (deck.cable.visible) targets.push(deck.cable)
    const object = ray
      .intersectObjects(targets, true)
      .find((v) => visiblePart(v) && v.object !== standShadow)?.object
    if (object && view !== 'crt' && display.unit.getObjectById(object.id)) return 'crt'
    if (object && view !== 'transport' && deck.group.getObjectById(object.id)) return 'transport'
    if (view !== 'printer' && view !== 'tape' && object && tty.group.getObjectById(object.id))
      return 'printer'
    let obj: T.Object3D | null | undefined = object
    while (obj) {
      if (obj.userData.action) {
        const action = String(obj.userData.action)
        return view !== 'tape' && action.startsWith('tape-') ? 'tape' : action
      }
      if (obj === panel.group && view !== 'panel') return 'panel'
      if (obj === cabinet && view === 'overview') return 'pedestal'
      obj = obj.parent
    }
    return ''
  }
  function orbit(dx: number, dy: number) {
    goal.yaw -= dx * 0.008
    goal.pitch = T.MathUtils.clamp(goal.pitch + dy * 0.006, view === 'cable' ? -1.53 : view === 'pedestal' ? -.57 : .025, 1.53)
    invalidate()
  }
  cameraGestures(canvas, hit, hover, action => action === 'panel' ? lookAt('panel') : click(action), zoom, orbit)
  let previous = ''
  function update(panelState: PanelState, isKitchen: boolean, menu?: Menu, crt = false) {
    if (crt !== connected) { connected = crt; invalidate() }
    deck.sync()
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
  function key(action: string) {
    invalidate()
    return tty.key(action)
  }
  function selector(mode: 'line' | 'local' | 'off') {
    tty.selector(mode)
    invalidate()
  }
  return { display, lookAt, zoom, update, setCover, paper, tape, press, key, selector, reset: () => lookAt(view, detail), preview: deck.preview }
}
