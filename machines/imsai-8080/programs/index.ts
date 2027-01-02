import type { Program } from '../../../src/computer'

// Expand the shared routines into each editable listing. The Intel HEX
// download contains every instruction, including the animation and puzzles.
const put = `; Send A to SIO 2 channel A. Keep A and the flags.
PUT:    PUSH PSW
TX:     IN 03H
        ANI 1
        JZ TX
        POP PSW
        OUT 02H
        RET`

const text = `; Send a zero-terminated message from HL.
PRINT:  MOV A,M
        ORA A
        RZ
        CALL PUT
        INX H
        JMP PRINT

${put}`

const key = `; Bit 1 signals a received character.
KEY:    IN 03H
        ANI 2
        JZ KEY
        IN 02H
        ANI 7FH
        RET`

const move = `; ADM-3A absolute position. D = row 0..23,
; E = column 0..79. Add a space to each.
MOVE:   MVI A,27
        CALL PUT
        MVI A,'='
        CALL PUT
        MOV A,D
        ADI 32
        CALL PUT
        MOV A,E
        ADI 32
        JMP PUT`

const orbit = `; Orbital station / IMSAI 8080 + ADM-3A
; The 8080 draws the planet once. It then moves
; just five characters at a time around the sky.
START:  LXI SP,1000H
; Reprogram the console 8251 from any mode.
        XRA A
        OUT 03H
        OUT 03H
        OUT 03H
        MVI A,40H        ; internal reset
        OUT 03H
        MVI A,4EH        ; x16, 8 bits, 1 stop
        OUT 03H
        MVI A,37H        ; transmit and receive
        OUT 03H
        LXI H,SKY
        CALL PRINT
        LXI H,PATH
        MVI B,80H
FRAME:  MOV D,M
        INX H
        MOV E,M
        INX H
        PUSH H
        CALL MOVE
        LXI H,PROBE
        CALL PRINT
        MOV A,B
        CMA             ; zero lights a lamp
        OUT 0FFH
        CMA
        RRC
        MOV B,A

; Each frame takes about 1/10 s at 100k instr/s.
        PUSH B
        MVI B,18
HOLD:   MVI C,0
WAIT:   DCR C
        JNZ WAIT
        DCR B
        JNZ HOLD
        POP B
        POP H
        MOV A,M
        CPI 0FFH
        JZ LOCK
        CALL MOVE
        PUSH H
        LXI H,TRAIL
        CALL PRINT
        POP H
        JMP FRAME

LOCK:   LXI H,MSG
        CALL PRINT
        MVI A,5AH
        OUT 0FFH
        HLT
        JMP START

${move}

${text}

; Each pair gives a row and column for the probe.
PATH:   DB 4,37, 4,42, 4,47, 5,52, 5,57
        DB 6,61, 7,64, 8,66, 9,68,10,69
        DB 11,69,12,69,13,68,14,66,15,64
        DB 16,61,17,57,17,52,18,47,18,42
        DB 18,37,18,32,18,27,17,22,17,17
        DB 16,13,15,10,14,8,13,6,12,5
        DB 11,5,10,5,9,6,8,8,7,10
        DB 6,13,5,17,5,22,4,27,4,32
        DB 4,37,0FFH
PROBE:  DB "[-O-]",0
TRAIL:  DB "  .  ",0
MSG:    DB 27,"=",53,36,"ORBIT COMPLETE",0

; 26 clears the tube. Each ESC = pair positions
; the cursor before sending the next line.
SKY:    DB 26
        DB 27,"=",33,36,"I M S A I   8 0 8 0"
        DB 27,"=",33,79,"O R B I T A L   S T A T I O N"
        DB 27,"=",34,36,"------------------------------------------------------------------------"
        DB 27,"=",36,39,"+"
        DB 27,"=",36,97,"*"
        DB 27,"=",38,55,"+             .++:::."
        DB 27,"=",39,64,"####++++::::::.  -============-"
        DB 27,"=",40,51,"*          ##########+::::::..        =====-"
        DB 27,"=",41,61,"#######++++:::::::...      -===-"
        DB 27,"=",42,60,"#######+++#+++::::::...   ===="
        DB 27,"=",43,57,"===##########+:::::::....===="
        DB 27,"=",44,53,"====   #####++++++++:::::===-."
        DB 27,"=",45,50,"-===-      ##+++#++++:====......"
        DB 27,"=",46,48,"-=====        +#=====-::::.......     *"
        DB 27,"=",47,48,"-============-  +::::::::......"
        DB 27,"=",48,69,".....            +"
        DB 27,"=",49,99,"+"
        DB 27,"=",50,42,"*"
        DB 27,"=",52,36,"------------------------------------------------------------------------"
        DB 27,"=",53,36,"TRACKING PROBE"
        DB 27,"=",53,82,"SIO 2   /   ADM-3A   80X24",0`

