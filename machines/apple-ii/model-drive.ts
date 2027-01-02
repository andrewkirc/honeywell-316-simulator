import * as T from 'three'
import { batch, block, disc, finish, place, target } from '../../src/model-parts'
import type { MicroModel } from '../../src/micro'
import { apple, black, bright, cord, ease, footprint, group, label, plastic, screw, shadow, steel, type Point } from './model-parts'

const paint = plastic(0xdbceb2,.55), plasticFace = plastic(0x322d2b)
export const drive = {x:-11.524, z:-1.025, yaw:.092}

function ribbon(root: T.Group) {
  // Twenty individually insulated conductors laid continuously across the
  // normal to the path. The cable turns on edge as it clears the AC inlet.
  const path:Point[] = [[-11.933,2.434,-5.447],[-12.003,2.434,-6.3],
    [-11.383,2.381,-8.514],[-9.66,2.148,-10.117],[-6.53,1.453,-11.695],
    [-4.358,2.063,-11.92],[-2.512,2.939,-10.985],[-2.224,2.866,-9.967],[-2.224,2.815,-8.687]]
  const spline = new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p)))
  const colors = [0x774432,0xca362b,0xec8632,0xe8c848,0x568e5a,0x4f75b0,0x91659d,0x96948e,0xe5dac6,0x363434]
  const insulation = colors.map(c=>plastic(c,.56))
  const g = group(root,'Disk II • 20-conductor ribbon')
  for (let i=0;i<20;i++) {
    const points = spline.getPoints(50).map((p,j)=>{
      const t = j/50
      const tangent = spline.getTangent(t)
      const normal = new T.Vector3().crossVectors(tangent,new T.Vector3(0,1,0)).normalize()
      normal.applyAxisAngle(tangent,Math.sin(Math.PI*t)*1.15)
      return p.addScaledVector(normal,(i-9.5)*.051)
    })
    const wire = new T.TubeGeometry(new T.CatmullRomCurve3(points),56,.027,6)
    g.add(new T.Mesh(wire,insulation[i%10]))
  }
  batch(g)
}

function chassis(parent:T.Group) {
  const g = group(parent,'Painted steel enclosure')
  block(g,shadow,0,.279,0,5.931,.219,8.485,.068)
  block(g,paint,0,1.496,-.008,6.10,2.544,8.73,.104)
  block(g,paint,0,3.183,1.431,6.1,1.227,5.877,.109)
  block(g,paint,0,3.182,-4.115,6.1,1.229,.508,.105)
  block(g,paint,0,3.194,-2.717,4.846,1.21,2.685,.017)
  for (const side of [-1,1]) {
    block(g,shadow,side*2.692,3.142,-2.688,.635,1.236,2.48,.076)
    for (let j=0;j<9;j++) {
      block(g,paint,side*2.717,3.217,-1.593-j*.279,.666,1.165,.172,.047)
    }
    block(g,shadow,side*3.049,.412,-.015,.012,.027,8.331)
    for (const z of [-3.436,3.556]) {
      const foot = group(g,'Rubber foot',side*2.307,.091,z)
      foot.rotation.x = Math.PI/2
      disc(foot,cord,0,0,0,.296,.182)
      screw(foot,0,0,.053,.085)
    }
  }
  const rear = group(g,'Disk mechanism / rear',0,2.039,-4.346)
  rear.rotation.y = Math.PI
  block(rear,shadow,0,0,.026,5.774,3.071,.062,.029)
  block(rear,paint,0,0,.049,5.689,2.988,.066,.031)
  block(rear,black,0,.394,.111,1.332,.239,.17,.075)
  block(rear,shadow,0,.394,.202,1.171,.124,.054,.021)
  for (const x of [-2.56,2.56]) for (const y of [-1.213,1.246]) screw(rear,x,y,.089,.105)
  label(rear,0,-.652,.088,2.904,.963,c=>{
    c.fillStyle = '#e7dfcf'
    c.fillRect(0,0,291,97)
    c.strokeStyle = '#403b38'
    c.strokeRect(4,4,282,88)
    c.fillStyle = '#403831'
    c.font = 'bold 16px Arial'
    c.fillText('APPLE COMPUTER INC.',145,23)
    c.font = '13px Arial'
    c.fillText('DISK II       MODEL A2M0003',145,48)
    c.fillText('CUPERTINO, CALIFORNIA',145,72)
  },'brushed')
  batch(g)
}

