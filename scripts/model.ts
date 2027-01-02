import * as THREE from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { applyFinishes, compactFinishes } from '../src/finishes'
import { cabinetScale } from '../src/model-parts'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { makeCabinet, panelCenter, panelScale, panelTilt, counterHeight } from '../src/cabinet'
import { makePanel } from '../src/panel'
import { makeCookbook, type CoverId } from '../src/cookbook'

import { makeTeletype } from '../src/teletype'
import { honeywellWiring, makeConnection, placeTeletype } from '../src/connection'
import { panelDefinition as definition } from '../src/builtins'
import { micros } from '../src/micros'
import { makeADM } from '../src/adm-model'
import { ADM3A } from '../src/adm'
import { raster } from '../src/phosphor'
import { makeDECtape } from '../machines/pdp8e/drive-model'
import { makeRK05 } from '../machines/pdp-11/drive-model'
import { makeReader } from '../machines/pdp8e/reader-model'
import { makeFloppy } from '../machines/altair-8800/drive-model'
import { makeReader as serialReader } from '../machines/altair-8800/reader-model'
import { makeReel } from '../machines/h316/drive-model'

// Export an explicit tangent frame so other glTF viewers sample the same
// normal maps. A rounded fitting sometimes ends in a zero-area triangle.
function tangentFrame(geo: THREE.BufferGeometry) {
  const g = geo.index ? geo : mergeVertices(geo, 1e-6)
  g.clearGroups()
  g.computeTangents()
  const { normal, tangent } = g.attributes
  const n = new THREE.Vector3(), t = new THREE.Vector3()
  for (let i = 0; i < tangent.count; i++) {
    n.fromBufferAttribute(normal, i)
    if (n.lengthSq() < 1e-12) {
      n.set(0, 0, 1)
      normal.setXYZ(i, n.x, n.y, n.z)
    } else {
      t.fromBufferAttribute(tangent, i)
      if (t.lengthSq() > .99) continue
    }
    t.set(0, 0, 1)
    if (Math.abs(n.z) > .9) t.set(1, 0, 0)
    t.cross(n).normalize()
    tangent.setXYZW(i, t.x, t.y, t.z, 1)
  }
  return g
}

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

type Tabletop = 'pdp8e' | 'pdp-11' | 'altair-8800' | 'imsai-8080'
type MicroId = keyof typeof micros

const devices = {
  rk05: { make: makeRK05, widthInches: 21.5 },
  dectape: { make: makeDECtape, widthInches: 21.5 },
  floppy: { make: makeFloppy, widthInches: 17 },
  reel: { make: makeReel, widthInches: 27 },
}

function prepareSurface(node: THREE.Mesh) {
  // Bake dim legends into the emissive factor for viewers without
  // KHR_materials_emissive_strength. Leave textured surfaces' UVs intact.
  const mat = node.material
  if (mat instanceof THREE.MeshStandardMaterial && mat.emissiveIntensity < 1) {
    mat.emissive.multiplyScalar(mat.emissiveIntensity)
    mat.emissiveIntensity = 1
  }
}

function checkWidth(root: THREE.Group, id: string, inches: number) {
  const bounds = new THREE.Box3().setFromObject(root)
  const width = bounds.max.x - bounds.min.x
  // The nominal cabinet width excludes the Altair's side screw heads.
  if (Math.abs(width - inches * .0254) > .002)
    throw Error(id + ': cabinet width is out of scale (' + width + ' m)')
}

// Check the assembled envelope in metres. Use actual vertices so a rotated
// part's local bounding box cannot artificially enlarge the measurements.
function checkEnvelope(object: THREE.Group, label: string, expected: (number | null)[]) {
  object.updateWorldMatrix(true, true)
  const size = new THREE.Box3().setFromObject(object, true).getSize(new THREE.Vector3()).divideScalar(.0254)
  const sides = size.toArray()
  expected.forEach((value, i) => {
    if (value !== null && !(Math.abs(sides[i] - value) < .08))
      throw Error(label + ' envelope (width, height, depth in inches): ' + sides.map(n => n.toFixed(3)).join(' × '))
  })
}

