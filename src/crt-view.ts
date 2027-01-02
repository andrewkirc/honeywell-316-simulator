import * as T from 'three'
import { admOutlet, makeADM } from './adm-model'
import { shadowPlane } from './cabinet'
import { batch, block, finish } from './model-parts'
import { shadeHardware } from './studio'

export interface MonitorPosition {
  // A primary monitor has a permanent desk bay next to a second serial device.
  primary?: boolean
  lowerCase?: boolean
  lead(end: number[]): T.Group
}

export function installMonitor(
  scene: T.Scene, canvas: HTMLCanvasElement, position: MonitorPosition,
  invalidate: () => void, floor = -5.6,
) {
  const { primary, lead } = position
  const x = primary ? -4.02 : floor === 0 ? 6.13 : 5.6
  const y = floor + 5.6, z = floor === 0 ? 1.98 : .16
  const adm = makeADM(canvas)
  const unit = adm.group
  unit.position.set(x, y, z)
  const table = new T.Group()
  table.position.copy(unit.position)
  // Primary monitors have a wide shared work surface. On other machines
  // exchange the Teletype on its stand for the terminal on a side table.
  if (!primary) {
    const edge = finish(0x70462a), top = finish(0xd4b591)
    const steel = finish(0xa9a8a0, .41, .65), feet = finish(0x2a2826, .69)
    block(table, edge, 0, -.14, -1.9, 4.3, .24, 4.59, .039)
    block(table, top, 0, -.025, -1.9, 4.32, .05, 4.6, .021)
    for (const a of [-1, 1]) {
      block(table, feet, a * 1.86, -.35, -1.9, .24, .26, 4.06, .028)
      for (const b of [-1, 1]) {
        block(table, steel, a * 1.86, -2.95, -1.9 + b * 1.9, .218, 5.19, .218, .025)
        block(table, feet, a * 1.86, -5.525, -1.9 + b * 1.9, .233, .15, .233, .02)
      }
    }
    batch(table)
  }
  const shadow = shadowPlane()
  shadow.position.set(0, .004, -1.9)
  shadow.scale.set(.57, .53, 1)
  shadow.raycast = () => {}
  table.add(shadow)
  const end = admOutlet.map((v, i) => v + [x, y, z][i])
  const cable = lead(end)
  cable.userData.action = 'crt'
  for (const object of [table, unit, cable]) {
    shadeHardware(object)
    scene.add(object)
  }
  return {
    unit, cable,
    focus: { x, y: y + 1.3, z: z - 1.29, yaw: -.15, pitch: .215, width: 4.2, height: 4.06 },
    show(full: boolean, close: boolean, dt: number) {
      table.visible = cable.visible = full
      unit.visible = full || close
      return unit.visible && adm.update(dt)
    },
    refresh(level = 1) { adm.refresh(); adm.glow(level); if (unit.visible) invalidate() },
    key(action: string) { invalidate(); return adm.key(action, position.lowerCase) },
    press(code: number) { adm.press(code); if (unit.visible) invalidate() },
  }
}