function front(parent:T.Group) {
  const g = group(parent,'Drive bezel',0,0,4.366)
  block(g,shadow,0,2.012,.008,5.846,3.311,.173,.075)
  block(g,plasticFace,0,3.038,.091,5.794,1.167,.2,.079)
  block(g,plasticFace,0,1.199,.091,5.794,1.579,.2,.079)
  for (const sign of [-1,1]) {
    block(g,plasticFace,sign*2.815,2.202,.088,.162,.772,.19,.072)
    block(g,shadow,sign*2.044,2.231,.106,1.536,.43,.028)
    block(g,black,sign*2.054,2.04,.143,1.462,.091,.109,.041)
  }
  block(g,shadow,0,2.286,.197,2.845,1.277,.03,.014)
  block(g,plastic(0x111010),0,2.208,.215,2.817,.182,.014)
  // Original front markings. The activity lamp sits above "disk ][".
  label(g,-2.055,3.149,.196,1.239,.427,c=>{
    c.fillStyle = '#201f1d'
    c.fillRect(0,0,124,43)
    c.font = 'bold 21px Arial'
    c.fillStyle = '#f5ebd6'
    c.fillText('DRIVE 1',62,22)
  })
  label(g,-1.949,.981,.196,1.592,.865,c=>{
    c.fillStyle = '#302b29'
    c.fillRect(0,0,160,87)
    c.fillStyle = '#f9eddb'
    c.font = 'bold 15px Arial'
    c.fillText('IN USE',76,17)
    c.font = 'bold 42px Arial'
    c.fillText('disk',50,60)
    c.font = 'bold 43px Georgia,serif'
    c.fillText('][',112,58)
  },'resin',240)
  block(g,shadow,2.309,1.05,.2,.897,.942,.047,.021)
  label(g,2.309,1.05,.227,.84,.883,c=>{
    c.fillStyle='#292526'
    c.fillRect(0,0,84,89)
    apple(c,2,4,80)
  },'resin',240)
  disc(g,shadow,-2.528,1.252,.216,.159,.105)
  disc(g,bright,-2.528,1.252,.266,.122,.049)
  batch(g)
  target(parent,'play-0',-2.06,3.144,4.569,1.477,.606,.09)
  target(parent,'play-0',-1.941,.976,4.619,1.824,1.116,.182)
  const led = finish(0x961411,.266)
  led.emissive.setHex(0xff300c)
  const light = place(parent,new T.Mesh(new T.SphereGeometry(.106,24,12),led),-2.528,1.252,4.642)
  light.userData.action = 'play-0'
  const hinge = group(parent,'Drive latch',0,2.843,4.589)
  block(hinge,black,0,-.519,.108,2.652,1.012,.286,.082)
  block(hinge,plasticFace,0,-.861,.215,2.663,.372,.368,.083)
  for (let i=0;i<3;i++) block(hinge,black,0,-.751-i*.103,.401,2.493,.043,.047,.02)
  for (const sign of [-1,1]) {
    disc(hinge,steel,sign*1.327,-.024,.026,.093,.191).rotation.y = Math.PI/2
  }
  batch(hinge)
  return {hinge,led}
}