function tabletop(id: Tabletop) {
  const def = definition(id)!
  const cpu = def.createMachine()
  const hello = cpu.programs.find(program => program.id === 'hello')!
  cpu.load(cpu.assemble(hello.source))
  cpu.action('run')
  for (let i = 0; i < 600000 && cpu.running; i++) cpu.step()
  if (cpu.running) throw Error(id + ': greeting did not reach its final lamp pattern')
  if (!def.makeModel) throw Error(id + ': add a 3D model before exporting a cabinet')
  const model = def.makeModel()
  model.update(cpu.panel())
  model.group.scale.setScalar(cabinetScale(def.widthInches))

  // Each physical bulb is a separate GLB node sharing one lens mesh.
  // This preserves the panel snapshot without EXT_mesh_gpu_instancing,
  // unlit materials or the additive billboards used by the live viewer.
  const banks: THREE.InstancedMesh[] = []
  model.group.traverse(node => {
    if (node instanceof THREE.InstancedMesh) banks.push(node)
    if (!(node instanceof THREE.Mesh)) return
    prepareSurface(node)
    // Bake tiled ventilation holes into the UVs for readers that ignore
    // KHR_texture_transform. No other part shares this static geometry.
    const map = node.material.map
    if (map instanceof THREE.Texture && (map.repeat.x !== 1 || map.repeat.y !== 1)) {
      const uv = node.geometry.getAttribute('uv')
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * map.repeat.x, uv.getY(i) * map.repeat.y)
      map.repeat.set(1, 1)
    }
  })
  let number = 0
  for (const bank of banks) {
    const parent = bank.parent!
    bank.removeFromParent()
    if (!(bank.material instanceof THREE.MeshBasicMaterial) || bank.material.blending === THREE.AdditiveBlending) continue
    const material = new THREE.MeshStandardMaterial({
      color: 0x777777, map: bank.material.map, emissive: 0xe6e6e6, emissiveMap: bank.material.map, roughness: 0.4,
    })
    const matrix = new THREE.Matrix4()
    bank.updateMatrix()
    for (let i = 0; i < bank.count; i++) {
      bank.getMatrixAt(i, matrix)
      const lamp = new THREE.Mesh(bank.geometry, material)
      lamp.name = 'Lamp ' + ++number
      lamp.applyMatrix4(matrix.premultiply(bank.matrix))
      parent.add(lamp)
    }
  }
  if (number !== ({ pdp8e: 28, 'pdp-11': 40, 'altair-8800': 36, 'imsai-8080': 44 })[id]) throw Error(id + ': missing front panel lamps')
  return model.group
}

function isMicro(id: string | null): id is MicroId {
  return id !== null && Object.hasOwn(micros, id)
}

function microcomputer(id: MicroId) {
  const def = micros[id]
  const cpu = def.createMachine()
  const program = cpu.programs[0]
  if (!program) throw Error(id + ': missing screen demonstration')
  cpu.load(cpu.assemble(program.source))
  cpu.running = true
  // Animated demos can run indefinitely. Freeze a frame after initialization.
  for (let i = 0; i < 65_000 && cpu.running; i++) cpu.step()
  const screen = document.createElement('canvas')
  screen.width = cpu.width
  screen.height = cpu.height
  const ctx = screen.getContext('2d')!
  cpu.draw(ctx)
  const pixels = new Uint32Array(ctx.getImageData(0, 0, screen.width, screen.height).data.buffer)
  if (!pixels.some(pixel => pixel !== pixels[0])) throw Error(id + ': blank screen in ' + program.id)

  const model = def.makeModel(screen)
  model.update({
    power: true, running: cpu.running, open: false, paddle: 128, joystick: 0,
    media: Array.from({ length: 2 }, () => ({ mounted: false, active: false, position: 0, writing: false })),
  }, 0, true)
  model.refresh()
  model.group.traverse(node => {
    if (node instanceof THREE.Mesh) prepareSurface(node)
  })
  return model.group
}

const plugs = {
  dl11: definition('pdp-11')!.wiring!.makeSample,
  coupling: honeywellWiring.makeSample,
  mate: definition('pdp8e')!.wiring!.makeSample,
  db25: definition('altair-8800')!.wiring!.makeSample,
}

