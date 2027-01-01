import * as T from 'three'
import type { PanelState } from '../../src/computer'
import { printedSurface } from '../../src/finishes'
import { artwork, batch, block, cabinet, finish, lamps, place, plate, target } from '../../src/model-parts'
import { chassis, maskScrews, paddle } from './hardware'

// CP-A in its original power-switch configuration. The drawing origin is
// at the upper left of the mask. One switch pitch is about 0.65 inches.
const width = 1214, height = 291, top = 496, pitch = 46.8, pivot = 337
const status = ['MEMR', 'INP', 'M1', 'OUT', 'HLTA', 'STACK', 'WO', 'INT']
const controls = [
  { label: 'EXAMINE', lower: 'EXAMINE NEXT', up: 'examine', down: 'next' },
  { label: 'DEPOSIT', lower: 'DEPOSIT NEXT', up: 'deposit', down: 'depositNext' },
  { label: 'RESET', lower: 'EXT. CLR.', up: 'reset', down: 'clear' },
  { label: 'RUN', lower: 'STOP', up: 'run', down: 'stop' },
  { label: 'SINGLE STEP', lower: 'SINGLE STEP', up: 'step', down: 'step' },
  { label: 'PWR ON', lower: 'PWR OFF', up: 'power', down: 'power' },
]
const bitX = (i: number) => 66 + (i < 8 ? i : i + 1) * pitch
const controlX = (i: number) => 66 + (18 + i) * pitch

// Letter the wordmark independently of the system fonts. The numerals
// are narrower than the type to the left and have diagonal counters.
function badge(c: CanvasRenderingContext2D) {
  c.save()
  c.translate(728, 18)
  c.fillStyle = '#5698cc'
  c.fillRect(0, 1, 11, 55)
  c.fill(new Path2D('M20 56V1H37L47 39L58 1H75V56H64V17L53 56H41L30 17V56Z'))
  c.fill(new Path2D('M81 39H93C94 52 117 50 116 40C115 31 83 37 83 17C83 -5 125 -6 127 18H115C114 6 94 8 95 16C96 25 128 19 128 40C128 63 83 65 81 39Z'))
  c.fill(new Path2D('M129 56L148 1H160L179 56H167L163 45H144L140 56ZM147 35H160L154 13Z'), 'evenodd')
  c.fillRect(185, 1, 11, 55)
  const eight = new Path2D('M10 27C-4 20 1 -1 19 -1C37 -1 41 18 28 26C44 34 39 57 18 57C-2 57 -6 36 10 27ZM17 8C10 9 12 18 22 21C28 16 26 6 17 8ZM15 33C8 38 11 48 19 47C27 46 28 39 15 33Z')
  const zero = new Path2D('M0 28C0 7 6 -1 18 -1C30 -1 36 7 36 28C36 49 30 57 18 57C6 57 0 49 0 28ZM13 28C13 46 14 48 18 48C22 48 23 46 23 28C23 10 22 8 18 8C14 8 13 10 13 28Z')
  c.translate(241, 0)
  for (const digit of '8080') {
    c.fill(digit === '8' ? eight : zero, 'evenodd')
    c.translate(43, 0)
  }
  c.restore()
}

function face() {
  return artwork(width, height, 3, c => {
    const shade = c.createLinearGradient(0, 0, 90, 290)
    shade.addColorStop(0, '#101119')
    shade.addColorStop(.37, '#1c1a1e')
    shade.addColorStop(1, '#29292e')
    c.fillStyle = shade
    c.fillRect(0, 0, width, height)
    const filter = c.createLinearGradient(0, 0, width, 110)
    filter.addColorStop(0, '#150a11')
    filter.addColorStop(.5, '#200b14')
    filter.addColorStop(1, '#120912')
    c.fillStyle = filter
    for (const y of [74, 153, 233]) {
      c.fillRect(52, y - 15, 356, 30)
      if (y > 74) c.fillRect(473, y - 15, 356, 30)
    }
    c.fillRect(988, 218, 169, 30)
    badge(c)
    c.fillStyle = '#f6f3e6'
    function text(s: string | number, x: number, y: number, w = 42, size = 12.6) {
      c.font = 'bold ' + size + 'px Arial, sans-serif'
      c.fillText(String(s), x, y, w)
    }
    function left(s: string, x: number, y: number, w: number) {
      c.textAlign = 'left'
      text(s, x, y, w)
      c.textAlign = 'center'
    }
    function bar(x: number, y: number, w: number, h: number) {
      c.fillRect(x - w / 2, y - h / 2, w, h)
    }
    text('MICROCOMPUTER  SYSTEM', 1072, 86, 126)
    bar(867, 87, 278, 2.6)
    left('PROGRAMMED', 420, 68, 74)
    left('OUTPUT', 420, 82, 44)
    left('STATUS', 420, 147, 45)
    left('BYTE', 420, 161, 42)
    left('DATA', 842, 147, 34)
    left('BUS', 842, 161, 31)
    left('HEXADECIMAL', 842, 186, 70)
    left('OCTAL', 842, 202, 40)
    for (const x of [420, 842]) {
      left('ADDRESS', x, 226, 47)
      left('BUS', x, 241, 31)
    }
    for (const i of [0, 8]) {
      const start = bitX(i) - pitch / 2
      bar(start + 4 * pitch, 193, 8 * pitch, 2.6)
      for (const n of [0, 8]) bar(start + n * pitch, 193, 4, 23)
      bar(start + 4 * pitch, 188, 4, 11)
      for (const n of [2, 5]) bar(start + n * pitch, 198, 4, 11)
      for (let j = 0; j < 8; j++) {
        const x = bitX(i + j)
        text(7 - j, x, i ? 129 : 100)
        text(15 - i - j, x, 259)
        text([8, 4, 2, 1][j % 4], x, 185)
        text([2, 1, 4][j % 3], x, 203)
        if (!i) {
          text(j === 7 ? 'INTA' : status[j], x, 129, 39)
          if (j === 6) bar(x, 121.5, 16, 1.4)
          text(7 - j, x, 274)
        }
      }
    }
    bar(230, 265, 370, 2.1)
    text('ADDRESS – PROGRAMMED INPUT', 230, 286, 186, 11.8)
    text('ADDRESS – DATA', 651, 286, 110, 11.8)
    text('INTERRUPTS', controlX(2) - 4, 200, 55, 10.8)
    text('ENABLED', controlX(2) - 4, 210, 46, 10.8)
    for (const [i, label] of ['RUN', 'WAIT', 'HOLD'].entries()) text(label, controlX(i + 3), 204)
    controls.forEach(({ label, lower }, i) => {
      // The original mask was a little left of the six physical paddles.
      const x = controlX(i) - 3.6
      bar(x, 271, 43, 4.3)
      for (const [s, y] of [[label, 261], [lower, 284]] as const) {
        if (s.endsWith('NEXT') || s.endsWith('STEP')) {
          const [line1, line2] = s.split(' ')
          text(line1, x, y - 5, 40, 10.8)
          text(line2, x, y + 4, 40, 10.8)
        } else text(s, x, y, 41, 11.4)
      }
    })
  })
}

