import { at, bytes, captions, key, mixed, numbers, ping, rowTable } from './routines'
import { hiresRow, textRow } from '../video'

// Each small 6502 routine calculates one row of the same business sheet.
function crate(row: number, kind: number) {
  return `        LDA COUNT+${kind}
        TAX
        ORA #$B0
        STA ${at(row, 22)}
        LDA #0
        CPX #0
        BEQ TOTAL${kind}
MUL${kind}:   CLC
        ADC PRICE+${kind}
        DEX
        BNE MUL${kind}
TOTAL${kind}: PHA
        JSR DIGITS
        STX ${at(row, 31)}
        STA ${at(row, 32)}
        PLA
        CLC
        ADC $10
        STA $10`
}

export const ledger = `; Market math / Apple II
; A one-sheet calculator for a weekend stall.
        .org $0800
        JSR CAPTIONS
        LDA #0
        STA $11
AGAIN:  LDA #0
        STA $10
        SED              ; decimal arithmetic
${crate(7, 0)}
${crate(9, 1)}
${crate(11, 2)}
        LDA $10
        JSR DIGITS
        STX ${at(15, 31)}
        STA ${at(15, 32)}
        CLD

; A, S and D select the line to change.
        LDA #$A0
        STA ${at(7, 20)}
        STA ${at(9, 20)}
        STA ${at(11, 20)}
        LDY $11
        LDA #$BE
        CPY #1
        BEQ PEARS
        CPY #2
        BEQ HONEY
        STA ${at(7, 20)}
        JMP ASK
PEARS:  STA ${at(9, 20)}
        JMP ASK
HONEY:  STA ${at(11, 20)}
ASK:    JSR KEY
        CMP #'0'
        BCC ASK
        CMP #':'
        BCS ROW
        AND #$0F
        STA COUNT,Y
        JMP AGAIN
ROW:    LDX #2
PICK:   CMP LETTER,X
        BEQ FOUND
        DEX
        BPL PICK
        BMI ASK
FOUND:  STX $11
        JMP AGAIN

; BCD in A, two display characters out in X,A.
DIGITS: PHA
        LSR A
        LSR A
        LSR A
        LSR A
        ORA #$B0
        TAX
        PLA
        AND #$0F
        ORA #$B0
        RTS

PRICE:  .byte 2,3,5
COUNT:  .byte 6,4,2
LETTER: .text "ASD"
${captions({
  2: 'M A R K E T   M A T H',
  4: '     GOODS      EACH  QTY    TOTAL      ',
  5: '-----------------------------------',
  7: '   A APPLES     $2            $         ',
  9: '   S PEARS      $3            $         ',
  11: '   D HONEY      $5            $         ',
  13: '-----------------------------------',
  15: '     WEEKEND SALES            $         ',
  19: 'A, S OR D CHOOSES A ROW',
  20: 'TYPE A NUMBER FROM 0 TO 9',
})}
${key}`

export const card = `; Letterpress / Apple II
; A banner with normal and inverse type.
        .org $0800
        JSR CAPTIONS
        LDX #31
        LDA #$20         ; inverse spaces
STRIP:  STA ${at(12, 4)},X
        DEX
        BPL STRIP
        LDX #0
LOOP:   LDA #$20
        STA ${at(7, 4)},X
        JSR KEY
        CMP #13
        BEQ DONE
        CMP #8
        BEQ RUBOUT
        CMP #32
        BCC LOOP
        CMP #96
        BCS LOOP
        CPX #32
        BCS LOOP
        ORA #$80
        STA ${at(7, 4)},X
        AND #$3F
        STA ${at(12, 4)},X
        INX
        JMP LOOP
RUBOUT: CPX #0
        BEQ LOOP
        LDA #$A0
        STA ${at(7, 4)},X
        DEX
        LDA #$20
        STA ${at(12, 4)},X
        JMP LOOP
DONE:   LDA #$A0
        STA ${at(7, 4)},X
        JSR PING
        BRK
${captions({ 2: 'L E T T E R P R E S S', 5: 'TYPE A SHORT MESSAGE', 10: 'INVERSE PROOF', 19: 'LEFT ARROW ERASES', 20: 'RETURN SETS THE TYPE' })}
${key}
${ping}`

