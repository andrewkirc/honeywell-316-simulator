import { at, backdrop, captions, hex, mixed, numbers } from './routines'

const ridge = [17,18,19,21,22,20,19,18,16,16,17,19,20,21,20,21,22,23,24,25,24,23,22,24,25,26,27,26,25,24,23,22,20,18,17,17,18,20,22,21]
const near = [24,24,25,27,28,27,26,25,24,24,23,24,24,25,26,27,27,28,30,30,30,31,30,29,28,27,26,26,25,25,24,22,21,22,21,20,19,18,17,16]
const flashes = [4,7,3,6,2,8,5,2,4]

function color(x: number, y: number) {
  if (y === 39) return 0
  if (y >= 31) {
    if (Math.abs(x - 26) <= flashes[y - 31] / 2) return y % 3 ? 13 : 9
    if (x <= 6 - (y - 31) || x > 34 + (y - 31) * 2) return 0
    if ((x * 3 + y * 13) % 17 < 2) return 7
    return y < 35 ? 6 : 2
  }
  if (y >= near[x]) return 0
  if (y >= ridge[x]) return y - ridge[x] < 2 && (x === 8 || x === 9 || x === 10 || x === 34) ? 11 : 2
  if (((x - 26) / 5) ** 2 + ((y - 17) / 8) ** 2 <= 1) return 13
  if ((y === 8 && x >= 30 && x < 39) || (y === 7 && x >= 33 && x < 36) ||
    (y === 13 && x >= 12 && x < 19) || (y === 12 && x >= 14 && x < 17)) return 11
  if ((x === 32 && y === 2) || (x === 4 && y === 5) || (x === 16 && y === 3)) return 15
  return y < 4 ? 2 : y < 8 ? 3 : y < 15 ? 1 : y < 20 ? 9 : 11
}

const balloon = [
  '...000...',
  '..0FFF0..',
  '.0F1F1F0.',
  '.0F1F1F0.',
  '0FF1F1FF0',
  '0F19F91F0',
  '0F19F91F0',
  '0119F9110',
  '0119F9110',
  '.019F910.',
  '.019F910.',
  '..09990..',
  '...000...',
  '...0.0...',
  '...DDD...',
  '...888...',
]

// Compile the original balloon design into a small stencil of 6502
// stores. A '.' preserves the background in that half of the byte.
function stencil() {
  const lines: string[] = []
  for (let y = 0; y < balloon.length; y += 2) {
    for (let x = 0; x < 9; x++) {
      const chars = balloon[y + 1][x] + balloon[y][x]
      if (chars === '..') continue
      const dest = at(2 + (y >> 1), x) + ',X'
      const color = hex(parseInt(chars.replaceAll('.', '0'), 16))
      if (chars.includes('.')) {
        lines.push(`LDA ${dest}`, `AND #${chars[0] === '.' ? '$F0' : '$0F'}`, `ORA #${color}`)
      } else lines.push('LDA #' + color)
      lines.push('STA ' + dest)
    }
  }
  return lines.join('\n        ')
}

export const light = `; Last light / Apple II
; Move a striped balloon across the valley.
; $10 = column of the left edge, $11 = wind.
        .org $0800
${mixed}
        JSR CAPTIONS
        JSR SCENE
        LDA #4
        STA $10
        LDA #1
        STA $11
FRAME:  LDX $10
        JSR DRAW
        LDY #19          ; flight speed
OUTER:  LDX #0
WAIT:   DEX
        BNE WAIT
        DEY
        BNE OUTER
        LDA $C000
        BPL DRIFT
        BIT $C010
        AND #$7F
        CMP #'H'
        BNE FLY
        LDA #0
        BEQ WIND
FLY:    CMP #'A'
        BEQ LEFT
        CMP #$08         ; left arrow
        BEQ LEFT
        CMP #$15         ; right arrow
        BEQ RIGHT
        CMP #'D'
        BNE DRIFT        ; other keys leave the wind alone
RIGHT:  LDA #1
        BNE WIND
LEFT:   LDA #$FF
WIND:   STA $11
DRIFT:  LDA $11
        BEQ FRAME
        CLC
        ADC $10
        CMP #32
        BEQ LEFT
        CMP #$FF
        BEQ RIGHT
        PHA

; Restore the old 9-column rectangle.
        LDX $10
        LDY #9
RESTORE:
${numbers(10).slice(2).map(y => `        LDA ART${y},X
        STA ${at(y)},X`).join('\n')}
        INX
        DEY
        BNE RESTORE
        PLA
        STA $10
        JMP FRAME

${captions({ 20: 'L A S T   L I G H T', 22: 'A  WEST     H  HOVER     D  EAST' })}

; Two blocks per byte. High nibble below low.
DRAW:   ${stencil()}
        RTS

${backdrop(color)}`
