import * as T from 'three'
import { makeReader as pc04 } from '../machines/pdp8e/reader-model'
import { makeReader as roytron } from '../machines/altair-8800/reader-model'
import { makeDECtape } from '../machines/pdp8e/drive-model'
import { makeRK05 } from '../machines/pdp-11/drive-model'
import { makeSample as dl11 } from '../machines/pdp-11/harness'
import { makeFloppy } from '../machines/altair-8800/drive-model'
import { makeReel } from '../machines/h316/drive-model'
import { makeSample as mate } from '../machines/pdp8e/harness'
import { makeSample as db25 } from '../machines/altair-8800/harness'
import { makeSample as coupling } from '../machines/h316/harness'
import { makeSample as serial } from '../machines/imsai-8080/harness'
import { makeADM } from '../src/adm-model'
import { ADM3A } from '../src/adm'
import { raster } from '../src/phosphor'
import { makeTeletype } from '../src/teletype'
import { makeTape } from '../src/tape'
import { shadeHardware, studio } from '../src/studio'
import { contactShading } from '../src/contact'
import type { DriveModel } from '../src/drive-model'

function loaded(drive: DriveModel, inserting = false) {
  drive.update({ mounted: true, protected: false, position: 491, fraction: 1 / 3, selected: true,
    headLoaded: true, active: false, writing: false, motion: 0, instant: !inserting }, .26)
  return drive.group
}

// The TU56H and PC04 share a rack, the paper reader also has a close-up.
function rack() {
  const g = new T.Group()
  g.add(loaded(makeDECtape()), pc04().group)
  return g
}

// Show a short length of leader instead of the strip hanging down to the floor.
function asrReader() {
  const tape = makeTape()
  tape.set({ mode: 'read', bytes: [], position: 0, running: false }, true)
  return tape.group
}

export const devices = {
  'adm-3a': [() => makeADM(raster(new ADM3A()).canvas).group, -.42, .26],
  'imsai-8080-cable': [serial, -.71, .46],
  'asr-33': [() => makeTeletype().group, -.53, .54],
  'h316-tape': [asrReader, -1.45, 1.17],
  'pdp8e-tape': [() => pc04().group, -.49, .25],
  'altair-8800-tape': [() => roytron().group, -.49, .45],
  'h316-transport': [() => loaded(makeReel()), -.38, .17],
  'pdp8e-transport': [rack, -.31, .16],
  'pdp-11-transport': [() => loaded(makeRK05()), -.38, .19],
  'pdp-11-cable': [dl11, -.49, .31],
  'altair-8800-transport': [() => loaded(makeFloppy(), true), -.53, .56],
  'h316-cable': [coupling, -.52, .52],
  'pdp8e-cable': [mate, -.69, .51],
  'altair-8800-cable': [db25, -.71, .46],
} as const

function extent(group: T.Group, camera?: T.PerspectiveCamera) {
  const frame = new T.Box3(), vertex = new T.Vector3()
  group.updateMatrixWorld(true)
  group.traverseVisible(node => {
    if (!(node instanceof T.Mesh) || !node.material.visible) return
    const { index, drawRange } = node.geometry
    const points = node.geometry.getAttribute('position')
    const count = Math.min(drawRange.count, index?.count ?? points.count)
    for (let i = drawRange.start; i < drawRange.start + count; i++) {
      vertex.fromBufferAttribute(points, index ? index.getX(i) : i).applyMatrix4(node.matrixWorld)
      frame.expandByPoint(camera ? vertex.project(camera) : vertex)
    }
  })
  return frame
}

export function render(key: keyof typeof devices) {
  const [make, x, y] = devices[key]
  const group = make()
  shadeHardware(group)
  const scene = new T.Scene()
  scene.add(group)
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true })
  const w = 256, h = 208
  renderer.setSize(w * 3, h * 3)
  const bounds = extent(group)
  const center = bounds.getCenter(new T.Vector3())
  const radius = bounds.getSize(new T.Vector3()).length()
  studio(renderer, scene, 0)(key, center, radius * .65)
  const camera = new T.PerspectiveCamera(23, w / h, .025, 100)
  camera.position.copy(center).addScaledVector(new T.Vector3(x, y, 1).normalize(), radius * 1.95)
  camera.lookAt(center)
  camera.updateMatrixWorld()

  // Fit visible geometry only. Pick targets can extend well beyond a plug or key.
  const frame = extent(group, camera)
  const size = frame.getSize(new T.Vector3()), mid = frame.getCenter(new T.Vector3())
  const scale = Math.max(size.x, size.y) / 1.94
  camera.setViewOffset(w, h, w * (1 + mid.x - scale) / 2, h * (1 - mid.y - scale) / 2, w * scale, h * scale)
  contactShading(renderer, scene, camera)()
  const thumbnail = document.createElement('canvas')
  thumbnail.width = w
  thumbnail.height = h
  const context = thumbnail.getContext('2d')!
  context.imageSmoothingQuality = 'high'
  context.drawImage(renderer.domElement, 0, 0, w, h)
  renderer.dispose()
  renderer.forceContextLoss()
  return thumbnail.toDataURL('image/webp', .93)
}
