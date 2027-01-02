import type { Program } from '../../../src/computer'
import { harbor } from './harbor'

// Pre-position screen codes in the object image. Messages remain visible
// when visitors step through the code or open a program before running it.
function row(y: number, message: string, color: number, x = Math.floor((40 - message.length) / 2)) {
  const graphic: Record<string, number> = { '/': 47, '\\': 77, '|': 93, '_': 100 }
  const cells = Array.from(message, char => graphic[char] ?? (char.charCodeAt(0) & 63))
  const at = y * 40 + x
  return `; ${message}
.org $${(0x400 + at).toString(16)}
  .byte ${cells.join(',')}
.org $${(0xd800 + at).toString(16)}
  .byte ${cells.map(() => color).join(',')}`
}

function title(name: string, controls: string, border = 6) {
  return `.org $D020
  .byte ${border},0
${row(2, name, 7)}
${row(4, '----------------------------------', 14)}
${row(20, '----------------------------------', 14)}
${row(22, controls, 3)}`
}

const directions = `; Port 2 is active low. Return a key code in A.
INPUT:
  JSR $FFE4
  CMP #145
  BEQ UP
  CMP #17
  BEQ DOWN
  CMP #157
  BEQ LEFT
  CMP #29
  BEQ RIGHT
  CMP #0
  BNE ENDKEY
  LDA $DC00
  LSR
  BCC UP
  LSR
  BCC DOWN
  LSR
  BCC LEFT
  LSR
  BCC RIGHT
  LSR
  BCC FIRE
  LDA #0
ENDKEY:
  RTS
UP:
  LDA #'W'
  RTS
DOWN:
  LDA #'S'
  RTS
LEFT:
  LDA #'A'
  RTS
RIGHT:
  LDA #'D'
  RTS
FIRE:
  LDA #' '
  RTS

; Approximate key repeat delay
DELAY:
  LDY #36
HOLD:
  LDX #0
TICK:
  DEX
  BNE TICK
  DEY
  BNE HOLD
  RTS`

const maze = [
  '####################',
  '#    #     #       #',
  '###  # ### # ####  #',
  '#   ## #   #   ##  #',
  '#      #     #    @#',
  '####################',
]
const courier = `; Pocket courier / reach the green diamond
; One row is 40 bytes, even in this narrow maze.
.org $0801
POS = $FB
MAP = $054A
INK = $D94A
  LDA #41
  STA POS
DRAW:
  LDX POS
  LDA #81
  STA MAP,X
  LDA #7
  STA INK,X
  JSR DELAY
READ:
  JSR INPUT
  LDX POS
  CMP #'A'
  BNE EAST
  DEX
  JMP TRY
EAST:
  CMP #'D'
  BNE NORTH
  INX
  JMP TRY
NORTH:
  CMP #'W'
  BNE SOUTH
  TXA
  SEC
  SBC #40
  TAX
  JMP TRY
SOUTH:
  CMP #'S'
  BNE READ
  TXA
  CLC
  ADC #40
  TAX
TRY:
  LDA MAP,X
  CMP #160
  BEQ READ
  LDY POS
  STX POS
  LDA #32
  STA MAP,Y
  LDA MAP,X
  CMP #90
  BNE DRAW
  LDA #83
  STA MAP,X
  LDA #5
  STA $D020
  LDX #8
WIN:
  LDA MSG,X
  AND #63
  STA $06B7,X
  DEX
  BPL WIN
  BRK
MSG: .text "DELIVERED"

${directions}

${title('P O C K E T   C O U R I E R', 'W A S D   /   JOYSTICK IN PORT 2')}
${row(6, 'GUIDE THE DOT TO THE DIAMOND', 1)}
; 160 is a reverse space, 90 is the goal.
${maze.map((line, i) => `.org MAP+${i * 40}
  .byte ${[...line].map(c => c === '#' ? 160 : c === '@' ? 90 : 32).join(',')}
.org INK+${i * 40}
  .byte ${[...line].map(c => c === '@' ? 13 : i % 2 ? 14 : 6).join(',')}`).join('\n')}`

