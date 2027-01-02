import type { Program } from '../../../src/computer'

// Typeset data for the assembler. ORG and DB leave each first frame in
// ordinary editable video RAM even when the operator has yet to press Run.
// Every subsequent change, including scrolling, is made by Z80 instructions.
function addr(y: number, x = 0) {
  return '0' + (0xf000 + y * 128 + x).toString(16).toUpperCase() + 'H'
}

function data(value: string) {
  return value.match(/[ -~]+|[^ -~]/g)!.map(run => run.charCodeAt(0) < 32 || run.charCodeAt(0) > 126
    ? run.charCodeAt(0) : '"' + run + '"').join(',')
}

function at(y: number, x: number, s: string) {
  if (!s) return ''
  if (x < 0 || x + s.length > 128 || y < 0 || y > 31) throw Error('Bad screen position: ' + s)
  return `        ORG ${addr(y, x)}
        DB ${data(s)}`
}

function center(y: number, s: string) {
  return at(y, Math.floor((52 - s.length) / 2), s)
}

const rule = '------------------------------------------------'
const banner = (s: string) => center(1, s) + '\n' + center(2, rule)
const start = `        ORG 4000H
        LD SP,0EFFFH
        OUT (0),A       ; expose I/O beneath our code`
const key = `; Museum key queue. Zero means no key yet.
KEY:    IN A,(10H)
        OR A
        JR Z,KEY
        RET`
const pan = `; A = left column. Twelve blank clocks precede
; the first character, but the counter latches early.
PAN:    SUB 11
        ADD A,A
        OR 1            ; keep single density
        LD (2C00H),A
        RET`
const bell = `BELL:   LD A,32
        LD (2C02H),A    ; PB5 gates the alarm
        XOR A
        LD (2C02H),A
        RET`

const full = '\x16', upper = '\x17', lower = '\x18'
const title = '     N I G H T   F E R R Y       /       BRIDGE    '
const guide = '   A  West     D  East     P  Pause     H  Horn    '
const vessel = [
  '      .    o     _          ',
  '              __|#|__       ',
  '          ___|_[]_[]_|___   ',
  '        _|_o_o_o_o_o_o_o_|_ ',
  '  .-~~~  \\================/  ',
].map(row => row.padEnd(28))
const wake = vessel.map(s => s.replace('.    o', ' o  . ').replace('.-~~~', '~~ -~'))
function shipData(frames: string[], west = false) {
  return frames.map(s => {
    const reverse = '/\\[]'
    if (west) s = [...s].reverse().map(c =>
      reverse.includes(c) ? reverse[reverse.indexOf(c) ^ 1] : c).join('')
    return '        DB "' + s + '"'
  }).join('\n')
}

// Original type-in panorama. This produces static DB statements, including
// silhouettes made from the Osborne full and half block characters.
function shoreline() {
  const coast = Array.from({ length: 24 }, () => Array<string>(128).fill(' '))
  const put = (x: number, y: number, s: string) => coast[y].splice(x, s.length, ...s)
  for (let i = 0; i < 62; i++) put((17 * i + 9) % 127, 3 + (i * 3 + (i >> 3)) % 7, i % 4 ? '.' : '+')
  put(0, 0, title)
  put(0, 1, upper.repeat(128))
  put(0, 22, lower.repeat(128))
  put(0, 23, guide)
  put(6, 4, '\x0a' + full.repeat(3) + '\x08')
  put(6, 5, full.repeat(5))
  put(6, 6, '\x15' + full.repeat(3) + '\x19')
  for (const [left, count] of [[0, 17], [52, 42], [110, 18]]) {
    for (let x = left; x < left + count; x += 3) {
      const h = 2 + ((x * 7) % 5)
      put(x, 14 - h, lower.repeat(2))
      for (let k = 1; k < h; k++) put(x, 14 - h + k, k % 2 ? '::' : full.repeat(2))
    }
  }
  for (let x = 15; x < 54; x++) {
    const distance = Math.min(Math.abs(21 - x), Math.abs(46 - x))
    const y = 4 + Math.round(5 * (1 - (1 - distance / 12) ** 2))
    put(x, y, '._'[distance % 2])
    if (x % 2 === 0) for (let j = y + 1; j < 11; j++) put(x, j, '|')
  }
  put(14, 11, upper.repeat(40))
  for (const x of [20, 45]) {
    put(x, 3, '* *')
    for (let y = 4; y < 14; y++) put(x, y, full + (y === 5 || y === 8 || y === 11 ? upper : ' ') + full)
  }
  put(60, 5, '       /\\')
  put(60, 6, '      /::\\')
  put(60, 7, '     /::::\\')
  for (let y = 8; y < 14; y++) put(64, y, '|::::|  ')
  for (let y = 7; y < 14; y++) put(102, y, '|###|')
  put(101, 6, '======='); put(101, 5, ' | * | '); put(101, 4, '  /\\  ')
  put(0, 14, '=-'.repeat(64))
  vessel.forEach((s, y) => put(12, y + 15, s))
  for (let x = 0; x < 124; x += 6) {
    put(x, 20, x % 4 ? ' -~ ' : ' ~~ ')
    put(x + 2, 21, x % 4 ? ' ..' : ' - ')
  }
  return coast.map((row, y) => at(y, 0, row.join('').trimEnd())).join('\n')
}

