import { capitals } from '../video'

// Make compact, editable data tables for the listing. The machine receives
// just the assembled bytes. Nothing in the renderer knows about the scene.
function table(address: number, data: ArrayLike<number>, stride = 16) {
  const lines = ['.org $' + address.toString(16)]
  for (let i = 0; i < data.length; i += stride) {
    lines.push('  .byte ' + Array.from(data).slice(i, i + stride).join(','))
  }
  return lines.join('\n')
}

function picture() {
  const tiles = new Uint8Array(8000), inks = new Uint8Array(1000)
  function dot(x: number, y: number, ink: number) {
    const cell = (x >> 3) + (y >> 3) * 40
    const at = cell * 8 + y % 8
    if (ink) {
      tiles[at] |= 128 >> (x % 8)
      inks[cell] = ink
    } else tiles[at] &= ~(128 >> (x % 8))
  }
  function rect(x: number, y: number, w: number, h: number, ink: number) {
    for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) dot(x + i, y + j, ink)
  }
  // Copper sun above the headland, with widening bands of shadow.
  for (let y = 0; y < 86; y++) {
    const extent = Math.floor(Math.sqrt(43 * 43 - (y - 43) ** 2))
    if (y > 63 && y % 7 < 3 || y > 43 && y % 7 < 2 || y > 30 && y % 7 < 1) continue
    rect(221 - extent, 24 + y, extent * 2, 1, y < 24 ? 7 : y < 48 ? 8 : 10)
  }
  for (const [x,y] of [[14,53],[82,26],[104,38],[141,73],[166,18],[274,25],[303,61],[37,39]]) {
    rect(x - 2, y, 5, 1, 3)
    rect(x, y - 2, 1, 5, 3)
  }
  for (const [x,y] of [[102,48],[128,59],[87,56]]) {
    for (let j = 0; j < 3; j++) {
      rect(x + 2*j, y + j, 3, 1, 1)
      rect(x + 8 - 2*j, y + j, 3, 1, 1)
    }
  }
  // A layer of coastline in silhouette. Align the crest to character rows
  // where it cuts through the disc, so each cell uses just one foreground.
  for (let x = 0; x < 320; x++) {
    const peak = Math.round(Math.min(110, 78 + Math.abs(x - 137) / 2,
      88 + Math.abs(x - 168) / 2, 80 + Math.abs(x - 277) / 2, 64 + Math.abs(x - 315) / 2))
    rect(x, peak, 1, 112 - peak, 0)
    rect(x, peak + 1, 1, 111 - peak, 6)
  }
  // Light station and breakwater.
  for (let x = 0; x < 106; x++) {
    const y = 96 + Math.max(0, Math.floor((x - 55) / 2)) + Math.floor(x % 16 / 4)
    rect(x, y, 1, 128 - y, 14)
  }
  for (let y = 0; y < 8; y++) rect(55 - y, 40 + y, 2 * y + 2, 1, 10)
  rect(55, 35, 2, 5, 1)
  rect(49, 49, 14, 6, 7)
  rect(44, 56, 24, 3, 1)
  for (let y = 0; y < 40; y++) {
    const w = 6 + Math.floor(y / 8)
    rect(56 - w, 60 + y, w * 2, 1, Math.floor((y + 4) / 8) % 2 ? 10 : 1)
  }
  rect(54, 70, 4, 5, 0)
  rect(54, 89, 4, 10, 0)
  rect(0, 108, 82, 3, 0)
  rect(0, 113, 75, 3, 0)
  // Sea, lights in the water, and the distant horizon.
  rect(96, 112, 224, 2, 3)
  for (let y = 118; y < 176; y += 4) {
    for (let x = (y * 7) % 32; x < 300; x += 40) {
      if (x >= 96 || y > 128) rect(x, y, 8 + (x % 3) * 4, 1, 6)
    }
    const middle = 218 + (y * 3) % 10, span = 8 + (176 - y) / 2
    rect(middle - span, y, span * 2, 1, y < 140 ? 8 : 10)
    rect(middle - 10, y + 1, 20, 1, 7)
  }
  rect(16, 180, 288, 1, 14)
  const image = new Uint8Array(1000)
  const chars = Array.from(capitals.slice(0, 64 * 8))
  const glyphIds = new Map<string, number>([['0,0,0,0,0,0,0,0', 32]])
  for (let i = 0; i < 1000; i++) {
    const cell = tiles.slice(i * 8, i * 8 + 8)
    let id = glyphIds.get(cell.join(','))
    if (id === undefined) {
      id = chars.length / 8
      if (id >= 256) throw Error('Harbor scene exceeds one VIC character bank.')
      chars.push(...cell)
      glyphIds.set(cell.join(','), id)
    }
    image[i] = id
  }
  function caption(x: number, y: number, text: string, color: number) {
    const start = y * 40 + x
    Array.from(text).forEach((letter, i) => {
      image[start + i] = letter.charCodeAt(0) & 63
      inks[start + i] = color
    })
  }
  caption(2, 1, 'HARBOR LIGHTS', 1)
  caption(29, 1, 'C64 / 01', 3)
  caption(3, 23, 'FIRE  SEND SIGNAL', 7)
  caption(25, 23, 'Q  ANCHOR', 3)
  return '; Picture codes, color RAM and 8 x 8 tiles\n' +
    table(0x400, image, 20) + '\n' + table(0xd800, inks, 20) + '\n' + table(0x2000, chars, 8)
}

