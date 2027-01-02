import * as T from 'three'
import { artwork, batch, block, crtRaster, disc, finish, place, target } from '../../src/model-parts'
import { black, bright, cord, fluted, group, label, plastic, screw, shadow, steel, tau } from './model-parts'

// A small late-seventies colour set, after the receiver on p. 2 of the
// 1978 brochure. Its screen and mechanical tuning strip are asymmetric.
export const face = { x: -1.29, y: 10.09, z: -.52 }
const bakelite = plastic(0x292625), trim = finish(0xd3cbbb,.38,.43)
const shell = plastic(0xd8cfb8,.53), back = plastic(0x48433d,.53)
const glassWidth = 10.04, glassHeight = 7.53
const tubeDepth = (x: number, y: number) => -.0138 * (x*x + y*y)

// A slight pillow shape on all four edges and an actual convex faceplate.
// The rubber seal and each step of the mask use the same edge equation.
function facePoint(s: number, t: number, margin = 0, bulge = 1) {
  const x = (glassWidth / 2 + margin) * s * (1 - .058 * t**12)
  const y = (glassHeight / 2 + margin) * t * (1 - .101 * s**12)
  return [x, y, tubeDepth(x,y) * bulge]
}

function mask(g: T.Group, m: T.Material, levels: number[][]) {
  const xyz: number[] = [], indices: number[] = []
  const n = 64, stride = 4 * n
  levels.forEach(([margin, z, curvature], i) => {
    for (let k = 0; k < stride; k++) {
      const side = Math.floor(k / n), q = (k % n) * 2 / n - 1
      const [x,y,d] = facePoint([1,-q,-1,q][side], [q,1,-q,-1][side], margin, curvature)
      xyz.push(x,y,d+z)
      if (i) {
        const a = i*stride+k, b = i*stride+(k+1)%stride
        indices.push(a-stride, a, b, a-stride, b, b-stride)
      }
    }
  })
  const geo = new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(xyz.length / 3 * 2),2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  g.add(new T.Mesh(geo,m))
}

