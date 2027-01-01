import type { Program } from '../../../src/computer'

// These routines are part of each editable listing. The program itself polls
// the console flags, walks the string pointers and performs every character I/O.
const put = `PUT,    0               / JMS saves the return address here
        TSF
        JMP .-1
        TLS
        CLA
        JMP I PUT`

const print = `PRINT,  0               / Pass the string address after JMS
        CLA
        TAD I PRINT
        TAD NEG1
        DCA 10          / Auto-index before reading each word
        ISZ PRINT       / Return past the pointer
NEXT,   TAD I 10
        SNA
        JMP I PRINT
        JMS PUT
        JMP NEXT
NEG1,   -1
${put}`

export const programs: Program[] = [
  {
    id: 'hello',
    name: 'Hello from the 8/E',
    brief: 'Print a greeting on the Teletype. Watch the front panel light up in an alternating pattern.',
    description: 'Print a greeting on the teletype and leave a pattern on the console.',
    instructions: 'Press Run. The printer says HELLO FROM THE PDP-8/E! and the AC lamps settle on 5252. Edit the message between the quotes to print your own.',
    source: `*0200
START,  CLA CLL
        TFL             / Mark the idle printer ready
        TAD BASE
        DCA 10
READ,   TAD I 10        / Increment pointer and fetch character
        SNA             / Nonzero? Skip the jump
        JMP DONE
        TSF             / Wait until printer is ready
        JMP .-1
        TLS
        CLA
        JMP READ
DONE,   TAD LIGHTS
        HLT
        JMP START
LIGHTS, 5252
BASE,   MSG-1
MSG,    ASCIZ "HELLO FROM THE PDP-8/E!\\r\\n"
$ START`,
  },
  {
    id: 'chase',
    medium: 'listing',
    name: 'Walking light',
    description: 'Follow a single bit as it travels through twelve lamps and the Link.',
    instructions: 'Run at 100,000 instructions per second with the selector on AC. The brief dark step is the thirteenth bit, Link. Stop to freeze the pattern.',
    source: `*0200
        CLA CLL IAC     / Begin at the rightmost lamp
HOLD,   ISZ DELAY       / Count 4096 increments before a move
        JMP HOLD
        RAL             / Link and AC form a 13-bit ring
        JMP HOLD
DELAY,  0
$`,
  },
  {
    id: 'vault',
    category: 'Games',
    medium: 'dectape',
    name: 'Vault 8',
    keys: '01234567',
    brief: 'Guess the secret digit from 0 to 7. The Teletype will tell you whether to go higher or lower.',
    description: 'Crack an octal combination with hints from the PDP-8/E.',
    instructions: 'Press Run, then tap any digit from 0 through 7 on the teletype. Use HIGHER and LOWER to find the hidden digit. Your first keystroke freezes a counter that sets the combination.',
    source: `*0200
START,  CLA CLL
        TFL
        JMS PRINT
        PROMPT
COUNT,  IAC             / Count while waiting for the first guess
        KSF
        JMP COUNT
        AND SEVEN
        CIA
        DCA TARGET      / Keep the negative of the secret digit
READ,   KSF
        JMP READ
        KRB
        AND MASK
        DCA KEY
        TAD KEY
        TAD NEG0
        SPA             / Below ASCII 0?
        JMP READ
        TAD NEG8
        SMA             / Above ASCII 7?
        JMP READ
        CLA
        TAD KEY
        JMS PUT
        TAD KEY
        TAD NEG0
        TAD TARGET      / Guess minus secret
        SNA
        JMP WIN
        SMA
        JMP LOWER
        JMS PRINT
        UP
        JMP READ
LOWER,  JMS PRINT
        DOWN
        JMP READ
WIN,    JMS PRINT
        OPEN
        HLT
        JMP START
SEVEN,  7
MASK,   177
NEG0,   -60
NEG8,   -10
KEY,    0
TARGET, 0
${print}
*0400
PROMPT, ASCIZ "VAULT 8 - DIGIT 0 TO 7? "
UP,     ASCIZ "  HIGHER\\r\\n? "
DOWN,   ASCIZ "  LOWER\\r\\n? "
OPEN,   ASCIZ "  UNLOCKED!\\r\\n"
$ START`,
  },
  {
    id: 'switches',
    medium: 'listing',
    name: 'Switch register to octal',
    description: 'Read the twelve paddles and print their value as four octal digits.',
    instructions: 'Set any switches, then Run. Each group of three switches becomes one digit. Change the switches and press Run again for another reading.',
    source: `*0200
START,  TFL
        LAS             / Clear AC and read the switch register
        DCA DATA
        TAD FOUR
        DCA COUNT
DIGIT,  TAD DATA
        JMS MOVE
        JMS MOVE
        JMS MOVE        / Rotate the next triplet to the right end
        DCA DATA
        TAD DATA
        AND MASK
        TAD ZERO
        JMS PUT
        ISZ COUNT
        JMP DIGIT
        TAD CR
        JMS PUT
        TAD LF
        JMS PUT
        TAD DATA
        HLT
        JMP START
MOVE,   0               / Rotate left within AC, bypassing Link
        CLL RAL
        SZL
        IAC
        JMP I MOVE
${put}
DATA,   0
COUNT,  0
FOUR,   -4
MASK,   7
ZERO,   60
CR,     15
LF,     12
$ START`,
  },
  {
    id: 'echo',
    name: 'Teletype echo',
    description: 'Send a line through the keyboard and printer interfaces.',
    instructions: 'Run, type on the teletype and press Return to end the line. Run again to start another line.',
    source: `*0200
START,  TFL
READ,   KSF             / Test keyboard flag
        JMP READ
        KRB             / Transfer the byte and clear the flag
        AND MASK        / Remove mark bit
        DCA KEY
        TAD KEY
        JMS PUT
        TAD KEY
        TAD NEGCR
        SZA
        JMP READ
        TAD LF
        JMS PUT
        HLT
        JMP START
${put}
MASK,   177
NEGCR,  -15
LF,     12
KEY,    0
$ START`,
  },
  {
    id: 'tape',
    name: 'Paper tape duplicator',
    description: 'Copy a text reel through the PC8-E interface and print it as it passes.',
    instructions: 'In Peripherals → Paper tape choose Observatory, then Record device. Run the program in Try it. Return to Paper tape and choose Stop tape to keep the copy. The program waits for an EOT byte (octal 004).',
    source: `*0200
START,  TFL
FETCH,  CLA
        RFC             / Request one frame
        RSF
        JMP .-1
        RRB
        PLS             / Send the full byte to the punch
        PSF
        JMP .-1
        AND MASK
        DCA BYTE
        TAD BYTE
        TAD NEGEOT
        SNA CLA
        JMP DONE
        TAD BYTE
        JMS PUT
        JMP FETCH
DONE,   HLT
        JMP START
${put}
BYTE,   0
MASK,   177
NEGEOT, -4
$ START`,
  },
  {
    id: 'stars',
    medium: 'dectape',
    name: 'Star chart',
    description: 'Draw a small diamond on paper with nested counting loops.',
    instructions: 'Run to print a nine-line diamond. Inspect the negative counters in core or change the star character in the listing.',
    source: `*0200
START,  CLA CLL
        TFL
        TAD BASE
        DCA 10
ROW,    TAD I 10        / (spaces, stars) for each line
        SNA
        JMP DONE
        DCA COUNT       / Counts stored as -(spaces+1)
        ISZ COUNT
        JMP SPACE
        JMP STARS
SPACE,  TAD BLANK
        JMS PUT
        ISZ COUNT
        JMP SPACE
STARS,  TAD I 10
        DCA COUNT
DOT,    TAD STAR
        JMS PUT
        ISZ COUNT
        JMP DOT
        TAD CR
        JMS PUT
        TAD LF
        JMS PUT
        JMP ROW
DONE,   HLT
        JMP START
${put}
COUNT,  0
BLANK,  40
STAR,   52
CR,     15
LF,     12
BASE,   TABLE-1
TABLE,  -5
        -1
        -4
        -3
        -3
        -5
        -2
        -7
        -1
        -11
        -2
        -7
        -3
        -5
        -4
        -3
        -5
        -1
        0
$ START`,
  },
  {
    id: 'interrupt',
    medium: 'magazine',
    name: 'Catch the counter',
    description: 'Use the keyboard interrupt to freeze a running count.',
    instructions: 'Try to stop on 0010. Run at 100,000 instructions per second and press Return when the AC lamps reach the target. Other keys interrupt the count and let it continue. Run again to retry.',
    source: `*0200
START,  CLA CLL
        DCA DELAY
        ION             / Enable interrupts after the next word
COUNT,  ISZ DELAY
        JMP COUNT
        IAC             / One new count every 4096 loops
        JMP COUNT
DELAY,  0

*0000
        0               / CPU writes the interrupted PC here
        MQL             / Save the count in MQ
        KRB
        AND (177
        TAD (-15        / Was it Return?
        SZA CLA
        JMP RESUME
        MQA
        HLT
        JMP I (START
RESUME, MQA
        ION
        JMP I 0
$ START`,
  },
]
