import * as T from 'three'
import { micros } from '../src/micros'
import { cameras, pose } from '../src/micro-view'
import { studio, shadeHardware } from '../src/studio'
import { contactShading } from '../src/contact'
import { mediaFor } from '../src/micro-drive'

export function portraits(id: keyof typeof micros, posters: boolean, peripherals: boolean) {
  const def = micros[id]
  const machine = def.createMachine()
  const drives = mediaFor(id, def, machine)
  machine.load(machine.assemble(machine.programs[0].source))
  machine.running = true
  for (let i = 0; i < 65000 && machine.running; i++) machine.step()
  const screen = document.createElement('canvas')
  screen.width = machine.width
  screen.height = machine.height
  machine.draw(screen.getContext('2d')!)
  const model = def.makeModel(screen)
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true })
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(25)
  scene.add(model.group)
  shadeHardware(model.group)
  const light = studio(renderer, scene, 0)
  const render = contactShading(renderer, scene, camera)
  const images: Record<string,string> = {}
  function picture(view: string, path: string, poster = false) {
    const focus = model.views[cameras[view] ?? view]
    if (!focus) throw Error('Missing camera: ' + id + '/' + view)
    model.update({ power: true, running: true, paddle: 128, joystick: 0, open: view === 'inside' || view === 'packed',
      media: drives.map(() => ({ mounted: true, active: false, position: 0, writing: false })) }, 0, true)
    const thumb = document.createElement('canvas')
    const width = thumb.width = poster ? 1180 : 256
    const height = thumb.height = poster ? 764 : 208
    camera.aspect = width / height
    renderer.setSize(width * 2, height * 2)
    pose(camera, focus)
    if (poster) {
      // Center the visible meshes, excluding click proxies and invisible media.
      model.group.updateMatrixWorld(true)
      camera.updateMatrixWorld(true)
      const extent = new T.Box3(), point = new T.Vector3()
      model.group.traverseVisible(o => {
        if (!(o instanceof T.Mesh) || !o.material.visible || o instanceof T.InstancedMesh) return
        const pos = o.geometry.attributes.position
        for (let i = 0; i < pos.count; i++) extent.expandByPoint(point.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld).project(camera))
      })
      const size = extent.getSize(point), scale = Math.max(size.x, size.y) / 1.91
      const center = extent.getCenter(point)
      camera.setViewOffset(width, height, width * (1 + center.x - scale) / 2, height * (1 - center.y - scale) / 2, width * scale, height * scale)
    }
    light(view, focus, Math.max(1.55, focus.width * .76))
    render()
    const g = thumb.getContext('2d')!
    g.imageSmoothingQuality = 'high'
    g.drawImage(renderer.domElement, 0, 0, width, height)
    images[path] = thumb.toDataURL('image/webp', poster ? .96 : .93)
    camera.clearViewOffset()
  }
  if (posters) picture('computer', 'machines/' + id + '/poster.webp', true)
  if (peripherals) for (const { view } of def.equipment)
    picture(view, 'src/peripheral-art/' + id + '-' + view + '.webp')
  renderer.dispose()
  renderer.forceContextLoss()
  return images
}
