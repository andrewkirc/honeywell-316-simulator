import type { Mechanics } from './mechanics'
import type { RemovableDrive } from './storage'

type Motion = 'mount' | 'eject' | 'seek' | 'read' | 'write' | 'rewind' | 'switch'
type DriveAudio = Pick<Mechanics, 'effect' | 'unlock'>
const transports = new WeakMap<RemovableDrive, ReturnType<typeof monitor>>()

// Controller counters, unlike a renderer or a directory scan, also work with
// WebGL off. A polling loop or reopening the drive window stays quiet.
function monitor(d: RemovableDrive, mechanics: DriveAudio, unit: number) {
  // On the 88-DCDD, reading the sector port can change position even when
  // the head stays still. On tape, each block is a different physical spot.
  const location = () => d.track ?? d.position
  let transfers = d.transfers, position = location(), revision = d.revision
  let mounted = d.mounted, mounts = d.mounts, loaded = d.headLoaded
  function sample(motion?: Motion) {
    const disk = d.kind === 'floppy' || d.kind === 'cartridge'
    const next = location(), delta = next - position
    if (loaded !== d.headLoaded) {
      loaded = d.headLoaded
      mechanics.effect(loaded ? 'head-load' : 'head-release', 0, unit)
    }
    if (!motion) {
      if (d.mounted !== mounted || mounts !== d.mounts) motion = d.mounted ? 'mount' : 'eject'
      else if (d.mounted && revision !== d.revision) motion = 'write'
      else if (d.mounted && transfers !== d.transfers) motion = d.reverse && !d.position ? 'rewind' : 'read'
      else if (d.mounted && delta) motion = !d.position && !disk ? 'rewind' : 'seek'
    }
    transfers = d.transfers
    revision = d.revision
    mounted = d.mounted
    position = next
    mounts = d.mounts
    if (!motion || (motion === 'seek' && !delta)) return
    // A disk seek already includes spindle noise. Same-track transfers only
    // need the motor, even if the two sectors are far apart.
    if (disk && delta && (motion === 'read' || motion === 'write')) motion = 'seek'
    mechanics.effect(motion, motion === 'seek' ? delta : 0, unit)
  }
  return { sample, unlock: () => mechanics.unlock() }
}

export function driveSound(d: RemovableDrive, mechanics: DriveAudio, unit = 0) {
  const controller = monitor(d, mechanics, unit)
  transports.set(d, controller)
  return controller.sample
}

// Only call after a successful transport operation. The UI also covers disk
// image changes that happen asynchronously while the computer is paused.
export function mediaGesture(d: RemovableDrive, action?: Motion) {
  const controller = transports.get(d)
  controller?.unlock()
  if (action) controller?.sample(action)
}