export function makeModel() {
  const { group, body } = cabinet('IMSAI 8080')
  const fixed = place(body, new T.Group(), 0, 0, 0)
  chassis(fixed)
  const mask = plate(body, width, height, face(), top - height / 2)
  mask.name = 'CP-A photographic legend'
  mask.material.roughness = .33
  mask.material.emissiveIntensity = .2
  printedSurface(mask.material, 'resin', 16.86, 4.04)
  block(fixed, finish(0x200d15, .36), 0, top - height / 2, -9.4, width + 5, height + 3, 18, 1.6)
  const acrylic = new T.MeshStandardMaterial({
    color: 0x76777e, transparent: true, opacity: .038, roughness: .2, depthWrite: false,
  })
  const shield = block(body, acrylic, 0, top - height / 2, 4.1, width + 3, height + 1, 7.5, 1.2)
  shield.name = 'Clear acrylic cover'
  shield.raycast = () => {}
  maskScrews(place(fixed, new T.Group(), -width / 2, top, 0))
  batch(fixed)

  const live = place(body, new T.Group(), -width / 2, top, 0)
  const indicators = place(live, new T.Group(), 0, 0, .4)
  indicators.name = '44 indicators beneath red filter'
  indicators.scale.z = .2
  const bulbs = lamps(indicators, 7.7, 'red')
  for (let i = 0; i < 8; i++) {
    const bit = 1 << (7 - i)
    bulbs.add(bitX(i), 74, s => !!(s.lights.PO & bit))
    bulbs.add(bitX(i), 153, s => !!s.lights[status[i]])
    bulbs.add(bitX(i + 8), 153, s => !!(s.data & bit))
  }
  for (const [i, key] of ['INTE', 'RUN', 'WAIT', 'HLDA'].entries())
    bulbs.add(controlX(i + 2), 233, s => !!s.lights[key])
  const shape = paddle(), blue = finish(0x1668c5, .36), red = finish(0xd5212a, .37)
  function handle(x: number, isBlue: boolean) {
    return place(live, new T.Mesh(shape, isBlue ? blue : red), x, -pivot, -21)
  }
  const switches = Array.from({ length: 16 }, (_, i) => {
    const x = bitX(i), bit = 15 - i
    bulbs.add(x, 233, s => !!(s.address & (1 << bit)))
    const lever = handle(x, i % 8 < 4)
    const action = 'bit' + bit
    lever.userData.action = lever.name = action
    target(live, action, x, -320, 14, 46, 134, 20)
    return { bit, lever }
  })
  const illuminate = bulbs.build()
  const operators = controls.map(({ up, down }, i) => {
    const x = controlX(i), lever = handle(x, i % 2 === 0)
    lever.name = up === down ? up : up + ' / ' + down
    // Split the paddle itself and also the lines of type above it.
    // Keep the small legend targets close to the acrylic at oblique angles.
    target(live, up, x, -260, 9, 46, 22, 3)
    target(live, down, x, -281, 9, 46, 20, 3)
    target(live, up, x, -314, 26, 46, 46, 52)
    target(live, down, x, -361, 26, 46, 48, 52)
    return { lever, up, down }
  })

  function update(state: PanelState) {
    illuminate(state)
    for (const { bit, lever } of switches) lever.rotation.x = state.switches & (1 << bit) ? -.34 : .34
    for (const { lever, up, down } of operators) {
      // Only the power switch latches. RUN/STOP is spring-centred.
      const direction = up === 'power' ? state.power ? -1 : 1
        : state.pressed === up ? -1 : state.pressed === down ? 1 : 0
      lever.rotation.x = direction * .34
    }
  }
  return { group, update }
}