const ferry = `; Night ferry / Z80
; This whole waterfront is already in the screen RAM
; at the end of the listing. The PIA pans the scenery.
; Copy only the foreground and captions on each tick.
${start}
        OUT (2),A       ; select the brightness plane
        LD HL,0FA00H
        LD DE,0FA01H
        LD BC,255
        LD (HL),0
        LDIR
        LD HL,0F180H    ; dim stars between the towers
        LD DE,0F181H
        LD BC,127
        LD (HL),0
        LDIR
        OUT (3),A
TICK:   LD BC,3850     ; slow down on a faster host
DELAY:  DEC BC
        LD A,B
        OR C
        JR NZ,DELAY
        IN A,(10H)
        CP 'H'
        CALL Z,BELL
        CP 'A'
        JR Z,WEST
        CP 28
        JR Z,WEST
        CP 'D'
        JR Z,EAST
        CP 29
        JR Z,EAST
        CP 'P'
        JR Z,TOGGLE
        CP 32
        JR NZ,ADVANCE
TOGGLE: LD A,(HOLD)
        XOR 1
        LD (HOLD),A
        OR A
        LD HL,PAUSED
        JR NZ,CAPTION
        CALL LOCATION
CAPTION: LD DE,0F000H
        CALL PLACE
        JP TICK
WEST:   LD A,255
        JR SETDIR
EAST:   LD A,1
SETDIR: LD (DIR),A
        XOR A
        LD (HOLD),A
ADVANCE: LD A,(HOLD)
        OR A
        JR NZ,TICK
        LD A,(POS)
        OR A
        JR NZ,OTHER
        LD A,1
        LD (DIR),A
        JR MOVE
OTHER:  CP 76
        JR NZ,MOVE
        LD A,255
        LD (DIR),A
MOVE:   LD A,(DIR)
        LD B,A
        LD A,(POS)
        ADD A,B
        LD (POS),A
        CALL PAN
        CALL LOCATION
        LD DE,0F000H
        CALL PLACE
        LD HL,GUIDE
        LD DE,0FB80H
        CALL PLACE
        LD A,(DIR)
        BIT 7,A
        JR NZ,RETURNING
        LD A,(POS)
        AND 1
        LD HL,SHIP
        JR Z,DRAW
        LD HL,WAKE
        JR DRAW
RETURNING: LD A,(POS)
        AND 1
        LD HL,BACK
        JR Z,DRAW
        LD HL,TRAIL
DRAW:   LD DE,0F78CH
        CALL WHERE
        LD A,5
ROW:    PUSH DE
        LD BC,28
        LDIR
        POP DE
        EX DE,HL
        LD BC,128
        ADD HL,BC
        EX DE,HL
        DEC A
        JR NZ,ROW
        JP TICK

LOCATION: LD A,(POS)
        LD HL,TITLE
        CP 26
        RET C
        LD HL,HARBOR
        CP 53
        RET C
        LD HL,BEACON
        RET
PLACE:  CALL WHERE
        LD BC,52
        LDIR
        RET
WHERE:  LD A,(POS)
        ADD A,E
        LD E,A
        RET NC
        INC D
        RET

${pan}
${bell}
HOLD:   DB 0
POS:    DB 0
DIR:    DB 1
TITLE:  DB "${title.padEnd(52)}"
HARBOR: DB "${title.replace('BRIDGE', 'HARBOR').padEnd(52)}"
BEACON: DB "${title.replace('BRIDGE', 'BEACON').padEnd(52)}"
PAUSED: DB "${'     N I G H T   F E R R Y       /       PAUSED'.padEnd(52)}"
GUIDE:  DB "${guide.padEnd(52)}"
SHIP:
${shipData(vessel)}
WAKE:
${shipData(wake)}
BACK:
${shipData(vessel, true)}
TRAIL:
${shipData(wake, true)}

; Video RAM. 22, 23 and 24 are block graphics.
${shoreline()}`

// Repeated subtraction keeps all five columns aligned without a ROM.
const decimal = `; Print unsigned HL at DE, preserving the destination
; just past the final digit. The divisor is in BC.
NUMBER: LD BC,10000
        CALL DIGIT
        LD BC,1000
        CALL DIGIT
        LD BC,100
        CALL DIGIT
        LD BC,10
        CALL DIGIT
        LD BC,1
DIGIT:  LD A,'0'
DIVIDE: OR A
        SBC HL,BC
        JR C,RESTORE
        INC A
        JR DIVIDE
RESTORE: ADD HL,BC
        LD (DE),A
        INC DE
        RET`

