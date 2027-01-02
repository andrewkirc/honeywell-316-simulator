import { letters } from '../../src/phosphor'

// Keep the VIC's pixels separate from CSS and the curved 3D picture tube.
// A 32-pixel horizontal and 24-pixel vertical overscan frame surrounds the
// 320 x 200 picture. The host stretches the result onto a 4:3 glass.
export const width = 384, height = 248
const left = 32, top = 24
const colors = [
  0x101020, 0xfff9eb, 0xb24245, 0x81e5d9, 0xc661d2, 0x6ac55f, 0x353ca9, 0xffdf78,
  0xdf8742, 0x96501c, 0xff8685, 0x42434c, 0x777780, 0xb0ed99, 0x868dff, 0xb8b7bf,
]
const rgb = colors.map(c => [c >>> 16, (c >> 8) & 255, c & 255])
const symbols: Record<number, string> = {
  28: '£', 30: '↑', 31: '←', 64: '─', 65: '♠', 66: '│', 73: '╮', 74: '╰',
  75: '╯', 77: '╲', 78: '╱', 81: '●', 83: '♥', 85: '╭', 87: '○', 88: '♣', 90: '♦', 91: '┼',
  93: '│', 97: '▌', 98: '▄', 99: '▔', 100: '▁', 102: '▒', 105: '◤', 116: '▎', 127: '◥',
}
function character(code: number, lower: boolean) {
  if (lower && code >= 65 && code <= 90) return String.fromCharCode(code)
  if (code >= 1 && code <= 26) return String.fromCharCode(code + (lower ? 96 : 64))
  if (code in symbols) return symbols[code]
  if (code >= 64) return '·'
  return String.fromCharCode(code < 32 ? code + 64 : code)
}

// An original, slightly heavy adaptation of the museum's bitmap lettering.
// Layout and reverse-video bits follow screen codes, with no ROM image.
function font(lower: boolean) {
  const bank = new Uint8Array(2048)
  for (let code = 0; code < 128; code++) {
    const glyph = letters[character(code, lower).charCodeAt(0) - 32]
    const index = code * 8
    if (glyph) {
      for (let x = 0; x < 5; x++) {
        const col = parseInt(glyph.slice(x * 2, x * 2 + 2), 16)
        for (let y = 0; y < 7; y++) if (col & (1 << y)) bank[index + y] |= 0x60 >> x
      }
    } else {
      // Geometric line and block characters for the graphics keyboard.
      for (let y = 0; y < 8; y++) {
        const bar = y === 3 || y === 4 ? 255 : 0
        switch (code) {
          case 28: bank[index + y] = [28,54,48,124,48,48,126,0][y]; break
          case 30: bank[index + y] = [24,60,126,24,24,24,24,24][y]; break
          case 31: bank[index + y] = [0,16,48,127,127,48,16,0][y]; break
          case 64: bank[index + y] = bar; break
          case 65: bank[index + y] = [24,60,126,255,255,24,60,0][y]; break
          case 66: case 93: bank[index + y] = 24; break
          case 73: bank[index + y] = [0,0,0,240,248,24,24,24][y]; break
          case 74: bank[index + y] = [24,24,24,31,15,0,0,0][y]; break
          case 75: bank[index + y] = [24,24,24,248,240,0,0,0][y]; break
          case 77: bank[index + y] = 192 >> y; break
          case 78: bank[index + y] = 3 << y; break
          case 81: bank[index + y] = [0,60,126,126,126,126,60,0][y]; break
          case 83: bank[index + y] = [0,102,255,255,126,60,24,0][y]; break
          case 85: bank[index + y] = [0,0,0,15,31,24,24,24][y]; break
          case 87: bank[index + y] = [0,60,102,102,102,102,60,0][y]; break
          case 88: bank[index + y] = [24,60,24,126,255,102,24,60][y]; break
          case 90: bank[index + y] = [24,60,126,255,255,126,60,24][y]; break
          case 91: bank[index + y] = 24 | bar; break
          case 97: bank[index + y] = 240; break
          case 98: bank[index + y] = y >= 4 ? 255 : 0; break
          case 99: bank[index + y] = y ? 0 : 255; break
          case 100: bank[index + y] = y === 7 ? 255 : 0; break
          case 102: bank[index + y] = y & 1 ? 85 : 170; break
          case 105: bank[index + y] = (255 << y) & 255; break
          case 116: bank[index + y] = 192; break
          case 127: bank[index + y] = 255 >> y; break
          default: bank[index + y] = (code & (1 << (y < 4 ? 0 : 2)) ? 240 : 0) |
            (code & (1 << (y < 4 ? 1 : 3)) ? 15 : 0)
        }
      }
    }
    for (let y = 0; y < 8; y++) bank[index + y + 1024] = bank[index + y] ^ 255
  }
  return bank
}

export const capitals = font(false)
export const glyphs = [capitals, font(true)]
const videoBank = (m: Uint8Array) => ((~m[0xdd00]) & 3) << 14
export const screenStart = (m: Uint8Array) => videoBank(m) + ((m[0xd018] & 240) << 6)

