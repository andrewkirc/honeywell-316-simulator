import { letters } from '../../src/phosphor'

// The built-in monitor scans 52 x 24 cells of eight by ten dots. Pixel
// aspect ratio is non-square. Leave a little clear glass around the raster.
const cols = 52, rows = 24, dx = 3, dy = 4
const width = 8 * dx, height = 10 * dy
export const screen = { width: 1344, height: 1008 }
const marginX = (screen.width - cols * width) / 2
const marginY = (screen.height - rows * height) / 2

// Original approximations of the block, triangle, box and fraction keys
// in figure 5.5. The same definitions supply accessible text equivalents.
const symbols = '▣▌▞▟▐▜▖▗◣┘◢║╬●▚═└▛▘¼▝◥█▀▄◤▙═┐½═┌'
function block(code: number, y: number) {
  const middle = y >= 2 && y < 8
  const diagonal = Math.floor(y * 8 / 10)
  const upper = y < 5
  switch (code) {
    case 0: return y >= 3 && y < 7 ? 195 : 255
    case 1: return 240
    case 2: return upper ? 15 : 240
    case 3: return upper ? 15 : 255
    case 4: return 15
    case 5: return upper ? 255 : 15
    case 6: return upper ? 0 : 240
    case 7: return upper ? 0 : 15
    case 8: return 255 << (7 - diagonal) & 255
    case 9: return y < 2 ? 60 : middle ? 252 : 0
    case 10: return 255 >> (7 - diagonal)
    case 11: return 60
    case 12: return middle ? 255 : 60
    case 13: return [24, 126, 126, 255, 255, 255, 255, 126, 126, 24][y]
    case 14: return upper ? 240 : 15
    case 15: return middle ? 255 : 0
    case 16: return y < 2 ? 60 : middle ? 63 : 0
    case 17: return upper ? 255 : 240
    case 18: return upper ? 240 : 0
    case 19: return [64, 193, 66, 68, 8, 18, 38, 79, 130, 2][y]
    case 20: return upper ? 15 : 0
    case 21: return 255 >> diagonal
    case 22: return 255
    case 23: return upper ? 255 : 0
    case 24: return upper ? 0 : 255
    case 25: return 255 << diagonal & 255
    case 26: return upper ? 240 : 255
    case 27: return y < 2 || y >= 8 ? 255 : 0
    case 28: return y >= 8 ? 60 : middle ? 252 : 0
    case 29: return [64, 193, 66, 68, 8, 22, 41, 66, 132, 15][y]
    case 30: return y < 2 || y >= 8 ? 255 : 60
    case 31: return y >= 8 ? 60 : middle ? 63 : 0
    default: return 0
  }
}

// Widen the museum's five-dot lettering with a fractional spread and
// extend the waist by one scan line. No ROM font or browser text.
function scan(code: number, y: number) {
  if (y === 9 && code & 128) return 255
  code &= 127
  if (code < 32) return block(code, y)
  if (code === 127) return y % 2 ? 85 : 170
  if (!y || y === 9) return 0
  const glyph = letters[code - 32]
  let row = 0
  for (let x = 0; x < 5; x++) {
    const column = parseInt(glyph.slice(2 * x, 2 * x + 2), 16)
    if (column & (1 << (y <= 4 ? y - 1 : y - 2))) row |= 0x40 >> x
  }
  return row
}

const glyphs = Array.from({ length: 256 }, (_, c) =>
  Array.from({ length: 10 }, (_, y) => scan(c, y)))

function paintGlyph(g: CanvasRenderingContext2D, x: number, y: number, code: number, bright: boolean) {
  g.fillStyle = bright ? '#edfaff' : '#82a6b6'
  for (const [line, mask] of glyphs[code].entries()) {
    for (let bit = 0; bit < 8;) {
      if (!(mask & (128 >> bit))) { bit++; continue }
      const start = bit++
      while (bit < 8 && mask & (128 >> bit)) bit++
      const spread = (code & 127) >= 32 && line < 9 ? 0.65 : 0
      g.fillRect(x + dx * start - spread, y + line * dy, (bit - start) * dx + 2 * spread, dy - 0.45)
    }
  }
}

// Bake phosphor bloom once per character, never once per dot per frame.
let atlas: HTMLCanvasElement | undefined
function makeAtlas() {
  const sheet = document.createElement('canvas')
  sheet.width = 32 * width
  sheet.height = 16 * height
  const g = sheet.getContext('2d')!
  g.shadowColor = '#86cbff9c'
  g.shadowBlur = 3
  for (let i = 0; i < 512; i++) {
    const x = (i & 31) * width, y = (i >> 5) * height
    g.save()
    g.beginPath()
    g.rect(x, y, width, height)
    g.clip()
    paintGlyph(g, x, y, i & 255, i >= 256)
    g.restore()
  }
  return sheet
}

export class Display {
  readonly light = new Uint8Array(4096)
  left = 0
  top = 0
  caret = -1 // display memory offset, so it stays with its character when the window moves
  constructor(private readonly memory: Uint8Array) {}

  address(x: number, y: number) {
    return (((y + this.top) & 31) << 7) | ((x + this.left) & 127)
  }

  text() {
    const lines: string[] = []
    for (let y = 0; y < rows; y++) {
      let line = ''
      for (let x = 0; x < cols; x++) {
        const code = this.memory[0xf000 + this.address(x, y)] & 127
        line += code < 32 ? symbols[code] : code === 127 ? '▒' : String.fromCharCode(code)
      }
      lines.push(line)
    }
    return lines.join('\n')
  }

  draw(g: CanvasRenderingContext2D) {
    g.save()
    g.fillStyle = '#0c1920'
    g.fillRect(0, 0, screen.width, screen.height)
    if (typeof document !== 'undefined') atlas ??= makeAtlas()
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const addr = this.address(x, y)
        const code = this.memory[0xf000 + addr] | (this.caret === addr ? 128 : 0)
        if (code === 32) continue
        const bright = !!this.light[addr]
        const px = marginX + x * width, py = marginY + y * height
        if (atlas) {
          const index = bright ? code + 256 : code
          g.drawImage(atlas, (index & 31) * width, (index >> 5) * height, width, height, px, py, width, height)
        } else paintGlyph(g, px, py, code, bright)
      }
    }
    const shade = g.createRadialGradient(672, 504, 300, 672, 504, 850)
    shade.addColorStop(0, '#1c4d6412')
    shade.addColorStop(0.78, '#0b192208')
    shade.addColorStop(1, '#02091055')
    g.fillStyle = shade
    g.fillRect(0, 0, screen.width, screen.height)
    g.restore()
  }
}
