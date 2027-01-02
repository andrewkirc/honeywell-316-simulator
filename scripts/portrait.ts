import * as T from 'three'
import { panelDefinition as definition } from '../src/builtins'
import { cabinetScale } from '../src/model-parts'
import { shadeHardware, studio } from '../src/studio'
import { contactShading } from '../src/contact'
import { makeCabinet, panelCenter, panelScale, panelTilt } from '../src/cabinet'
import { makePanel } from '../src/panel'

/** Offline gallery portraits share the actual interactive cabinet drawings.
 * Frame the CPU alone so a taller accessory doesn't dwarf it on the card. */
export function portrait(id: string) {
  const scene = new T.Scene()
  const machine = new T.Group()
  scene.add(machine)
  if (id === 'h316') {
    const panel = makePanel()
    panel.group.position.copy(panelCenter)
    panel.group.scale.setScalar(panelScale)
    panel.group.rotation.x = panelTilt
    panel.update({ word: 0o161420, senses: 0, register: 0, mode: 0, running: false, power: true, pressed: '' })
    machine.add(makeCabinet(), panel.group)
  } else {
    const def = definition(id)!
    const cpu = def.createMachine()
    const model = def.makeModel!()
    cpu.load(cpu.assemble(cpu.programs.find(p => p.id === 'hello')!.source))
    cpu.action('run')
    for (let i = 0; i < 600000 && cpu.running; i++) cpu.step()
    model.update(cpu.panel())
    machine.add(model.group)
    machine.scale.setScalar(cabinetScale(def.widthInches))
  }
  shadeHardware(machine)
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true })
  const [w, h] = [1180, 764]
  renderer.setSize(w, h)
  const bounds = new T.Box3().setFromObject(machine, true)
  const center = bounds.getCenter(new T.Vector3())
  const radius = bounds.getSize(new T.Vector3()).length()
  studio(renderer, scene, 0)('portrait', center, radius * .65)
  const camera = new T.PerspectiveCamera(23, w / h, .1, 100)
  const direction = new T.Vector3(id === 'h316' ? -.715 : -.45, id === 'h316' ? .44 : .299, 1).normalize()
  camera.position.copy(center).addScaledVector(direction, radius * 1.9)
  camera.lookAt(center)
  camera.updateMatrixWorld()
  const extent = new T.Box3()
  const vertex = new T.Vector3()
  machine.traverseVisible(node => {
    if (!(node instanceof T.Mesh) || !node.material.visible || node instanceof T.InstancedMesh) return
    const positions = node.geometry.getAttribute('position')
    for (let i = 0; i < positions.count; i++)
      extent.expandByPoint(vertex.fromBufferAttribute(positions, i).applyMatrix4(node.matrixWorld).project(camera))
  })
  const size = extent.getSize(new T.Vector3()), mid = extent.getCenter(new T.Vector3())
  const zoom = 1.91 / Math.max(size.x, size.y)
  camera.setViewOffset(w, h, w * (1 + mid.x - 1 / zoom) / 2, h * (1 - mid.y - 1 / zoom) / 2, w / zoom, h / zoom)
  contactShading(renderer, scene, camera)()
  const result = renderer.domElement.toDataURL('image/webp', .97)
  renderer.dispose()
  renderer.forceContextLoss()
  return result
}