const stock = `; Dockside orders / a four-line invoice
; IX visits unit price and quantity in pairs.
; IY advances three screen rows at a time.
${start}
RECALC: LD IX,ITEMS
        LD IY,0F280H
        LD HL,0
        LD (TOTAL),HL
        LD A,4
ITEM:   PUSH AF
        LD B,A
        LD A,(SELECT)
        CP B
        LD A,32
        JR NZ,MARK
        LD A,'>'
MARK:   LD (IY+2),A
        LD A,(IX+1)
        ADD A,'0'
        LD (IY+24),A
        LD L,(IX+0)
        LD H,0
        PUSH IY
        POP DE
        LD BC,16
        EX DE,HL
        ADD HL,BC
        EX DE,HL
        CALL NUMBER

; Multiply by counting each crate. Extend a filled
; bar one cell for each crate added to the order.
        LD C,(IX+0)
        LD B,0
        LD HL,0
        LD D,(IX+1)
        LD E,9
        PUSH IY
BAR:    LD A,D
        OR A
        LD A,32
        JR Z,EMPTY
        ADD HL,BC
        DEC D
        LD A,22
EMPTY:  LD (IY+39),A
        INC IY
        DEC E
        JR NZ,BAR
        POP IY
        LD BC,(TOTAL)
        PUSH HL
        ADD HL,BC
        LD (TOTAL),HL
        POP HL
        PUSH IY
        POP DE
        EX DE,HL
        LD BC,30
        ADD HL,BC
        EX DE,HL
        CALL NUMBER
        LD BC,384
        ADD IY,BC
        INC IX
        INC IX
        POP AF
        DEC A
        JP NZ,ITEM
        LD HL,(TOTAL)
        LD DE,0F91EH
        CALL NUMBER

WAIT:   CALL KEY
        CP 'R'
        JR Z,RESET
        CP 30
        JR Z,UP
        CP 'W'
        JR Z,UP
        CP 31
        JR Z,DOWN
        CP 'S'
        JR Z,DOWN
        SUB '0'
        CP 10
        JR NC,WAIT
        LD B,A
        LD A,4
        LD HL,ITEMS+1
        LD DE,2
        LD C,A
        LD A,(SELECT)
FIND:   CP C
        JR Z,CHANGE
        ADD HL,DE
        DEC C
        JR FIND
CHANGE: LD (HL),B
DOWN:   LD A,(SELECT)
        DEC A
        JR NZ,CHOOSE
        LD A,4
        JR CHOOSE
UP:     LD A,(SELECT)
        AND 3
        INC A
        JR CHOOSE
RESET:  LD HL,INITIAL
        LD DE,ITEMS
        LD BC,8
        LDIR
        LD A,4
CHOOSE: LD (SELECT),A
        JP RECALC
${key}
${decimal}
TOTAL:  DW 0
SELECT: DB 4
INITIAL: DB 18,3,45,2,12,6,95,1
ITEMS:  DB 18,3,45,2,12,6,95,1

${banner('D O C K S I D E    /    ORDER  0024')}
${at(3, 4, 'CARGO         USD   QTY   VALUE    CRATES')}
${['Rope', 'Lanterns', 'Charts', 'Radios'].map((s, n) => at(5 + n * 3, 4, s.toUpperCase())).join('\n')}
${center(16, rule)}
${at(18, 4, 'ORDER TOTAL             $')}
${center(21, 'W / S  Select cargo    0-9  Set quantity')}
${center(22, 'R  Restore the original order')}`

const lights = `; Pier lights / light all seven lamps
; Each bit in LAMPS drives one three-cell lantern.
; Poll address line A1 for the unshifted number row.
${start}
        LD A,1
        LD (STAGE),A
BEGIN:  LD A,(STAGE)
        ADD A,'0'
        LD (0F1A1H),A
        LD A,(STAGE)
        DEC A
        LD E,A
        LD D,0
        LD HL,SEEDS
        ADD HL,DE
        LD A,(HL)
        LD (LAMPS),A
        LD HL,PROMPT
        CALL PRINT
DRAW:   LD IX,0F405H
        LD A,(LAMPS)
        LD C,A
        LD B,7
LIGHT:  SRL C
        LD A,46
        JR NC,FILL
        LD A,22
FILL:   LD (IX+0),A
        LD (IX+1),A
        LD (IX+2),A
        LD DE,6
        ADD IX,DE
        DJNZ LIGHT
        LD A,(LAMPS)
        CP 127
        JR NZ,SCAN
        CALL BELL
        LD HL,VICTORY
        CALL PRINT
SCAN:   IN A,(11H)      ; wait for a pending contact
        OR A
        JR Z,SCAN
        LD A,(2202H)
        CPL             ; a closed switch reads low
        OR A
        JR NZ,DECODE
        IN A,(10H)      ; discard unrelated keys
        JR SCAN
DECODE: BIT 7,A
        JR NZ,BEGIN
        LD HL,MASKS
SHIFT:  RRCA
        JR C,PLAY
        INC HL
        JR SHIFT
PLAY:   LD A,(LAMPS)
        CP 127
        JR Z,NEXT
        XOR (HL)
        LD (LAMPS),A
        JR DRAW
NEXT:   LD A,(STAGE)
        INC A
        CP 4
        JR C,KEEP
        LD A,1
KEEP:   LD (STAGE),A
        JP BEGIN
PRINT:  LD DE,0F883H
        LD BC,46
        LDIR
        RET
${bell}
STAGE:  DB 1
LAMPS:  DB 0
MASKS:  DB 3,7,14,28,56,112,96
SEEDS:  DB 8,20,85
PROMPT: DB "${'    Can you light the entire pier?'.padEnd(46)}"
VICTORY: DB "${'    All lit! Press 1 for the next puzzle.'.padEnd(46)}"

${banner('P I E R    L I G H T S')}
${at(3, 17, 'NIGHT WATCH  /  1')}
${at(7, 4, '+---+ '.repeat(7))}
${at(8, 4, '|   | '.repeat(7))}
${at(9, 4, '+---+ '.repeat(7))}
${at(10, 4, '  |   '.repeat(7))}
${at(11, 4, '==#==='.repeat(7))}
${at(12, 4, '  |   '.repeat(7))}
${at(13, 4, '  1     2     3     4     5     6     7')}
${center(15, '~  ~  -  ~   ~   ~  -  ~  ~   ~  ~  ~   -  ~')}
${center(20, '1-7  Flip a lamp and its neighbors')}
${center(22, '8  Reset this puzzle')}`

