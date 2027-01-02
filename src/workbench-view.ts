import * as T from 'three'
import { cord, skirtClamp, type Wiring } from './wiring'
import { shadeHardware, studio } from './studio'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { installMonitor } from './crt-view'
import { makeTeletype } from './teletype'
import { shadowPlane } from './cabinet'
import { cameraGestures } from './camera-gestures'
import { contactShading } from './contact'
import { artwork, cabinetScale, inch } from './model-parts'
import type { PanelState } from './computer'
import type { Session } from './session'
import type { Definition } from './workbench'
import { installDrive, visiblePart } from './drive-model'
import type { RemovableDrive } from './storage'

export interface Cabinet {
  group: T.Group
  update(state: PanelState): void
}

export type Camera = 'cabinet' | 'panel' | 'desk' | 'printer' | 'tape' | 'asrTape' | 'transport' | 'cable' | 'crt'

export interface TapeReader {
  group: T.Group
  set(s: Session, pressed: string | undefined, instant: boolean): boolean
  update(dt: number): boolean
}

// The existing Model 33 is 4.4 units wide (22 inches). The cabinets are
// drawn on a common 1260 point grid, 6.3 model units from left to right.
const floorY = -28 * inch
const tx = 28 * inch, tz = -7 * inch

/** The serial reader adds a bay on the left of the 30-inch square desk. */
function installation(extension: number, [portX, portY, portZ]: [number, number, number], wiring?: Wiring) {
  const desk = new T.Group()
  function block(w: number, h: number, d: number, x: number, y: number, z: number, color: number, metalness = 0) {
    const mesh = new T.Mesh(new RoundedBoxGeometry(w, h, d, 2, .029),
      new T.MeshStandardMaterial({ color, roughness: metalness ? .34 : .57, metalness }))
    mesh.position.set(x, y, z)
    desk.add(mesh)
    return mesh
  }
  // Laminate on plywood with a dark edge strip. Furniture is exhibition
  // staging, kept clear of each computer's cases and front-panel controls.
  block(6 + extension, .255, 6, -extension / 2, -.15, -2.4, 0x78482e)
  block(6.008 + extension, .037, 6.008, -extension / 2, -.242, -2.4, 0x392924)
  const top = block(5.99 + extension, .041, 5.992, -extension / 2, -.0205, -2.4, 0xffffff)
  top.material.map = artwork(1024, 768, 1, c => {
    c.fillStyle = '#cfb697'
    c.fillRect(0, 0, 1024, 768)
    let seed = 1970
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    for (let i = 0; i < 4600; i++) {
      const y = random() * 778, x = random() * 1600 - 580
      c.strokeStyle = i % 2 ? '#ffeac027' : '#815f331b'
      c.lineWidth = .3 + random()
      c.beginPath()
      c.moveTo(x, y)
      c.bezierCurveTo(x + 120, y - 4, x + 250, y + 4, x + 305 + 384 * random(), y)
      c.stroke()
    }
  })
  for (const x of [-2.65 - extension, 2.65]) {
    block(.32, .28, 5.54, x, -.39, -2.4, 0x433f39)
    for (const z of [.06, -4.86]) {
      block(.27, -floorY - .55, .27, x, (floorY - .25) / 2, z, 0x979793, .62)
      block(.33, .45, .33, x, -.648, z, 0x474644, .37)
      block(.286, .186, .286, x, floorY + .168, z, 0x302f30)
      block(.26, .075, .26, x, floorY + .0375, z, 0x171619)
      const pad = shadowPlane()
      pad.scale.set(.106, .079, 1)
      pad.position.set(x, floorY, z)
      pad.material.opacity = .55
      pad.raycast = () => {}
      desk.add(pad)
    }
  }
  block(5.52 + extension, .38, .18, -extension / 2, -.46, .05, 0x46413c)
  block(5.52 + extension, .38, .18, -extension / 2, -.46, -4.85, 0x46413c)
  const cable = (wiring?.makeHarness ?? cord)('terminal', [
    [portX, portY, portZ], [portX, portY, portZ - .39],
    [portX + .28, portY * .73, -5.44], [.9, -.53, -5.97],
    [1.52, -3.7, -5.86], [2.2, floorY + .1, -5.52],
    [3.9, floorY + .09, -4.7], [tx, floorY + .55, -4.28],
    [tx + 1.397, -.46, tz - 2.16], [tx + 1.397, -.32, tz - 1.854],
  ])
  cable.userData.action = wiring ? 'cable' : 'printer'
  if (wiring?.skirt) {
    const clamp = skirtClamp()
    clamp.position.add(new T.Vector3(tx, floorY, tz))
    cable.add(clamp)
  }
  desk.add(cable)
  return { desk, cable }
}

