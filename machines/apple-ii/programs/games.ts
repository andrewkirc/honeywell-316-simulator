import { at, backdrop, captions, key, mixed, numbers, ping, rowTable } from './routines'
import { textRow } from '../video'

const orchard = backdrop((x, y) => {
  const side = Math.min(x, 39 - x)
  const seed = (x * 29 + y * 41) % 13
  if (y >= 38) return y === 38 && seed < 3 ? 13 : 4
  if (y >= 34) return 12
  if (y < 4 || side < 6 && y < 12 - side + seed % 3) {
    if (y === 2 && (x === 3 || x === 12 || x === 22 || x === 29 || x === 36)) return 1
    return (seed + (y > 3 ? 3 : y)) % 13 < 5 ? 12 : 4
  }
  if (side < 6 && y > 28 - side + seed % 4) return seed < 2 ? 12 : 4
  if (side < 3 || side + y < 15 && side < 5) return side === 2 && seed < 8 ? 9 : 8
  if (side < 6 && (y === 16 || y === 17 && side > 3)) return 15
  return 7
})

const rail = backdrop((x, y) => {
  const wheel = (x + 6) % 9
  if (y === 35) return 10
  if (y === 36) return x % 3 === 0 ? 8 : 0
  if (y === 31) return x >= 3 && x < 37 ? 8 : 0
  if (x >= 3 && x < 37 && y >= 32 && y <= 34) {
    if (wheel === 1 || wheel === 5) return y === 33 ? 15 : 5
    if (wheel <= 6 && y === 33) return 5
  }
  if (y === 17 && x >= 3 && x < 37 && wheel < 7) return 10
  if (y === 16 && x >= 3 && x < 37 && wheel < 7) return 5
  return 0
})

export const catchGame = `; Orchard catch / Apple II
; $10 previous dial mark, $11 basket center,
; $12 target column, $13 height, $14 score.
        .org $0800
${mixed}
        JSR CAPTIONS
        JSR SCENE
        LDA #$FF
        STA $10
        LDA #0
        STA $14
        JSR POLL

; Begin each round with the next apple.
READY:  LDX $14
        LDA FRUIT,X
        STA $12
        LDA #2
        STA $13
        JSR RED
AIM:    JSR POLL
        LDA $C000
        BPL BUTTON
        BIT $C010
        CMP #$C7          ; G
        BEQ FALL
        CMP #$A0          ; space
        BEQ FALL
BUTTON: LDA $C061
        BPL AIM

FALL:   JSR POLL
        LDY #14
SLOW:   LDX #0
AGAIN:  DEX
        BNE AGAIN
        DEY
        BNE SLOW
        JSR ERASE
        INC $13
        LDA $13
        CMP #16
        BEQ LANDED
        JSR RED
        JMP FALL

; Five columns count, including both handles.
LANDED: LDA $11
        SEC
        SBC $12
        CLC
        ADC #2
        CMP #5
        BCS READY
        JSR PING
        INC $14
        LDA $14
        ORA #$B0
        STA ${at(20, 30)}
        CMP #$B5
        BNE READY
        LDX #39
WIN:    LDA BASKET,X
        ORA #$80
        STA ${at(22)},X
        DEX
        BPL WIN
        BRK

; Draw two rows, each three bytes across.
; Use sky blue to erase the old position.
ERASE:  LDX #6
        BNE PAINT
RED:    LDX #0
PAINT:  LDY $13
        JSR SLICE
        LDY $13
        INY
SLICE:  LDA ROWSLO,Y
        STA $18
        LDA ROWSHI,Y
        STA $19
        LDY $12
        DEY
        JSR DOT
        JSR DOT
DOT:    LDA SHAPE,X
        STA ($18),Y
        INX
        INY
        RTS
SHAPE:  .byte $17,$14,$1C,$19,$11,$11
        .byte $77,$77,$77,$77,$77,$77

; Count 11-cycle passes until timer 0 drops.
POLL:   LDY #0
        BIT $C070
TIMER:  LDA $C064
        BPL MARK
        INY
        BNE TIMER
MARK:   TYA
        LSR A
        LSR A
        LSR A
        CMP $10
        BEQ CHECK
        STA $10
        CLC
        ADC #4
        STA $11
CHECK:  LDA $C000
        CMP #$C1          ; A, one step left
        BNE EAST
        BIT $C010
        LDA $11
        CMP #3
        BCC SHOW
        DEC $11
        JMP SHOW
EAST:   CMP #$C4          ; D, one step right
        BNE SHOW
        BIT $C010
        LDA $11
        CMP #37
        BCS SHOW
        INC $11
SHOW:   LDA $11
        CMP $15
        BEQ SAME
        STA $15
        LDX #39
        LDA #$CC
CLEAR:  STA ${at(17)},X
        STA ${at(18)},X
        DEX
        BPL CLEAR
        LDX $11
        LDA #$8D
        STA ${at(17, -2)},X
        STA ${at(17, -1)},X
        STA ${at(17)},X
        STA ${at(17, 1)},X
        STA ${at(17, 2)},X
        LDA #$89
        STA ${at(18, -1)},X
        STA ${at(18)},X
        STA ${at(18, 1)},X
SAME:   RTS

FRUIT:  .byte 8,27,13,32,18
BASKET: .text "         ALL FIVE IN THE BASKET!        "
${rowTable(numbers(18).map(i => textRow(i)))}
${captions({ 20: '  ORCHARD CATCH       SCORE   0 / 5     ', 22: 'PADDLE OR A/D    BUTTON OR G TO DROP' })}
${ping}
${orchard}`

