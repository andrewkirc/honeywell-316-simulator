import { letters } from '../../src/phosphor'
import { graphics } from '../../src/petscii'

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
// Codes 28, 30 and 31, then 64-127, one byte per row from the top. Two-dot
// strokes meet at the cell edges, so neighboring lines and corners join.
const punctuation: Record<number, string> = {
  28: '1c36307c30307e00', 30: '183c7e1818181818', 31: '0010307f7f301000',
}
const shapes = `
000000ffff000000 183c7effff183c00 1818181818181818 000000ffff000000 0000ffff00000000 00ffff0000000000 00000000ffff0000 3030303030303030
0c0c0c0c0c0c0c0c 000000f0f8181818 1818181f0f000000 181818f8f0000000 c0c0c0c0c0c0ffff c06030180c060301 03060c183060c080 ffffc0c0c0c0c0c0
ffff030303030303 003c7e7e7e7e3c00 0000000000ffff00 0066ffff7e3c1800 6060606060606060 0000000f1f181818 c3663c183c66c381 003c666666663c00
183c187eff66183c 0606060606060606 183c7effff7e3c18 181818ffff181818 a050a050a050a050 1818181818181818 00037ef636366300 ff7f3f1f0f070301
0000000000000000 f0f0f0f0f0f0f0f0 00000000ffffffff ff00000000000000 00000000000000ff 8080808080808080 aa55aa55aa55aa55 0101010101010101
00000000aa55aa55 fffefcf8f0e0c080 0303030303030303 1818181f1f181818 000000000f0f0f0f 1818181f1f000000 000000f8f8181818 000000000000ffff
0000001f1f181818 181818ffff000000 000000ffff181818 181818f8f8181818 c0c0c0c0c0c0c0c0 e0e0e0e0e0e0e0e0 0707070707070707 ffff000000000000
ffffff0000000000 0000000000ffffff 030303030303ffff 00000000f0f0f0f0 0f0f0f0f00000000 181818f8f8000000 f0f0f0f000000000 f0f0f0f00f0f0f0f
`.trim().split(/\s+/)

// In the lowercase set, four graphics give way to fills and a check mark.
const alternate: Record<number, [string, string]> = {
  94: ['\u{1fb96}', '3333cccc3333cccc'], 95: ['\u{1fb98}', '3399cc663399cc66'],
  105: ['\u{1fb99}', 'cc993366cc993366'], 122: ['\u2713', '0103066c78706000'],
}

function character(code: number, lower: boolean) {
  if (lower && alternate[code]) return alternate[code][0]
  if (lower && code >= 65 && code <= 90) return String.fromCharCode(code)
  if (code >= 1 && code <= 26) return String.fromCharCode(code + (lower ? 96 : 64))
  if (code >= 64) return graphics[code - 64]
  return code === 28 ? '£' : code === 30 ? '↑' : code === 31 ? '←' : String.fromCharCode(code < 32 ? code + 64 : code)
}

// An original, slightly heavy adaptation of the museum's bitmap lettering.
// Layout and reverse-video bits follow screen codes, with no ROM image.
function font(lower: boolean) {
  const bank = new Uint8Array(2048)
  for (let code = 0; code < 128; code++) {
    const index = code * 8
    const shape = code < 64 ? punctuation[code] : lower && alternate[code] ? alternate[code][1] : lower && code >= 65 && code <= 90 ? undefined : shapes[code - 64]
    if (shape) for (let y = 0; y < 8; y++) bank[index + y] = parseInt(shape.slice(y * 2, y * 2 + 2), 16)
    else {
      const glyph = letters[character(code, lower).charCodeAt(0) - 32]
      for (let x = 0; x < 5; x++) {
        const col = parseInt(glyph.slice(x * 2, x * 2 + 2), 16)
        for (let y = 0; y < 7; y++) if (col & (1 << y)) bank[index + y] |= 0x60 >> x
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
  cursor = 0 // CHROUT position, drawn while BLNSW at $CC is zero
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
    const caret = m[0xcc] ? this.caret : this.cursor
    for (let cell = 0; cell < 1000; cell++) {
      const code = data(start + cell) ^ (!bitmapped && cell === caret ? 128 : 0)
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
