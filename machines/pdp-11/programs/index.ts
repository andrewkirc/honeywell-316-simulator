import type { Program } from '../../../src/computer'

// Include the actual routines in each editable listing. The console is
// full duplex, so programs that want to echo a key have to send it back.
const put = `put:    TSTB @#177564      ; Wait for transmitter bit 7
        BPL put
        MOVB R0,@#177566
        RTS PC`
const print = `print:  MOVB (R1)+,R0      ; Read one byte and advance R1
        BEQ done
        JSR PC,put
        BR print
done:   RTS PC
${put}`
const get = `get:    TSTB @#177560      ; Wait for receiver bit 7
        BPL get
        MOV @#177562,R0
        BIC #177600,R0     ; Keep seven ASCII bits
        RTS PC`

export const programs: Program[] = [
  {
    id: 'unix',
    medium: 'cartridge',
    art: 'unix',
    author: 'Bell Laboratories · 1975',
    name: 'Sixth Edition UNIX',
    description: 'Boot the 1975 UNIX system from an RK05 disk and explore its shell.',
    brief: 'Press Run program, then choose rkunix and root as the prompts appear. At # try a command or type your own.',
    instructions: 'Press Run. Type rkunix at the @ prompt and press Return. At login, type root and press Return. At # try ls, then ls /bin | wc. The ten words in this listing read the first disk sector. UNIX itself lives on the RK05 pack.',
    // Bell Labs, Setting Up UNIX — Sixth Edition, “Booting UNIX”, RK05 column.
    // https://www.tuhs.org/Archive/Distributions/Research/Documentation/v6_setup.html
    source: `; RK05 bootstrap from the Sixth Edition setup guide
        .ORG 100000
boot:   MOV #177414,R0     ; One word beyond disk address
        CLR -(R0)          ; Drive 0, track 0, sector 0
        CLR -(R0)          ; Start writing at RAM address 0
        MOV R0,-(R0)       ; Use the high address as a negative count
        MOV #5,-(R0)       ; Read + GO
ready:  TSTB (R0)
        BGE ready          ; Wait until bit 7 is set
        CLR PC             ; Run the loader in block zero
        .END boot`,
  },
  {
    id: 'hello',
    name: 'Hello from the 11/40',
    description: 'Watch a string travel from memory through the serial interface to the terminal.',
    instructions: 'Press Run to see the greeting. Change the text inside the quotes and assemble again. The zero byte added by .ASCIZ tells the loop when to stop.',
    source: `        .ORG 1000
start:  MOV #1000,SP       ; Stack grows toward lower addresses
        MOV #greeting,R1
        JSR PC,print
        HALT
        BR start

${print}
greeting: .ASCIZ "HELLO FROM THE PDP-11/40!\\r\\n"
        .END start`,
  },
  {
    id: 'chase',
    medium: 'listing',
    name: 'Around the register',
    description: 'Pass one bit through all sixteen data lamps and back to the start.',
    instructions: 'Press Run and choose Panel. The DATA lamps show R0 as the bit moves one place at a time. Change the starting value from 1 to 7 to chase three lamps at once.',
    source: `        .ORG 1000
start:  MOV #1,R0
show:   MOV #5,R2          ; The DATA lamps follow R0
pause:  MOV #40000,R1
hold:   SOB R1,hold        ; Subtract one and branch until zero
        SOB R2,pause       ; Five times round for a steady pace
        ASL R0             ; Old bit 15 moves to Carry
        ADC R0             ; Add Carry at the right edge
        BR show
        .END start`,
  },
  {
    id: 'switches',
    medium: 'listing',
    name: 'Read the switches',
    description: 'Convert the low sixteen panel switches to a six-digit octal number.',
    instructions: 'Flip some switches numbered 0 through 15, then press Run. Every three switches make one octal digit. The leftmost digit only uses switch 15. Change the switches and run again.',
    source: `        .ORG 1000
start:  MOV #1000,SP
        MOV @#177570,R4    ; Read the switch register
        MOV #endnum,R1     ; Fill the digits from the right
        MOV #6,R2
digit:  MOV R4,R0
        BIC #177770,R0     ; Keep three bits
        ADD #60,R0         ; ASCII zero
        MOVB R0,-(R1)
        ASH #-3,R4         ; Shift right three places
        BIC #160000,R4     ; Discard copies of the sign bit
        SOB R2,digit
        JSR PC,print
        HALT
        BR start

${print}
number: .BLKB 6
endnum: .BYTE 15,12,0
        .END start`,
  },
  {
    id: 'match',
    category: 'Games',
    medium: 'magazine',
    art: 'game',
    name: 'Last stone',
    keys: '123',
    brief: 'Take 1, 2 or 3 stones per turn. Take the last one to win.',
    description: 'Play a counting game against a PDP-11 with a four-line strategy.',
    instructions: 'Press Run. Each star is a stone. Press 1, 2 or 3 to take that many. The PDP-11 takes its turn immediately. Whoever takes the last stone wins. If the machine keeps winning, try leaving it a multiple of four.',
    source: `        .ORG 1000
start:  MOV #1000,SP
        MOV #15.,R4        ; The dot means decimal
turn:   MOV R4,R2
        MOV #52,R0         ; One star for each stone
draw:   JSR PC,put
        SOB R2,draw
        MOV #ask,R1
        JSR PC,print
read:   JSR PC,get
        MOV R0,R3
        SUB #60,R3
        CMP R3,#1
        BLT read
        CMP R3,#3
        BGT read
        CMP R3,R4
        BGT read
        JSR PC,put
        SUB R3,R4
        BEQ won

        MOV R4,R3          ; Leave a multiple of four
        BIC #177774,R3
        BNE move
        INC R3             ; If already a multiple, take one
move:   MOV #mine,R1
        JSR PC,print
        MOV R3,R0
        ADD #60,R0
        JSR PC,put
        MOV #crlf,R1
        JSR PC,print
        SUB R3,R4
        BNE turn
        MOV #lose,R1
        BR finish
won:    MOV #win,R1
finish: JSR PC,print
        HALT
        BR start

${get}
${print}
ask:    .ASCIZ "  TAKE 1-3? "
mine:   .ASCIZ "   PDP-11 TAKES "
crlf:   .ASCIZ "\\r\\n"
win:    .ASCIZ "\\r\\nYOU WIN!\\r\\n"
lose:   .ASCIZ "PDP-11 WINS.\\r\\n"
        .END start`,
  },
  {
    id: 'echo',
    name: 'Console echo',
    description: 'Return each key to the console over its independent output channel.',
    instructions: 'Press Run and type a line. Press Return to stop. Try feeding the Night watch text tape as input to see the same path in action.',
    source: `        .ORG 1000
start:  MOV #1000,SP
next:   JSR PC,get
        JSR PC,put
        CMP #15,R0         ; Carriage return?
        BNE next
        MOV #12,R0         ; Follow with line feed
        JSR PC,put
        HALT
        BR start

${get}
${put}
        .END start`,
  },
  {
    id: 'weave',
    medium: 'magazine',
    art: 'stars',
    name: 'Pascal’s lace',
    description: 'Draw a triangle of odd numbers from Pascal’s triangle using a single bit test per cell.',
    instructions: 'Press Run. Each star marks an odd number. Inside the listing, change the decimal 16. to 8. to print a smaller pattern, or change 52 to 53 to draw with plus signs.',
    source: `        .ORG 1000
height = 16.
start:  MOV #1000,SP
        CLR R4             ; Row number
row:    MOV #height,R2
        SUB R4,R2
        MOV #40,R0
indent: JSR PC,put
        SOB R2,indent
        CLR R2             ; Column
        MOV R4,R3          ; Row minus column
cell:   MOV #40,R0
        BIT R2,R3          ; No carries means an odd coefficient
        BNE blank
        MOV #52,R0
blank:  JSR PC,put
        MOV #40,R0
        JSR PC,put
        INC R2
        DEC R3
        BPL cell
        MOV #15,R0
        JSR PC,put
        MOV #12,R0
        JSR PC,put
        INC R4
        CMP R4,#height
        BLT row
        HALT
        BR start

${put}
        .END start`,
  },
  {
    id: 'interrupt',
    medium: 'listing',
    name: 'Catch the count',
    description: 'Let a keyboard interrupt stop a binary counter on the panel.',
    instructions: 'Choose Panel and press Run. The DATA lamps count in binary. Press any key to stop, and try to leave only lamp 3 lit, which is octal 10. Workbench → Debugger lists the same number as R0. The keyboard jumps straight to the handler through the vector at 60.',
    source: `        .ORG 60
        .WORD key,200      ; Receiver interrupt vector, priority 4

        .ORG 1000
start:  MOV #1000,SP
        CLR R0
        MOV #100,@#177560  ; Enable keyboard interrupts
        CLR @#177776       ; Lower processor priority
count:  MOV #5,R3          ; The DATA lamps follow R0
pause:  MOV #40000,R1
hold:   SOB R1,hold
        SOB R3,pause
        INC R0
        BR count

key:    MOV @#177562,R2    ; Reading the key clears Done
        CLR @#177560
        HALT
        BR start
        .END start`,
  },
]
