export const sonar = {
  title: 'Sonar patrol',
  description: 'Hunt a submarine on an 8 × 8 chart. Each miss prints a bearing and a range.',
  instructions:
    'Enter the row, then the column. Row 1 is north, column 1 is west. Count range in horizontal and vertical steps combined. Set sense switch 1 before the first key for a repeatable patrol.',
  goal: 'Locate the submarine in four charges.',
  choices: ['1', '2', '3', '4', '5', '6', '7', '8'],
  source: String.raw`; SONAR PATROL / ASR-33
; Row 1 is north. Column 1 is west. Fire by typing two digits.
; A miss reports the bearing and the distance along the grid.
        ORG 100
START:  OCP 104
        LDA FOUR
        STA LEFT
        LDA SEED
        STA STATE
        JST PRINT
        WORD INTRO
        JST GETROW

; Sample the waiting loop once. The high six bits give two
; three-bit coordinates. Sense 1 selects a fixed exercise.
        LDA STATE
        LGR 10
        SR1
        LDA COURSE
        STA PLAN
        ANA MASK
        AOA
        STA SUBCOL
        LDA PLAN
        LGR 3
        AOA
        STA SUBROW

FIRE:   JST PRINT
        WORD ASKC
        JST DIGIT
        STA COL
        JST PRINT
        WORD GAP

; Range = ABS(row - sub row) + ABS(column - sub column).
        LDA ROW
        SUB SUBROW
        STA DR
        SPL
        TCA
        STA RANGE
        LDA COL
        SUB SUBCOL
        STA DC
        SPL
        TCA
        ADD RANGE
        STA RANGE
        SZE
        JMP MISS
        JST PRINT
        WORD HIT
        HLT
        JMP START

; A zero difference needs no letter on that axis.
MISS:   LDA DR
        SNZ
        JMP ACROSS
        SPL
        JMP SOUTH
        LDA N
        SKP
SOUTH:  LDA S
        JST PUT
ACROSS: LDA DC
        SNZ
        JMP REPORT
        SPL
        JMP EAST
        LDA W
        SKP
EAST:   LDA E
        JST PUT
REPORT: JST PRINT
        WORD ECHO
        LDA RANGE
        IAB
        CRA
        DIV TEN
        SZE
        JST NUMBER
        IAB
        JST NUMBER
        LDA LF
        JST PUT
        LDA LEFT
        SUB ONE
        STA LEFT
        SNZ
        JMP LOST
        JST GETROW
        JMP FIRE

LOST:   JST PRINT
        WORD ESCAPE
        LDA SUBROW
        JST NUMBER
        LDA SUBCOL
        JST NUMBER
        LDA LF
        JST PUT
        HLT
        JMP START

GETROW: OCT 0
        LDA LEFT
        JST NUMBER
        JST PRINT
        WORD ASKR
        JST DIGIT
        STA ROW
        JMP* GETROW

; Read a single digit. Invalid keys do not cost a charge.
DIGIT:  OCT 0
READ:   OCP 4
POLL:   INA 1004
        JMP SPIN
        OCP 104
        STA KEY
        SUB FIRST
        SPL
        JMP BAD
        LDA LAST
        SUB KEY
        SPL
        JMP BAD
        LDA KEY
        JST PUT
        SUB ZERO
        JMP* DIGIT
BAD:    JST PRINT
        WORD RETRY
        JMP READ
; Advance a 16-bit counter by S = 5*S + 1 while waiting.
SPIN:   LDA STATE
        LGL 2
        ADD STATE
        AOA
        STA STATE
        JMP POLL

; PRINT takes a pointer in the word following the call.
PRINT:  OCT 0
        LDA* PRINT
        STA PTR
        IRS PRINT
NEXT:   LDA* PTR
        SNZ
        JMP* PRINT
        JST PUT
        IRS PTR
        JMP NEXT
NUMBER: OCT 0
        ADD ZERO
        JST PUT
        JMP* NUMBER
PUT:    OCT 0
SEND:   OTA 4
        JMP SEND
        JMP* PUT

ONE:    DEC 1
FOUR:   DEC 4
TEN:    DEC 10
MASK:   OCT 7
SEED:   OCT 34713
COURSE: OCT 51
LF:     DEC 10
FIRST:  TEXT "1"
LAST:   TEXT "8"
ZERO:   TEXT "0"
N:      TEXT "N"
S:      TEXT "S"
E:      TEXT "E"
W:      TEXT "W"
INTRO:  TEXT "SONAR PATROL  /  8 X 8\nROW 1 NORTH. COL 1 WEST.\n"
        DEC 0
ASKR:   TEXT " LEFT  ROW? "
        DEC 0
ASKC:   TEXT " COL? "
        DEC 0
GAP:    TEXT "  "
        DEC 0
RETRY:  TEXT "[1-8]? "
        DEC 0
ECHO:   TEXT "  RANGE "
        DEC 0
HIT:    TEXT "DIRECT HIT! SUB SURFACES.\n"
        DEC 0
ESCAPE: TEXT "CONTACT LOST. SUB AT "
        DEC 0
PTR:    OCT 0
KEY:    OCT 0
LEFT:   OCT 0
STATE:  OCT 0
PLAN:   OCT 0
SUBROW: OCT 0
SUBCOL: OCT 0
ROW:    OCT 0
COL:    OCT 0
DR:     OCT 0
DC:     OCT 0
RANGE:  OCT 0
        END START`,
}

