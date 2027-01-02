import type { ADM3A } from './adm'

// Original 5 × 7 lettering. Each pair of digits is a column, top dot first
// in bit zero. Leave a dot on every side for the 7 × 9 reverse-video cursor.
export const letters = [
  '0000000000 00005f0000 0007000700 147f147f14 242a7f2a12 2313086462 3649552250 0005030000',
  '001c224100 0041221c00 14083e0814 08083e0808 0050300000 0808080808 0060600000 2010080402',
  '3e5149453e 00427f4000 6249515146 2241494936 1814127f10 2745454539 3c4a494930 0161110907',
  '3649494936 064949291e 0036360000 0056360000 0814224100 1414141414 0041221408 0201510906',
  '3e415d551e 7e0909097e 7f49494936 3e41414122 7f4141221c 7f49494941 7f09090901 3e4141497a',
  '7f0808087f 00417f4100 2040413f01 7f08142241 7f40404040 7f020c027f 7f0408107f 3e4141413e',
  '7f09090906 3e4151215e 7f09192946 2649494932 01017f0101 3f4040403f 1f2040201f 7f2018207f',
  '6314081463 0304780403 6151494543 007f414100 0204081020 0041417f00 0402010204 4040404040',
  '0001030400 2054545478 7f48444438 3844444420 384444487f 3854545418 087e090102 0c5252523e',
  '7f08040478 00447d4000 2040443d00 7f10284400 00417f4000 7c04180478 7c08040478 3844444438',
  '7c14141408 081414187c 7c08040408 4854545420 043f444020 3c4040207c 1c2040201c 3c4030403c',
  '4428102844 0c5050503c 4464544c44 0008364100 00007f0000 0041360800 0804081008',
].join(' ').split(' ')

// Build one glyph atlas lazily. Only dirty cells need rasterization, even
// when a program is polling for input hundreds of thousands of times a second.
let atlas: HTMLCanvasElement | undefined
const width = 21, height = 36
const glass = '#0d211e', phosphor = '#a0ffd0'
function characterSet() {
  const sheet = document.createElement('canvas')
  sheet.width = letters.length * width
  sheet.height = height * 2
  const g = sheet.getContext('2d')!
  g.fillStyle = glass
  g.fillRect(0, 0, sheet.width, height)
  g.fillStyle = phosphor
  g.fillRect(0, height, sheet.width, height)
  g.shadowColor = '#41ff9c'
  for (let row = 0; row <= 1; row++) {
    g.fillStyle = row ? glass : phosphor
    g.shadowBlur = row ? 0 : 4
    letters.forEach((glyph, i) => {
      for (let x = 0; x < 5; x++) {
        const dots = parseInt(glyph.slice(x * 2, x * 2 + 2), 16)
        for (let y = 0; y < 7; y++) if (dots & (1 << y))
          g.fillRect(i * width + 3 + x * 3, row * height + 4 + y * 4, 3, 3.4)
      }
    })
  }
  return sheet
}

export function raster(display: ADM3A) {
  const canvas = document.createElement('canvas')
  canvas.width = width * 80
  canvas.height = height * 24
  const g = canvas.getContext('2d', { alpha: false })!
  const previous = new Uint8Array(display.cells.length)
  let revision = -1
  function paint() {
    if (display.revision === revision) return false
    revision = display.revision
    atlas ??= characterSet()
    const cursor = display.y * 80 + display.x
    for (let i = 0; i < previous.length; i++) {
      const code = display.cells[i]
      const cell = i === cursor ? code | 128 : code
      if (previous[i] === cell) continue
      previous[i] = cell
      g.drawImage(atlas, (code - 32) * width, i === cursor ? height : 0, width, height,
        (i % 80) * width, Math.floor(i / 80) * height, width, height)
    }
    return true
  }
  paint()
  return { canvas, paint }
}