function picture(tv: T.Group, screen: HTMLCanvasElement) {
  const aperture = group(tv,'Convex shadow-mask tube',face.x,0,0)
  aperture.userData.action = 'screen'
  const geo = new T.PlaneGeometry(2,2,64,64)
  const v = geo.attributes.position
  for (let i = 0; i < v.count; i++) {
    const s = v.getX(i), t = v.getY(i)
    const [x, y, z] = facePoint(s,t)
    v.setXYZ(i,x,y,z)
  }
  geo.computeVertexNormals()
  // Keep the full 40 × 24 picture inside the gasket, including the first
  // and last scan lines. Only the surround and reflections follow the rim.
  const border = new T.MeshBasicMaterial({ color:0x0a0a11, toneMapped:false })
  place(aperture,new T.Mesh(geo,border),0,0,-.004)
  const picture = crtRaster(glassWidth * .914, glassHeight * .914, tubeDepth)
  const uv = picture.attributes.uv
  const shades: number[] = []
  for (let i = 0; i < uv.count; i++) {
    const falloff = 1 - .10 * ((2 * uv.getX(i) - 1)**6 + (2 * uv.getY(i) - 1)**6)
    shades.push(falloff, falloff, falloff)
  }
  picture.setAttribute('color', new T.Float32BufferAttribute(shades,3))
  const raster = new T.CanvasTexture(screen)
  raster.colorSpace = T.SRGBColorSpace
  raster.magFilter = T.NearestFilter
  raster.minFilter = T.LinearMipmapLinearFilter
  raster.anisotropy = 4
  raster.name = 'Apple II • live video'
  const image = new T.MeshBasicMaterial({ map:raster, vertexColors:true, toneMapped:false })
  const beam = new T.Mesh(picture,image)
  beam.name = '40 × 24 raster'
  aperture.add(beam)
  const reflected = artwork(896,672,1,c=>{
    const light = c.createLinearGradient(0,0,120,672)
    light.addColorStop(0,'#bfdfff2d')
    light.addColorStop(.16,'#cbdeef0c')
    light.addColorStop(.49,'#8fdaee00')
    light.addColorStop(1,'#8b8f910d')
    c.fillStyle = light
    c.fillRect(0,0,896,672)
    c.globalAlpha = .048
    c.fillStyle = '#d2efff'
    c.beginPath()
    c.moveTo(82,0)
    c.lineTo(318,0)
    c.quadraticCurveTo(128,83,2,235)
    c.lineTo(0,112)
    c.fill()
    c.globalAlpha = .087
    c.beginPath()
    c.ellipse(117,32,85,6,-.14,0,tau)
    c.fill()
  })
  const glaze = new T.MeshBasicMaterial({ transparent:true, depthWrite:false, polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-3, map:reflected })
  place(aperture, new T.Mesh(geo,glaze),0,0,.003)
  const lines = artwork(8,768,1,c=>{
    c.fillStyle = '#121716'
    for (let i = 0; i < 192; i++) c.fillRect(0, i*4, 8, 1)
  })
  const scan = new T.MeshBasicMaterial({ transparent:true,depthWrite:false,opacity:.132,map:lines,polygonOffset:true,polygonOffsetUnits:-2 })
  place(aperture,new T.Mesh(picture,scan),0,0,.001)
  const tint = new T.MeshStandardMaterial({color:0x19221f, roughness:.23, metalness:.16, transparent:true,opacity:.055,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2})
  place(aperture,new T.Mesh(geo,tint),0,0,.002)
  // A stepped rubber gasket seats the mask directly against the glass.
  mask(aperture, shadow,[[-.012,-.025,1],[.008,.036,1],[.092,.061,1],[.12,.044,1]])
  mask(aperture, plastic(0x393735),[[.11,.04,1],[.169,.11,.92],[.407,.247,.14],[.469,.249,0],[.55,.208,0]])
  mask(aperture, bakelite,[[.54,.211,0],[.59,.195,0],[.66,.1,0],[.74,-.22,0],[.76,-.53,0]])
  mask(aperture, trim,[[.526,.207,0],[.553,.224,0],[.578,.214,0]])
  return {
    refresh() { raster.needsUpdate = true },
    power(glow: number) {
      image.color.setScalar(glow)
      border.color.setHex(0x0a0a11).multiplyScalar(glow)
      tint.opacity = .86 - .805 * glow
      scan.opacity = .132 * glow
    }
  }
}

