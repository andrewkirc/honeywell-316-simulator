import { cord, type Harness } from './wiring'
import { shadeHardware } from './studio'
import * as T from 'three'
import { shadowPlane } from './cabinet'
import type { RemovableDrive } from './storage'
import { mediaGesture } from './media-sound'

export interface DriveState {
  mounted: boolean
  protected: boolean
  position: number
  fraction: number
  active: boolean
  writing: boolean
  motion: number
  instant: boolean
  selected?: boolean
  headLoaded?: boolean
  mounts?: number
}

export interface DriveModel {
  group: T.Group
  /** Return true while a latch, tape pack or other part is still moving. */
  update(state: DriveState, dt: number): boolean
}

export interface DriveInstallation {
  make(): DriveModel
  name: string
  x: number; y: number; z: number
  width: number; depth: number
  stack?: number
  focus: { x: number; y: number; z: number; yaw: number; pitch: number; width: number; height: number }
  cable: number[][]
  makeHarness?: Harness
}

export const driveLabels = {
  transport: 'Inspect drive', 'drive-open': 'Open drive controls',
  'drive-home': 'Return to the beginning', 'drive-protect': 'Toggle write protection',
}

// Raycaster also visits children of hidden reels and ejected disks. Check
// object visibility up the chain, retaining deliberately invisible hit boxes.
export function visiblePart({ object }: T.Intersection) {
  for (let p: T.Object3D | null = object; p; p = p.parent) if (!p.visible) return false
  return true
}

export function drivePosition(d: RemovableDrive) {
  const n = d.position
  if (!d.mounted) return 'Empty'
  if (d.format) return d.format.unit + ' ' + n
  if (d.kind === 'floppy') return 'Track ' + Math.floor(n / 32) + ' · Sector ' + n % 32
  return (n === d.length ? 'End · ' : d.kind === 'reel' ? 'Record ' : 'Block ') + n
}

export function driveControl(d: RemovableDrive, key: string, pause: () => void) {
  if (!d.mounted || (key !== 'drive-home' && key !== 'drive-protect')) return false
  pause()
  if (key === 'drive-home') d.seek(0)
  else d.protected = !d.protected
  mediaGesture(d, key === 'drive-protect' ? 'switch' : d.kind === 'floppy' || d.kind === 'cartridge' ? 'seek' : 'rewind')
  return true
}

/** Monitor the real controller, including CPU operations which finish in
 * one frame. Animations never advance, rewind or write the medium. */
export function driveMotion(d: RemovableDrive, instant: boolean) {
  const state: DriveState = { mounted: false, protected: false, position: 0, fraction: 0,
    active: false, writing: false, motion: 0, instant }
  let revision = d.revision, transfers = d.transfers, left = 0, direction = 1
  function sample() {
    const cpu = d.transfers !== transfers
    const mounted = state.mounts !== d.mounts
    const write = !mounted && d.revision !== revision && d.mounted && state.mounted
    const moved = d.position !== state.position
    const changed = cpu || write || moved || mounted || state.mounted !== d.mounted ||
      d.protected !== state.protected || state.selected !== d.enabled || state.headLoaded !== d.headLoaded
    if (!changed) return false
    if (!d.mounted) left = 0
    else if (cpu || write || moved || mounted || !state.mounted) {
      direction = (cpu ? d.reverse : d.position < state.position) ? -1 : 1
      left = instant ? 0 : .78
      state.writing = write && !instant
    }
    state.mounted = d.mounted
    state.mounts = d.mounts
    state.position = d.position
    state.protected = d.protected
    state.fraction = d.position / Math.max(1, d.length ?? d.capacity - 1)
    state.selected = d.enabled
    state.headLoaded = d.headLoaded
    revision = d.revision
    transfers = d.transfers
    return true
  }
  function advance(dt: number) {
    left = Math.max(0, left - dt)
    state.active = left > 0
    if (!left) state.writing = false
    state.motion = direction * Math.min(1, left * 4)
    return state
  }
  return { sample, advance }
}

export interface DrivePreview {
  show(target: HTMLCanvasElement): void
  hide(): void
  zoom(factor: number): void
  orbit(dx: number, dy: number): void
  reset(): void
  refresh(): void
  reveal(): void
}

/** The dialog takes a crop of the same live WebGL frame as the exhibit.
 * This avoids duplicating geometry or allocating another context on phones. */
export function installDrive(scene: T.Scene, canvas: HTMLCanvasElement, spec: DriveInstallation,
  drive: RemovableDrive, invalidate: () => void, closeup: () => void,
  orbit: DrivePreview['orbit'], zoom: DrivePreview['zoom'], instant: boolean) {
  const model = spec.make()
  const group = model.group
  group.position.set(spec.x, spec.y, spec.z)
  shadeHardware(group)
  const shadow = shadowPlane()
  shadow.position.set(spec.x, spec.y + .004, spec.z - spec.depth / 2)
  shadow.scale.set(spec.width / 5.1, spec.depth / 7, 1)
  shadow.material.opacity = .65
  const cable = (spec.makeHarness ?? cord)('drive', spec.cable)
  cable.name = spec.name + ' · controller cable'
  cable.userData.action = spec.makeHarness ? 'cable' : 'transport'
  shadeHardware(cable)
  scene.add(group, shadow, cable)
  const focus = { ...spec.focus, x: spec.x + spec.focus.x, y: spec.y + spec.focus.y, z: spec.z + spec.focus.z }
  const motion = driveMotion(drive, instant)
  const status = canvas.parentElement!.querySelector<HTMLElement>('[data-drive-status]')!
  let mirror: CanvasRenderingContext2D | null = null
  const observer = new ResizeObserver(invalidate)
  const preview: DrivePreview = {
    show(target) {
      mirror = target.getContext('2d')
      observer.observe(target)
      closeup()
      sync()
      invalidate()
    },
    hide() { mirror = null; observer.disconnect() },
    reveal() { canvas.parentElement!.scrollIntoView({ block: 'nearest' }) },
    zoom, orbit, reset: closeup, refresh: sync,
  }
  function sync() {
    if (!motion.sample() && status.textContent) return
    status.textContent = drivePosition(drive) + (drive.mounted && drive.protected ? ' · Protected' : '')
    invalidate()
  }
  function update(dt: number, visible: boolean, connected: boolean) {
    group.visible = visible
    shadow.visible = visible && connected
    cable.visible = connected
    const state = motion.advance(dt)
    return model.update(state, dt) || state.active
  }
  function copyFrame(camera: T.PerspectiveCamera) {
    if (!mirror) return
    const target = mirror.canvas
    if (!target.clientWidth || !target.clientHeight) return
    const ratio = Math.min(devicePixelRatio || 1, 2)
    const w = Math.round(target.clientWidth * ratio), h = Math.round(target.clientHeight * ratio)
    if (target.width !== w || target.height !== h) { target.width = w; target.height = h }
    // The Honeywell camera reserves a strip for tools above and below the image.
    const v = camera.view
    const safeH = canvas.height * (v?.enabled ? v.fullHeight / v.height : 1)
    const cy = safeH / 2 - (v?.enabled ? canvas.height * v.offsetY / v.height : 0)
    const unit = Math.min(canvas.width / focus.width, safeH / focus.height)
    const scale = unit * Math.max(focus.width / w, focus.height / h)
    mirror.clearRect(0, 0, w, h)
    mirror.drawImage(canvas, canvas.width / 2 - w * scale / 2, cy - h * scale / 2,
      w * scale, h * scale, 0, 0, w, h)
  }
  sync()
  return { group, cable, shadow, focus, sync, update, preview, copyFrame }
}
