import * as THREE from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { makeCabinet, panelCenter, panelTilt, counterHeight } from '../src/cabinet'
import { makePanel } from '../src/panel'
import { makeCookbook, type CoverId } from '../src/cookbook'

import { makeTeletype } from '../src/teletype'
import { makeConnection, placeTeletype } from '../src/connection'

function checkPanel(group: THREE.Group) {
  // Probe the dark lamp surround and the light label strip in panel space.
  // A second surface within this thin slab can flicker through at a distance.
  group.updateMatrixWorld(true)
  for (const [x, y] of [[1.7, 0.435], [-0.88, 0.265]]) {
    const ray = new THREE.Raycaster(new THREE.Vector3(x, y, 0.005), new THREE.Vector3(0, 0, -1), 0, 0.01)
    const hits = ray.intersectObject(group)
    if (hits.length !== 1) throw new Error('Expected a single operator panel surface')
    const { object, uv } = hits[0]
    const expected = new THREE.Vector2(x / 4 + 0.5, y / 1.22 + 0.5)
    if (!(object instanceof THREE.Mesh) || !object.material.map || !uv || uv.distanceTo(expected) > 0.0001)
      throw new Error('Panel printing is out of alignment with the controls')
  }
}

function checkSpine(group: THREE.Group) {
  const spine = group.getObjectByName('Foil-stamped spine')
  if (!(spine instanceof THREE.Mesh) || !spine.material.map) throw new Error('Missing cookbook spine artwork')
  // In book coordinates the binding follows the long left edge between the boards.
  spine.updateMatrix()
  spine.geometry.computeBoundingBox()
  const bounds = spine.geometry.boundingBox.clone().applyMatrix4(spine.matrix)
  const edge = new THREE.Box3(new THREE.Vector3(-0.664, 0, -0.801), new THREE.Vector3(-0.544, 0.188, 0.801))
  if (!edge.containsBox(bounds) || bounds.max.z - bounds.min.z < 1.55) {
    throw new Error('Cookbook spine must fit along the left edge of the cover')
  }
}

export async function generate(model: CoverId | null | 'tty' | 'system') {
  const root = new THREE.Group()
  const cover = model === 'tty' || model === 'system' ? null : model
  root.name = cover ? 'Kitchen Computer' : 'Honeywell 316'
  root.scale.setScalar(0.127)
  if (model !== 'tty') {
    const cabinet = makeCabinet()
    cabinet.name = 'Enclosure'
    cabinet.children[0].name = 'Pedestal'
    cabinet.children[1].name = 'Counter'
    const panel = makePanel()
    checkPanel(panel.group)
    panel.group.name = 'Control panel'
    panel.group.rotation.x = panelTilt
    panel.group.position.copy(panelCenter)
    panel.update({
      power: true,
      word: cover ? 1 : 0o161420,
      register: 0,
      mode: 0,
      running: false,
      senses: 0,
      pressed: '',
    })
    root.add(cabinet, panel.group)
    if (cover) {
      const book = makeCookbook()
      await book.setCover(cover)
      checkSpine(book.group)
      book.group.userData.cover = cover
      book.group.position.set(0, counterHeight + 0.001, 2.93)
      root.add(book.group)
    }
  }
  if (model === 'tty' || model === 'system') {
    const { group } = makeTeletype()
    root.name = 'Teletype ASR-33'
    if (model === 'system') {
      placeTeletype(group)
      root.name = 'Honeywell 316 with Teletype ASR-33'
      root.add(makeConnection())
    }
    root.add(group)
  }
  // Exclude the invisible pick targets and additive screen glows. The keys
  // and individual lamps remain separate nodes for animation in an engine.
  const counts = new Map<string, number>()
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return
    if (!node.material.visible || node.name.startsWith('Glow ')) node.visible = false
    if (
      node.userData.action &&
      node.visible &&
      node.userData.action !== 'cookbook' &&
      node.userData.action !== 'paper' &&
      !node.userData.action.startsWith('ttykey:') &&
      node.userData.action !== 'cover'
    ) {
      const key = node.userData.action
      const n = counts.get(key) || 0
      node.name = key + (n ? '_' + n : '')
      counts.set(key, n + 1)
    }
    if (node.material.bumpMap) node.material.bumpMap = null
    if (node.name.startsWith('Lamp ') && node.material.isMeshBasicMaterial) {
      node.material = new THREE.MeshStandardMaterial({
        color: 0xff982a,
        emissive: 0xffa533,
        emissiveMap: node.material.map,
        roughness: 0.32,
      })
    }
  })
  root.updateMatrixWorld(true)
  return new GLTFExporter().parseAsync(root, { binary: true, onlyVisible: true })
}
