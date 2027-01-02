import * as T from 'three'
import { batch, block, disc, finish, place, target } from '../../src/model-parts'
import { base, black, brass, chrome, quarterTurn, insignia, note, part, print, recess, rect,
  rubber, screw, section, steel, text, white, wire, wordmark } from './model-parts'

export const hingeY = 145, hingeZ = -236
const deckTilt = Math.atan2(34, 194)

// Sections are open at the bottom. Each cheek has a folded-in rear return.
// The slight draft at the sides continues all the way up the nameplate.
function foldedCase(g: T.Group) {
  const contour = [[239.4,46], [236.1,61.4], [235.7,62.2], [235,62.6],
    [42,96.42], [41.2,97.2], [24.9,164.9], [24.2,165.9], [22.7,166.55], [-239.3,166.55]]
  function folded(x: number, w: number, path: number[][]) {
    const mesh = section(g, white, x, w, path, .55)
    const p = mesh.geometry.attributes.position
    for (let i = 0; i < p.count; i++) {
      const globalX = p.getX(i) + mesh.position.x
      p.setX(i, p.getX(i) - globalX * (p.getY(i) - 45) * .00035)
    }
    mesh.geometry.computeVertexNormals()
  }
  folded(0, 449.7, [...contour, [-239.3,164.9], [22.8,164.9], [39.6,95.6],
    [234.4,61.2], [237.8,46]])
  for (const side of [-1, 1]) {
    folded(side * 223.6, 2.8, [[238.1,46], [235,61.95], [41,96], [23.4,165.5], [-239.3,165.5], [-239.3,46]])
    folded(side * 217.7, 11.8, [[-239.2,46], [-237.6,46], [-237.6,165.6], [-239.2,165.6]])
  }
  block(g, white, 0, 157, -238, 424, 18.4, 2.3, .8)
  const flange = part(g, 'Hinge flange', 0, 157, -239.3)
  flange.rotation.y = Math.PI
  for (let i = -2; i <= 2; i++) screw(flange, i * 88, 0, 0, 3.9)
}

function badge(hood: T.Group) {
  const panel = part(hood, 'Anodised PET badge', 0, 131.7, 33.7)
  panel.rotation.x = -Math.atan2(16.3, 67.7)
  const mount = part(panel, 'Standoffs and foil')
  block(mount, base, 0, 0, 1.25, 397, 48, 2.45, 1.05)
  block(mount, steel, 0, 0, 2.62, 402, 50.1, 1.47, .72)
  print(mount, 0, 0, 3.53, 401, 49.25, c => {
    const ink = '#172f83', silver = '#e6e4d9'
    rect(c, 0, 0, 401, 49.25, 1.24, ink)
    rect(c, 11, 10.3, 115, 29, 2.5, silver)
    insignia(c, 23, 24.8, 15.7, '#17489b', '#c94334')
    wordmark(c, 35.75, 21.5, 87, ink)
    // Square-ended PET lettering with the counter milled out of the P.
    c.fillStyle = silver
    c.fill(new Path2D('M189 30 V11 H204 Q209 11 209 16 V20 Q209 24 204 24 H194 V30 Z M194 16 V19.5 H202.8 Q204 19.5 204 17.75 Q204 16 202.8 16 Z'), 'evenodd')
    c.fill(new Path2D('M211 30 V11 H231 V15.6 H216.4 V18.1 H230.2 V22.5 H216.4 V25.2 H231 V30 Z M233 11 H253 V16 H245.7 V30 H240.3 V16 H233 Z'))
    text(c, '2001 Series', 221, 36.9, 8.5, 62, silver)
    text(c, 'personal', 342, 19.5, 12.3, 60.5, silver)
    text(c, 'computer', 345, 31.6, 12.3, 66.5, silver)
  }, 4, .21)
  batch(mount)
  target(panel, 'open', 0, 0, 2, 402, 51, 5)
}

