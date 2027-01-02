import * as T from 'three'
import { batch, block, disc, finish, target } from '../../src/model-parts'
import { badge, black, bright, cable, cord, footprint, group, label, plastic, sand, screw, section, shadow, steel } from './model-parts'

function supply(g: T.Group, rear: T.Group) {
  const metal = finish(0x91856e, .38, .55)
  block(g, shadow, 5.24, 2.14, 0, 3.21, 3.02, .044, .02)
  block(g, metal, 5.24, 2.14, .023, 3.13, 2.95, .045, .022)
  for (const x of [3.89,6.58]) for (const y of [.88,3.36]) screw(g,x,y,.05,.082)
  label(g, 5.23, 3.11, .049, 2.07, .68, c => {
    c.fillStyle = '#262323'
    c.fillRect(0,0,207,68)
    c.fillStyle = '#f6edcd'
    c.font = 'bold 17px Arial'
    c.fillText('POWER SUPPLY', 103, 16)
    c.font = '13px Arial'
    c.fillText('115 V AC    60 Hz     0.5 A', 103, 37)
    c.font = 'bold 10px Arial'
    c.fillText('APPLE COMPUTER INC.', 103, 55)
  })
  block(g, shadow, 6.06, 1.85, .09, .73, 1.21, .13, .064)
  const sw = group(rear, 'Mains rocker', 6.06, 1.86, .18)
  block(sw, black, 0, 0, 0, .53, .975, .28, .054)
  label(sw, 0, 0, .144, .45, .844, c => {
    c.fillStyle = '#262526'
    c.fillRect(0,0,45,85)
    c.fillStyle = '#eeece3'
    c.font = 'bold 16px Arial'
    c.fillText('ON', 22, 18)
    c.fillText('OFF', 22, 67)
  })
  target(sw, 'power', 0, 0, 0, .8, 1.32, .39)
  const plug = group(g, 'IEC mains lead', 4.67, 1.66)
  block(plug, shadow, 0, 0, .12, 1.52, 1.02, .15, .073)
  block(plug, cord, 0, 0, .65, 1.12, .813, 1.18, .153)
  for (const x of [-.645, .645]) screw(plug, x, 0, .19, .066)
  for (let j = 0; j < 5; j++) {
    block(plug, cord, 0, 0, .36 + j * .145, 1.158, .85, .071, .034)
    disc(plug, cord, 0, 0, 1.24 + j * .119, .292 - j * .024, .091)
  }
  disc(plug, cord, 0, 0, 1.51, .18, .65)
  return sw
}

function rearHardware(parent: T.Group) {
  const rear = group(parent, 'Rear connections', 0, 0, -8.99)
  rear.rotation.y = Math.PI
  const g = group(rear, 'Cable exits and I/O')
  const edge = finish(0x645c49)
  block(g, sand, 0, .85, -.05, 14.705, .87, .12, .05)
  block(g, sand, 5.23, 2.464, -.1, 4.25, 3.29, .22, .065)
  block(g, sand, -6.622, 2.464, -.1, 1.463, 3.29, .22, .065)
  // Five widely spaced open notches in the back casting, under the lid.
  block(g, shadow, -1.43, 2.50, -.26, 9.36, 3.10, .138)
  for (let i = 0; i < 5; i++) {
    const x = 2.225 - 1.8 * i
    if (i < 4) block(g, sand, x - .90, 2.618, -.095, .56, 2.999, .218, .078)
    for (const sign of [-1,1]) block(g, edge, x + sign * .582, 2.655, -.144, .08, 2.82, .142)
    block(g, sand, x, 1.34, -.053, 1.35, .29, .15, .054)
  }
  const sw = supply(g, rear)
  const jacks = group(g, 'Composite video and cassette', -4.69, .89, .034)
  label(jacks, 0, .057, 0, 4.51, .869, c => {
    c.fillStyle = '#cabea4'
    c.fillRect(0,0,451,87)
    c.fillStyle = '#41382c'
    c.font = 'bold 15px Arial'
    c.fillText('VIDEO OUT', 386, 19)
    c.fillText('CASSETTE', 117, 14)
    c.fillText('IN', 61, 31)
    c.fillText('OUT', 172, 31)
    c.fillRect(214,12,1.5,62)
  }, 'brushed')
  for (const x of [-1.64, -.53, 1.61]) {
    disc(jacks, shadow, x,-.071,.023,.222,.057)
    disc(jacks, bright, x,-.071,.067,.183,.078,6)
    disc(jacks, steel, x,-.071,.116,.129,.082)
    disc(jacks, shadow, x,-.071,.16,.079,.018)
  }
  const rca = group(jacks, 'RCA plug', 1.61,-.071,.14)
  disc(rca, steel, 0,0,.195,.19,.438)
  disc(rca, cord, 0,0,.624,.235,.62)
  for (let i = 0; i < 6; i++) disc(rca, cord, 0,0,.37 + .093*i,.254,.05)
  disc(rca, cord, 0,0,.998,.134,.205)
  disc(rca, bright, 0,0,.922,.213,.046)
  for (const x of [-7.102, 7.102]) screw(g, x,3.28,.014,.085)
  batch(g)
  return sw
}