// Two bits per pixel, four pixels per byte. Each sprite slot is 64 bytes.
const sail = [
  '.....333....', '.....2......', '....12......', '....122.....',
  '...11221....', '...11221....', '..1112221...', '..1112221...',
  '.111122221..', '.111122221..', '11111222221.', '11111222221.',
  '.....2......', '...33333....', '..3222223...', '222222222222',
  '.3333333333.', '..33333333..', '............', '1111....111.',
  '.....11.....',
].flatMap(row => [0, 4, 8].map(x => parseInt(row.slice(x, x + 4).replaceAll('.', '0'), 4)))

export const harbor = `; Harbor lights / Commodore 64
; Move a two-color sail and red hull with sprite 0.
; A flash and a short SID signal answer the fire button.
.org $0801
FRAME = $FB
HELD  = $FC
FLASH = $FD
MAIN:
  JSR $FFE4
  CMP #'Q'
  BNE CHECK
  BRK
CHECK:
  CMP #' '
  BEQ SEND
  LDA $DC00
  AND #16
  BNE RELEASE
  LDA HELD
  BNE MOVE
SEND:
  LDA #1
  STA HELD
  LDA #18
  STA FLASH
  LDA #1
  STA $D021
  LDA #15
  STA $D418
  LDA #10
  STA $D401
  LDA #$23
  STA $D405
  LDA #$9A
  STA $D406
  LDA #16
  STA $D404
  LDA #17
  STA $D404
  JMP MOVE
RELEASE:
  LDA #0
  STA HELD
MOVE:
  LDA FLASH
  BEQ GLIDE
  LDA #6
  STA $D021
  DEC FLASH
  BNE GLIDE
  LDA #0
  STA $D021
GLIDE:
  INC FRAME
  INC $D000
  BNE LIMIT
  INC $D010
LIMIT:
  LDA $D010
  AND #1
  BEQ WAVES
  LDA $D000
  CMP #40
  BCC WAVES
  LDA #0
  STA $D010
  LDA #24
  STA $D000
WAVES:
  LDA FRAME
  LSR
  LSR
  AND #7
  TAX
  LDA BOB,X
  STA $D001
  LDA LAMP,X
  STA $D8F6
  STA $D8F7
  LDY #5
PAUSE:
  LDX #0
WAIT:
  DEX
  BNE WAIT
  DEY
  BNE PAUSE
  JMP MAIN
BOB:  .byte 172,173,174,173,172,171,170,171
LAMP: .byte 7,7,1,1,7,8,8,8

; The initial frame is part of the load image.
.org $D000
  .byte 141,172
.org $D015
  .byte 1
.org $D017
  .byte 1,$18
.org $D01C
  .byte 1,1
.org $D020
  .byte 6,0
.org $D025
  .byte 3,10,1
.org $07F8
  .byte 160
; Sprite data
${table(0x2800, sail, 3)}
${picture()}`