// Deliberately expose ordinary Apple screen addresses in the listing.
export const loom = `; Phase room / Apple II Revision 0 video
; Adjacent dots are white. Single dots draw
; violet or green according to column parity.
        .org $0800
        JSR CAPTIONS
        BIT $C050
        BIT $C053
        BIT $C057
        LDA #0
        STA $10
        STA $11
DRAW:   LDX #159
LINE:   LDA ROWSLO,X
        STA $18
        LDA ROWSHI,X
        STA $19
        TXA
        LSR A
        TAY
        LDA RIPPLE,Y
        STA $12
        LDY #39

; A color band spans four consecutive bytes.
BAND:   TYA
        CLC
        ADC $12
        AND #7
        EOR $10
        ORA $11
        STX $13
        TAX
        LDA COLORS,X
        STA ($18),Y
        LDX $13
        DEY
        BPL BAND
        DEX
        CPX #$FF
        BNE LINE
MORE:   JSR KEY
        CMP #'P'
        BNE WHITE
        LDA $10
        EOR #1
        STA $10
        JMP DRAW
WHITE:  CMP #'W'
        BNE MORE
        LDA $11
        EOR #8
        STA $11
        JMP DRAW

COLORS: .byte $55,$2A,$55,$2A,$2A,$55,$2A,$55
        .byte $7F,$7F,$00,$00,$7F,$7F,$00,$00
RIPPLE: ${bytes(numbers(80).map(i => 2 * Math.round(3 + 3 * Math.sin(i * Math.PI / 20))))}
${rowTable(numbers(160).map(i => hiresRow(i)))}
${captions({20: 'P H A S E   R O O M   /   280 X 160', 22: 'P  SWAP COLORS     W  BLACK AND WHITE'})}
${key}`

export const paint = `; Tile studio / Apple II
; Stamp two blocks of the same color per byte.
        .org $0800
${mixed}
        JSR CAPTIONS
        LDA #$DD
        STA $10
CLEAR:  LDX #39
        LDA #0
FILL:
${numbers(20).map(i => `        STA ${at(i)},X`).join('\n')}
        DEX
        BPL FILL
        LDX #15
        LDY #30
PALETTE:
        LDA INK,X
        STA ${at(18, 4)},Y
        STA ${at(18, 5)},Y
        DEY
        DEY
        DEX
        BPL PALETTE
        JSR DIALS
        LDX #10
        LDY #20
DRAW:   STX $12
        LDX #31
        LDA #0
BLANK:  STA ${at(17, 4)},X
        DEX
        BPL BLANK
        LDA $10
        AND #$0F
        ASL A
        TAX
        LDA #$F0
        STA ${at(17, 4)},X
        STA ${at(17, 5)},X
        LDX $12
        JSR STAMP
WAIT:   JSR TRACE
        LDA $C062
        CMP $1E
        BEQ BUTTON
        STA $1E
        CMP #0
        BEQ BUTTON
        JSR STAMP
BUTTON: LDA $C061
        CMP $1F
        BEQ TYPE
        STA $1F
        CMP #0
        BNE NEXT
TYPE:   LDA $C000
        BPL WAIT
        BIT $C010
        AND #$7F
        CMP #'C'
        BNE UP
NEXT:   LDA $10
        CLC
        ADC #$11
        BCC COLOR
        LDA #0
COLOR:  STA $10
        JMP DRAW
UP:     CMP #'I'
        BNE DOWN
        CPX #0
        BEQ WAIT
        DEX
        JMP DRAW
DOWN:   CMP #'M'
        BNE LEFT
        CPX #16
        BEQ WAIT
        INX
        JMP DRAW
LEFT:   CMP #'J'
        BNE RIGHT
        CPY #0
        BEQ WAIT
        DEY
        JMP DRAW
RIGHT:  CMP #'K'
        BNE RESET
        CPY #39
        BEQ WAIT
        INY
        JMP DRAW
RESET:  CMP #'X'
        BEQ WIPE
        JMP WAIT
WIPE:   JMP CLEAR

; Button two turns the brush into an eraser.
STAMP:  LDA ROWSLO,X
        STA $14
        LDA ROWSHI,X
        STA $15
        LDA #0
        BIT $C062
        BMI MARK
        LDA $10
MARK:   STA ($14),Y
        RTS

; Sample both axes without disturbing the
; keyboard cursor until a dial actually moves.
TRACE:  STX $18
        STY $19
        JSR DIALS
        LDX $18
        LDY $19
        LDA $16
        CMP $1A
        BEQ VERT
ALONG:  CPY $16
        BEQ VERT
        BCC EAST
        DEY
        JMP DOTX
EAST:   INY
DOTX:   JSR STAMP
        JMP ALONG
VERT:   LDA $17
        CMP $1B
        BEQ END
ACROSS: CPX $17
        BEQ END
        BCC SOUTH
        DEX
        JMP DOTY
SOUTH:  INX
DOTY:   JSR STAMP
        JMP ACROSS
END:    RTS

; $C070 starts both timers. Measure each
; with a separate trigger and 11-cycle loop.
DIALS:  LDA $16
        STA $1A
        LDA $17
        STA $1B
        LDY #0
        BIT $C070
P0:     LDA $C064
        BPL XPOS
        INY
        BNE P0
XPOS:   LDA COLS,Y
        STA $16
        LDY #0
        BIT $C070
P1:     LDA $C065
        BPL YPOS
        INY
        BNE P1
YPOS:   LDA LINES,Y
        STA $17
        RTS

COLS:   ${bytes(numbers(256).map(i => (i * 40) >>> 8))}
LINES:  ${bytes(numbers(256).map(i => (i * 17) >>> 8))}
INK:    ${bytes(numbers(16).map(x => x * 17))}
${rowTable(numbers(20).map(i => textRow(i)))}
${captions({ 20: 'DIAL 1  ACROSS     DIAL 2  DOWN', 22: 'FIRE 1  NEXT INK     FIRE 2  ERASE' })}`

