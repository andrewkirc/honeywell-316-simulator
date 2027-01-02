import * as T from 'three'
import type { MicroModel, View } from '../../src/micro'
import { part, unit } from './model-parts'
import { chassis, hingeY, hingeZ, lid } from './model-case'
import { monitor } from './model-display'
import { keyboard } from './model-keyboard'
import { recorder } from './model-cassette'
import { interior } from './model-logic'

function view(x: number, y: number, z: number, width: number, height: number, yaw: number, pitch: number): View {
  return { x: x * unit, y: y * unit, z: z * unit, width: width * unit, height: height * unit, yaw, pitch }
}

export function makeModel(screen: HTMLCanvasElement): MicroModel {
  const group = new T.Group()
  group.name = 'Commodore PET 2001-8 • 1977'
  const body = part(group, 'PET 2001 • millimetres')
  body.scale.setScalar(unit)
  const rocker = chassis(body)
  const pivot = part(body, 'Piano hinge', 0, hingeY, hingeZ)
  const hood = part(pivot, 'Monitor and keyboard assembly', 0, -hingeY, -hingeZ)
  const deck = lid(hood)
  const crt = monitor(hood, screen)
  const keys = keyboard(deck)
  const drive = recorder(deck)
  const lift = interior(body, deck)
  lift(0)

  return {
    group, refresh: crt.refresh,
    views: {
      computer: view(-17, 155, 4, 655, 619, .41, .336),
      keyboard: view(85, 86, 136, 273, 134, 0, 1.13),
      screen: view(0, 294, -1, 208, 165, 0, .058),
      media0: view(-129, 93, 136, 170, 185, -.09, 1.13),
      rear: view(0, 182, -195, 568, 510, Math.PI - .19, .151),
      inside: view(0, 108, 0, 602, 537, -.16, .61),
    },
    update(state, dt, instant) {
      const angle = state.open ? -.96 : 0
      pivot.rotation.x = instant ? angle : T.MathUtils.damp(pivot.rotation.x, angle, 6.6, dt)
      if (Math.abs(angle - pivot.rotation.x) < .0002) pivot.rotation.x = angle
      lift(pivot.rotation.x)
      rocker.rotation.y = state.power ? .238 : -.238
      crt.power(state.glow ?? Number(state.power))
      const keyTravel = keys(state, dt, instant)
      const tapeMotion = drive(state, dt, instant)
      return keyTravel || tapeMotion || pivot.rotation.x !== angle
    },
  }
}