const lock = `; Signal lock / press fire inside the green window
.org $0801
POS = $FB
  LDA #0
  STA POS
NEXT:
  LDX POS
  LDA #81
  STA $0595,X
  LDY #11
SCAN:
  JSR $FFE4
  CMP #' '
  BEQ TEST
  LDA $DC00
  AND #16
  BEQ TEST
  LDX #128
WAIT:
  DEX
  BNE WAIT
  DEY
  BNE SCAN
  LDX POS
  LDA #32
  STA $0595,X
  INX
  CPX #30
  BNE STORE
  LDX #0
STORE:
  STX POS
  JMP NEXT
TEST:
  LDX POS
  CPX #12
  BCC MISS
  CPX #18
  BCS MISS
  LDA #5
  STA $D020
  LDX #12
GOOD:
  LDA FOUND,X
  AND #63
  STA $0665,X
  DEX
  BPL GOOD
  BRK
MISS:
  LDA #2
  STA $D020
  LDX #12
BAD:
  LDA LOST,X
  AND #63
  STA $0665,X
  DEX
  BPL BAD
  BRK
FOUND: .text "SIGNAL LOCKED"
LOST:  .text "MISSED TARGET"

${title('S I G N A L   L O C K', 'SPACE  /  FIRE     RESTART TO RETRY', 11)}
${row(7, 'STOP THE LIGHT OVER THE GREEN BAND', 1)}
.org $05BD
  .byte ${Array(30).fill(160).join(',')}
.org $D9BD
  .byte ${Array.from({length:30}, (_,i) => i >= 12 && i < 18 ? 13 : 2).join(',')}
.org $D995
  .byte ${Array(30).fill(1).join(',')}`

const quilt = `; Mirror loom / four reflections per move
.org $0801
XPOS = $FB
YPOS = $FC
INK  = $FD
ZP   = $FE
  LDA #3
  STA INK
  LDA #4
  STA XPOS
  STA YPOS
NEXT:
  LDX YPOS
  JSR PAINT
  LDA #13
  SEC
  SBC YPOS
  TAX
  JSR PAINT
  JSR DELAY
READ:
  JSR INPUT
  CMP #'Q'
  BEQ DONE
  CMP #' '
  BNE WEST
  INC INK
  JMP NEXT
WEST:
  CMP #'A'
  BNE EAST
  LDA XPOS
  BEQ READ
  DEC XPOS
  JMP NEXT
EAST:
  CMP #'D'
  BNE NORTH
  LDA XPOS
  CMP #15
  BEQ READ
  INC XPOS
  JMP NEXT
NORTH:
  CMP #'W'
  BNE SOUTH
  LDA YPOS
  BEQ READ
  DEC YPOS
  JMP NEXT
SOUTH:
  CMP #'S'
  BNE READ
  LDA YPOS
  CMP #6
  BEQ READ
  INC YPOS
  JMP NEXT
DONE:
  BRK
PAINT:
  LDA LO,X
  STA ZP
  LDA HI,X
  STA ZP+1
  LDY XPOS
  JSR DOT
  LDA #31
  SEC
  SBC XPOS
  TAY
DOT:
  LDA #90
  STA (ZP),Y
  LDA HI,X
  CLC
  ADC #$D4
  STA ZP+1
  LDA INK
  STA (ZP),Y
  LDA HI,X
  STA ZP+1
  RTS
LO: .byte ${Array.from({length:14}, (_,i) => (0x4cc + 40*i) & 255).join(',')}
HI: .byte ${Array.from({length:14}, (_,i) => (0x4cc + 40*i) >> 8).join(',')}

${directions}

${title('M I R R O R   L O O M', 'WASD MOVE   SPACE COLOR   Q FINISH', 4)}`

const sid = `; SID workbench / one-shot test pulses on voice 1
.org $0801
  LDA #15
  STA $D418
  LDA #8
  STA $D403
  LDA #$12
  STA $D405
  LDA #$B8
  STA $D406
  LDA #14
  STA $FC
  STA $D401
  LDA #16
  STA $FB
READ:
  JSR $FFE4
  CMP #'Q'
  BEQ DONE
  CMP #'+'
  BEQ HIGHER
  CMP #'-'
  BEQ LOWER
  CMP #' '
  BEQ PLAY
  CMP #'1'
  BCC READ
  CMP #'4'
  BCS READ
  SEC
  SBC #'1'
  TAX
  LDA WAVE,X
  STA $FB
  LDA COLOR,X
  STA $D020
  JMP PLAY
HIGHER:
  LDA $FC
  CMP #60
  BCS READ
  INC $FC
  JMP PLAY
LOWER:
  LDA $FC
  CMP #3
  BCC READ
  DEC $FC
PLAY:
  LDA $FC
  STA $D401
  LDA $FB
  STA $D404
  ORA #1
  STA $D404
  LDX #29
METER:
  LDA #32
  STA $065D,X
  DEX
  BPL METER
  LDA $FC
  LSR
  TAX
  DEX
FILL:
  LDA #160
  STA $065D,X
  DEX
  BPL FILL
  JMP READ
DONE:
  BRK
WAVE:  .byte 16,32,64
COLOR: .byte 6,4,2

${title('S I D   W O R K B E N C H', 'SPACE TEST    + / - PITCH    Q END')}
${row(7, '1   TRIANGLE     /\\/\\/\\/\\/\\/\\', 3)}
${row(9, '2   SAWTOOTH     /|/|/|/|/|/|', 4)}
${row(11,'3   PULSE        _|-|_|-|_|-|', 10)}
${row(14, 'LOW                       HIGH', 1)}
${row(18, 'VOICE 1    /    GATE $D404', 12)}`

