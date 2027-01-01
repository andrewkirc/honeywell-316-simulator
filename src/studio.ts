import * as T from 'three'
import { applyFinishes } from './finishes'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

// One environment, one shadow map. Switch its coverage when moving from a
// whole installation to a small mechanism so tiny key shadows stay distinct.
export function studio(renderer: T.WebGLRenderer, scene: T.Scene, floorY: number) {
  const room = new RoomEnvironment()
  const generator = new T.PMREMGenerator(renderer)
  scene.environment = generator.fromScene(room, .025).texture
  scene.environmentIntensity = .295
  room.dispose()
  generator.dispose()

  const key = new T.DirectionalLight(0xfffbf6, 1.42)
  const rim = new T.DirectionalLight(0xe1ebff, .85)
  const fill = new T.DirectionalLight(0xfff8ef, .32)
  rim.position.set(2, 3, -5)
  fill.position.set(5, .7, 4)
  scene.add(new T.HemisphereLight(0xfffefa, 0xe5d3c1, .39), key, key.target, rim, fill)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  key.shadow.radius = 2.24
  key.castShadow = true
  key.shadow.intensity = .78
  const size = Math.min(renderer.capabilities.maxTextureSize, matchMedia('(max-width: 800px)').matches ? 1024 : 2048)
  key.shadow.mapSize.set(size, size)

  const floor = new T.Mesh(new T.PlaneGeometry(46, 46),
    new T.ShadowMaterial({ opacity: .071, color: 0x483a2d, depthWrite: false }))
  floor.rotation.x = -Math.PI / 2
  floor.position.y = floorY - .015
  floor.receiveShadow = true
  floor.renderOrder = -1
  scene.add(floor)
  const offset = new T.Vector3(-.49, .93, .68).setLength(22)
  let last = ''
  return (view: string, center: { x: number; y: number; z: number }, span: number, onFloor = false) => {
    if (last === view) return
    last = view
    floor.visible = onFloor
    key.target.position.set(center.x, center.y, center.z)
    key.position.copy(key.target.position).add(offset)
    const camera = key.shadow.camera
    Object.assign(camera, { left: -span, right: span, bottom: -span, top: span, near: 1, far: 42 })
    camera.updateProjectionMatrix()
    key.shadow.normalBias = 2.45 * span / size
    key.shadow.bias = -1.22 * span / (size * 41)
  }
}

export function shadeHardware(root: T.Object3D) {
  applyFinishes(root)
  root.traverse(o => {
    if (o instanceof T.Mesh && o.material.visible && !o.material.transparent) {
      o.receiveShadow = true
      o.castShadow = !o.material.isMeshBasicMaterial && o.userData.castShadow !== false
    }
  })
}