function receiver(g: T.Group) {
  block(g, shadow, 5.755,0,-.313,2.615,8.974,.512,.157)
  block(g, trim, 5.755,0,-.134,2.466,8.841,.239,.095)
  label(g,5.755,0,-.007,2.33,8.692,c=>{
    c.fillStyle = '#bebbb2'
    c.fillRect(0,0,233,870)
    c.fillStyle = '#252220'
    c.fillRect(0,0,233,47)
    c.fillStyle = '#ebe6d8'
    c.font = 'bold 20px Arial'
    c.fillText('C O L O R',135,25)
    for (let i = 0; i < 3; i++) {
      c.fillStyle = ['#f85739','#98cf55','#56a9ef'][i]
      c.fillRect(22+i*12,13,10,21)
    }
    for (const [i,t] of ['VHF','UHF'].entries()) {
      c.fillStyle = '#242322'
      c.font = 'bold 12px Arial'
      c.fillText(t,25,66+i*201)
      const y = 153+i*201
      c.beginPath()
      c.moveTo(110,y-99)
      c.lineTo(122,y-99)
      c.lineTo(116,y-90)
      c.fill()
      c.beginPath()
      c.arc(116.5,y,89,0,tau)
      c.fill()
      c.fillStyle = '#efece1'
      const scale = i ? ['14','20','25','30','35','40','45','50','55','60','65','70','75','83'] : ['3','4','5','6','7','8','9','10','11','12','13','U','2']
      c.font = 'bold 15px Arial'
      scale.forEach((n,k)=>{
        c.save()
        c.translate(116.5,y)
        c.rotate(tau*k/scale.length)
        c.fillText(n,0,-78)
        c.restore()
      })
    }
    c.fillStyle = '#282522'
    c.font = 'bold 11px Arial'
    c.fillText('VOLUME',51,465)
    c.fillText('COLOR',165,465)
    c.fillText('OFF',14,558)
    c.fillRect(9,575,215,1)
    c.fillRect(9,856,215,1)
  },'brushed',152)
  for (const [j,y] of [2.815,.805].entries()) {
    const dial = group(g,'Station selector',5.755,y,0)
    disc(dial, bright,0,0,.034,.69,.068,56)
    fluted(dial, bakelite,.659,.343,52,.058)
    disc(dial, steel,0,0,.4,.607,.041,48)
    disc(dial, black,0,0,.432,.553,.051,48)
    disc(dial, bakelite,0,0,.454,.496,.028,48)
    const bar = group(dial,'Selector blade')
    bar.rotation.z = j ? -.74 : .08
    block(bar, black,0,0,.529,.214,1.026,.179,.067)
    block(bar, bright,0,0,.615,.108,.921,.021,.01)
  }
  for (const x of [5.10,6.24]) {
    const pot = group(g,'Rotary adjustment',x,-.793,0)
    disc(pot,shadow,0,0,.04,.396,.101)
    fluted(pot, black,.344,.298,32,.062)
    disc(pot, bright,0,0,.361,.309,.027,36)
    disc(pot, steel,0,0,.382,.252,.021,36)
    block(pot,black,0,.213,.394,.029,.173,.007)
  }
  block(g, shadow,5.755,-2.808,.016,2.123,2.631,.05,.024)
  for (let j = 0; j < 24; j++) {
    block(g,trim,5.755,-4.036+j*.107,.041,2.136,.043,.073)
  }
  for (const x of [5.113,5.755,6.397]) block(g, bakelite,x,-2.805,.04,.043,2.59,.042)
}