const postcard = `; Typewriter / KERNAL screen and keyboard entry points
.org $0801
CLEAR:
  LDA #147
  JSR $FFD2
  LDX #0
HEADER:
  LDA MSG,X
  BEQ WRITE
  JSR $FFD2
  INX
  BNE HEADER
WRITE:
  LDA #0
  STA $CC       ; show the cursor
READ:
  JSR $FFE4
  BEQ READ
  CMP #'@'
  BEQ CLEAR
  CMP #'*'
  BNE PRINT
  INC $0286
  LDA $0286
  AND #15
  CMP #6
  BNE SHOW
  INC $0286
SHOW:
  LDA $0286
  STA $D020
  JMP READ
PRINT:
  JSR $FFD2
  JMP READ
MSG: .byte 5,"        S E A S I D E   P O S T",13
     .byte 159,"    * COLOR   @ CLEAR   RETURN LINE",13
     .byte 154,"----------------------------------------"
     .byte 158,13,0
.org $D020
  .byte 14,6`

const disk = `; Disk lens / museum transfer window
; Block number low and high at $DF01 and $DF02.
; Command 1 reads into $C000. Nonzero status fails.
.org $0801
  LDA #0
  STA $DF01
  STA $DF02
FETCH:
  LDA #1
  STA $DF00
  LDA $DF00
  BEQ GOOD
  LDA #2
  STA $D020
  LDX #14
ERROR:
  LDA PROMPT,X
  AND #63
  STA $04FD,X
  DEX
  BPL ERROR
  JMP READ
GOOD:
  LDA #5
  STA $D020
  LDA #32
  LDX #14
BLANK:
  STA $04FD,X
  DEX
  BPL BLANK
  LDA $DF01
  LSR
  LSR
  LSR
  LSR
  TAX
  LDA HEX,X
  STA $04FA
  LDA $DF01
  AND #15
  TAX
  LDA HEX,X
  STA $04FB
  LDA #$44
  STA $FB
  LDA #$05
  STA $FC
  LDX #0
LINE:
  LDY #0
BYTE:
  LDA $C000,X
  CMP #32
  BCC DOT
  CMP #96
  BCC UPPER
  CMP #97
  BCC DOT
  CMP #123
  BCS DOT
  AND #31
  JMP PLACE
UPPER:
  AND #63
  JMP PLACE
DOT:
  LDA #46
PLACE:
  STA ($FB),Y
  INX
  INY
  CPY #32
  BNE BYTE
  LDA $FB
  CLC
  ADC #40
  STA $FB
  BCC NEXT
  INC $FC
NEXT:
  CPX #0
  BNE LINE
READ:
  JSR $FFE4
  CMP #'Q'
  BEQ DONE
  CMP #'R'
  BEQ RETRY
  CMP #'N'
  BNE BACK
  INC $DF01
  JMP FETCH
BACK:
  CMP #'P'
  BNE READ
  LDA $DF01
  BEQ READ
  DEC $DF01
RETRY:
  JMP FETCH
DONE:
  BRK
PROMPT: .text "CHECK DISK / R "
HEX: .byte "0123456789",1,2,3,4,5,6

${title('D I S K   L E N S', 'P PREV    N NEXT    R READ    Q END')}
${row(6, 'BLOCK $', 1, 3)}
${row(18, '256 BYTES   /   UPPERCASE PREVIEW', 12)}`

const prism = `; Prism / high-resolution bitmap test
; VIC bitmap = $2000. Each 8 x 8 cell has a
; pair of colors in the screen byte at $0400.
.org $0801
  LDA #$18
  STA $D018
  LDA #$3B
  STA $D011
  LDX #0
PAINT:
  TXA
  AND #7
  TAY
  LDA TILE,Y
${Array.from({length:32}, (_,i) => '  STA $' + (0x2000 + 256*i).toString(16) + ',X').join('\n')}
  INX
  BNE PAINT
  LDA #0
  STA $FB
FRAME:
  LDX #0
PLOT:
  TXA
  CLC
  ADC $FB
  AND #15
  TAY
  LDA PALETTE,Y
  STA $0400,X
  STA $0500,X
  STA $0600,X
  STA $0700,X
  INX
  BNE PLOT
  JSR $FFE4
  CMP #'Q'
  BEQ DONE
  CMP #' '
  BNE MOVE
  LDA $D016
  EOR #16
  STA $D016
MOVE:
  INC $FB
  LDY #14
ROW:
  LDX #0
WAIT:
  DEX
  BNE WAIT
  DEY
  BNE ROW
  JMP FRAME
DONE:
  BRK
TILE: .byte 24,60,126,255,255,126,60,24
PALETTE:
  .byte $06,$64,$4A,$A8,$87,$71,$17,$78
  .byte $8A,$A4,$46,$63,$31,$13,$36,$60`

