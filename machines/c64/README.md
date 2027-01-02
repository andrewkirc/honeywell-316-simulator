# Commodore 64

Open [Museum BASIC](https://andrewkirc.github.io/honeywell-316-simulator/#c64/basic) in **Try it**, or choose [Neon twist](https://andrewkirc.github.io/honeywell-316-simulator/#c64/program=basic-neon-twist) and press **Run BASIC**. Try `POKE 53280,2:POKE 53281,0` for a red border and black screen. Sprite stamp draws three copies from the same pattern in RAM.

Three [BASIC listings](programs/basic.ts) accompany the eight assembly programs. The [language guide](../../docs/BASIC-LANGUAGE.md) and [hardware notes](../../docs/BASIC-HARDWARE.md) describe the interpreter, supported commands and differences from historical software.

This exhibit pairs Commodore’s 1982 computer with a 1702 color monitor, a 1541 drive and a digital joystick in port 2. The arrangement represents a home setup around 1984. See [the reconstruction notes](MODEL.md) and the [History sources](machine.json).

## Take the first trip

Choose **Try it → Run program** to set **Harbor lights** in motion. The striped sailboat is one expanded multicolor sprite. Press **Fire** to signal the lighthouse, then **Q** to drop anchor. In **Workbench → Memory**, inspect hexadecimal addresses `D000` and `D010`. The first holds eight bits of horizontal position. Bit 0 of the second carries the ninth bit as the boat passes column 255. The backdrop remains in the same 1,000 screen cells.

The eight machine-code activities are [editable assembly listings](programs/index.ts). The [harbor artwork](programs/harbor.ts) is included as data in its listing. Moving the boat, scanning keys, checking the maze and requesting sounds are all jobs for the emulated processor.

| Program | Try this |
| --- | --- |
| Harbor lights | Watch the waterline and the signal lamp. Compare the color registers at `D025`, `D026` and `D027`. |
| Pocket courier | Guide the yellow dot to the diamond with the joystick or **W A S D**. A green border and a heart mark a successful delivery. |
| Signal lock | Press Fire as the white dot passes over green. Increase `LDY #11` to slow it down. |
| Mirror loom | Draw four reflections with the joystick. Fire changes ink and **Q** freezes the picture. |
| SID workbench | Enable sound, press **1**, **2** or **3** to compare a triangle, sawtooth and pulse. Use **+** and **−** to change the frequency. |
| Seaside post | Type on the screen, use **\*** to change ink, **Return** to start a line and **@** to clear. The arrows on your keyboard or below the screen move the block cursor. Try **Shift**, then **Q**, on the model for a dot graphic. |
| Disk lens | Mount a museum disk and read its first block. Look for `MC01`. Use **N** and **P** for neighboring blocks and **R** to retry. |
| Prism | Press Space to reinterpret a bitmap as pairs of bits. Edit `TILE` and reassemble to try a different weave. |

Try the color legends on the fronts of the number keys in Seaside post. Tap **Ctrl**, then **3**, then a letter to print in red. Tap the **Commodore** key, then **1**, to choose orange. **Ctrl** followed by **9** selects reverse video and **Ctrl** followed by **0** cancels it. Each modifier applies to one key. The left picture on the front of a key belongs to the **Commodore** key and the right one to **Shift**. Both modifiers work in the same way at the BASIC prompt, where **Shift** with **CLR/HOME** clears the screen. At that prompt, `LOAD "*",8` reads the first BASIC listing on the disk.

## Write a program

Enter this in **Workbench → Assembly**. **Assemble & load** prepares a stopped computer, so you can step through it in the debugger. The first screen cell turns yellow and shows a heart. An ordinary C64 would handle `BRK` as an interrupt. The museum uses it to stop the exercise.

~~~asm
.org $0801
    LDA #7
    STA $D800
    LDA #83
    STA $0400
    BRK
~~~

The shared [NMOS 6502 core and assembler](../../docs/6502.md) implement the 6510’s documented instruction set. The C64 [machine](index.ts) adds the memory and devices. The computer starts with the I/O window selected. The debugger shows the register side of that window even when your program has selected RAM.

| Address | What the exhibit implements |
| --- | --- |
| `$00–$01` | Low three 6510 port bits and direction bits select registers, character shapes or the RAM beneath `$D000–$DFFF`. Writes beneath character shapes go to RAM. |
| `$0400–$07E7`, `$D800–$DBE7` | Default 40 × 25 screen and four-bit color memory. A is screen code 1. Add 128 for reverse video with the standard font. |
| `$D000–$D02E`, `$DD00` | VIC-II sprite positions, enable masks, size, shared and individual colors, priority, video bank, pointers, border, background, character and bitmap modes. At the default screen address the eight sprite pointers start at `$07F8`. |
| `$D400–$D418` | Brief tones on rising gate edges of all three voices. Frequency uses a nominal 1,022,727 Hz clock. Release sets the approximate pulse duration. A zero master volume silences the trigger. |
| `$00CC` | Zero shows a steady cursor at the CHROUT position, as in `POKE 204,0`. Any other value hides it. |
| `$DC00–$DC03` | CIA 1 port direction and a one-key matrix pulse, with Shift or the Commodore key when the character needs one. Joystick switches pull bits 0, 1, 2, 3 and 4 low for up, down, left, right and Fire respectively. |
| `$FFE4`, `$FFD2` | Host services at the GETIN and CHROUT call addresses. `JSR $FFE4` returns a queued byte in A or zero. `JSR $FFD2` writes a character from A and supports a subset of cursor, color and reverse-video controls. |

## Disk transfers

The detected drive uses [museum media](../../src/micro-drive.ts) with 683 blocks of 256 bytes. The format stores MC01 source listings and can also hold raw data. Disk lens previews the first 256 blocks. Newly imported disks start write-protected.

The museum adds a small transfer window in the expansion I/O area. Put the zero-based block number in `$DF01` and `$DF02`, low byte first. Write `1` to `$DF00` to read into `$C000–$C0FF`, or `2` to replace the selected block with those bytes. The status at `$DF00` is zero on success and one on failure. A write replaces the whole block, including any listing data stored there. Use a new blank disk for write experiments.

## Reconstruction limits

The [display](video.ts) uses original glyphs for all the graphics keys and an approximate monitor palette. One [key table](keys.ts) supplies the codes, matrix contacts and keycap pictures. It renders complete frames without cycle-accurate raster effects, sprite collision interrupts, fine scrolling, video bus contention or PAL/NTSC timing. The raster counter advances at teaching speed. The SID approximation uses browser oscillators, with no noise generator, filter, variable pulse width or full envelope simulation. The keyboard queue and matrix simplify timing and simultaneous key presses.

No Commodore BASIC, KERNAL, character-generator or disk ROM is bundled. The two host services stand in for common keyboard and screen calls. There is no full ROM banking, interrupt system, 1541 firmware, serial protocol or commercial disk compatibility. The exhibit runs the included exercises and compatible user-written assembly at the selected instruction rate.

Technical references include Commodore’s [graphics chapter](https://www.commodore.ca/wp-content/uploads/2018/11/c64-programmers_reference_guide-03-programming_graphics.pdf), [memory management and callable routines](https://www.commodore.ca/manuals/c64_programmers_reference/c64-programmers_reference_guide-05-basic_to_machine_language.pdf#page=52), [joystick programming](https://www.commodore.ca/wp-content/uploads/2018/11/c64-programmers_reference_guide-06-input_output_guide.pdf#page=9), [SID register definitions](https://www.commodore.ca/wp-content/uploads/2018/11/c64-programmers_reference_guide-07-appendices.pdf#page=90) and [1541 user’s manual](https://www.commodore.ca/wp-content/uploads/2018/11/commodore_vic_1541_floppy_drive_users_manual.pdf).

Run `node --import tsx --test machines/c64/machine.test.ts` from the project root to check all eight assembly activities, joystick and keyboard input, bank switching, sprite priority, SID triggers and disk transfers.
