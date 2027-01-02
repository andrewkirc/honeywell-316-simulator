import * as T from 'three'
import type { MicroModel } from '../../src/micro'
import { artwork, batch, block, finish, place, target } from '../../src/model-parts'
import { printedSurface } from '../../src/finishes'
import { ease, group, label, sand, shadow } from './model-parts'

type Cap = { key: string, legend: string, x: number, z: number, width: number, row: number }

function layout() {
  const caps: Cap[] = []
  const row = (n: number, first = 0) => {
    let offset = first - 6.75
    function add(id: number | string, legend: string, span = 1) {
      const key = typeof id === 'number' ? 'key-' + id : id
      caps.push({ key, legend, width: .75 * span - .046, x: (offset + span / 2) * .75, z: (n - 2) * .75, row:n })
      offset += span
    }
    function letters(chars: string, shift = '') {
      for (const [i, ch] of [...chars].entries()) {
        const symbol = shift[i]?.trim()
        add(ch.charCodeAt(0), ch === 'G' ? 'BELL\nG' : (symbol ? symbol + '\n' : '') + ch)
      }
    }
    return { add, letters }
  }
  const a = row(0, .5)
  a.letters('1234567890:-', '!"#$%&\'() *=')
  a.add('reset', 'RESET')
  const b = row(1)
  b.add(27, 'ESC')
  b.letters('QWERTYUIOP', '         @')
  b.add('repeat', 'REPT')
  b.add(13, 'RETURN', 1.5)
  const c = row(2)
  c.add('ctrl', 'CTRL', 1.5)
  c.letters('ASDFGHJKL;', '         +')
  c.add(28, '←')
  c.add(29, '→')
  const d = row(3)
  d.add('shift', 'SHIFT', 2)
  d.letters('ZXCVBNM,./', '     ^ <>?')
  d.add('shift', 'SHIFT', 1.5)
  row(4, 2.5).add(32, '', 8)
  return caps
}

function legends(caps: Cap[]) {
  const map = artwork(1280, 1280, 1, c => {
    c.fillStyle = '#57514c'
    c.fillRect(0, 0, 1280, 1280)
    for (const [i, cap] of caps.entries()) {
      c.save()
      c.translate(i % 8 * 160 + 80, Math.floor(i / 8) * 160 + 80)
      c.scale(.704 / cap.width, 1)
      c.fillStyle = '#fff9e6'
      const lines = cap.legend.split('\n')
      for (const [j, line] of lines.entries()) {
        const arrow = line === '←' || line === '→'
        const size = arrow ? 73 : line === 'BELL' ? 19 : line.length > 1 ? 26 : lines.length === 1 ? 52 : 43
        c.font = 'bold ' + size + 'px Arial, sans-serif'
        c.fillText(line, 0, lines.length === 1 ? 3 : j * 44 - 19, Math.min(144, (cap.width - .19) * 211))
      }
      c.restore()
    }
  })
  const m = new T.MeshStandardMaterial({map, roughness:.43})
  printedSurface(m, 'resin', 5.63, 5.63)
  return m
}

