import * as T from 'three'
import { inch } from '../../src/model-parts'
import type { MicroModel, View } from '../../src/micro'
import { computer, wiring } from './model-case'
import { display, face } from './model-display'
import { diskDrive, drive } from './model-drive'
import { keyboard } from './model-keys'
import { paddles } from './model-paddles'
import { ease } from './model-parts'

function view(x:number,y:number,z:number,width:number,height:number,yaw:number,pitch:number):View {
  return {x:x*inch, y:y*inch, z:z*inch, width:width*inch, height:height*inch, yaw, pitch}
}

export function makeModel(screen:HTMLCanvasElement):MicroModel {
  const group = new T.Group()
  group.name = 'Apple II • 1977 / Disk II installation'
  group.scale.setScalar(inch)
  const rocker = computer(group)
  const keys = keyboard(group)
  const crt = display(group,screen)
  const media = diskDrive(group)
  const controls = paddles(group)
  wiring(group)
  return {
    group,
    views: {
      computer:view(-1.26,5.53,.08,34.65,25.32,.334,.4),
      // A phone frames the key field and POWER lamp without the case sides.
      keyboard:{...view(0,3.539,5.44,15.7,7.12,0,1.047), narrow:view(0,3.5,6,11.3,5.5,0,1.047)},
      screen:view(face.x,face.y,face.z,10.94,8.24,0,0),
      media0:view(drive.x+.361,1.577,4.454,9.68,9.967,drive.yaw-.218,.469),
      controller:view(11.32,.765,4.867,7.94,7.72,-.092,1.037),
      rear:view(-.65,3.539,-10.26,30.64,12.465,Math.PI-.075,.366),
    },
    refresh:crt.refresh,
    update(state,dt,instant) {
      crt.power(state.power, state.glow ?? Number(state.power))
      const goal = state.power ? -.231 : .231
      rocker.rotation.x = instant ? goal : ease(rocker.rotation.x,goal,dt*6)
      const typing = keys(state,dt,instant)
      const loading = media(state,dt,instant)
      const turning = controls(state,dt,instant)
      return typing || loading || turning || Math.abs(rocker.rotation.x - goal) > .0001
    }
  }
}