export function computer(root: T.Group) {
  const body = group(root, 'Apple II • A2S1')
  footprint(body,0,-.81,15.2,15.72,.58)
  const g = group(body, 'Moulded case')
  const base = finish(0x756f67, .45, .37)
  // Apple, 4/77 technical overview. A folded bottom pan continues behind
  // the steep undercut that makes the keyboard appear to float.
  section(g, base, [[.135,1.685],[2.493,.306],[17.47,.306],[17.54,.41],[2.53,.516],[.135,1.8]],0,15.04,.021)
  section(g, sand, [
    [.09,1.895],[.409,2.50],[5.565,3.66],[6.08,3.382],[6.81,3.551],[7.07,3.585],
    [9.28,4.035],[9.807,4.035],[9.808,3.006],[17.107,3.006],[17.107,3.949],
    [17.516,3.949],[17.599,3.81],[17.599,.474],[2.51,.474],[.09,1.824]
  ],0,15.25,.054)

  const shoulder = [[6.848,3.582],[7.10,4.00],[9.275,4.465],[17.46,4.465],[17.92,4.091],
    [17.92,3.877],[17.44,3.739],[9.15,3.75],[7.40,3.502]]
  // The detachable cover straddles the rear bank of expansion slots.
  section(g,sand,shoulder,0,12.06,.035)
  const gap = plastic(0x74695b)
  for (const sign of [-1, 1]) {
    section(g,gap,shoulder.map(([d,y])=>[d,y+.007]),sign*6.051,.063,.01)
    section(g,sand,shoulder,sign*6.459,.776,.035)
    section(g,sand,[[6.91,3.6],[7.14,3.963],[9.29,4.42],[9.881,4.42],[9.881,3.025],[8.75,3.02],[7.29,3.561]],
      sign*7.211,.828,.08)
    section(g,sand,[[17.059,3.03],[17.059,4.42],[17.44,4.42],[17.852,4.057],[17.852,.506],[17.1,.506]],
      sign*7.211,.828,.08)
    // Each vent goes right round the corner. The dark inner wall sits
    // behind the fins so the sightline changes as the case is rotated.
    const recess = new T.Shape()
    recess.moveTo(6.78,3.03).lineTo(7.566,3.03).lineTo(7.566,4.215)
    recess.quadraticCurveTo(7.566,4.436,7.343,4.436).lineTo(6.78,4.436).closePath()
    const inner = new T.Mesh(new T.ExtrudeGeometry(recess,{depth:7.089,bevelEnabled:false}),shadow)
    inner.position.z = sign > 0 ? -8.015 : -.926
    if (sign < 0) inner.rotation.y = Math.PI
    g.add(inner)
    for (let j = 0; j < 17; j++) {
      const z = -.954 - .414 * (j + .5)
      const rib = new T.Shape()
      rib.moveTo(6.811,3.018).lineTo(7.606,3.018).lineTo(7.606,4.204)
      rib.quadraticCurveTo(7.606,4.481,7.348,4.481).lineTo(6.811,4.481).closePath()
      const geo = new T.ExtrudeGeometry(rib, {
        depth:.245, bevelSize:.019, bevelThickness:.019, bevelSegments:2, curveSegments:6
      })
      const fin = new T.Mesh(geo,sand)
      fin.position.z = z - .1225
      if (sign < 0) { fin.rotation.y = Math.PI; fin.position.z += .245 }
      g.add(fin)
    }
    for (const z of [4.57,-7.39]) {
      const foot = group(g, 'Rubber bumper',sign * 6.35,.149,z)
      foot.rotation.x = Math.PI / 2
      disc(foot,cord,0,0,0,.355,.298)
      disc(foot,shadow,0,0,.126,.37,.046)
      screw(foot,0,0,.114,.101)
    }
    for (const z of [5.29,2.2,-3.45,-7.764]) {
      screw(g,sign*7.203,.286,z,.084).rotation.x = Math.PI/2
    }
  }
  block(g, sand, 0, 3.405, -4.54, 13.69, .85, 7.58)
  badge(g)
  batch(g)
  return rearHardware(body)
}

// Video follows a separate route from the power pair. Both mains leads
// end in period two-blade plugs at the back of the exhibit.
export function wiring(root: T.Group) {
  const g = group(root,'Composite and mains leads')
  cable(g,cord,.094,[[3.08,.819,-10.216],[3.08,.817,-10.73],[3.83,.406,-11.87],
    [5.66,.184,-12.62],[6.17,.92,-13.94],[5.78,4.02,-14.69],[4.96,6.825,-14.41],[4.47,7.2,-13.71],[4.47,7.2,-13.24]])
  const brass = finish(0xc7a661,.39,.58)
  for (const tv of [false,true]) {
    const x = tv ? 1.255 : -1.035, y = tv ? .281 : .337, z = tv ? -14.33 : -13.031
    if (tv) cable(g,cord,.092,[[-4.87,6.22,-12.24],[-4.87,6.215,-12.986],[-3.65,5.93,-13.78],
      [-2.49,1.37,-14.489],[-2.11,.24,-14.75],[-1.29,.1,-14.97],[.253,.165,-14.42],[x,y,z]])
    else cable(g,cord,.136,[[-4.67,1.66,-10.766],[-4.67,1.66,-11.194],[-5.42,.855,-12.163],
      [-5.323,.165,-13.681],[-4.11,.153,-14.029],[-2.43,.175,-13.325],[x,y,z]])
    const plug = group(g,'AC plug', x,y,z)
    plug.rotation.y = 1.45
    block(plug, cord, 0,0,.60,.965,2*y,1.08,.14)
    for (let j = 0; j < 3; j++) disc(plug, cord,0,0,j*.085,.166+.019*j,.067)
    for (const dx of [-.249,.249]) {
      block(plug, brass,dx,.06,1.435,.057,.23,.635,.014)
      disc(plug,shadow,dx,.06,1.614,.044,.058).rotation.y = Math.PI/2
    }
    if (!tv) disc(plug,steel,0,-.218,1.49,.092,.762)
  }
  batch(g)
}