// One mesh and one legend atlas, with separate movable ranges for each
// switch. The spacebar rolls outward under the thumb. The other keys dish in.
export function keyboard(root: T.Group): MicroModel['update'] {
  const plane = group(root, 'Datanetics keyboard', 0, 3.153, 6)
  plane.rotation.x = Math.atan(.225)
  const deck = group(plane, 'Recess and switch plate')
  const caps = layout()
  const pos: number[] = [], uv: number[] = [], indices: number[] = []
  const stride = 24
  const parts = caps.map(({ key, width, x, z, row }, i) => {
    block(deck, shadow, x, .014, z, width + .091, .039, .79)
    target(plane, key, x, .244, z, width + .021, .516, .74)
    const from = pos.length / 3, bar = key === 'key-32'
    const pitch = [.065, .028, -.025, -.074, -.085][row]
    function edge(inset: number, height: number, corner: number, scale = 1) {
      const start = pos.length / 3, w = (width / 2 - inset) * scale, d = (.35 - inset) * scale
      for (let k = 0; k < stride; k++) {
        const q = Math.floor(k / 6), a = (q + k % 6 / 5) * Math.PI / 2
        const u = (q === 1 || q === 2 ? corner - w : w - corner) + corner * Math.cos(a)
        const v = (q > 1 ? corner - d : d - corner) + corner * Math.sin(a)
        pos.push(x + u, height + pitch * v, z - v)
        uv.push((i % 8 + .5 + .96 * u / width) / 8, 1 - (Math.floor(i / 8) + .5 - .96 * v / .7) / 8)
        if (start === from) continue
        const l = start + k, r = start + (k + 1) % stride
        indices.push(l-stride, r-stride, l, l, r-stride, r)
      }
    }
    edge(0, .008, .041)
    edge(.002, .104, .045)
    edge(.062, .399, .054)
    edge(.078, .439, .061)
    edge(.095, .446, .059)
    edge(.106, bar ? .455 : .438, .051, .83)
    edge(.109, bar ? .464 : .417, .041, .52)
    edge(.109, bar ? .468 : .403, .012, .13)
    const to = pos.length / 3
    for (let k = to - stride + 2; k < to; k++) indices.push(to - stride, k - 1, k)
    return { from, to, key, travel: 0 }
  })
  const geo = new T.BufferGeometry()
  const position = new T.Float32BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position', position)
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  plane.add(new T.Mesh(geo, legends(caps)))

  const lamp = group(plane, 'Power indicator', -4.6875, 0, 1.5)
  const lens = finish(0xffe7b4, .38)
  lens.emissive.setHex(0xffba50)
  block(deck, shadow, -4.6875, 0, 1.5, .794, .047, .793)
  block(lamp, lens, 0, .172, 0, .662, .353, .682, .065)
  const print = label(lamp, 0, .351, 0, .536, .502, c => {
    c.fillStyle = '#ffefce'
    c.fillRect(0, 0, 54, 51)
    c.font = 'bold 10px Arial'
    c.fillStyle = '#5f472a'
    c.fillText('POWER', 27, 25)
  }, 'resin', 280)
  print.rotation.x = -Math.PI / 2
  print.material.emissiveMap = print.material.map
  print.material.emissive.setHex(0xffb345)
  target(plane, 'power', -4.6875, .205, 1.5, .78, .42, .78)
  // The perimeter of the inset follows the rake of the key field.
  const rim = new T.Shape()
  function outline(path: T.Path, x: number, y: number, r: number) {
    path.moveTo(x, y-r)
    path.quadraticCurveTo(x,y,x-r,y).lineTo(-x+r,y).quadraticCurveTo(-x,y,-x,y-r)
    path.lineTo(-x,-y+r).quadraticCurveTo(-x,-y,-x+r,-y).lineTo(x-r,-y)
    path.quadraticCurveTo(x,-y,x,-y+r).lineTo(x,y-r)
    return path
  }
  outline(rim, 7.508, 2.553, .255)
  rim.holes.push(outline(new T.Path(), 6.927, 2.003, .216))
  const bezel = new T.ExtrudeGeometry(rim, {
    depth:.045, bevelThickness:.028, bevelSize:.028, bevelSegments:3, curveSegments:5
  }).rotateX(-Math.PI/2)
  place(deck, new T.Mesh(bezel, sand), 0, -.021, 0)
  batch(deck)

  return ({ pressed, power }, dt, instant) => {
    let moving = false
    lens.emissiveIntensity = power ? .81 : 0
    print.material.emissiveIntensity = power ? .69 : 0
    for (const item of parts) {
      const goal = item.key === pressed ? .148 : 0
      if (goal === item.travel) continue
      item.travel = instant ? goal : ease(item.travel, goal, dt * 4)
      for (let k = item.from; k < item.to; k++) position.setY(k, pos[k * 3 + 1] - item.travel)
      position.needsUpdate = true
      if (goal !== item.travel) moving = true
    }
    return moving
  }
}
