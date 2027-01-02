import { letters } from '../../src/phosphor'
import { graphics } from '../../src/petscii'

// In the alternate set, four graphics give way to fills and a check mark.
const alternate: Record<number, [string, number[]]> = {
  94: ['\u{1fb95}', [0xcc,0xcc,0x33,0x33,0xcc,0xcc,0x33,0x33]],
  95: ['\u{1fb98}', [0xcc,0x66,0x33,0x99,0xcc,0x66,0x33,0x99]],
  105: ['\u{1fb99}', [0x99,0x33,0x66,0xcc,0x99,0x33,0x66,0xcc]],
  122: ['\u2713', [1,2,0x44,0x48,0x50,0x60,0x40]],
}

// Original PET 2001-8. Codes 0–31 precede the space, and bit 7 inverts
// the whole cell. In the alternate character set the shifted letters are
// lower case on this model (the opposite of the later PETs).
export function character(byte: number, lower: boolean) {
  const code = byte & 127
  if (lower && code > 64 && code < 91) return String.fromCharCode(code + 32)
  if (lower && alternate[code]) return alternate[code][0]
  if (code >= 64) return graphics[code - 64]
  if (code === 30) return '↑'
  if (code === 31) return '←'
  return String.fromCharCode(code < 32 ? code + 64 : code)
}

// These marks are drawn geometrically on an eight-dot grid. No character
// ROM is embedded. Adjacent strokes touch across cell boundaries.
export function glyph(byte: number, lower: boolean) {
  const n = byte & 127
  const rows = new Uint8Array(8)
  function rectangle(x: number, y: number, w: number, h: number) {
    const bits = (256 - (256 >> w)) >> x
    for (; h-- > 0; y++) rows[y] |= bits
  }
  function corner(left: boolean, top: boolean, round = false) {
    rectangle(left ? 0 : round ? 5 : 3, 3, round ? 3 : left ? 4 : 5, 1)
    rectangle(3, top ? 0 : round ? 5 : 3, 1, round ? 3 : top ? 4 : 5)
    if (round) rectangle(left ? 2 : 4, top ? 2 : 4, 1, 1)
  }
  if (lower && alternate[n]) rows.set(alternate[n][1])
  else if (n === 30) rows.set([0x10,0x38,0x54,0x92,0x10,0x10,0x10])
  else if (n === 31) rows.set([0,0x20,0x40,0xfe,0x40,0x20])
  else if (n < 64 || (lower && n >= 65 && n <= 90)) {
    const font = letters[character(n, lower).charCodeAt(0) - 32]
    for (let x = 0; x < 5; x++) {
      const col = parseInt(font.slice(x * 2, x * 2 + 2), 16)
      for (let y = 0; y < 7; y++) if (col & (1 << y)) rows[y] |= 64 >> x
    }
  } else switch (n) {
    case 64: rows[4] = 255; break
    case 65: rows.set([0x10,0x38,0x7c,0xfe,0xfe,0x54,0x10,0x38]); break
    case 66: rectangle(3,0,1,8); break
    case 67: rows[3] = 255; break
    case 68: rows[2] = 255; break
    case 69: rows[1] = 255; break
    case 70: rows[5] = 255; break
    case 71: rectangle(2,0,1,8); break
    case 72: rectangle(5,0,1,8); break
    case 73: corner(true,false,true); break
    case 74: corner(false,true,true); break
    case 75: corner(true,true,true); break
    case 76: rows[7] = 255; rectangle(0,0,1,8); break
    case 77: case 78: case 86:
      for (let i = 0; i < 8; i++) rows[i] = (n !== 78 ? 128 >> i : 0) | (n !== 77 ? 1 << i : 0)
      break
    case 79: rows[0] = 255; rectangle(0,0,1,8); break
    case 80: rows[0] = 255; rectangle(7,0,1,8); break
    case 81: rows.set([0,0x3c,0x7e,0x7e,0x7e,0x7e,0x3c]); break
    case 82: rows[6] = 255; break
    case 83: rows.set([0,0x66,0xff,0xff,0x7e,0x3c,0x18]); break
    case 84: rectangle(1,0,1,8); break
    case 85: corner(false,false,true); break
    case 87: rows.set([0,0x3c,0x42,0x42,0x42,0x42,0x3c]); break
    case 88: rows.set([0x38,0x38,0x10,0xfe,0xfe,0x54,0x10,0x38]); break
    case 89: rectangle(6,0,1,8); break
    case 90: rows.set([0x10,0x38,0x7c,0xfe,0x7c,0x38,0x10]); break
    case 91: case 107: case 113: case 114: case 115:
      rectangle(n === 107 ? 3 : 0, 3, n === 107 ? 5 : n === 115 ? 4 : 8, 1)
      rectangle(3, n === 114 ? 3 : 0, 1, n === 114 ? 5 : n === 113 ? 4 : 8)
      break
    case 92: case 102: case 104:
      for (let y = n === 104 ? 4 : 0; y < 8; y++) rows[y] = (y & 1 ? 170 : 85) & (n === 92 ? 240 : 255)
      break
    case 93: rectangle(4,0,1,8); break
    case 94: rows.set([0,0x02,0x7e,0xa4,0x24,0x24,0x46]); break
    case 95: case 105:
      for (let y = 0; y < 8; y++) rows[y] = n === 95 ? 255 >> y : 255 << y
      break
    case 97: rectangle(0,0,4,8); break
    case 98: rectangle(0,4,8,4); break
    case 99: rows[0] = 255; break
    case 100: rows[7] = 255; break
    case 101: rectangle(0,0,1,8); break
    case 103: rectangle(7,0,1,8); break
    case 106: rectangle(6,0,2,8); break
    case 108: rectangle(4,4,4,4); break
    case 109: corner(false,true); break
    case 110: corner(true,false); break
    case 111: rectangle(0,6,8,2); break
    case 112: corner(false,false); break
    case 116: rectangle(0,0,2,8); break
    case 117: rectangle(0,0,3,8); break
    case 118: rectangle(5,0,3,8); break
    case 119: rectangle(0,0,8,2); break
    case 120: rectangle(0,0,8,3); break
    case 121: rectangle(0,5,8,3); break
    case 122: rows[7] = 255; rectangle(7,0,1,8); break
    case 123: rectangle(0,4,4,4); break
    case 124: rectangle(4,0,4,4); break
    case 125: corner(true,true); break
    case 126: rectangle(0,0,4,4); break
    case 127: rectangle(0,0,4,4); rectangle(4,4,4,4); break
  }
  if (byte & 128) for (let y = 0; y < 8; y++) rows[y] ^= 255
  return rows
}