export function lid(hood: T.Group) {
  const casework = part(hood, 'Lift-up steel case')
  foldedCase(casework)
  batch(casework)
  target(hood, 'open', 0, 53, 238, 441, 16, 6)
  target(hood, 'open', 0, 164, -102, 421, 6, 249)
  badge(hood)
  const deck = part(hood, 'Sloping console', 0, 80.6, 135.6)
  deck.rotation.x = deckTilt - quarterTurn
  return deck
}

// The original port openings expose the fingers of the main board itself.
function rearPanel(g: T.Group) {
  const skin = new T.Shape([[207,9], [207,141], [-207,141], [-207,9]].map(([x, y]) => new T.Vector2(x, y)))
  for (const [x, w] of [[-171, 52], [-95, 78], [-7, 78]]) {
    skin.holes.push(new T.Path([[x-w/2, 15], [x-w/2, 30], [x+w/2, 30], [x+w/2, 15]]
      .map(([a,b]) => new T.Vector2(a,b))))
    block(g, recess, x, 22.5, -16, w + 4, 19, 1.2)
  }
  const face = new T.ExtrudeGeometry(skin, { depth: 1.5, bevelThickness: .32, bevelSize: .3, bevelSegments: 2 })
  place(g, new T.Mesh(face, base), 0, 0, -1.5)
  for (let i = -2; i <= 2; i++) disc(g, black, i * 88, 135, .51, 3.4, 1.9)
  for (let i = -14; i <= 14; i++)
    disc(g, i % 2 ? black : base, i * 13.7, hingeY, -1, 3.72, 13.35, 14).rotation.y = quarterTurn

  print(g, 90.5, 65.7, .55, 55, 33.5, c => {
    rect(c, 0, 0, 55, 33.5, .57, '#dad8cc')
    const ink = '#242326'
    insignia(c, 7, 3.8, 4, ink)
    wordmark(c, 12, 2.35, 38.5, ink)
    text(c, 'PET  2001–8', 27.5, 10.55, 4.55, 28.5, ink)
    text(c, 'Voltage 115 V     Current 1.1 A', 27.5, 17, 3.14, 50, ink, 'normal')
    text(c, 'Serial No.', 10, 23.55, 3.15, 15.7, ink, 'normal')
    text(c, 'M A D E   I N   U. S. A.', 27.5, 30.2, 2.6, 27, ink)
    for (let j = 1; j <= 4; j++) c.fillRect(0, j * 6.5 + .68, 55, .2)
    c.fillRect(26.5, 13.7, .2, 6.5)
  }, 11, .38)
  note(g, 153, 66, 60, 26, ['WARNING', 'For continued protection', 'against fire, replace only with', 'same fuse type and rating.'])
  // Horizontal rocker at far right as seen from behind, then the fuse and grommet.
  block(g, black, 183, 37, .5, 30, 17.4, 4.7, 2.1)
  block(g, recess, 183, 37, 2.9, 25, 13.5, .8, .4)
  disc(g, steel, 151.5, 37, 1.2, 9.46, 2.2, 12)
  disc(g, black, 151.5, 37, 6.4, 8.65, 11)
  for (let j = 0; j < 22; j++) {
    const a = j * Math.PI / 11
    block(g, black, 151.5 + Math.sin(a) * 8.6, 37 + Math.cos(a) * 8.6, 8.1, 1.45, 1.6, 8).rotation.z = -a
  }
  print(g, 151.5, 37, 12.22, 16, 16, c => {
    rect(c, 0, 0, 16, 16, 8, '#222126')
    rect(c, 3.8, 7.24, 8.4, 1.52, .7, '#070908')
    c.translate(8, 8)
    c.rotate(-1.15)
    for (const ch of 'FUSE') {
      text(c, ch, 0, -5.1, 3, 2.15, '#f0ecdc')
      c.rotate(.76)
    }
  }, 12)
  disc(g, rubber, 122, 37, 1, 7.8, 5)
  disc(g, black, 122, 37, 4.3, 6.45, 3)
  for (let i = 0; i < 4; i++) disc(g, rubber, 122, 37, 6 + i * 2.3, 5.3 - i * .4, 1.5, 16)
}

