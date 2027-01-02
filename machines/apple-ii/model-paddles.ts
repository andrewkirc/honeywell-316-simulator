import * as T from 'three'
import { artwork, batch, block, disc, place, target } from '../../src/model-parts'
import type { MicroModel } from '../../src/micro'
import { apple, black, bright, cable, cord, ease, fluted, footprint, group, label, plastic, screw, shadow, steel, wordmark, type Point } from './model-parts'

function dialFace() {
  // Radially brushed aluminium reflects long fan-shaped highlights.
  const map = artwork(256,256,1,c=>{
    const rays = c.createConicGradient(.43,128,128)
    const stops = ['#696764','#e4ded5','#adaaa1','#898881','#f1efe8','#b9b7ab','#696764']
    stops.forEach((color,i)=>rays.addColorStop(i/6,color))
    c.fillStyle = rays
    c.fillRect(0,0,256,256)
    for (let i=5; i<128; i+=3) {
      c.strokeStyle = '#544e4518'
      c.beginPath()
      c.arc(128,128,i,0,Math.PI*2)
      c.stroke()
    }
    c.fillStyle = '#25211f'
    c.fillRect(123,4,10,44)
  })
  return new T.MeshStandardMaterial({map,metalness:.47,roughness:.385})
}

export function paddles(root:T.Group):MicroModel['update'] {
  const pair = group(root,'Game paddles')
  const cap = dialFace(), lid = plastic(0x3e3834), button = plastic(0xc33420,.32)
  const controls = [0,1].map(i=>{
    const box = group(pair,'Paddle ' + i, i?12.723:9.733,0,i?3.824:5.682)
    box.rotation.y = i? .184:-.209
    footprint(box,0,0,2.55,4.10,.64)
    const g = group(box,'Hand control')
    g.rotation.x = -Math.PI / 2
    block(g,black,0,0,.428,2.49,3.992,.856,.174)
    block(g,shadow,0,0,.843,2.448,3.954,.071,.032)
    block(g,lid,0,0,.943,2.50,4,.203,.101)
    block(g,black,0,0,1.039,2.261,3.755,.042,.019)
    for (const x of [-.934,.934]) for (const y of [-1.66,1.66]) {
      screw(g,x,y,.036,.079).rotation.y = Math.PI
    }
    // Upper-left push switch with its retaining nut.
    disc(g,shadow,-.829,1.509,1.07,.269,.053)
    disc(g,steel,-.829,1.509,1.117,.236,.091,6)
    disc(g,bright,-.829,1.509,1.192,.194,.094)
    disc(g,shadow,-.829,1.509,1.247,.165,.028)
    block(g,shadow,.308,1.501,1.066,1.488,.438,.039,.017)
    label(g,.308,1.501,1.089,1.443,.388,c=>{
      c.fillStyle = '#1c1919'
      c.fillRect(0,0,145,39)
      apple(c,2,2,34)
      c.fillStyle = '#f6eddb'
      wordmark(c,39,11,22.8)
    })
    disc(g,shadow,0,.063,1.063,.924,.044,64)
    disc(g,steel,0,.063,1.099,.882,.054,64)
    for (let k=-5;k<=5;k++) {
      const a = k * .433
      block(g,steel,.982*Math.sin(a),.063+.982*Math.cos(a),1.062,.021,k%5===0?.129:.07,.013).rotation.z = -a
    }
    const lead = group(g,'Flex protector',0,1.977,.507)
    lead.rotation.x = -Math.PI/2
    disc(lead,black,0,0,.17,.126,.42)
    for (let k=0;k<5;k++) disc(lead,cord,0,0,.059+.079*k,.174-.014*k,.057)
    const cableStart = (length:number): Point => {
      const p = new T.Vector3(0,.507,-2-length).applyEuler(box.rotation).add(box.position)
      return [p.x,p.y,p.z]
    }
    const path: Point[] = i
      ? [[11.928,.115,-.527],[12.96,.103,-2.61],[12.61,.109,-5.51],[11.21,.089,-8.21],[8.825,.158,-10.616],[6.46,1.57,-11.138],[5.133,2.36,-10.029],[5.024,2.445,-8.746]]
      : [[10.927,.104,.44],[10.814,.104,-1.95],[9.287,.115,-3.716],[8.561,.108,-6.305],[8.316,.349,-8.973],[6.65,2.12,-10.057],[5.294,2.828,-9.842],[5.058,2.781,-8.74]]
    cable(pair,cord,.078,[cableStart(.22),cableStart(.69),...path],80)
    batch(g)

    const knob = group(box,'Rotary control',0,1.146,-.063)
    knob.rotation.x = -Math.PI/2
    knob.userData.action = i ? 'paddle2' : 'paddle'
    disc(knob,black,0,0,.055,.834,.134,64)
    fluted(knob,black,.819,.423,56,.084)
    disc(knob,black,0,0,.507,.778,.072,64)
    disc(knob,bright,0,0,.545,.656,.066,64)
    disc(knob,shadow,0,0,.579,.618,.019,64)
    place(knob,new T.Mesh(new T.CircleGeometry(.587,64),cap),0,0,.592)
    batch(knob)
    const fire = group(box,'Fire',-.829,1.274,-1.509)
    fire.userData.action = i ? 'fire2' : 'fire'
    fire.rotation.x = -Math.PI/2
    disc(fire,button,0,0,.075,.134,.184)
    place(fire,new T.Mesh(new T.SphereGeometry(.134,24,10).scale(1,1,.35),button),0,0,.164)
    target(fire,fire.userData.action,0,0,.014,.556,.557,.453)
    return {knob,fire}
  })
  return (state,dt,instant)=>{
    let moving = false
    for (const [i, {knob,fire}] of controls.entries()) {
      const goal = (127.5 - (i ? state.paddle2 ?? 128 : state.paddle)) * .0174
      const down = state.pressed === fire.userData.action || (i ? state.fire2 : state.joystick & 16)
      const depth = down ? 1.126 : 1.274
      knob.rotation.z = instant ? goal : ease(knob.rotation.z,goal,dt*17)
      fire.position.y = instant ? depth : ease(fire.position.y,depth,dt*4)
      moving ||= Math.abs(knob.rotation.z-goal) > .0001 || Math.abs(fire.position.y - depth) > .0001
    }
    return moving
  }
}