export const lens = `; Sector lens / Apple II + Disk II
; Museum transfer service in vacant slot 7.
; Read a sector to RAM $1000-$10FF.
        .org $0800
        JSR CAPTIONS
        LDA #$10
        STA $C0F2        ; destination page
FIRST:  LDA #0
        STA $C0F0        ; sector low
        STA $C0F1        ; sector high
READ:   LDA #0
        STA $12          ; start at byte zero
        LDA #1
        STA $C0F3
        LDA $C0F3
        BPL GOOD
        LDX #21
ERROR:  LDA EMPTY,X
        ORA #$80
        STA ${at(2, 9)},X
        DEX
        BPL ERROR
        BRK
GOOD:   LDA $C0F1
        ORA #$B0
        STA ${at(2, 23)}
        LDA $C0F0
        JSR HEX
        STX ${at(2, 24)}
        STA ${at(2, 25)}
PAGE:   LDA $12
        STA $10
        ASL A
        LDA #$B1
        ADC #0
        STA ${at(23, 12)}
        LDA #0
        STA $11
ROW:    LDX $11
        LDA ROWSLO,X
        STA $16
        LDA ROWSHI,X
        STA $17
        LDY #0
BYTE:   LDX $10
        LDA $1000,X
        JSR HEX
        PHA
        TXA
        STA ($16),Y
        INY
        PLA
        STA ($16),Y
        INY
        INY
        INC $10
        CPY #24
        BNE BYTE
        LDY #26
        LDA $10
        SEC
        SBC #8
        TAX
ASCII:  LDA $1000,X
        CMP #32
        BCC DOT
        CMP #127
        BCS DOT
        CMP #96
        BCC WRITE
        AND #$DF
        JMP WRITE
DOT:    LDA #'.'
WRITE:  ORA #$80
        STA ($16),Y
        INX
        INY
        CPY #34
        BNE ASCII
        INC $11
        LDA $11
        CMP #16
        BNE ROW

NEXT:   JSR KEY
        CMP #'N'
        BNE PREV
        INC $C0F0
        BNE CHECK
        INC $C0F1
CHECK:  LDA $C0F1
        BEQ MOVE
        LDA $C0F0
        CMP #199         ; 455 = $1C7
        BCS RESET
MOVE:   JMP READ
PREV:   CMP #'P'
        BNE FLIP
        LDA $C0F0
        BNE BACK
        LDA $C0F1
        BNE BORROW
        LDA #1           ; wrap to sector 454
        STA $C0F1
        LDA #198
        STA $C0F0
        JMP READ
BORROW: DEC $C0F1
BACK:   DEC $C0F0
        JMP READ
FLIP:   CMP #'F'
        BNE ZERO
        LDA $12
        EOR #$80
        STA $12
        JMP PAGE
ZERO:   CMP #'R'
        BNE NEXT
RESET:  JMP FIRST

HEX:    PHA
        LSR A
        LSR A
        LSR A
        LSR A
        JSR DIGIT
        TAX
        PLA
        AND #$0F
DIGIT:  CMP #10
        BCC NUMBER
        CLC
        ADC #7
NUMBER: CLC
        ADC #$B0
        RTS
EMPTY:  .text "INSERT A DISK AND RUN "
${rowTable(numbers(16).map(y => textRow(y + 4) + 3))}
${captions({ 0: 'S E C T O R   L E N S', 2: '             SECTOR   $000              ', 21: 'N NEXT    P PREV    F FLIP    R ZERO', 23: '       PAGE 1/2    HEX AND TEXT         ' })}
${key}`