function mains(g: T.Group) {
  wire(g, rubber, 3.6, [[122,37,11], [122,36,26], [120,19,48], [94,5.8,72], [51,4.1,78],
    [-116,4.1,90], [-153,4.4,75], [-145,4.5,40], [-102,4.45,31],
    [-52,4.7,32], [9,6.5,38], [51,9,39]], 75)
  const plug = part(g, 'Grounded line plug', 50, 9, 39)
  plug.rotation.y = quarterTurn - .05
  disc(plug, rubber, 0, 0, 8, 5.5, 17)
  for (let i = 0; i < 4; i++) disc(plug, black, 0, 0, 3 + i * 3.6, 6 + i * .42, 1.8)
  block(plug, rubber, 0, 4.5, 26, 26, 26, 24, 5)
  for (const side of [-1,1]) {
    block(plug, brass, side * 6.35, 7.1, 46, 1.56, 6.3, 16.9, .5)
    for (let i = 0; i < 4; i++)
      block(plug, rubber, side * 12.84, 3, 20 + 3.8 * i, 1.7, 14, 1.5)
  }
  disc(plug, chrome, 0, -3, 47, 2.27, 18)
}

export function chassis(root: T.Group) {
  const lower = part(root, 'Black steel pan')
  block(lower, base, 0, 9, -11, 414, 2.5, 448, 1.12)
  for (const x of [-184, 184]) for (const z of [-201, 188]) {
    const foot = part(lower, 'Rubber foot', x, 0, z)
    foot.rotation.x = -quarterTurn
    place(lower, new T.Mesh(new T.CylinderGeometry(12.5, 12.5, 8, 24), rubber), x, 4, z)
    disc(foot, base, 0, 0, 6.9, 13.3, 2)
  }
  section(lower, base, 0, 412, [[211,8.7], [229,49], [226.5,49], [208.4,8.7]])
  for (const s of [-1, 1]) {
    const side = [[211,8.5], [229,49], [33,61], [13,139], [-235,140], [-235,8.5]]
    if (s < 0) section(lower, base, -206.7, 2.6, side)
    else {
      const wall = new T.Shape(side.map(([z,y]) => new T.Vector2(-z, y)))
      wall.holes.push(new T.Path([[59,15], [59,31], [179,31], [179,15]].map(([x,y]) => new T.Vector2(x,y))))
      const geo = new T.ExtrudeGeometry(wall, { depth: 1.8, bevelSize: .42, bevelThickness: .4, bevelSegments: 2 })
      place(lower, new T.Mesh(geo.rotateY(quarterTurn), base), 205.8, 0, 0)
    }
    block(lower, black, s * 201, 47.7, 126, 12.8, 2.1, 171)
    for (const z of [55,190]) {
      const washer = part(lower, 'Mounting hole', s * 200, 48.9, z)
      washer.rotation.x = -quarterTurn
      disc(washer, steel, 0, 0, .15, 3.7, .3)
      disc(washer, recess, 0, 0, .4, 2.2, .36)
    }
  }
  const rear = part(lower, 'Rear panel', 0, 0, -237)
  rear.rotation.y = Math.PI
  rearPanel(rear)
  mains(rear)
  batch(lower)
  const rocker = part(root, 'Line switch', -183, 37, -240.5)
  rocker.rotation.y = Math.PI
  const button = part(rocker, 'Power rocker')
  block(button, base, 0, 0, 1.16, 22.8, 12.45, 5.4, 1.08)
  block(button, black, 0, 0, 3.63, 2.5, 11.7, .94, .4)
  target(rocker, 'power', 0, 0, 4, 38, 28, 14)
  return button
}