const writer = `; Longhand / 80 columns on a 52-column display
; The screen IS the document. The underline bit
; marks the next position without losing its letter.
${start}
        LD HL,0F280H
        LD B,0          ; line within page, 0..15
        LD C,0          ; column within line, 0..79
SHOW:   SET 7,(HL)
        LD A,C
        CP 52
        JR C,LEFTPAGE
        LD A,28
        JR VIEW
LEFTPAGE: CP 28
        JR C,HOME
        LD A,(ORIGIN)
        JR VIEW
HOME:   XOR A
VIEW:   LD (ORIGIN),A
        CALL PAN
        CALL KEY
        RES 7,(HL)
        CP 28
        JR Z,LEFT
        CP 29
        JR Z,RIGHT
        CP 30
        JR Z,UP
        CP 31
        JR Z,DOWN
        CP 13
        JR Z,RETURN
        CP 8
        JR Z,ERASE
        CP 32
        JR C,SHOW
        CP 127
        JR NC,SHOW
        LD (HL),A
RIGHT:  LD A,C
        CP 79
        JR Z,RETURN
        INC C
        INC HL
        JR SHOW
ERASE:  CALL PREV
        JR C,SHOW
        LD (HL),32
        JR SHOW
LEFT:   CALL PREV
        JR SHOW
UP:     LD A,B
        OR A
        JR Z,SHOW
        DEC B
        LD DE,0FF80H
        ADD HL,DE
        JR SHOW
DOWN:   LD A,B
        CP 15
        JR Z,SHOW
        LD DE,128
        ADD HL,DE
        INC B
        JR SHOW
RETURN: LD A,B
        CP 15
        JR Z,SHOW
        LD A,128
        SUB C
        LD E,A
        LD D,0
        ADD HL,DE
        INC B
        LD C,0
        JR SHOW
PREV:   LD A,C
        OR A
        JR NZ,ONE
        LD A,B
        OR A
        JR NZ,BACK
        SCF
        RET
BACK:   DEC B
        LD C,79
        LD DE,0FFCFH
        ADD HL,DE
        OR A
        RET
ONE:    DEC C
        DEC HL
        RET
ORIGIN: DB 0
${key}
${pan}

${at(1, 1, 'MEMO  01                       L O N G H A N D                    RIGHT     80')}
${at(2, 0, '-'.repeat(80))}
${at(3, 0, '1---+----10---+----20---+----30---+----40---+----50---+----60---+----70---+---80')}
${at(21, 0, '-'.repeat(80))}
${at(22, 1, 'ARROWS  Move   RETURN  Wrap   BACKSPACE  Erase         OVERWRITE   /   80 COLS')}`

const readDisk = `; B = track, C = sector (1..10), A = 64 for drive A
; or 128 for B. All 256 bytes pass through 2103H.
READ:   LD (2C02H),A
        LD A,B
        LD (2101H),A
        LD A,C
        LD (2102H),A
        LD A,80H
        LD (2100H),A
        LD A,(2100H)
        CP 3            ; busy + data request
        RET NZ
        LD HL,BUFFER
        LD B,0
FETCH:  LD A,(2103H)
        LD (HL),A
        INC HL
        DJNZ FETCH
STATUS: LD A,(2100H)
        OR A
        RET`