export const primes = {
  title: 'Prime numbers',
  description: 'The 316 tests each number by division and prints the primes in five columns.',
  instructions:
    'Press Run to print the table. Change LIMIT in the editor to explore another upper bound from 2 to 999.',
  goal: 'Find all primes through 100 and read the count in A.',
  choices: [] as string[],
  source: String.raw`; PRIME NUMBERS / TRIAL DIVISION
; Change LIMIT to any number from 2 through 999.
        ORG 100
START:  OCP 104
        CRA
        STA COUNT
        LDA ROWLEN
        STA COL
        LDA TWO
        STA N
        LDA TITLE
        JST PRINT
        LDA LIMIT
        JST NUMBER
        LDA LF
        JST PUT

; For each N, divide by trial factors D = 2, 3, ...
TEST:   LDA N
        CAS LIMIT
        JMP DONE
        NOP
        LDA TWO
        STA D
TRY:    LDA N
        IAB
        CRA
        DIV D
; If N/D < D, we have passed the square root without a factor.
        CAS D
        JMP CHECK
        JMP CHECK
        JMP PRIME
; B holds the remainder. An exact division rules out N.
CHECK:  IAB
        SNZ
        JMP NEXT
        IRS D
        JMP TRY

PRIME:  IRS COUNT
        LDA N
        JST NUMBER
        IRS COL
        JMP NEXT
        LDA LF
        JST PUT
        LDA ROWLEN
        STA COL
NEXT:   IRS N
        JMP TEST

; Finish a partial row, print the count and leave it in A.
DONE:   LDA COL
        SUB ROWLEN
        SZE
        JST NEWLINE
        LDA TOTAL
        JST PRINT
        LDA COUNT
        JST NUMBER
        JST NEWLINE
        LDA COUNT
        HLT
        JMP START
NEWLINE: OCT 0
        LDA LF
        JST PUT
        JMP* NEWLINE

; Push low digits first. X shares core address 0000.
NUMBER: OCT 0
        LDX EMPTY
SPLIT:  IAB
        CRA
        DIV TEN
        STA QUOT
        IAB
        ADD ZERO
        STA STACK,X
        IRS 0
        LDA QUOT
        SZE
        JMP SPLIT
; Pad each number to four columns and print in reverse order.
PAD:    LDA WIDTH
        SUB 0
        SNZ
        JMP POP
        LDA SPACE
        STA STACK,X
        IRS 0
        JMP PAD
POP:    LDA 0
        SUB ONE
        STA 0
        LDA STACK,X
        JST PUT
        LDA 0
        SZE
        JMP POP
        JMP* NUMBER

PRINT:  OCT 0
        STA PTR
LETTER: LDA* PTR
        SNZ
        JMP* PRINT
        JST PUT
        IRS PTR
        JMP LETTER
PUT:    OCT 0
SEND:   OTA 4
        JMP SEND
        JMP* PUT

LIMIT:  DEC 100
ROWLEN: DEC -5
ONE:    DEC 1
TWO:    DEC 2
TEN:    DEC 10
WIDTH:  DEC 4
LF:     DEC 10
SPACE:  TEXT " "
ZERO:   TEXT "0"
TITLE:  WORD HEADING
TOTAL:  WORD FOOT
HEADING: TEXT "PRIMES THROUGH"
        DEC 0
FOOT:   TEXT "COUNT"
        DEC 0
EMPTY:  DEC 0
PTR:    OCT 0
N:      DEC 0
D:      DEC 0
COUNT:  DEC 0
COL:    DEC 0
QUOT:   DEC 0
STACK:  DEC 0,0,0,0
        END START`,
}
