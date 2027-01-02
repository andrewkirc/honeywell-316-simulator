import type { Program } from '../../../src/computer'

// Expand shared typesetting into the editable listings themselves. There is
// no host animation or game state. Every frame and keystroke runs on the PET.
const at = (row: number, column = 0) => '$' + (0x8000 + row * 40 + column).toString(16).toUpperCase()
const center = (text: string) => (' '.repeat(Math.max(0, (40 - text.length) >> 1)) + text).padEnd(40)

function listing(title: string, guide: string, body: string, words: [number, string][] = []) {
  const lines: [number, string][] = [[0,title], [24,guide], ...words]
  return `; PET 2001-8  /  ${title}
.org $0400
GETIN = $FFE4
CHROUT = $FFD2
  JSR page
${body.trim()}

; Clear, then place 40-column captions.
page:
  LDA #147
  JSR CHROUT
  LDX #39
captions:
${lines.map(([row], i) => `  LDA line${row},X
  AND #$3F${i < 2 ? '\n  ORA #$80' : ''}
  STA ${at(row)},X`).join('\n')}
  DEX
  BPL captions
  RTS
${lines.map(([row, text]) => `line${row}: .text "${center(text)}"`).join('\n')}
`
}

const lagoon: Program = {
  id: 'lagoon', name: 'Moonlit lagoon', medium: 'cassette',
  description: 'Swim through a pocket aquarium built from the PET’s character set.',
  brief: 'Press F to drop food into the water. S changes the swimming speed.',
  instructions: 'Watch two fish swim past the coral. Drop a pellet with F and follow it to the bottom. S switches between two speeds. In Workbench, change 209 in the belly row to 211 to give the fish a heart for an eye.',
  keys: 'FS',
  source: listing('M O O N L I T   L A G O O N', 'F  FEED     /     S  CHANGE SPEED', `
  JSR seabed
  LDA #0
  STA pos
  STA food
  LDA #14
  STA speed
frame:
  JSR GETIN
  CMP #'S'
  BNE feed
  LDA speed
  EOR #10
  STA speed
feed:
  CMP #'F'
  BNE swim
  LDA food
  BNE swim
  LDA #1
  STA food
swim:
  LDX pos
  LDY #0
paint:
  LDA back,Y
  STA ${at(7,1)},X
  LDA belly,Y
  STA ${at(8,1)},X
  LDA fin,Y
  STA ${at(9,1)},X
  INX
  INY
  CPY #10
  BNE paint

; The second fish moves in the opposite direction.
  LDA #28
  SEC
  SBC pos
  TAX
  LDY #0
partner:
  LDA small,Y
  STA ${at(13,2)},X
  LDA tail,Y
  STA ${at(14,2)},X
  INX
  INY
  CPY #8
  BNE partner

; Bubbles rise one character at a time.
  LDX pos
  TXA
  AND #3
  TAY
  LDA foam,Y
  STA ${at(3,6)}
  STA ${at(11,31)}
  STA ${at(16,14)}
  LDA foam+1,Y
  STA ${at(4,6)}
  STA ${at(12,31)}
  STA ${at(17,14)}
  LDA foam+2,Y
  STA ${at(5,6)}
  STA ${at(18,14)}
  JSR pellet
  LDX speed
wait:
  LDY #0
tick:
  DEY
  BNE tick
  DEX
  BNE wait
  INC pos
  LDX pos
  CPX #29
  BEQ wrap
  JMP frame
wrap:
  LDA #32
  LDX #9
wipe:
  STA ${at(7,29)},X
  STA ${at(8,29)},X
  STA ${at(9,29)},X
  STA ${at(13,2)},X
  STA ${at(14,2)},X
  DEX
  BPL wipe
  LDA #0
  STA pos
  JMP frame

pellet:
  LDX food
  BEQ done
  LDA holes,X
  STA $F0
  LDA pages,X
  STA $F1
  LDY #0
  LDA #32
  STA ($F0),Y
  CPX #17
  BEQ bottom
  LDY #40
  LDA #42
  STA ($F0),Y
  INC food
  RTS
bottom:
  LDA #0
  STA food
done:
  RTS

seabed:
  LDX #39
floor:
  LDA reef,X
  STA ${at(22)},X
  LDA #160
  STA ${at(23)},X
  LDA #64
  STA ${at(2)},X
  DEX
  BPL floor
  LDX #14
coral:
  LDA plants,X
  STA ${at(19,2)},X
  STA ${at(19,24)},X
  LDA fronds,X
  STA ${at(20,2)},X
  STA ${at(20,24)},X
  LDA stems,X
  STA ${at(21,2)},X
  STA ${at(21,24)},X
  DEX
  BPL coral
  RTS

pos:    .byte 0
food:   .byte 0
speed:  .byte 14
; Sprite data, one row at a time. Code 209 is a reversed dot.
back:   .byte 32,223,32,233,160,160,160,223,32,32
belly:  .byte 32,160,223,160,160,214,160,209,223,32
fin:    .byte 32,105,32,95,160,160,160,105,32,32
small:  .byte 32,233,209,160,223,233,32,32
tail:   .byte 32,95,160,160,105,95,32,32
foam:   .byte 32,46,87,46,32,46
plants: .byte 32,32,77,32,78,32,32,32,32,87,32,32,32,32,32
fronds: .byte 32,77,32,86,32,78,32,32,77,66,78,32,32,78,32
stems:  .byte 77,32,77,66,78,32,32,77,32,66,32,78,77,78,32
reef:   .byte 98,233,160,160,81,160,223,98,98,233,160,160,223,98,233,160,160,160,223,98
        .byte 98,98,233,81,160,160,223,98,233,160,160,160,160,223,98,98,233,160,223,98
holes:  .byte ${Array.from({length:18}, (_,i) => '<'+at(i+2,20)).join(',')}
pages:  .byte ${Array.from({length:18}, (_,i) => '>'+at(i+2,20)).join(',')}
`),
}

