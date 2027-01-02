import * as T from 'three'
import type { MicroModel, View } from '../../src/micro'
import { inch } from '../../src/model-parts'
import { computer } from './model-computer'
import { drive } from './model-drive'
import { monitor } from './model-monitor'
import { controller, wiring } from './model-peripherals'
import { part } from './model-parts'

const mm = inch / 25.4
function view(x: number, y: number, z: number, w: number, h: number, yaw: number, pitch: number): View {
  return { x: x * mm, y: y * mm, z: z * mm, width: w * mm, height: h * mm, yaw, pitch }
}

export function makeModel(screen: HTMLCanvasElement): MicroModel {
  const group = new T.Group()
  group.name = 'Commodore 64 • 1984 installation'
  const body = part(group, 'Desktop')
  body.scale.setScalar(mm)
  const keys = computer(body)
  const crt = monitor(body, screen)
  const disk = drive(body)
  const stick = controller(body)
  wiring(body)
  return {
    group,
    views: {
      computer: view(2, 126, -46, 910, 702, .31, .425),
      keyboard: view(-97, 45, 150, 455, 246, 0, .99),
      screen: view(-97, 211.5, -78, 332, 252, 0, .008),
      media0: view(242, 57, -20, 275, 179, .51, .34),
      controller: view(275, 49, 207, 174, 181, .45, 1.01),
      rear: view(42, 154, -399, 792, 631, 2.99, .40),
    },
    refresh: crt.refresh,
    update(state, dt, instant) {
      crt.power(state.power, state.glow ?? Number(state.power))
      const typing = keys(state, dt, instant)
      const transfer = disk(state, dt, instant)
      const moving = stick(state, dt, instant)
      return typing || transfer || moving
    },
  }
}
