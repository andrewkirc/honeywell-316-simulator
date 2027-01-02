import { textRow } from '../video'

// Source generators only. Every listing includes the complete runnable
// program, its artwork and the routines it calls. No host drawing commands.
export const hex = (value: number) => '$' + value.toString(16).toUpperCase().padStart(2, '0')
export const numbers = (n: number) => Array.from({ length: n }, (_, i) => i)
export const bytes = (data: number[]) => '.byte ' + data.map(hex).join(',')
export const at = (y: number, x = 0) => hex(textRow(y) + x)
export function rowTable(rows: number[]) {
  return `ROWSLO: ${bytes(rows.map(a => a & 255))}
ROWSHI: ${bytes(rows.map(a => a >>> 8))}`
}

export function captions(lines: Record<number, string>) {
  const list = Object.entries(lines)
  return `; Write the captions into the interleaved rows.
CAPTIONS:
${list.map(([row, line]) => `        LDX #${line.length - 1}
LINE${row}: LDA MSG${row},X
        ORA #$80
        STA ${at(+row, Math.floor((40 - line.length) / 2))},X
        DEX
        BPL LINE${row}`).join('\n')}
        RTS
${list.map(([row, line]) => `MSG${row}:  .text "${line}"`).join('\n')}`
}

export const key = `; Keyboard latch. Bit 7 goes high for new input.
KEY:    LDA $C000
        BPL KEY
        BIT $C010
        AND #$7F
        RTS`

export const mixed = `        BIT $C050        ; graphics
        BIT $C056        ; low resolution
        BIT $C053        ; four lines of text`

export const ping = `; Sound by alternating the speaker cone.
PING:   LDY #48
EDGE:   BIT $C030
        LDX #115
HOLD:   DEX
        BNE HOLD
        DEY
        BNE EDGE
        RTS`

// Fill 40 × 40 colored blocks, leaving the last four text rows alone.
export function backdrop(pixel: (x: number, y: number) => number) {
  const rows = numbers(20)
  return `SCENE:  LDX #39
FIELD:
${rows.map(row => `        LDA ART${row},X
        STA ${at(row)},X`).join('\n')}
        DEX
        BPL FIELD
        RTS

; Forty bytes per row. The high four bits
; give the color of each lower block.
${rows.map(row => {
    const pair = numbers(40).map(x => pixel(x, row * 2) | (pixel(x, row * 2 + 1) << 4))
    return `ART${row}:  ${bytes(pair.slice(0, 20))}
        ${bytes(pair.slice(20))}`
  }).join('\n')}`
}