export const width = 960, height = 600
const pitch = 24
const glass = '#0c1820'
let sheet: HTMLCanvasElement | undefined
function atlas() {
  const canvas = document.createElement('canvas')
  canvas.width = 32 * pitch
  canvas.height = 16 * pitch
  const g = canvas.getContext('2d', { alpha: false })!
  g.fillStyle = glass
  g.fillRect(0, 0, canvas.width, canvas.height)
  g.fillStyle = '#e2f8ff'
  g.shadowColor = '#93cdff'
  g.shadowBlur = 2
  for (let code = 0; code < 512; code++) {
    const rows = glyph(code, !!(code & 256))
    const left = (code % 32) * pitch, top = (code >> 5) * pitch
    g.save()
    g.beginPath()
    g.rect(left, top, pitch, pitch)
    g.clip()
    g.beginPath()
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++)
      if (rows[y] & (128 >> x)) g.rect(left + x * 3, top + y * 3, 3, 2.6)
    g.fill()
    g.restore()
  }
  return canvas
}

export function raster(g: CanvasRenderingContext2D, video: Uint8Array, blank: boolean, lower: boolean, caret = -1) {
  if (blank) {
    g.fillStyle = glass
    g.fillRect(0, 0, width, height)
    return
  }
  sheet ??= atlas()
  for (let i = 0; i < 1000; i++) {
    const code = (video[i] ^ (i === caret ? 128 : 0)) | (lower ? 256 : 0)
    g.drawImage(sheet, (code % 32) * pitch, (code >> 5) * pitch, pitch, pitch,
      (i % 40) * pitch, Math.floor(i / 40) * pitch, pitch, pitch)
  }
}
