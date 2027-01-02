import type { Program } from '../../../src/computer'

// These subroutines are included in the editable source, so a listing taken
// out of the museum still contains every instruction that it uses.
const print = `; Print a zero-terminated string at HL.
PRINT:  MOV A,M
        ORA A
        RZ
        OUT 11H
        INX H
        JMP PRINT`

const keyboard = `; Bit 0 of port 10H signals a waiting key.
GETKEY: IN 10H
        ANI 1
        JZ GETKEY
        IN 11H
        ANI 7FH
        RET`

const newline = `NEWLINE: MVI A,13
         OUT 11H
         MVI A,10
         OUT 11H
         RET`

export const programs: Program[] = [
  {
    id: 'hello',
    medium: 'magazine',
    name: 'First transmission',
    brief: 'Send a greeting over the serial line. Look for 8080 READY and a checkerboard of red lamps.',
    description: 'Send a greeting over the serial board and leave a checkerboard of red lights.',
    instructions: 'Press Run. Look for ALTAIR 8800 and 8080 READY on the terminal. At halt, data lamps D6, D4, D2 and D0 show 55H.',
    source: `; The stack grows down from the top of 4 KB.
        LXI SP,1000H
        LXI H,MSG
        CALL PRINT
        MVI A,55H
        HLT
        DB 55H       ; lamps at the halt address
        JMP 0

${print}

MSG:    DB "ALTAIR 8800",13,10
        DB "8080 READY",13,10,0`,
  },
  {
    id: 'game',
    category: 'Games',
    medium: 'floppy',
    art: 'dock',
    name: 'Dock 9',
    keys: '123',
    description: 'Nine crates, two stevedores and one ship. Outplay the 8080 on the teletype.',
    instructions: 'Run and type 1, 2 or 3 to unload that many crates. The Altair takes a turn after you. Whoever takes the last crate wins. No Enter needed.',
    source: `; C holds the number of crates on the pier.
START:  LXI SP,1000H
        MVI C,9
        LXI H,TITLE
        CALL PRINT
TURN:   MOV A,C
        ADI '0'
        OUT 11H
        LXI H,PROMPT
        CALL PRINT
ASK:    CALL GETKEY
        CPI 13
        JZ ASK
        CPI 10
        JZ ASK
        OUT 11H
        SUI '0'
        JZ BAD
        CPI 4
        JNC BAD
        MOV B,A
        MOV A,C
        SUB B
        JC BAD
        JZ WIN
        MOV C,A
        LXI H,BOT
        CALL PRINT

; Try to leave a multiple of four on the pier.
        MOV A,C
        ANI 3
        JNZ LIFT
        MVI A,2
LIFT:   MOV B,A
        ADI '0'
        OUT 11H
        CALL NEWLINE
        MOV A,C
        SUB B
        MOV C,A
        JNZ TURN
        LXI H,LOST
        JMP FINISH
BAD:    LXI H,ERROR
        CALL PRINT
        JMP TURN
WIN:    LXI H,WON
FINISH: CALL PRINT
        HLT
        JMP START

${keyboard}
${print}
${newline}

TITLE:  DB "DOCK 9",13,10,"TAKE 1, 2 OR 3. LAST CRATE WINS.",13,10,0
PROMPT: DB " LEFT > ",0
BOT:    DB 13,10,"ALTAIR TAKES ",0
ERROR:  DB "  TRY AGAIN",13,10,0
WON:    DB 13,10,"YOU WIN",13,10,0
LOST:   DB "ALTAIR WINS",13,10,0`,
  },
  {
    id: 'lights',
    medium: 'listing',
    art: 'chase',
    name: 'Walking light',
    description: 'Move a single red light along the data bus without a display or a printer.',
    instructions: 'Run at 100,000 instructions per second. Watch D7 through D0. Stop and examine 0100H to inspect the moving bit.',
    source: `; Repeated reads keep the data visible for most
; of the loop. At 100k instructions/s a full
; revolution takes just over one second.
        LXI H,0100H
        MVI M,80H
NEXT:   MVI C,2
OUTER:  MVI B,0
SHOW:   MOV A,M
${'        MOV A,M\n'.repeat(23)}        DCR B
        JNZ SHOW
        DCR C
        JNZ OUTER
        RRC
        MOV M,A
        JMP NEXT`,
  },
  {
    id: 'sense',
    medium: 'magazine',
    art: 'switches',
    name: 'Switch translator',
    description: 'Read the eight high address switches via the Altair sense port.',
    instructions: 'Press Run and flip A15 through A8. Each new setting prints as two hexadecimal digits. Set only A15 and A8 up to print 81.',
    source: `        LXI SP,1000H
        IN 0FFH
REPORT: MOV B,A
        RRC
        RRC
        RRC
        RRC
        CALL DIGIT
        MOV A,B
        CALL DIGIT
        CALL NEWLINE
POLL:   IN 0FFH
        CMP B
        JZ POLL
        JMP REPORT

DIGIT:  ANI 0FH
        CPI 10
        JC NUM
        ADI 7
NUM:    ADI '0'
        OUT 11H
        RET

${newline}`,
  },
  {
    id: 'echo',
    name: 'Tape typist',
    description: 'Send the same keystroke to the printer and the paper tape punch.',
    instructions: 'In Peripherals > Paper tape press Record device, return to Try it, run and type a line. Enter punches a new line and an end marker, then halts. Then press Stop tape and Rewind to try Tape dispatch.',
    source: `        LXI SP,1000H
TYPE:   CALL GETKEY
        CPI 13
        JZ DONE
        CPI 10
        JZ DONE
        CPI 4
        JZ DONE
        CALL SEND
        JMP TYPE
DONE:   MVI A,13
        CALL SEND
        MVI A,10
        CALL SEND
        MVI A,4     ; end of transmission
        OUT 13H
        HLT
        JMP 0
SEND:   OUT 11H
        OUT 13H
        RET

${keyboard}`,
  },
  {
    id: 'reader',
    art: 'tape',
    name: 'Tape dispatch',
    description: 'Route the second serial channel to the teletype, byte by byte.',
    instructions: 'In Peripherals > Paper tape, choose Harbor report or a Tape typist recording and press Rewind. Then press Run. The program reads the mounted tape directly and halts at 04H.',
    source: `; Ports 12H and 13H serve the second channel.
WAIT:   IN 12H
        ANI 1
        JZ WAIT
        IN 13H
        CPI 4
        JZ DONE
        OUT 11H
        JMP WAIT
DONE:   HLT
        JMP WAIT`,
  },
  {
    id: 'add',
    medium: 'floppy',
    name: 'Decimal register',
    description: 'Follow a packed-decimal addition and see how DAA corrects the result.',
    instructions: 'Open Workbench > Debugger and press Step to follow 28 + 47. A becomes 6FH after ADD, then 75H after DAA. The result goes to address 0080H. Change the operands to try another sum under 100.',
    source: `; Each nibble holds one decimal digit.
        MVI A,28H
        MVI B,47H
        ADD B
        DAA
        STA 0080H
        HLT
        JMP 0`,
  },
]