export const programs: Program[] = [
  {
    id: 'hello', name: 'Harbor lights', medium: 'floppy', source: harbor, keys: 'Q',
    description: 'Send a signal from the lighthouse as a striped sailboat crosses the harbor.',
    brief: 'Watch the sailboat cross the sunset. Press Fire to signal the harbor, or Q to drop anchor.',
    instructions: 'Run to set sail. Press the joystick fire button or Space to flash the sky and sound a short signal. Q drops anchor. The program moves a multicolor sprite above a landscape made of custom 8 × 8 tiles. In Workbench, watch $D000 and $D010 as the sprite crosses position 255.',
  },
  {
    id: 'game', name: 'Pocket courier', medium: 'floppy', category: 'Games', source: courier, keys: 'WASD',
    description: 'Navigate the blue alleys and deliver a parcel to the green diamond.',
    brief: 'Steer the yellow dot to the green diamond with the joystick or W, A, S and D.',
    instructions: 'Steer the yellow dot with the joystick, arrow keys or W, A, S and D. The courier stops at walls. A heart marks a successful delivery. Watch how the listing adds 40 to a screen address to move down by one row.',
  },
  {
    id: 'signal', name: 'Signal lock', medium: 'magazine', category: 'Games', source: lock,
    description: 'Catch the moving light above the green band with one press of Fire.',
    brief: 'Tap Fire as the white dot crosses the green band. You get one shot per run.',
    instructions: 'Press Fire or Space when the white dot is over the green band. You get one attempt per run. Choose Restart for another try. Change LDY #11 in the listing to adjust the sweep speed.',
  },
  {
    id: 'loom', name: 'Mirror loom', medium: 'floppy', source: quilt, keys: 'WASDQ',
    description: 'Draw with four linked pens that mirror every move.',
    brief: 'Move the joystick to draw a mirrored pattern. Fire changes ink. Q freezes the picture.',
    instructions: 'Use the joystick, arrow keys or W, A, S and D to move the upper-left pen. The other three draw its reflections. Press Fire or Space to change ink. Black erases. Q freezes your pattern.',
  },
  {
    id: 'sid', name: 'SID workbench', medium: 'magazine', source: sid, keys: '123+-Q',
    description: 'Compare three oscillator shapes through short test pulses.',
    brief: 'Turn sound on. Tap 1, 2 or 3 for a test pulse, then + or − to change pitch. Q stops.',
    instructions: 'Turn museum sound on. Choose 1 for triangle, 2 for sawtooth or 3 for pulse. Press + or - to change frequency. Space repeats the test and Q stops. The meter shows the high frequency byte. The museum approximates these SID gate pulses with browser oscillators.',
  },
  {
    id: 'post', name: 'Seaside post', medium: 'listing', source: postcard, cursor: true,
    description: 'Write a colorful postcard with the keyboard and the screen editor.',
    brief: 'Type a postcard. Press * for another ink color, Return for a new line and @ to clear.',
    instructions: 'Type a note. Return starts a line, Backspace erases, * changes ink and @ clears the page. The block marks the cursor. Use the arrows on your keyboard or below the screen to move it. The next character appears there. The message lasts until you restart or load another program.',
  },
  {
    id: 'disk', name: 'Disk lens', medium: 'floppy', source: disk, keys: 'NPRQ',
    description: 'Inspect 256 bytes at a time on a mounted disk.',
    brief: 'Look for MC01 in the first block. N and P turn pages, R reads again and Q stops.',
    instructions: 'Mount a museum disk, then run Disk lens. R reads again, N and P browse the first 256 blocks, and Q stops. Look for MC01 in block 00. Periods stand for nonprinting bytes. A red border marks a failed read and preserves the last successful view. The museum transfer window substitutes for drive firmware.',
  },
  {
    id: 'prism', name: 'Prism', medium: 'magazine', source: prism, keys: ' Q',
    description: 'Switch a moving pattern between two VIC-II bitmap modes.',
    brief: 'Press Space to double the pixel width and change colors. Press Q to hold the pattern.',
    instructions: 'Press Space to change between fine diamonds and double-width multicolor pixels. Q freezes the pattern. Edit the eight bytes under TILE to redesign the repeating shape. Each byte draws a single row.',
  },
]