const loupe = `; Disk loupe / inspect a real mounted museum volume
; Eight pairs of hex digits and eight printable bytes
; per line. Each half-sector occupies sixteen lines.
${start}
LOAD:   LD A,(UNIT)
        CP 64
        LD A,'A'
        JR Z,NAME
        INC A
NAME:   LD (0F00EH),A
        LD A,(TRACK)
        LD DE,0F019H
        CALL TWO
        LD A,(SECTOR)
        LD DE,0F025H
        CALL TWO
        LD A,(HALF)
        RLCA
        ADD A,'1'
        LD (0F030H),A
        LD A,(TRACK)
        LD B,A
        LD A,(SECTOR)
        LD C,A
        LD A,(UNIT)
        CALL READ
        JR Z,GOOD
        LD HL,0F180H   ; erase stale data
        LD DE,0F181H
        LD BC,2047
        LD (HL),32
        LDIR
        LD HL,EMPTY
        LD DE,0F505H
        LD BC,38
        LDIR
        JP WAIT
GOOD:   LD HL,BUFFER    ; BUFFER is page aligned
        LD A,(HALF)
        LD L,A
        LD DE,0F183H
        LD IY,0F1A3H
        LD C,16
LINE:   PUSH DE
        LD A,L
        CALL HEX
        LD A,'|'
        LD (DE),A
        INC DE
        INC DE
        LD B,8
BYTE:   LD A,(HL)
        CALL HEX
        INC DE
        LD A,(HL)
        CP 32
        JR C,DOT
        CP 127
        JR C,ASCII
DOT:    LD A,'.'
ASCII:  LD (IY+0),A
        INC IY
        INC HL
        DJNZ BYTE
        POP DE
        PUSH BC
        LD BC,120
        ADD IY,BC
        EX DE,HL
        LD BC,128
        ADD HL,BC
        EX DE,HL
        POP BC
        DEC C
        JR NZ,LINE
WAIT:   CALL KEY
        CP 'T'
        JR Z,FLIP
        CP 'A'
        JR Z,DRIVEA
        CP 'B'
        JR Z,DRIVEB
        CP 'N'
        JR Z,NEXT
        CP 'P'
        JR Z,PREV
        CP 'L'
        JR Z,LAST
        CP 'F'
        JR NZ,WAIT
FIRST:  LD B,0
        LD C,1
        JR SAVE
DRIVEA: LD A,64
        JR PICK
DRIVEB: LD A,128
PICK:   LD (UNIT),A
        JR FIRST
FLIP:   LD A,(HALF)
        XOR 128
        LD (HALF),A
        JP LOAD
NEXT:   CALL GETBC
        INC C
        LD A,C
        CP 11
        JR C,SAVE
        LD C,1
        INC B
        LD A,B
        CP 40
        JR C,SAVE
        JR FIRST
PREV:   CALL GETBC
        DEC C
        JR NZ,SAVE
        LD C,10
        LD A,B
        OR A
        JR Z,LAST
        DEC B
        JR SAVE
LAST:   LD B,39
        LD C,10
SAVE:   LD A,B
        LD (TRACK),A
        LD A,C
        LD (SECTOR),A
        XOR A
        LD (HALF),A
        JP LOAD
GETBC:  LD A,(TRACK)
        LD B,A
        LD A,(SECTOR)
        LD C,A
        RET

; Two decimal digits for the track and sector.
TWO:    LD B,'0'
TENS:   CP 10
        JR C,ONES
        SUB 10
        INC B
        JR TENS
ONES:   PUSH AF
        LD A,B
        LD (DE),A
        INC DE
        POP AF
        ADD A,'0'
        LD (DE),A
        RET
HEX:    PUSH AF
        RRCA
        RRCA
        RRCA
        RRCA
        CALL NIBBLE
        POP AF
NIBBLE: AND 15
        ADD A,'0'
        CP 58
        JR C,PUT
        ADD A,7
PUT:    LD (DE),A
        INC DE
        RET
${key}
${readDisk}
TRACK:  DB 0
SECTOR: DB 1
UNIT:   DB 64
HALF:   DB 0
EMPTY:  DB "${'No disk. Mount one and press A or B.'.padEnd(38)}"
BUFFER EQU 8000H
${at(0, 1, 'DISK LOUPE   A    TRACK 00   SECTOR 01    HALF 1')}
${center(1, rule)}
${at(2, 3, 'HEX 00 01 02 03 04 05 06 07     TEXT')}
${center(19, rule)}
${center(21, 'A / B  Drive     P / N  Prev / next sector')}
${center(22, 'T  Other half     F / L  First / last')}`

const statusLines = {
  WELCOME: 'Press N to write or R to read a message.',
  READY: 'Type your message. Return saves to disk B.',
  SENT: 'Saved to B and verified. R reads it back.',
  FOUND: 'Read from disk B. N starts a new message.',
  NONE: 'No mail here. Try N to write a message.',
  FULL: 'Sector in use. Try a blank disk in B.',
  MISSING: 'Mount a work disk in drive B and retry.',
  LOCKED: 'Write failed. Check write protection.',
  FAILED: 'Read-back error. Check the work disk.',
}

