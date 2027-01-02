# Commodore PET 2001-8

Open [Museum BASIC](https://andrewkirc.github.io/honeywell-316-simulator/#pet-2001/basic) in **Try it**, or choose [Moon moth](https://andrewkirc.github.io/honeywell-316-simulator/#pet-2001/program=basic-moon-moth) and press **Run BASIC**. Change a screen cell directly with `POKE 32768,1`. The top-left character becomes A. Use the cassette for `SAVE "TEST"`, `DIR` and `LOAD "TEST"`.

Three [BASIC listings](programs/basic.ts) accompany the eight assembly programs. The [language guide](../../docs/BASIC-LANGUAGE.md) and [hardware notes](../../docs/BASIC-HARDWARE.md) describe the interpreter, supported commands and differences from historical software.

This exhibit follows the 1977 8 KB PET with the small keyboard and integrated cassette deck. Load a program in **Try it** and press **Run**. The same screen memory drives both the enlarged display and the CRT on the 3D model. The initial PET title card is a museum introduction.

## First visit

1. Start **Moonlit lagoon**. Press **F** to feed the fish or **S** to change speed. Each fish is just a few rows of character codes. Open the listing, find the row labelled `belly` and replace `209` with `211` to give the large fish a heart for an eye. Assemble, load and run.
2. Open **Under the keys**. Tap **A** on the PET or type it. The program places a dot at row 4, column 0. Press **9** to move it to row 2, column 7. On the real PET, the processor selected one row of the keyboard and looked for a low bit in the eight incoming columns.
3. Open **Peripherals → Inside the PET**. The hinged enclosure carries the display and keyboard with it. The separate kilobyte for the screen let an owner use the full 8 KB of main RAM without reserving a portion for video.
4. Run **Cassette inspector** with the museum cassette mounted. The first four bytes read `MC01`. Look for the title of the first program a little farther along. **N** reads the next 256 bytes. **R** reads the first block again.

## More programs

| Program | Try this |
| --- | --- |
| Lighthouse maze | Use **W A S D** or arrows to move the dot to **G**. The walls are reversed spaces. Stop the processor, open Memory and replace a wall with hex `20` to make a doorway. |
| Four of a kind | Turn over two numbered tiles. Match all four suits. After a mismatch, select another tile to cover the last two. |
| The bulletin board | Type a notice. Press **@** to reverse colors. Press **#** followed by **ASXZ** to write ♠♥♣♦. Press **#** again for ordinary letters. |
| Corner shop | Enter **7545** to ring up two items totaling $1.20. The packed decimal total uses two bytes. The low byte at `00F0` holds hex `20` and `00F1` holds `01`. |
| Paper lace | Press **1**, **2** or **3** to change the starting row. The 6502 compares the two neighbors above each new dot. Edit `EOR` to `ORA` to see what changes. |

The eight assembly listings run on the [museum’s NMOS 6502](../../docs/6502.md). Their assembly source contains the animation, timing loops, play rules and screen data.

## One byte on the screen

In **Workbench → Assembly**, enter this listing and choose **Assemble & load**. Step through it in Debugger. The first pair of instructions writes a letter A. The second pair writes a spade. The third writes the same spade with the dots reversed.

~~~asm
.org $0400
LDA #1
STA $8000
LDA #65
STA $8001
LDA #193
STA $8002
BRK
~~~

Each screen row starts 40 bytes after the previous one. Try `STA $8028` for the first character on the second row. The display follows PET screen codes. ASCII and PET screen codes differ, so the letter A has screen code 1.

## Hardware and simulation boundaries

| Address | Function |
| --- | --- |
| `$0000–$1FFF` | 8 KB main RAM. The examples start at `$0400` and use zero page for temporary values. |
| `$8000–$83FF` | 1 KB video RAM. The first 1,000 positions are visible. The top bit reverses the eight-by-eight pattern. |
| `$E810`, `$E812` | Select a keyboard row from 0 to 9 on PIA port A. Read pressed keys as zero bits on port B. Each tap closes a switch for one matching scan. |
| `$E811`, `$E813` | PIA control registers. Bit 2 selects data or direction. Write decimal 52 or 61 to the first register to blank or restore the CRT. The cassette example writes 53 and 61 to the second for motor on and off. The museum transport animates on transfers. |
| `$E84C` | Write 14 to select the alternate letters, or 12 to restore graphics. The 2001-8 places lowercase letters at screen codes 65–90. |
| `$FFE4` | `JSR $FFE4` reads a queued PET key into A or returns zero. A host queue holds up to 64 taps. Input through the matrix and this call shares one queue. |
| `$FFD2` | `JSR $FFD2` writes the PET character in A. Recognizes Return, Home, Clear, cursor movement, reverse, insert and delete. |

The machine uses original monitor routines at two documented PET entry points. They execute LDA or STA followed by RTS, so a visitor can step through them. No original BASIC, system or character ROMs are bundled. This exhibit runs the included assembler and user-written machine code. It omits interrupt timing, keyboard rollover, video snow, scan-line synchronization, full PIA/VIA behavior, and IEEE-488 device emulation. Keys, symbols and the blue-white glow are visual reconstructions.

### Museum cassette bridge

The real recorder stored signals on audio tape. The exhibit uses the museum’s machine-specific `.mcm` image so listings can be reviewed and edited. Each cassette holds 256 blocks of 256 bytes. The program **Cassette inspector** reads these bytes directly. The bridge is separate from the PET's historical 192-byte tape buffers.

- Select a block with `STA $E902`. Send 1 to `$E901` to read the selected block into `$1D00–$1DFF`. Send 2 to write those bytes to the mounted cassette.
- Read `$E901` for status. Zero means success and `$FF` indicates failure, including a missing cassette or a protected write.
- A block write replaces its entire contents. Mount a blank cassette before experimenting. The examples leave the original listings untouched.
- The addresses `$E900` and `$E903` connect the keyboard and character output services to the museum. These four bridge addresses are museum additions.

## Sources and tests

- [Science Museum Group · PET 2001-8-BS](https://collection.sciencemuseumgroup.org.uk/objects/co493761) documents the original configuration.
- [Commodore · PET User Manual, Model 2001-8](https://retro-bobbel.de/zimmers/cbm/manuals/pet/Pet_User_Manual_Model_2001-8.pdf) covers screen codes and memory in chapter 2, keyboard scanning in chapter 3, and IEEE-488 and tape in chapter 7.
- [Leading Edge · Pocket Reference Guide to Commodore’s 2001 PET](https://museum.syssrc.com/album/commodore/manuals/Commodore_PET_2001_Quick_Reference.pdf#page=2) lists service addresses and model-specific screen and cassette controls.
- [PET graphics keyboard matrix](https://www.zimmers.net/anonftp/pub/cbm/schematics/computers/pet/PetGraphicsKeyboardMatrix.pdf) gives the switch rows and columns.
- [Commodore · 2001 service documentation](https://www.zimmers.net/anonftp/pub/cbm/schematics/computers/pet/2001/index.html) covers the processor board and monitor. See the [model notes](MODEL.md) for physical details.
- [Unicode Consortium document L2/25-037, page 3](https://www.unicode.org/L2/L2025/25037-legacy-box-drawing-disunification.pdf#page=3) discusses the mapping of PET line and block symbols. The exhibit uses original dot patterns.

Run `node --import tsx --test machines/pet-2001/machine.test.ts` from the project root. The suite checks all eight assembly listings, memory boundaries, display banks, inverse video, keyboard input, game solutions, decimal arithmetic, scrolling patterns and cassette transfers.