const shift = `; Night shift / IMSAI 8080 + ADM-3A
; Each relay reverses its own light and its
; immediate neighbors. Light all four bays.
START:  LXI SP,1000H
        LXI H,TITLE
        CALL PRINT
        MVI B,0          ; one bit per bay
        MVI C,'1'        ; round number
DRAW:   MOV A,B
        RLC
        RLC
        RLC
        RLC
        ORA B
        CMA
        OUT 0FFH         ; repeat the lights on CP-A
        MVI D,5
        MVI E,40
        CALL MOVE
        MOV A,C
        CALL PUT
        MVI D,10
        MVI E,15
        MOV A,B
        PUSH B
        MVI C,4
BAY:    MOV B,A
        CALL MOVE
        MOV A,B
        ANI 8
        LXI H,DARK
        JZ PAINT
        LXI H,LIT
PAINT:  CALL PRINT
        MOV A,E
        ADI 14
        MOV E,A
        MOV A,B
        RLC
        DCR C
        JNZ BAY
        POP B
        MOV A,B
        CPI 15
        JZ NEXT
        MVI D,18
        MVI E,50
        CALL MOVE
ASK:    CALL KEY
        SUI '1'
        CPI 4
        JNC ASK
        LXI H,MASKS
        ADD L
        MOV L,A
        JNC FLIP
        INR H
FLIP:   MOV A,M
        XRA B
        MOV B,A
        JMP DRAW
NEXT:   INR C
        MVI B,5
        MOV A,C
        CPI '2'
        JZ DRAW
        MVI B,6
        CPI '3'
        JZ DRAW
        LXI H,MSG
        CALL PRINT
        HLT
        JMP START

${move}

${key}

${text}

MASKS:  DB 1100B,1110B,0111B,0011B
DARK:   DB "[      ]",0
LIT:    DB "[######]",0
TITLE:  DB 26,27,"=",34,61,"N I G H T   S H I F T"
        DB 27,"=",37,66,"ROUND   / 3"
        DB 27,"=",41,47,"+------+      +------+      +------+      +------+"
        DB 27,"=",43,47,"+------+      +------+      +------+      +------+"
        DB 27,"=",46,50,"1             2             3             4"
        DB 27,"=",48,43,"LIGHT ALL FOUR BAYS. EACH KEY ALSO FLIPS ITS NEIGHBORS."
        DB 27,"=",50,61,"PRESS 1, 2, 3 OR 4 >",0
MSG:    DB 27,"=",50,61,"ALL BAYS LIT. YOU WIN!",0`