export function display(root: T.Group, screen: HTMLCanvasElement) {
  const tv = group(root,'Composite colour receiver',0,face.y,face.z)
  const g = group(tv,'Cabinet, escutcheon and receiver')
  // The front casting wraps the circumference. The separate rear cover
  // exposes a shallower shoulder around the protruding tube shield.
  block(g, shell,0,0,-4.150,14.93,10.389,7.087,.469)
  block(g, shadow,0,0,-7.563,14.766,10.186,.527,.254)
  block(g, back,0,0,-8.806,14.695,10.122,2.27,.458)
  block(g, back,-.481,.161,-10.366,11.729,8.376,2.796,.645)
  function fascia(mat:T.Material, width:number, height:number, edge:number, front:number) {
    const p = new T.Shape(), x = width/2 - edge, y = height/2 - edge, r = .357
    p.moveTo(x,y-r).quadraticCurveTo(x,y,x-r,y).lineTo(-x+r,y).quadraticCurveTo(-x,y,-x,y-r)
    p.lineTo(-x,-y+r).quadraticCurveTo(-x,-y,-x+r,-y).lineTo(x-r,-y).quadraticCurveTo(x,-y,x,-y+r)
    p.closePath()
    const hole = new T.Path()
    for (let k=0;k<192;k++) {
      const side = Math.floor(k / 48), q = (k % 48) / 24 - 1
      const [u,v] = facePoint([1,-q,-1,q][side],[q,1,-q,-1][side],.424+edge)
      if (k) hole.lineTo(face.x+u,v)
      else hole.moveTo(face.x+u,v)
    }
    hole.closePath()
    p.holes.push(hole)
    const geo = new T.ExtrudeGeometry(p, {depth:.72+front-edge,bevelSize:edge,bevelThickness:edge,bevelSegments:3})
    place(g,new T.Mesh(geo,mat),0,0,-.72)
  }
  fascia(shell,14.93,10.389,.202,-.151)
  fascia(trim,14.562,10.023,.073,-.082)
  fascia(bakelite,14.342,9.803,.054,-.034)
  receiver(g)
  for (const x of [-5.55,5.55]) for (const z of [-1.872,-7.547]) {
    block(g,cord,x,-5.373,z,1.514,.434,1.33,.142)
  }
  for (const side of [-1,1]) {
    for (let i = 0; i < 20; i++) {
      const z = -6.968 + i * .233
      block(g,shadow,side*7.46,2.294,z,.031,3.759,.111)
      block(g,trim,side*7.476,2.292,z-.065,.016,3.766,.024)
    }
    for (let i = 0; i < 21; i++) {
      const x = side*(.36 + i*.296)
      for (const z of [-5.956,-3.529]) {
        block(g, back,x,5.193,z,.147,.022,1.996)
        block(g, shadow,x,5.205,z,.09,.009,1.934)
      }
    }
  }
  const rear = group(g,'Video input and ventilation',0,0,-11.762)
  rear.rotation.y = Math.PI
  for (const y of [-2.33,2.787]) for (let i=0; i<46; i++) {
    const x = -4.627 + i*.225
    block(rear,shadow,x,y,.005,.105,1.514,.021)
    block(rear,back,x+.058,y,.017,.036,1.54,.043)
  }
  block(rear, black, .55, .203,0,6.355,2.022,.126,.061)
  label(rear,.55,.203,.066,6.194,1.889,c=>{
    c.fillStyle = '#292726'
    c.fillRect(0,0,620,189)
    c.fillStyle = '#dfdfcf'
    c.font = 'bold 28px Arial'
    c.fillText('COLOR   •   VIDEO  RECEIVER',310,36)
    c.fillRect(34,62,551,2)
    c.font = '20px Arial'
    c.fillText('NTSC     525 LINES          120 V AC      60 Hz',310,89)
    c.fillText('HIGH VOLTAGE    —    DO NOT OPEN',310,130)
    c.font = '14px Arial'
    c.fillText('REFER SERVICING TO QUALIFIED SERVICE PERSONNEL',310,161)
  })
  for (const x of [-4.612,5.572]) for (const y of [-3.311,3.654]) {
    disc(rear,shadow,x,y,.02,.223,.05)
    screw(rear,x,y,.05,.115)
  }
  const video = group(rear, '75 Ω VIDEO IN',-4.47,-2.89,.04)
  block(video,black,0,.15,0,1.24,1.4,.157,.064)
  label(video,0,.571,.084,1.05,.279,c=>{
    c.fillStyle = '#232122'
    c.fillRect(0,0,105,28)
    c.font = 'bold 16px Arial'
    c.fillStyle = 'white'
    c.fillText('VIDEO IN',52,14)
  })
  disc(video,steel,0,0,.14,.333,.15,6)
  disc(video,bright,0,0,.349,.244,.327)
  disc(video,cord,0,0,.617,.223,.593)
  for (let i=0;i<5;i++) disc(video,cord,0,0,.446+i*.086,.251,.046)
  disc(video,cord,0,0,.907,.143,.214)
  disc(rear,black,4.87,-3.87,.041,.285,.15)
  for (let i=0;i<5;i++) disc(rear,cord,4.87,-3.87,.105+i*.093,.21-i*.018,.074)
  batch(g)
  const powerLight = finish(0x802411,.34)
  powerLight.emissive.setHex(0xff4e14)
  disc(tv,powerLight,6.69,4.097,.04,.071,.099)
  target(tv,'power',5.10,-.793,.23,.89,.93,.47)
  const tube = picture(tv,screen)
  return { refresh:tube.refresh, power(on:boolean, glow:number) {
    powerLight.emissiveIntensity = on ? 1.7 : 0
    tube.power(glow)
  } }
}
