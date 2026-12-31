export const lab = {
  title: 'The midnight relay',
  description: 'A dead line rings at a snowbound lab in 1969. Is the distress call real or a test tape?',
  goal: 'Bring Vale up from the shaft before the lift fuse blows.',
  instructions:
    'Run in Line mode. Press 1, 2 or 3 at each prompt, without Return. Keep the shift log and tape printout handy. Set sense switch 1 before Run for a different night.',
  choices: ['1', '2', '3'],
  source: String.raw`; THE MIDNIGHT RELAY  /  A DEVICE 04 MYSTERY
; One digit per decision. Set SS1 before START for the second shift.
; The low lamps show the ending. Run past HLT for a new shift.
        ORG 100
START:  OCP 104
        CRA
        STA LOADED
        SS1
        JMP CLOCK
        AOA
CLOCK:  STA SHIFT
        STA 0
        LDA REELS,X
        STA MASK
        JST PRINT
        WORD NIGHT

; READ leaves the choice in X as an index from 0 through 2.
DESK:   JST PRINT
        WORD MENU
        JST READ
        JMP* JOB,X
JOB:    WORD LOG,TAPE,PATCH

LOG:    LDA SHIFT
        SZE
        JMP LATE
        JST PRINT
        WORD LOGA
        JMP DESK
LATE:   JST PRINT
        WORD LOGB
        JMP DESK

; A strip must be in the reader before the lift relay will close.
TAPE:   LDA LOADED
        SZE
        JMP REREAD
        AOA
        STA LOADED
        JST PRINT
        WORD LOAD
; Print the three low bits in tape order. LGR shifts each into C.
REREAD: JST PRINT
        WORD LEGEND
        LDA MASK
        STA BITS
        LDA COUNT
        STA LEFT
MARK:   LDA SPACE
        JST PUT
        LDA BITS
        LGR 1
        STA BITS
        LDA DOT
        SRC
        LDA HOLE
        JST PUT
        IRS LEFT
        JMP MARK
        LDA LF
        JST PUT
        JMP DESK

PATCH:  JST PRINT
        WORD JACKS
        JST READ
        LDA SHIFT
        SZE
        JMP* ROWB,X
        JMP* ROWA,X
ROWA:   WORD WARD,VALE,EMPTY
ROWB:   WORD WARD,EMPTY,VALE
EMPTY:  JST PRINT
        WORD ECHO
        JMP DESK

WARD:   JST PRINT
        WORD GUARD
        JST READ
        JMP* ANSWER,X
ANSWER: WORD FILE,HINT,DESK
HINT:   JST PRINT
        WORD ADVICE
        JMP DESK

VALE:   LDA LOADED
        SNZ
        JMP NEED
        JST PRINT
        WORD RELAY
        JST READ
        LDA CODES,X
        SUB MASK
        SZE
        JMP FUSE
        JMP LIFT
NEED:   JST PRINT
        WORD BARE
        JMP DESK

; Leave a score in A after the last printed character.
FILE:   JST PRINT
        WORD LOST
        CRA
        JMP ONE
FUSE:   JST PRINT
        WORD DARK
        CRA
        JMP TWO
LIFT:   JST PRINT
        WORD SAFE
        CRA
        AOA
TWO:    AOA
ONE:    AOA
        HLT
        JMP START

; Select input and check the key before indexing any jump table.
READ:   OCT 0
INPUT:  OCP 4
WAIT:   INA 1004
        JMP WAIT
        OCP 104
        STA KEY
        SUB FIRST
        SPL
        JMP BAD
        CAS LAST
        JMP BAD
        NOP
        STA 0
        LDA KEY
        JST PUT
        LDA LF
        JST PUT
        JMP* READ
BAD:    JST PRINT
        WORD RETRY
        JMP INPUT
PUT:    OCT 0
TRY:    OTA 4
        JMP TRY
        JMP* PUT

; The word after each JST PRINT points to a zero-terminated message.
PRINT:  OCT 0
        LDA* PRINT
        STA PTR
        IRS PRINT
NEXT:   LDA* PTR
        SNZ
        JMP* PRINT
SEND:   OTA 4
        JMP SEND
        IRS PTR
        JMP NEXT

PTR:    OCT 0
KEY:    OCT 0
SHIFT:  OCT 0
LOADED: OCT 0
REELS:  DEC 6,3      ; Change either shift to any value in CODES
CODES:  DEC 3,5,6
MASK:   OCT 0
BITS:   OCT 0
LEFT:   OCT 0
COUNT:  DEC -3
DOT:    DEC 46
HOLE:   DEC 79
SPACE:  DEC 32
FIRST:  DEC 49
LAST:   DEC 2
LF:     DEC 10

; Keep the script outside the instruction sector.
        ORG 1000
NIGHT:  TEXT "\nTHE MIDNIGHT RELAY   /   BOREAL LAB   8 NOV 1969\n"
        DEC 7
        TEXT "00:01  A DEAD LINE RINGS.\n"
        TEXT "VALE HERE. ICED IN BELOW. SEND THE CAGE.\n"
        DEC 0
MENU:   TEXT "1 LOG   2 TAPE   3 PATCH > "
        DEC 0
LOGA:   TEXT "23:50  VALE TO SHAFT. CALL .-.   WARD ON ..-\n"
        DEC 0
LOGB:   TEXT "23:50  VALE TO SHAFT. CALL -..   WARD ON ..-\n"
        DEC 0
LOAD:   TEXT "YOU THREAD THE LIFT KEY. O MARKS A HOLE.\n"
        DEC 0
LEGEND: TEXT "WEIGHT  1 2 4\n TAPE  "
        DEC 0
JACKS:  TEXT "JACKS   1 ..-   2 .-.   3 -.. > "
        DEC 0
ECHO:   TEXT "YOUR OWN KEYS RATTLE. THE LINE LOOPS BACK.\n"
        DEC 0
GUARD:  TEXT "WARD: ANOTHER DRILL?\n1 FILE AS TEST   2 ASK FOR HELP   3 BACK > "
        DEC 0
ADVICE: TEXT "WARD: ADD THE WEIGHTS AT THE HOLES. ONE TRY.\n"
        DEC 0
BARE:   TEXT "VALE TAPS THE PIPE. LIFT LOCKED. LOAD KEY TAPE.\n"
        DEC 0
RELAY:  TEXT "VALE TAPS THE PIPE. ONE FUSE. ADD PUNCHED WEIGHTS.\n"
        TEXT "LIFT CODE   1 FOR 3   2 FOR 5   3 FOR 6 > "
        DEC 0
LOST:   TEXT "CALL FILED. AT DAWN YOU HEAR TAPPING UNDER THE FLOOR.\n"
        DEC 0
DARK:   TEXT "POP. THE FUSE BLOWS. VALE IS STILL BELOW.\n"
        DEC 0
SAFE:   TEXT "THE CAGE RISES. VALE STEPS OUT, COATED IN ICE.\n"
        TEXT "00:06  RESCUE COMPLETE.\n"
        DEC 0
RETRY:  TEXT "?\nPRESS 1, 2 OR 3 > "
        DEC 0
        END START`,
}