export async function generate(model: keyof typeof plugs | CoverId | null | 'tty' | 'system' | 'serial' | 'adm-3a' | Tabletop | MicroId | keyof typeof devices) {
  compactFinishes()
  const root = new THREE.Group()
  root.scale.setScalar(0.127) // Five inches per museum unit, expressed in metres.
  if (model === 'coupling' || model === 'mate' || model === 'db25' || model === 'dl11') {
    const sample = plugs[model]()
    root.name = sample.name
    root.add(sample)
  } else if (model === 'adm-3a') {
    const display = new ADM3A()
    const cpu = definition('imsai-8080')!.createMachine()
    cpu.output = byte => display.write(byte)
    cpu.action('run')
    for (let i = 0; i < 600000 && cpu.running; i++) cpu.step()
    if (!display.text.includes('ORBIT COMPLETE')) throw Error('Missing CRT demonstration')
    const monitor = makeADM(raster(display).canvas)
    root.name = monitor.group.name
    root.add(monitor.group)
    checkEnvelope(root, model, [15.6, 13.5, null])
    root.traverse(node => {
      if (node instanceof THREE.Mesh) prepareSurface(node)
    })
  } else if (model === 'serial') {
    const reader = serialReader()
    root.name = reader.group.name
    root.add(reader.group)
    root.traverse(node => {
      if (node instanceof THREE.Mesh) prepareSurface(node)
    })
  } else if (model === 'dectape' || model === 'floppy' || model === 'reel' || model === 'rk05') {
    const spec = devices[model]
    const drive = spec.make()
    // Seat the disk, thread both reels and stop with a third of the tape
    // on the take-up spool. No render loop or running CPU needed.
    drive.update({ mounted: true, protected: false, position: 491, fraction: 1 / 3,
      selected: true, headLoaded: true, active: false, writing: false, motion: 0, instant: true }, 0)
    root.name = drive.group.name
    root.add(drive.group)
    checkWidth(root, model, spec.widthInches)
    if (model === 'reel') checkEnvelope(root, 'Honeywell transport', [27, 60, null])
    if (model === 'floppy') checkEnvelope(root, '88-DCDD', [17, 5.5, null])
    if (model === 'dectape') {
      root.name = 'DEC TU56H and PC04'
      // The reader has its own inch conversion and rack-relative origin.
      root.add(makeReader().group)
    }
    root.traverse(node => {
      if (node instanceof THREE.Mesh) prepareSurface(node)
    })
  } else if (model === 'pdp8e' || model === 'pdp-11' || model === 'altair-8800' || model === 'imsai-8080') {
    const machine = tabletop(model)
    root.name = machine.name
    root.add(machine)
    // The IMSAI's two side screw heads project 1.7 mm each past its 444 mm cover.
    checkWidth(root, model, model === 'imsai-8080' ? 447.4 / 25.4 : definition(model)!.widthInches)
    // The exposed power wiring rises just over an inch above the BA11-F.
    checkEnvelope(root, model, model === 'pdp-11' ? [19, 22.07, 25.3] : model === 'pdp8e' ? [19, 10.5, null] :
      model === 'imsai-8080' ? [447.4 / 25.4, 180 / 25.4, null] : [17, 7, null])
  } else if (isMicro(model)) {
    const machine = microcomputer(model)
    root.name = machine.name || model
    root.add(machine)
  } else if (model !== 'tty') {
    const cover = model === 'system' ? null : model
    root.name = cover ? 'Kitchen Computer' : 'Honeywell 316'
    const cabinet = makeCabinet()
    cabinet.name = 'Enclosure'
    cabinet.children[0].name = 'Pedestal'
    cabinet.children[1].name = 'Counter'
    const panel = makePanel()
    checkPanel(panel.group)
    panel.group.name = 'Control panel'
    panel.group.scale.setScalar(panelScale)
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
    checkEnvelope(root, 'H316 pedestal', [25, 33, 43])
    if (cover) {
      const book = makeCookbook()
      await book.setCover(cover)
      checkSpine(book.group)
      // The opaque, full-colour jacket is the one photographic texture.
      // Keep its native resolution in the GLB while leaving panel legends,
      // the printed spine and all alpha masks in lossless PNG.
      const jacket = book.group.getObjectByName('Printed front cover')
      if (!(jacket instanceof THREE.Mesh) || !jacket.material.map) throw Error('Missing front cover')
      jacket.material.map.userData.mimeType = 'image/jpeg'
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
    if (model === 'tty') checkEnvelope(root, 'Model 33', [22, null, null])
  }
  // Exclude the invisible pick targets and additive screen glows. The keys
  // and individual lamps remain separate nodes for animation in an engine.
  const counts = new Map<string, number>()
  root.updateMatrixWorld(true)
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return
    delete node.userData.castShadow
    if (node.name === 'Eight-track paper tape') {
      const points = node.geometry.getAttribute('position')
      const a = new THREE.Vector3(), b = new THREE.Vector3()
      for (let i = 0; i < points.count; i += 2) {
        a.fromBufferAttribute(points, i).applyMatrix4(node.matrixWorld)
        b.fromBufferAttribute(points, i + 1).applyMatrix4(node.matrixWorld)
        if (!(Math.abs(a.distanceTo(b) - .0254) < .00001)) throw Error(root.name + ': paper tape must be one inch wide')
      }
    }
    if (!node.geometry.boundingSphere) node.geometry.computeBoundingSphere()
    if (!Number.isFinite(node.geometry.boundingSphere.radius))
      throw Error('Invalid geometry in ' + root.name + ' / ' + node.name)
    if (!node.material.visible || node.material.blending === THREE.AdditiveBlending || node.name.startsWith('Glow '))
      node.visible = false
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
  applyFinishes(root, root.scale.x)
  const prepared = new Map<THREE.BufferGeometry, THREE.BufferGeometry>()
  let surfaces = 0
  root.traverseVisible(node => {
    if (!(node instanceof THREE.Mesh) || !node.material.normalMap) return
    if (!node.material.roughnessMap || !node.geometry.attributes.uv) throw Error(root.name + ' has incomplete surface maps')
    if (!prepared.has(node.geometry)) prepared.set(node.geometry, tangentFrame(node.geometry))
    node.geometry = prepared.get(node.geometry)!
    surfaces++
  })
  if (!surfaces) throw Error(root.name + ' is missing its surface textures')
  return new GLTFExporter().parseAsync(root, { binary: true, onlyVisible: true })
}
