import type { Mechanics } from './mechanics'
import type { RemovableDrive } from './storage'

type Motion = 'mount' | 'eject' | 'seek' | 'read' | 'write' | 'rewind' | 'switch'
const transports = new WeakMap<RemovableDrive, ReturnType<typeof monitor>>()

// Controller counters, unlike a renderer or a directory scan, also work with
// WebGL off. A polling loop or reopening the drive window stays quiet.
function monitor(d: RemovableDrive, mechanics: Mechanics, unit: number) {
  let transfers = d.transfers, position = d.position, revision = d.revision
  let mounted = d.mounted, mounts = d.mounts
  function sample(motion?: Motion) {
    const delta = d.position - position
    if (!motion) {
      if (d.mounted !== mounted || mounts !== d.mounts) motion = d.mounted ? 'mount' : 'eject'
      else if (d.mounted && revision !== d.revision) motion = 'write'
      else if (d.mounted && transfers !== d.transfers) motion = d.reverse && !d.position ? 'rewind' : 'read'
      else if (d.mounted && delta) motion = !d.position && d.kind !== 'floppy' ? 'rewind' : 'seek'
    }
    transfers = d.transfers
    revision = d.revision
    mounted = d.mounted
    position = d.position
    mounts = d.mounts
    if (!motion) return
    if (motion === 'read' || motion === 'write') {
      // Successive blocks are often on the same track. Reserve the seek
      // transient for jumps and the sound of the actual transfer for both.
      if (Math.abs(delta) > 1) mechanics.effect('seek', delta)
    }
    mechanics.effect(motion, motion === 'seek' ? delta : unit)
  }
  return { sample, unlock: () => mechanics.unlock() }
}

export function driveSound(d: RemovableDrive, mechanics: Mechanics, unit = 0) {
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