function jacket(parent:T.Group) {
  const paper = finish(0xf1e6ce,.67)
  const envelope = group(parent,'Paper disk sleeve',0,0,7.559)
  envelope.rotation.y = -.061
  block(envelope,paper,0,.017,0,5.53,.034,5.383,.016)
  const cover = label(envelope,0,.038,.087,5.504,5.174,c=>{
    c.fillStyle = '#f7eedc'
    c.fillRect(0,0,551,518)
    const colors=['#67a749','#e9a623','#e2692d','#d43d31','#9d3d82','#1288b4']
    colors.forEach((col,i)=>{
      c.fillStyle=col
      c.fillRect(0,370+12*i,551,12)
    })
    apple(c,190,88,171)
    c.font = 'bold 21px Arial'
    c.fillStyle = '#534338'
    c.fillText('Apple Computer Inc.',275,298)
    c.font = '15px Arial'
    c.fillText('DISK II    •    5¼ INCH FLEXIBLE DISKETTE',275,480)
  },'paper',117)
  cover.rotation.x = -Math.PI/2
  envelope.userData.action = 'media-0'
  const disk = group(parent,'Flexible disk')
  disk.userData.action = 'media-0'
  const housing = new T.Shape()
  housing.moveTo(-2.625,-2.625).lineTo(2.625,-2.625).lineTo(2.625,1.082).lineTo(2.439,1.082)
  housing.lineTo(2.439,1.349).lineTo(2.625,1.349).lineTo(2.625,2.625).lineTo(-2.625,2.625).closePath()
  const slot = new T.Path()
  slot.moveTo(-.161,.866).absarc(0,.866,.161,Math.PI,2*Math.PI,false).lineTo(.161,2.21)
  slot.absarc(0,2.21,.161,0,Math.PI,false).closePath()
  housing.holes.push(slot)
  for (const [x,y,r] of [[0,0,.716],[.784,.204,.099]]) {
    const h = new T.Path()
    h.absarc(x,y,r,0,Math.PI*2)
    housing.holes.push(h)
  }
  const folded = new T.ExtrudeGeometry(housing,{depth:.034,bevelSize:.009,bevelThickness:.008,bevelSegments:2})
  const jacket = plastic(0x272627)
  disk.add(new T.Mesh(folded,jacket))
  const oxide = new T.Mesh(new T.RingGeometry(.549,2.478,72),finish(0x533e35,.32,.332))
  oxide.position.z = .022
  disk.add(oxide)
  const hub = new T.Mesh(new T.RingGeometry(.545,.703,64),finish(0xbdb6a4,.45,.318))
  hub.position.z = .03
  disk.add(hub)
  label(disk,-.678,-1.674,.047,3.304,1.246,c=>{
    c.fillStyle = '#f8f1dc'
    c.fillRect(0,0,331,125)
    apple(c,8,5,28)
    c.fillStyle = '#272626'
    c.font = 'bold 13px Arial'
    c.fillText('APPLE COMPUTER INC.',124,20)
    c.font = 'italic bold 27px Georgia,serif'
    c.fillStyle = '#374967'
    c.fillText('Museum programs',166,65)
    c.fillRect(12,87,305,1)
    c.font = '13px Arial'
    c.fillText('DISK II      /      35 TRACKS',169,106)
  },'paper')
  disk.rotation.x = -Math.PI/2
  return disk
}

export function diskDrive(root:T.Group):MicroModel['update'] {
  const assembly = group(root,'Disk II • A2M0003',drive.x,0,drive.z)
  assembly.rotation.y = drive.yaw
  assembly.userData.action = 'media-0'
  footprint(assembly,0,0,6.211,8.924,.68)
  chassis(assembly)
  ribbon(root)
  const {hinge,led} = front(assembly)
  const disk = jacket(assembly)
  disk.position.set(0,2.219,1.724)
  disk.visible = false
  let phase = 0
  // Open first, translate clear of the slot, then lower onto the sleeve.
  // Reversing partway through uses precisely the same trajectory.
  return (state,dt,instant)=>{
    const media = state.media[0]
    const end = media?.mounted ? 0 : 1
    phase = instant ? end : ease(phase,end,dt * 1.27)
    hinge.userData.action = media?.mounted ? 'eject-0' : 'media-0'
    hinge.rotation.x = -1.21*T.MathUtils.smoothstep(phase,0,.21)
    disk.position.z = 1.724 + 5.835 * T.MathUtils.smoothstep(phase,.20,.85)
    disk.position.y = 2.219 - 2.154 * T.MathUtils.smoothstep(phase,.762,1)
    disk.rotation.z = -.061 * T.MathUtils.smoothstep(phase,.804,1)
    disk.visible = phase > .206
    led.emissiveIntensity = state.power && media?.mounted && media.active ? (media.writing ? 3.0 : 1.94) : .012
    return Math.abs(phase-end) > .00001
  }
}