const mail = `; Mail pouch / drive B, track 39, sector 10
; Save only on Return. Reject other data in the last
; sector. Verify the signature and text after writing.
${start}
        LD HL,WELCOME
MENU:   CALL MESSAGE
ASK:    CALL KEY
        CP 'R'
        JP Z,RECALL
        CP 'N'
        JR NZ,ASK
        LD HL,READY
        CALL MESSAGE
        LD HL,LINE
        LD DE,LINE+1
        LD BC,41
        LD (HL),32
        LDIR
        LD HL,LINE
        LD B,0
EDIT:   SET 7,(HL)
        CALL KEY
        RES 7,(HL)
        CP 13
        JR Z,SAVE
        CP 8
        JR Z,RUB
        CP 28
        JR Z,RUB
        CP 32
        JR C,EDIT
        CP 127
        JR NC,EDIT
        LD C,A
        LD A,B
        CP 41
        JR NC,EDIT
        LD (HL),C
        INC HL
        INC B
        JR EDIT
RUB:    LD A,B
        OR A
        JR Z,EDIT
        DEC HL
        DEC B
        LD (HL),32
        JR EDIT
SAVE:   LD A,B
        OR A
        JR Z,EDIT
        CALL WORK
        LD HL,MISSING
        JP NZ,MENU
        CALL CHECK
        JR Z,SAFE
        LD HL,BUFFER
        LD B,0
VACANT: LD A,(HL)
        OR A
        JR NZ,OCCUPIED
        INC HL
        DJNZ VACANT
SAFE:   LD HL,STAMP
        LD DE,BUFFER
        LD BC,4
        LDIR
        LD HL,LINE
        LD BC,42
        LDIR
        LD A,0A0H
        LD (2100H),A
        LD HL,BUFFER
        LD B,0
SEND:   LD A,(HL)
        LD (2103H),A
        INC HL
        DJNZ SEND
        CALL STATUS
        LD HL,LOCKED
        JP NZ,MENU
        CALL WORK
        JR NZ,BAD
        CALL CHECK
        JR NZ,BAD
        LD HL,BUFFER+4
        LD DE,LINE
        LD B,42
VERIFY: LD A,(DE)
        CP (HL)
        JR NZ,BAD
        INC HL
        INC DE
        DJNZ VERIFY
        CALL BELL
        LD HL,SENT
        JP MENU
BAD:    LD HL,FAILED
        JP MENU
OCCUPIED: LD HL,FULL
        JP MENU
RECALL: CALL WORK
        LD HL,MISSING
        JP NZ,MENU
        CALL CHECK
        LD HL,NONE
        JP NZ,MENU
        LD HL,BUFFER+4
        LD DE,LINE
        LD BC,42
        LDIR
        LD HL,FOUND
        JP MENU
WORK:   LD A,128
        LD B,39
        LD C,10
        JP READ
CHECK:  LD HL,BUFFER
        LD DE,STAMP
        LD B,4
TEST:   LD A,(DE)
        CP (HL)
        RET NZ
        INC DE
        INC HL
        DJNZ TEST
        RET
MESSAGE: LD DE,0F785H
        LD BC,42
        LDIR
        RET
${key}
${bell}
${readDisk}
BUFFER EQU 8000H
LINE EQU 0F605H
STAMP:  DB "PST1"
${Object.entries(statusLines).map(([label, line]) => label + ': DB "' + line.padEnd(42) + '"').join('\n')}

${banner('M A I L    P O U C H     /     B')}
${center(4, '+----------------+')}
${center(5, '|\\              /|')}
${center(6, '|  \\          /  |')}
${center(7, '|    \\______/    |')}
${center(8, '|                |')}
${center(9, '+----------------+')}
${center(11, '+' + '-'.repeat(44) + '+')}
${center(12, '|'.padEnd(45) + '|')}
${center(13, '+' + '-'.repeat(44) + '+')}
${center(18, 'N  New message        R  Read disk')}
${center(20, 'Backspace  Erase    Return  Replace message')}
${center(22, 'B   /   TRACK 39   /   SECTOR 10   /   41 CHARS')}`