const maze = [
  '#####################',
  '#   #     #     #   #',
  '### # ### # ### # # #',
  '#   # # #   # #   # #',
  '# ### # ##### ##### #',
  '#     #   #       # #',
  '####### # # ##### # #',
  '#     # # # #   # # #',
  '# ### # ### # # # # #',
  '# #   #     # # # # #',
  '# # ######### # # # #',
  '# #           #   #G#',
  '#####################',
]

const lighthouse: Program = {
  id: 'lighthouse', name: 'Lighthouse maze', category: 'Games', medium: 'magazine',
  description: 'Guide a glowing dot down the stone passages to the lighthouse gate.',
  brief: 'Move with W, A, S and D. Reach G in the lower right.',
  instructions: 'Use W for up, A for left, S for down and D for right. You can also use the arrow keys. Reach G to light the beacon. The maze lives entirely on the screen. To cut a shortcut, pause and deposit $20 at a wall address.',
  keys: 'WASD',
  source: listing('LIGHTHOUSE    /    THE STONE PASSAGES', 'W A S D    /    REACH THE GATE AT G', `
  LDX #0
  LDY #0
map:
${Array.from({length: 6},(_,i)=>`  LDA row${i},X
  STA ${at(5+i,9)},X`).join('\n')}
  INX
  CPX #21
  BNE map
  LDX #0
map2:
${Array.from({length: 7},(_,i)=>`  LDA row${i+6},X
  STA ${at(11+i,9)},X`).join('\n')}
  INX
  CPX #21
  BNE map2
  LDA #<${at(6,10)}
  STA $F0
  LDA #>${at(6,10)}
  STA $F1
ball:
  LDA #81
  STA ($F0),Y
read:
  JSR GETIN
  BEQ read
  LDX #7
find:
  CMP keys,X
  BEQ move
  DEX
  BPL find
  JMP read
move:
  CLC
  LDA $F0
  ADC lo,X
  STA $F2
  LDA $F1
  ADC hi,X
  STA $F3
  LDA ($F2),Y
  CMP #160
  BEQ read
  TAX
  LDA #32
  STA ($F0),Y
  LDA $F2
  STA $F0
  LDA $F3
  STA $F1
  CPX #7
  BNE ball
  LDX #9
win:
  LDA finish,X
  AND #63
  ORA #128
  STA ${at(20,15)},X
  DEX
  BPL win
  BRK
finish: .text "BEACON LIT"
keys: .byte "WASD",145,157,17,29
lo: .byte 216,255,40,1,216,255,40,1
hi: .byte 255,255,0,0,255,255,0,0
; A wall is a reversed space (160). G has screen code 7.
${maze.map((row,i)=>`row${i}: .byte ${[...row].map(ch=>ch==='#'?160:ch==='G'?7:32).join(',')}`).join('\n')}
`),
}