export function transcript(m: Uint8Array) {
  if (!(m[0xd011] & 16)) return 'Screen blank'
  if (m[0xd011] & 32) return m[0xd016] & 16 ? 'Multicolor bitmap, 160 by 200' : 'Bitmap, 320 by 200'
  const base = screenStart(m), lower = (m[0xd018] & 14) === 6
  const fontAddress = videoBank(m) + ((m[0xd018] & 14) << 10)
  const custom = (fontAddress & 0x7000) !== 0x1000
  const lines: string[] = []
  for (let y = 0; y < 25; y++) {
    let line = ''
    for (let x = 0; x < 40; x++) {
      const code = m[base + y * 40 + x] & (m[0xd011] & 64 ? 63 : 127)
      if (custom && m[base + y * 40 + x] >= 64) line += ' '
      else line += code === 32 && m[base + y * 40 + x] === 160 ? '█' : character(code, lower)
    }
    lines.push(line.trimEnd())
  }
  return lines.join('\n').trim()
}

export class Video {
  caret = -1
  private image?: ImageData
  readonly pixels = new Uint8Array(width * height)
  readonly underIO = new Uint8Array(4096)
  private foreground = new Uint8Array(320 * 200)
  private owners = new Uint8Array(320 * 200)

  // Output only. Display updates never mutate the CPU's state.
  render(m: Uint8Array) {
    const bank = videoBank(m), start = screenStart(m), bg = m[0xd021] & 15
    // VIC in bank 3 sees the RAM beneath the CPU's I/O window.
    const data = (address: number) => address >= 0xd000 && address < 0xe000
      ? this.underIO[address & 4095] : m[address]
    this.pixels.fill(m[0xd020] & 15)
    if (!(m[0xd011] & 16)) return
    const bitmapped = m[0xd011] & 32, extended = m[0xd011] & 64
    const multi = m[0xd016] & 16
    const offset = bank + ((m[0xd018] & 14) << 10)
    const rom = (offset & 0x7000) === 0x1000 ? glyphs[(offset >> 11) & 1] : undefined
    const bitmap = bank + ((m[0xd018] & 8) << 10)
    const ink = [bg, 0, 0, 0]
    for (let cell = 0; cell < 1000; cell++) {
      const code = data(start + cell) ^ (!bitmapped && cell === this.caret ? 128 : 0)
      const color = m[0xd800 + cell] & 15
      const wide = multi && (bitmapped || (color & 8))
      const letter = (extended ? code & 63 : code) << 3
      ink[0] = bitmapped ? (wide ? bg : code & 15) : extended ? m[0xd021 + (code >> 6)] & 15 : bg
      ink[1] = bitmapped ? code >> 4 : wide ? m[0xd022] & 15 : color
      ink[2] = bitmapped ? code & 15 : m[0xd023] & 15
      ink[3] = bitmapped ? color : color & 7
      const x = (cell % 40) * 8, y = Math.floor(cell / 40) * 8
      for (let line = 0; line < 8; line++) {
        const pattern = bitmapped ? data(bitmap + cell * 8 + line) :
          rom ? rom[letter + line] : data(offset + letter + line)
        const field = (y + line) * 320 + x, out = (top + y + line) * width + left + x
        for (let i = 0; i < 8; i++) {
          const pen = wide ? (pattern >> (6 - (i & 6))) & 3 : (pattern >> (7 - i)) & 1
          this.pixels[out + i] = ink[pen]
          this.foreground[field + i] = wide ? pen >> 1 : pen
        }
      }
    }
    if (!m[0xd015]) return
    this.owners.fill(0)
    for (let n = 0; n < 8; n++) {
      const flag = 1 << n
      if (!(m[0xd015] & flag)) continue
      const sx = m[0xd000 + n * 2] + ((m[0xd010] & flag) ? 256 : 0) - 24
      const sy = m[0xd001 + n * 2] - 50
      const zoomX = m[0xd01d] & flag ? 2 : 1, zoomY = m[0xd017] & flag ? 2 : 1
      const wide = m[0xd01c] & flag, behind = m[0xd01b] & flag
      const pointer = bank + data(start + 1016 + n) * 64
      for (let y = Math.max(0, -sy); y < Math.min(21 * zoomY, 200 - sy); y++) {
        for (let x = Math.max(0, -sx); x < Math.min(24 * zoomX, 320 - sx); x++) {
          const px = Math.floor(x / zoomX)
          const bits = data(pointer + Math.floor(y / zoomY) * 3 + (px >> 3))
          const pen = wide ? (bits >> (6 - (px & 6))) & 3 : (bits >> (7 - (px & 7))) & 1
          const field = (sy + y) * 320 + sx + x
          if (!pen || this.owners[field]) continue
          this.owners[field] = flag
          if (behind && this.foreground[field]) continue
          const color = wide && pen !== 2 ? (pen === 1 ? 0xd025 : 0xd026) : 0xd027 + n
          this.pixels[(top + sy + y) * width + left + sx + x] = m[color] & 15
        }
      }
    }
  }

  draw(ctx: CanvasRenderingContext2D, m: Uint8Array) {
    this.render(m)
    const frame = this.image ??= ctx.createImageData(width, height)
    const data = frame.data
    for (let i = 0, j = 0; i < this.pixels.length; i++) {
      const c = rgb[this.pixels[i]]
      data[j++] = c[0]
      data[j++] = c[1]
      data[j++] = c[2]
      data[j++] = 255
    }
    ctx.putImageData(frame, 0, 0)
  }
}