export function workbenchView(
  canvas: HTMLCanvasElement, model: Cabinet, { panelY, widthInches, depthInches, terminalOutlet, monitor, wiring, driveInstallation: spec, reader: unit }: Definition,
  action: (name: string) => void, hover: (name: string, x: number, y: number) => void,
  drive: RemovableDrive | undefined, selectView: (name: Camera) => void, screen?: HTMLCanvasElement,
) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' })
  const camera = new T.PerspectiveCamera(25)
  const scene = new T.Scene()
  const tty = makeTeletype()
  const cabinet = model.group
  const scale = cabinetScale(widthInches)
  const depth = depthInches * inch
  cabinet.scale.setScalar(scale)
  const extension = monitor?.primary ? 3.45 : unit?.extension ?? 0
  const { desk, cable: asrLead } = installation(extension, terminalOutlet ?? [1.1, .57, -depth + .14], wiring)
  const sample = wiring?.makeSample()
  if (sample) {
    scene.add(sample)
    shadeHardware(sample)
  }
  const shadow = shadowPlane()
  shadow.position.set(0, .004, -depth / 2)
  shadow.scale.set(1.19 * scale, depth / 7, 1)
  shadow.material.opacity = .78
  const floor = shadowPlane()
  floor.position.set(-extension / 2, floorY - .01, -2.4)
  floor.scale.set(1.36 + extension / 5, .96, 1)
  floor.material.opacity = .17
  const feet = shadowPlane()
  feet.scale.set(.68, .51, 1)
  feet.material.opacity = .46
  feet.raycast = () => {}
  tty.group.add(feet)
  tty.group.position.set(tx, floorY, tz)
  scene.add(cabinet, tty.group, desk, shadow, floor)

  const lighting = studio(renderer, scene, floorY)
  const render = contactShading(renderer, scene, camera)
  for (const root of [cabinet, tty.group, desk]) shadeHardware(root)
  const instant = matchMedia('(prefers-reduced-motion: reduce)').matches
  let queued = 0, previous = 0
  const deck = spec && drive && installDrive(scene, canvas, { ...spec, makeHarness: wiring?.makeHarness }, drive, invalidate,
    () => { selectView('transport'); Object.assign(current, goal) }, orbit, zoom, instant)
  const stack = deck && spec?.stack || 0
  cabinet.position.y = stack
  let connected = !!monitor?.primary
  const display = monitor && screen && installMonitor(scene, screen, monitor, invalidate)
  const reader = unit?.make()
  if (reader && unit) {
    reader.group.position.add(new T.Vector3(unit.x, unit.y, unit.z))
    shadeHardware(reader.group)
    scene.add(reader.group)
    if (unit.cable) {
      const cable = (wiring?.makeHarness ?? cord)('reader', unit.cable)
      cable.userData.action = wiring ? 'cable' : 'tape'
      shadeHardware(cable)
      const contact = shadowPlane()
      contact.position.set(unit.x, .004, unit.z - 1.2)
      contact.scale.set(.63, .36, 1)
      contact.raycast = () => {}
      desk.add(cable, contact)
    }
  }
  const asrTape = { yaw: -.32, pitch: .96, x: tx - 1.85, y: floorY + 5.89, z: tz + .85, width: 2, height: 3.12 }
  let detail = 0
  const poses = {
    crt: display?.focus ?? asrTape,
    cable: wiring?.views[0].focus ?? asrTape,
    transport: deck?.focus ?? asrTape,
    cabinet: panelY > 4 ? { yaw: -.39, pitch: .28, x: 0, y: 3.2 * scale + stack * .5,
      z: -depth * .4, width: 11.45 * scale, height: 11.15 * scale + stack } :
      { yaw: -.39, pitch: .32, x: 0, y: scale * (panelY - (panelY > 1.5 ? .49 : .23)) + stack * .5,
      z: -depth * .4, width: 10.65 * scale, height: 7.25 * scale + stack },
    panel: { yaw: 0, pitch: .013, x: 0, y: panelY * scale + stack, z: .04 * scale,
      width: 6.75 * scale, height: Math.min(3.72, 2 * panelY + .35) * scale },
    desk: deck && !stack && monitor?.primary ? { yaw: -.16, pitch: .21, x: -1.56, y: -.82, z: -2.25, width: 21.65, height: 12.5 } :
      deck && !stack ? { yaw: -.19, pitch: .25, x: -.06, y: -1.87, z: -1.93, width: 18.4, height: 11.1 } :
      { yaw: -.235, pitch: .29, x: 2.34 - extension / 2, y: -1.8, z: -1.96, width: 12.9 + extension, height: 11.2 },
    printer: { yaw: -.17, pitch: .55, x: tx - .08, y: floorY + 6.37, z: tz + .26, width: 5.35, height: 4.75 },
    asrTape,
    tape: unit ? { ...unit.focus, x: unit.x + unit.focus.x, y: unit.y + unit.focus.y, z: unit.z + unit.focus.z } : asrTape,
  }
  let view: Camera = 'cabinet'
  const current = { ...poses[view] }
  let goal = { ...current }
  function paint(now: number) {
    queued = 0
    if (!canvas.clientWidth) return
    const dt = Math.min(.04, (now - previous) / 1000)
    let moving = tty.update(dt)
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
    const inspecting = view === 'cable'
    const isolated = inspecting && !!wiring?.views[detail].sample
    if (sample) sample.visible = isolated
    const terminal = view === 'printer' || view === 'asrTape' || (view === 'tape' && !reader)
    const stackView = !!stack && view === 'cabinet'
    const deckView = view === 'transport' || (view === 'tape' && !!reader)
    cabinet.visible = view !== 'crt' && !isolated && !terminal && !deckView
    shadow.visible = cabinet.visible && !stack
    desk.visible = floor.visible = view === 'desk' || (inspecting && !isolated)
    const monitorOnDesk = desk.visible && (monitor?.primary || (connected && !inspecting))
    asrLead.visible = !monitorOnDesk || !!monitor?.primary
    tty.group.visible = terminal || (desk.visible && asrLead.visible)
    if (display?.show(!!monitorOnDesk, view === 'crt', dt)) moving = true
    if (reader) {
      reader.group.visible = desk.visible || view === 'tape' || (!stack && view === 'transport')
      if (reader.update(dt)) moving = true
    }
    if (deck?.update(dt, desk.visible || view === 'transport' || (deckView && !stack) || stackView, desk.visible || stackView)) moving = true
    // A six-foot disk cable would hang in mid-air in the desk-free portrait.
    if (deck && stackView) deck.cable.visible = false
    const area = view === 'desk' ? 13 : view === 'panel' ? 3.3 : Math.max(3.6, poses[view].width * .81)
    lighting(inspecting ? 'cable' + detail : view, poses[view], inspecting ? poses.cable.width * .81 : area, desk.visible)
    render()
    deck?.copyFrame(camera)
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
    if (view === 'cable') return ''
    const b = canvas.getBoundingClientRect()
    ray.setFromCamera(new T.Vector2(2 * (e.clientX - b.x) / b.width - 1, 1 - 2 * (e.clientY - b.y) / b.height), camera)
    const targets: T.Object3D[] = [cabinet, tty.group, desk].filter(o => o.visible)
    if (display?.unit.visible) targets.push(display.unit)
    if (display?.cable.visible) targets.push(display.cable)
    if (reader?.group.visible) targets.push(reader.group)
    if (deck?.group.visible) targets.push(deck.group)
    if (deck?.cable.visible) targets.push(deck.cable)
    let obj: T.Object3D | null = ray.intersectObjects(targets).find(visiblePart)?.object ?? null
    if (obj && view !== 'crt' && display?.unit.getObjectById(obj.id)) return 'crt'
    if (obj && view !== 'tape' && reader?.group.getObjectById(obj.id)) return 'tape'
    if (obj && view !== 'transport' && deck?.group.getObjectById(obj.id)) return 'transport'
    if (obj && view === 'desk' && tty.group.getObjectById(obj.id)) return 'printer'
    while (obj) {
      if (obj.userData.action) {
        const name = String(obj.userData.action)
        if (reader && (name === 'tape' || (view === 'printer' && name.startsWith('tape-'))) && tty.group.getObjectById(obj.id))
          return 'asrTape'
        return name
      }
      if (obj === cabinet && view !== 'panel') return 'panel'
      obj = obj.parent
    }
    return ''
  }
  function look(name: Camera, index = 0) {
    const switching = view === 'cable' || name === 'cable' || name === 'crt' || view === 'crt'
    view = name
    detail = index
    if (name === 'cable' && wiring) poses.cable = wiring.views[detail].focus
    goal = { ...poses[view] }
    // Cut to the isolated specimen or to the next port, never through a cabinet.
    if (switching) Object.assign(current, goal)
    current.yaw = Math.atan2(Math.sin(current.yaw - goal.yaw), Math.cos(current.yaw - goal.yaw)) + goal.yaw
    invalidate()
  }
  function zoom(factor: number) {
    const scale = T.MathUtils.clamp(goal.height * factor / poses[view].height, .42, 2)
    goal.height = poses[view].height * scale
    goal.width = poses[view].width * scale
    if (view === 'transport' && drive?.kind === 'dectape')
      goal.x = poses.transport.x - .9 * T.MathUtils.smoothstep(1 - scale, 0, .5)
    invalidate()
  }
  function orbit(dx: number, dy: number) {
    goal.yaw -= dx * .008
    goal.pitch = T.MathUtils.clamp(goal.pitch + dy * .006, view === 'cable' ? -1.53 : -.02, 1.53)
    invalidate()
  }
  cameraGestures(canvas, hit, hover, action, zoom, orbit)
  let previousPanel = '', mode = ''
  function update(s: Session, pressed?: string) {
    if (connected !== s.crt.connected) { connected = s.crt.connected; invalidate() }
    deck?.sync()
    if (reader?.set(s, pressed, instant)) invalidate()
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
    if (view === 'desk' || view === 'printer' || view === 'tape' || view === 'asrTape') {
      if (tty.setPaper(s.paper, instant)) invalidate()
      const asr = !reader || s.recording === 'asr' || s.activity === 'input' || s.activity === 'print'
      if (tty.setTape({ bytes: asr ? s.frames : s.tape.bytes, position: reader ? s.asrPosition : s.cursor,
        mode: asr && s.punching ? 'punch' : 'read', running: asr && (s.busy || !!s.recording) }, instant)) invalidate()
    }
  }
  return { look, zoom, update, display, preview: deck?.preview,
    key: (action: string) => { invalidate(); return tty.key(action) },
    press: (key: string) => { if (!instant) tty.press(key); invalidate() } }
}