const pairs: Program = {
  id: 'pairs', name: 'Four of a kind', category: 'Games', medium: 'cassette',
  description: 'Find the four pairs of card suits behind the numbered tiles.',
  brief: 'Press two different digits from 1 to 8 to turn over cards.',
  instructions: 'Match spades, clubs, diamonds and hearts. Two matching cards stay face up. A mismatch disappears when you choose your next card. All four pairs reveal a message. Change the order of suits in the final .byte line to deal a new hand.',
  keys: '12345678',
  source: listing('FOUR OF A KIND', '1 TO 8    /    MATCH THE FOUR PAIRS', `
  LDX #7
backs:
  JSR hide
  DEX
  BPL backs
first:
  JSR flip
pick:
  STX one
second:
  JSR flip
  CPX one
  BEQ second
  LDY one
  LDA suits,X
  CMP suits,Y
  BEQ keep
  STX two
  JSR choose
  PHA
  LDX one
  JSR hide
  LDX two
  JSR hide
  PLA
  TAX
  JSR show
  JMP pick
keep:
  LDA #1
  STA found,X
  STA found,Y
  INC score
  LDA score
  CLC
  ADC #48
  STA ${at(18,19)}
  CMP #52
  BNE first
  LDX #11
victory:
  LDA won,X
  AND #63
  ORA #128
  STA ${at(21,14)},X
  DEX
  BPL victory
  BRK

choose:
  JSR GETIN
  SEC
  SBC #49
  CMP #8
  BCS choose
  TAX
  LDA found,X
  BNE choose
  TXA
  RTS
flip:
  JSR choose
show:
  LDA suits,X
  JMP tile
hide:
  TXA
  CLC
  ADC #49
tile:
  LDY offset,X
  ORA #128
  STA ${at(8,10)},Y
  LDA #160
  STA ${at(7,10)},Y
  STA ${at(9,10)},Y
  STA ${at(8,9)},Y
  STA ${at(8,11)},Y
  STA ${at(7,9)},Y
  STA ${at(7,11)},Y
  STA ${at(9,9)},Y
  STA ${at(9,11)},Y
  RTS
won:    .text " TABLE CLEAR"
score:  .byte 0
one:    .byte 0
two:    .byte 0
found:  .byte 0,0,0,0,0,0,0,0
offset: .byte 0,6,12,18,200,206,212,218
suits:  .byte 65,83,88,90,83,90,65,88
`,[[3,'TURN OVER TWO TILES'],[17,'PAIRS FOUND'],[18,'0']]),
}

const till: Program = {
  id: 'till', name: 'Corner shop', medium: 'listing',
  description: 'Ring up a purchase using the 6502’s decimal arithmetic.',
  brief: 'Type prices in pairs of digits. Try 75 and 45. Press C to clear.',
  instructions: 'Each pair of digits adds one item from 00 to 99 cents. The four-digit total wraps after $99.99. C starts a new sale. Pause and inspect $F0 and $F1 after 75 and 45. Decimal mode packs the $1.20 total into $20 and $01.',
  keys: '0123456789C',
  source: listing('CORNER SHOP    /    SALES COUNTER', 'TWO DIGITS PER ITEM    /    C  CLEAR', `
clear:
  LDA #0
  STA $F0
  STA $F1
  LDA #48
  STA ${at(10,19)}
  STA ${at(10,20)}
  JSR total
start:
  JSR digit
  CMP #'C'
  BEQ clear
  STA ${at(10,19)}
  AND #15
  ASL A
  ASL A
  ASL A
  ASL A
  STA $F2
  LDA #45
  STA ${at(10,20)}
  JSR digit
  CMP #'C'
  BEQ clear
  STA ${at(10,20)}
  AND #15
  ORA $F2
  SED          ; packed decimal
  CLC
  ADC $F0
  STA $F0
  LDA $F1
  ADC #0
  STA $F1
  CLD
  JSR total
  JMP start
digit:
  JSR GETIN
  CMP #'C'
  BEQ valid
  CMP #'0'
  BCC digit
  CMP #'9'+1
  BCS digit
valid:
  RTS
total:
  LDA $F1
  JSR split
  STX ${at(15,18)}
  STY ${at(15,19)}
  LDA $F0
  JSR split
  STX ${at(15,21)}
  STY ${at(15,22)}
  RTS
split:
  PHA
  AND #15
  ORA #48
  TAY
  PLA
  LSR A
  LSR A
  LSR A
  LSR A
  ORA #48
  TAX
  RTS
`, [[4,'MILK 75     BREAD 45     PEAR 12'],[8,'ITEM IN CENTS'],[12,'--------------------------'],[14,'TOTAL'],[15,'$00.00']]),
}