const pilot = `; Buoy run / a timed harbor race
; LDDR moves the channel toward the boat, starting
; at the far end of RAM to avoid overwriting a row.
${start}
RESET:  LD HL,0F200H
        LD DE,0F201H
        LD BC,1919
        LD (HL),32
        LDIR
        LD A,26
        LD (POS),A
        XOR A
        LD (SCORE),A
        CALL POINTS
        LD HL,COURSE
        LD (ROUTE),HL
        LD A,1
        LD (CLOCK),A
        CALL BOAT
        LD HL,READY
        CALL SAY
        CALL STEP
; Stage two more gates before the player sets off.
        LD B,12
SEED:   PUSH BC
        CALL STEP
        POP BC
        DJNZ SEED
START:  CALL KEY
        CP 'G'
        JR NZ,START
        LD HL,RACING
        CALL SAY
TICK:   LD BC,2800
DELAY:  IN A,(10H)
        OR A
        CALL NZ,STEER
        DEC BC
        LD A,B
        OR C
        JR NZ,DELAY
        LD A,(0F884H)   ; marker at bottom of course
        CP 22
        JR NZ,ROLL
        LD A,(POS)
        ADD A,128
        LD L,A
        LD H,0F8H
        LD A,(HL)
        CP 32
        JR NZ,CRASH
        LD A,(SCORE)
        INC A
        LD (SCORE),A
        CP 12
        JR Z,FINISH
        CALL POINTS
ROLL:   CALL STEP
        JR TICK
CRASH:  CALL BELL
        LD HL,AGROUND
        JR AGAIN
FINISH: CALL POINTS
        LD HL,VICTORY
AGAIN:  CALL SAY
RETRY:  CALL KEY
        CP 'R'
        JR NZ,RETRY
        JP RESET

STEER:  CP 28
        JR Z,PORT
        CP 'A'
        JR Z,PORT
        CP 29
        JR Z,RIGHT
        CP 'D'
        RET NZ
RIGHT:  LD A,(POS)
        CP 46
        RET NC
        INC A
        INC A
        JR SETPOS
PORT:   LD A,(POS)
        CP 7
        RET C
        DEC A
        DEC A
SETPOS: LD (POS),A
BOAT:   LD HL,0F904H
        LD DE,0F905H
        LD (HL),32
        PUSH BC
        LD BC,43
        LDIR
        POP BC
        LD A,(POS)
        LD L,A
        LD (HL),'^'
        DEC HL
        LD (HL),'/'
        INC HL
        INC HL
        LD (HL),92
        RET

STEP:   LD HL,0F87FH
        LD DE,0F8FFH
        LD BC,1664      ; rows 4-16 slide to 5-17
        LDDR
        LD HL,0F204H
        LD DE,0F205H
        LD BC,43
        LD (HL),32
        LDIR
        LD A,(CLOCK)
        DEC A
        LD (CLOCK),A
        RET NZ
        LD A,6
        LD (CLOCK),A
        LD HL,(ROUTE)
        LD A,(HL)
        OR A
        RET Z
        INC HL
        LD (ROUTE),HL
        LD HL,0F204H
        LD DE,0F205H
        LD BC,43
        LD (HL),22
        LDIR
        SUB 4
        LD L,A
        LD B,9
GAP:    LD (HL),32
        INC HL
        DJNZ GAP
        RET
POINTS: LD A,(SCORE)
        LD B,'0'
        CP 10
        JR C,UNITS
        SUB 10
        INC B
UNITS:  ADD A,'0'
        LD (0F0A5H),A
        LD A,B
        LD (0F0A4H),A
        RET
SAY:    LD DE,0FA05H
        LD BC,42
        LDIR
        RET
${key}
${bell}
POS:    DB 26
CLOCK:  DB 1
SCORE:  DB 0
ROUTE:  DW COURSE
; Gate centers. Keep these between 10 and 42.
COURSE: DB 26,18,22,32,38,28,16,10,22,34,42,30,0
READY:  DB "${'     Press G to start your run.'.padEnd(42)}"
RACING: DB "${'    Steer the bow ^ through every gap.'.padEnd(42)}"
AGROUND: DB "${'    Aground! Press R to try again.'.padEnd(42)}"
VICTORY: DB "${'    Clean run! Press R for another.'.padEnd(42)}"
${at(1, 4, 'B U O Y    R U N        GATES   00 / 12')}
${center(2, rule)}
${center(22, 'A  Port      G  Go       D  Starboard')}`

const copy = [
  'BAY FOG AT DAWN',
  'RECALL THE FERRY BY NOON',
  'DELIVER 18 CRATES TO PIER 39',
  'WIRE THE EAST OFFICE WHEN YOU ARRIVE',
]

const dispatch = `; Wire service / a touch-typing drill
; The cursor underlines the next character of the
; original. A mistake waits for the right character.
${start}
RESET:  LD HL,0F280H
        LD DE,0F281H
        LD BC,1535
        LD (HL),32
        LDIR
        LD HL,HELP
        CALL SAY
        LD HL,0
        LD (MISSES),HL
        CALL UPDATE
        LD IX,COPY
        LD DE,0F286H
        LD B,4
LINE:   PUSH DE
        LD C,0
LETTER: LD A,(IX+0)
        INC IX
        OR A
        JR Z,TYPING
        LD (DE),A
        INC DE
        INC C
        JR LETTER
TYPING: POP HL
        PUSH HL
TYPE:   SET 7,(HL)
TRY:    CALL KEY
        LD D,A
        LD A,(HL)
        AND 127
        CP D
        JR NZ,ERROR
        LD (HL),A
        PUSH HL
        LD DE,128
        ADD HL,DE
        LD (HL),A
        POP HL
        INC HL
        DEC C
        JR NZ,TYPE
        POP HL
        LD DE,384
        ADD HL,DE
        EX DE,HL
        DJNZ LINE
        LD HL,(MISSES)
        LD A,H
        OR L
        LD HL,DONE
        JR NZ,RESULT
        LD HL,CLEAN
RESULT: CALL SAY
WAIT:   CALL KEY
        CP 13
        JP Z,RESET
        JR WAIT
ERROR:  PUSH HL
        PUSH BC
        LD HL,(MISSES)
        INC HL
        LD (MISSES),HL
        CALL UPDATE
        CALL BELL
        POP BC
        POP HL
        JR TRY
UPDATE: LD HL,(MISSES)
        LD DE,0F9A0H
        JP NUMBER
SAY:    LD DE,0FA85H
        LD BC,42
        LDIR
        RET
${key}
${bell}
${decimal}
MISSES: DW 0
HELP:   DB "${'Type the underlined letter or space.'.padEnd(42)}"
DONE:   DB "${'Dispatch sent. Return to try again.'.padEnd(42)}"
CLEAN:  DB "${'Perfect copy! Return for another shift.'.padEnd(42)}"
; Each line has 1-40 characters and a zero terminator.
COPY:
${copy.map(line => '        DB "' + line + '",0').join('\n')}

${banner('W I R E    S E R V I C E     /     COPY DESK')}
${at(3, 6, 'RECEIVED TEXT     /     TYPE BELOW')}
${center(17, rule)}
${at(19, 6, 'FOUR MESSAGES     ERRORS  ')}`