export const programs: Program[] = [
  {
    id: 'hello',
    name: 'Orbital station',
    medium: 'magazine',
    art: 'orbit',
    brief: 'Run with the ADM-3A to send a probe around Saturn. Watch the panel lights follow its flight.',
    description: 'Plot the orbit of a tiny spacecraft with the cursor on the ADM-3A.',
    instructions: 'Use the ADM-3A CRT and press Run. Follow the probe until ORBIT COMPLETE appears. The 8080 sends just the changing characters through the serial port. In the editor, change the five characters of PROBE and fly again.',
    source: orbit,
  },
  {
    id: 'game',
    name: 'Night shift',
    category: 'Games',
    medium: 'paper',
    art: 'lab',
    keys: '1234',
    brief: 'On the ADM-3A, light all four bays. Each key flips a bay and its neighbors. Win three rounds.',
    description: 'Restore the lights in all four bays of the observatory.',
    instructions: 'Use the ADM-3A CRT. Run and press 1, 2, 3 or 4. Each key reverses a bay and its immediate neighbors. Try both outer keys in round one. The same pattern appears twice on the panel. Light all four bays in three rounds to win.',
    source: shift,
  },
  {
    id: 'sense',
    name: 'Switchboard',
    medium: 'listing',
    art: 'switches',
    description: 'Mirror the left eight paddles in the top lamps and log each change in binary.',
    instructions: 'Choose Panel and press Run. Flip A15 through A8. The lamps follow the paddles as the terminal logs each change. Remove CMA and reassemble to see the opposite light pattern. Press Pause to finish.',
    source: `; The CP-A reads switches and drives lamps
; at the same port, FF hex. One means up on
; input. On output a zero lights an LED.
        LXI SP,1000H
        LXI H,LABEL
        CALL PRINT
        IN 0FFH
CHANGE: MOV B,A
        CMA
        OUT 0FFH
        MOV D,B
        MVI C,8
BIT:    MOV A,D
        RLC             ; top bit to carry
        MOV D,A
        MVI A,'0'
        ACI 0           ; add carry
        CALL PUT
        MVI A,' '
        CALL PUT
        DCR C
        JNZ BIT
        LXI H,CRLF
        CALL PRINT
AGAIN:  IN 0FFH
        CMP B
        JZ AGAIN
        JMP CHANGE

${text}

LABEL:  DB "A15          A8"
CRLF:   DB 13,10,0`,
  },
  {
    id: 'echo',
    name: 'Field notes',
    art: 'echo',
    description: 'Echo a line to the terminal while punching a paper copy.',
    instructions: 'In Peripherals > Paper tape, press Record device. Return to Try it, run the program, type a note and press Return. Then press Stop tape and Rewind, and run Readback to see the note again.',
    source: `; SIO 2 channel A serves the terminal.
; Channel B sends a second copy to the punch.
START:  LXI SP,1000H
TYPE:   CALL KEY
        CPI 13
        JZ DONE
        CPI 10
        JZ DONE
        CALL BOTH
        JMP TYPE
DONE:   MVI A,13
        CALL BOTH
        MVI A,10
        CALL BOTH
        MVI A,4          ; end marker on tape only
        CALL PUNCH
        HLT
        JMP START

BOTH:   CALL PUT
PUNCH:  PUSH PSW
WAIT:   IN 05H
        ANI 1
        JZ WAIT
        POP PSW
        OUT 04H
        RET

${key}

${put}`,
  },
  {
    id: 'reader',
    name: 'Readback',
    art: 'tape',
    description: 'Bring an observation log back from paper tape, a character at a time.',
    instructions: 'Select and rewind the Night log tape or a recording from Field notes. Press Run. The second 8251 reads the tape until the end marker, while the first sends the message to your terminal.',
    source: `; Check channel B for a fresh frame.
START:  LXI SP,1000H
WAIT:   IN 05H
        ANI 2
        JZ WAIT
        IN 04H
        CPI 4
        JZ DONE
        CALL PUT
        JMP WAIT
DONE:   HLT
        JMP START

${put}`,
  },
  {
    id: 'triangle',
    name: 'Pascal in lights',
    medium: 'magazine',
    art: 'primes',
    description: 'Print the odd numbers in Pascal’s triangle as stars and see a repeating pattern emerge.',
    instructions: 'Press Run on the CRT or the Teletype. Each row centers the odd entries of Pascal’s triangle. Change the stars to another three-character marker in MARK to design a new pattern.',
    source: `; Entry C of row B is odd when all set bits
; in C are present in B. Both start at zero.
START:  LXI SP,1000H
        MVI B,0
        MVI D,37
ROW:    MOV E,D
SPACE:  MVI A,' '
        CALL PUT
        DCR E
        JNZ SPACE
        MVI C,0
CELL:   MOV A,B
        ANA C
        CMP C
        LXI H,BLANK
        JNZ DRAW
        LXI H,MARK
DRAW:   CALL PRINT
        INR C
        MOV A,B
        CMP C
        JNC CELL
        LXI H,CRLF
        CALL PRINT
        DCR D
        DCR D
        INR B
        MOV A,B
        CPI 16
        JNZ ROW
        HLT
        JMP START

${text}

MARK:   DB "*** ",0
BLANK:  DB "    ",0
CRLF:   DB 13,10,0`,
  },
  {
    id: 'chase',
    name: 'Marquee',
    medium: 'listing',
    art: 'chase',
    description: 'Spin a pattern on the eight output lamps. Use the left paddles to design your own.',
    instructions: 'Set a pattern on A15 through A8 before you run. With all paddles down the program uses a single light. Flip A8 while it runs to reverse the rotation. Press Pause to finish.',
    source: `; Pick a pattern. The A8 switch controls
; direction each time the pattern advances.
        IN 0FFH
        ORA A
        JNZ SHOW
        MVI A,1
SHOW:   MOV B,A
        CMA
        OUT 0FFH
        LXI D,4000
WAIT:   DCX D
        MOV A,D
        ORA E
        JNZ WAIT
        IN 0FFH         ; A8 is the low bit of IN
        ANI 1
        MOV A,B
        JNZ LEFT
        RRC
        JMP SHOW
LEFT:   RLC
        JMP SHOW`,
  },
]