const typewriter: Program = {
  id: 'bulletin', name: 'The bulletin board', medium: 'cassette',
  description: 'Type a notice in normal or reverse lettering and explore the graphic keys.',
  brief: 'Type a message. @ swaps ink and paper. # toggles graphics.',
  instructions: 'Type a headline and press Return to move down one line. @ switches reverse video on and off, and # swaps letters for graphic symbols. In graphics mode, try A for a spade, S for a heart, X for a club and Z for a diamond. Use Backspace to erase.',
  keys: '@#ASXZ',
  source: `; Bulletin board / the screen editor calls
.org $0400
GETIN = $FFE4
CHROUT = $FFD2
  LDA #147
  JSR CHROUT
  LDX #0
heading:
  LDA title,X
  BEQ type
  JSR CHROUT
  INX
  BNE heading
type:
  JSR GETIN
  BEQ type
  CMP #'@'
  BEQ invert
  CMP #'#'
  BEQ graphics
  CMP #13
  BNE check
  LDX #0
  STX reverse
check:
  CMP #32
  BCC put
  CMP #96
  BCS put
  ORA mode
put:
  JSR CHROUT
  JMP type
invert:
  LDA reverse
  EOR #128
  STA reverse
  EOR #146
  JSR CHROUT
  JMP type
graphics:
  LDA mode
  EOR #128
  STA mode
  JMP type
mode:    .byte 0
reverse: .byte 0
title:   .byte 18," THE BULLETIN BOARD ",13,13
         .byte "@ INVERT    # GRAPHICS    DEL ERASE",13
         .byte "---------------------------------------",13,0
`,
}

const cassette: Program = {
  id: 'cassette', name: 'Cassette inspector', medium: 'cassette',
  description: 'Read a block of data and uncover the title stored on the museum cassette.',
  brief: 'Read the first 256 bytes of the mounted tape. N steps forward and R rewinds.',
  instructions: 'Run with the museum cassette mounted. Look for MC01, then the title in the block preview. N steps forward one block. R returns to block zero after inserting another tape. The museum bridge reads these blocks directly and leaves the contents untouched.',
  keys: 'NR',
  source: listing('CASSETTE INSPECTOR', 'N  NEXT BLOCK     /     R  REWIND', `
CMD = $E901
BLOCK = $E902
DATA = $1D00
home:
  LDA #0
  STA BLOCK
read:
  LDA BLOCK
  LSR A
  LSR A
  LSR A
  LSR A
  TAX
  LDA hex,X
  AND #63
  STA ${at(3,22)}
  LDA BLOCK
  AND #15
  TAX
  LDA hex,X
  AND #63
  STA ${at(3,23)}
  LDA #53
  STA $E813        ; motor on
  LDA #1
  STA CMD          ; read via museum bridge
  LDA #61
  STA $E813        ; motor off
  LDX #0
show:
  LDA CMD
  BNE empty
  LDA DATA,X
  CMP #32
  BCC dot
  CMP #127
  BCS dot
  CMP #96
  BCC upper
  AND #31
upper:
  AND #63
  JMP display
dot:
  LDA #46
  JMP display
empty:
  LDA #32
display:
  STA ${at(8,12)},X
  INX
  BNE show
  LDX #15
status:
  LDA CMD
  BEQ ok
  LDA missing,X
  JMP line
ok:
  LDA mounted,X
line:
  AND #63
  ORA #128
  STA ${at(18,12)},X
  DEX
  BPL status
poll:
  JSR GETIN
  CMP #'R'
  BNE next
  JMP home
next:
  CMP #'N'
  BNE poll
  INC BLOCK
  JMP read
hex:     .text "0123456789ABCDEF"
missing: .text " INSERT A TAPE  "
mounted: .text " 256 BYTES READ "
`,[[3,'BLOCK 00'],[6,'- - - - - - - DATA - - - - - - -'],[21,'MUSEUM BLOCK FORMAT   /   HEX INDEX']]),
}