export const programs: Program[] = [
  {
    id: 'ferry', name: 'Night ferry', medium: 'floppy', art: 'sonar',
    description: 'Cross a moonlit bay on a five-inch screen. The skyline stretches across all 128 columns of video RAM.',
    brief: 'A and D steer west and east. P pauses the crossing. H sounds the horn.', keys: 'ADPH',
    instructions: 'Run the ferry past the towers and out to the lighthouse. Use A or D to change course, P to pause or resume, and H for the horn. Watch X in the registers as the Z80 changes which 52 columns you see. Edit SHIP and WAKE to redesign the ferry.',
    source: ferry,
  },
  {
    id: 'orders', name: 'Dockside orders', medium: 'floppy', art: 'add',
    description: 'Change an order on the wharf and watch its invoice and bar chart recalculate together.',
    brief: 'Type 0–9 to set a quantity. W and S select a row. R restores the example.', keys: 'WS0359R',
    instructions: 'The first order costs $311. Type 5 to change the rope quantity and move to lanterns. Use W and S or the up and down arrows to select a row. R resets all quantities. For a different price list, edit both INITIAL and ITEMS. Prices and quantities alternate.',
    source: stock,
  },
  {
    id: 'pier', name: 'Pier lights', medium: 'magazine', category: 'Games', art: 'switches',
    description: 'Light the pier in three shifts. Each switch also flips the lamps on either side.',
    brief: 'Use 1–7 to light every lamp. Press 8 to retry or 1 after winning to advance.', keys: '12345678',
    instructions: 'Turn on all seven lamps. Pressing a number twice undoes that move. For the first puzzle, try 2 and 6. After solving each puzzle, press 1 for the next. The Z80 reads the physical number row through address 2202H. The MASKS table defines the wiring.',
    source: lights,
  },
  {
    id: 'longhand', name: 'Longhand', medium: 'floppy', art: 'echo',
    description: 'Type a memo on a page wider than the glass. The cursor itself is an attribute bit in the document.',
    brief: 'Type a line past column 52 to pan. Return starts a line. Use the arrows to revise.', keys: '\x1c\x1d\x1e\x1f\b\r',
    instructions: 'Type up to 16 lines of 80 characters. The underline follows the cursor. Use Return for a new line, Backspace to erase and arrow keys to overwrite text. Continue past the visible edge or move back to the first 28 columns to switch views. This scratch memo lasts until you reload or change programs.',
    source: writer,
  },
  {
    id: 'disk-loupe', name: 'Disk loupe', medium: 'listing', art: 'lab',
    description: 'Read the bytes on either disk in hex and text. Find the MC01 signature on the museum program disk.',
    brief: 'A or B selects a drive. N and P change sectors. T shows the other half. F and L jump to either end.', keys: 'ABNPTFL',
    instructions: 'On the program disk, look for MC01 in the first text row. Each line shows eight bytes, with periods for unprintable values. T changes halves. P and N step by a sector. F and L jump to the first and last sectors. After writing in Mail pouch, choose B then L to see the saved message. This listing only reads.',
    source: loupe,
  },
  {
    id: 'pouch', name: 'Mail pouch', medium: 'floppy', art: 'tape',
    description: 'Send yourself a short message on the work disk and verify it by reading the bytes back.',
    brief: 'N starts a note. Type up to 41 characters. Return replaces the note on B. R reads it back.', keys: 'NR\b\r',
    instructions: 'Use a writable work disk in drive B. Press N, type a note and press Return to replace the note in the last sector. Backspace erases while typing. R reads the saved note from the menu. Other data in that sector blocks saving. Use Disk loupe to inspect the PST1 record. Export the disk to keep the note.',
    source: mail,
  },
  {
    id: 'buoy', name: 'Buoy run', medium: 'magazine', category: 'Games', art: 'dock',
    description: 'Thread a racing boat through twelve gates. The next two gaps are already in sight.',
    brief: 'G starts the race. A and D steer. Keep the bow ^ in each gap. R resets after a run.', keys: 'GADR',
    instructions: 'Start with G. Each tap of A or D moves the bow two columns left or right. You can also use the arrows. Watch the approaching gates and keep the center of the bow in the clear. Pass all twelve to win. R resets after a crash or a win. Change the gate centers in COURSE to make your own race.',
    source: pilot,
  },
  {
    id: 'wire', name: 'Wire service', medium: 'listing', art: 'hello',
    description: 'Copy four dispatches without a slip. The Z80 counts errors as you type and rings on a missed key.',
    brief: 'Copy each underlined character, including spaces. Correct a mistake by typing the right key.', keys: 'BAY',
    instructions: 'Copy all four messages in order, including spaces and numbers. Begin with BAY. A mistake sounds the alarm and leaves the cursor in place. The next line opens automatically. Return starts another shift after the final report. Edit COPY to invent four messages, each up to 40 characters.',
    source: dispatch,
  },
]