export const shuffle = `; Paint train / Apple II
; Use A, S, D to swap adjacent panels.
        .org $0800
${mixed}
        JSR CAPTIONS
        JSR SCENE
        LDX #3
DRAW:   LDY COLUMN,X
        LDA TARGET,X
        JSR SAMPLE
        LDY COLUMN,X
        LDA PLAY,X
        JSR TILE
        LDY COLUMN,X
        LDA #$77
        STA ${at(10, 1)},Y
        STA ${at(10, 2)},Y
        STA ${at(10, 4)},Y
        STA ${at(10, 5)},Y
        STA ${at(11, 1)},Y
        STA ${at(11, 2)},Y
        STA ${at(11, 4)},Y
        STA ${at(11, 5)},Y
        DEX
        BPL DRAW

; Is each car in place?
        LDX #3
MATCH:  LDA PLAY,X
        CMP TARGET,X
        BNE MORE
        DEX
        BPL MATCH
        JSR PING
        LDX #39
WON:    LDA DONE,X
        ORA #$80
        STA ${at(22)},X
        DEX
        BPL WON
        BRK
MORE:   JSR KEY
        LDX #2
FIND:   CMP BUTTONS,X
        BEQ SWAP
        DEX
        BPL FIND
        BMI MORE
SWAP:   LDA PLAY,X
        PHA
        LDA PLAY+1,X
        STA PLAY,X
        PLA
        STA PLAY+1,X
        LDX #3
        JMP DRAW

SAMPLE: JSR SWATCH
        JSR SWATCH
        JSR SWATCH
        JSR SWATCH
        JSR SWATCH
        JSR SWATCH
SWATCH: STA ${at(2)},Y
        STA ${at(3)},Y
        STA ${at(4)},Y
        INY
        RTS
TILE:   JSR STRIPE
        JSR STRIPE
        JSR STRIPE
        JSR STRIPE
        JSR STRIPE
        JSR STRIPE
STRIPE:
${numbers(6).map(i => `        STA ${at(i + 9)},Y`).join('\n')}
        PHA
        ORA #$80
        AND #$8F
        STA ${at(15)},Y
        PLA
        INY
        RTS

TARGET:  .byte $11,$99,$DD,$66
PLAY:    .byte $DD,$11,$66,$99
COLUMN:  .byte 3,12,21,30
BUTTONS: .text "ASD"
DONE:    .text "      MATCHED! READY FOR DEPARTURE.     "
${captions({ 20: 'A        S        D', 22: 'MATCH THE SMALL ROW BY SWAPPING PAIRS' })}
${key}
${ping}
${rail}`