const scanner: Program = {
  id: 'matrix', name: 'Under the keys', medium: 'magazine',
  description: 'Trace a keypress through a ten-row, eight-column switch matrix.',
  brief: 'Press A, Q or a number to see which switch closes.',
  instructions: 'The PET selects one row at a time. Watch the dot jump to the matching column when you press a key. A is row 4, column 0. Press 9 and the dot jumps to row 2, column 7. See the code around scan to find the keyboard ports.',
  keys: 'AQZ9',
  source: listing('UNDER THE KEYS    /    6520 PIA', 'PRESS A KEY TO FIND ITS SWITCH', `
  LDX #0
rows:
  LDA lo,X
  STA $F0
  LDA hi,X
  STA $F1
  TXA
  ORA #48
  LDY #0
  STA ($F0),Y
  LDA #46
  LDY #16
cells:
  STA ($F0),Y
  DEY
  DEY
  BNE cells
  INX
  CPX #10
  BNE rows
  LDA #0
  STA last
  LDA #2
  STA col
again:
  LDX #0
scan:
  STX $E810
  LDA $E812
  EOR #255
  BNE pressed
  INX
  CPX #10
  BNE scan
  BEQ again
pressed:
  LDY #0
bit:
  INY
  INY
  LSR A
  BCC bit
  STY $F4
  TXA
  PHA
  LDX last
  LDA #46
  LDY col
  JSR mark
  PLA
  TAX
  STX last
  LDY $F4
  STY col
  LDA #81
  JSR mark
  JMP again
mark:
  PHA
  LDA lo,X
  STA $F0
  LDA hi,X
  STA $F1
  PLA
  STA ($F0),Y
  RTS
last: .byte 0
col:  .byte 2
lo: .byte ${Array.from({length: 10},(_,i)=>'<'+at(8+i,11)).join(',')}
hi: .byte ${Array.from({length: 10},(_,i)=>'>'+at(8+i,11)).join(',')}
`, [[3,'ONE DOT FOR EACH SWITCH POSITION'], [6,'  0 1 2 3 4 5 6 7'],[20,'A IS ROW 4  /  COLUMN 0']]),
}

const triangle: Program = {
  id: 'pattern', name: 'Paper lace', medium: 'listing',
  description: 'Grow a pattern of nested triangles using a single logic instruction.',
  brief: 'Run to grow the first pattern. Press 1, 2 or 3 to change its seed.',
  instructions: 'Each dot turns on when just one diagonal neighbor above it is lit. Try the three starting patterns. Then open the editor, change EOR to ORA, assemble and run to fill in the holes.',
  keys: '123',
  source: listing('P A P E R   L A C E', '1  2  3    /    CHOOSE A SEED', `
  LDA #'1'
seed:
  PHA
  JSR page
  PLA
  LDX #81
  STX ${at(3,19)}
  CMP #'1'
  BEQ begin
  STX ${at(3,9)}
  STX ${at(3,29)}
  CMP #'2'
  BEQ begin
  STX ${at(3,14)}
  STX ${at(3,24)}
begin:
  LDA #<${at(3)}
  STA $F0
  LDA #>${at(3)}
  STA $F1
  LDX #19
row:
  LDY #0
column:
  LDA ($F0),Y
  INY
  INY
  EOR ($F0),Y
  BEQ quiet
  LDA #81
  BNE cell
quiet:
  LDA #32
cell:
  PHA
  TYA
  CLC
  ADC #39
  TAY
  PLA
  STA ($F0),Y
  TYA
  SEC
  SBC #40
  TAY
  CPY #38
  BNE column
  CLC
  LDA $F0
  ADC #40
  STA $F0
  BCC delay
  INC $F1
delay:
  LDA #12
  STA $F2
wait:
  LDY #0
hold:
  DEY
  BNE hold
  DEC $F2
  BNE wait
  DEX
  BNE row
read:
  JSR GETIN
  CMP #'1'
  BCC read
  CMP #'4'
  BCS read
  JMP seed
`),
}

export const programs: Program[] = [lagoon, lighthouse, pairs, typewriter, till, triangle, scanner, cassette]
