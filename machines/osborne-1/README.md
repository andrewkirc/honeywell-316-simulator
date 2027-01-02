# Osborne 1 · 1981

Open [Museum BASIC](https://andrewkirc.github.io/honeywell-316-simulator/#osborne-1/basic) in **Try it**, or choose [Terminal bloom](https://andrewkirc.github.io/honeywell-316-simulator/#osborne-1/program=basic-terminal-bloom) and press **Run BASIC**. Try `CLS:LOCATE 7,10:PRINT "OFFICE"` and use `SAVE "B:MYFILE"` to keep your listing on the mounted work disk.

Three [BASIC listings](programs/basic.ts) accompany the eight assembly programs. The [language guide](../../docs/BASIC-LANGUAGE.md) and [hardware notes](../../docs/BASIC-HARDWARE.md) describe the interpreter, supported commands and differences from historical software.

In 1981, $1,795 bought a 24-pound portable with a Z80A, 64 KB of RAM, a five-inch monochrome display and two 5¼-inch floppy drives. Osborne included CP/M, WordStar, SuperCalc and two BASIC systems. See the [1981 sales brochure](https://www.computerhistory.org/brochures/doc-437295712be71/) and the [Computer History Museum's account of the bundle](https://www.computerhistory.org/brochures/osborne-computer-corporation/).

This exhibit runs eight original Z80 listings. The museum loads assembled bytes directly into memory and starts at the first instruction. It includes no firmware dumps, CP/M code, commercial applications or boot disks. See [MODEL.md](./MODEL.md) for the case, keyboard and drive mechanisms.

## Try it

Start **Night ferry** and watch the towers slide by. In the debugger, X is the leftmost visible column. Pause the crossing with **P**, then press **A** to set off in the other direction. The wake switches sides. In the listing, the instructions above `TITLE` move the viewport and copy the changing parts of the picture. The long rows of `DB` data below the boat frames are the shoreline.

| Program | What to try |
| --- | --- |
| Night ferry | A and D steer west and east. P pauses or resumes. H sounds the alarm. The ferry turns at both ends of the 128-column panorama. |
| Dockside orders | Type 5 to raise the rope quantity from three to five. The order total rises from $311 to $347. W and S select a line, digits replace quantities and R restores the original order. |
| Pier lights | Each key from 1 to 7 toggles its own lamp and its neighbors. Try 2 and 6 on the first circuit. Use 8 to reset or 1 after a win to advance. There are three circuits. |
| Longhand | Type a memo of up to 16 lines of 80 characters. The screen pans when the cursor crosses column 52 and pans back when you return to the first 28 columns. Use arrows to overwrite, Backspace to erase and Return for a new line. Reloading clears the page. |
| Disk loupe | A or B selects a drive. T changes the half-sector in view. N and P step forward and back. F and L jump to the first and last sectors. Look for MC01 in the first text row of A. |
| Mail pouch | Use a writable work disk in B. N starts a note of up to 41 characters. Backspace corrects it. Return replaces the saved note and verifies it. R reads it back from the menu. Open Disk loupe and press B then L to find the PST1 record. |
| Buoy run | Press G and steer with A and D or the left and right arrows. Only the tip of the bow must clear each gate. Pass twelve to win. Press R after a crash or a win, then G to race again. |
| Wire service | Type the underlined character, including spaces. A miss sounds the bell and leaves the cursor in place. Copy four messages and press Return for a fresh shift. |

Use the program library to inspect a listing, edit it and assemble it again. Each source is self-contained. The TypeScript helpers only prepare the listings and their initial screen data. Game logic, input processing, screen changes, arithmetic and disk transfers run on the shared [Z80](../../src/z80.ts). Animation and game timing use instruction loops tuned for about 100,000 instructions per second. Changing the host speed changes the pace.

CTRL with an arrow slides the 52 × 24 window across the 128 × 32 display memory, and CTRL with the ] key returns it to the top left. On the model, tap CTRL and then the key. On a hardware keyboard, hold Ctrl. The chord sends no character. Text stays at its memory address, so BASIC output can land outside the window until you bring it home. A running listing that sets its own origin replaces your position on its next update. The [operator's guide, pages 10–13](https://bitsavers.org/pdf/osborne/osborne1/Osborne_1_Users_Reference_Guide_1981.pdf) describes the original control.

## A first experiment

Load this listing and step through it. The first letter sits at the beginning of the first row. The second is 52 positions away, just off the right edge. The final write to the display adapter brings that second letter to the left edge. The two bytes stay at the same addresses.

```asm
        ORG 4000H
        LD A,'A'
        LD (0F000H),A
        LD A,'B'
        LD (0F034H),A
        OUT (0),A
        LD A,83
        LD (2C00H),A
        OUT (1),A
        HALT
```

## Memory and I/O

All addresses in this section are hexadecimal. On load, the simulator clears RAM, fills the display with spaces, sets normal brightness and selects the ordinary RAM bank. It installs all assembled bytes, including any `ORG` sections in screen memory, and stops the CPU. The debugger shows physical RAM even while the CPU sees a different bank. The bank switches decode the low port byte and ignore the value in A.

| Operation or range | Effect |
| --- | --- |
| `OUT (0),A` | Map shadow I/O below 4000. The absent monitor ROM and unused addresses read FF. Place code, buffers and the stack above this region while it is mapped. |
| `OUT (1),A` | Restore the underlying 16 KB of RAM. |
| `OUT (2),A` and `OUT (3),A` | Select the brightness plane or return to character RAM, independently of the low memory bank. In the brightness plane bit 7 set means bright, clear means dim. Other bits read high. |
| F000–FFFF | 32 rows of 128 characters in row order. Bits 0–6 select a character, bit 7 adds an underline. Codes 00–1F draw block graphics. |
| 2100–2103 | Disk command/status, track, sector and data. |
| 2201–2280 | Select keyboard rows with address bits 0–7. A closed contact clears the corresponding data bit. Reading the matching row consumes that event. |
| 2900–2903 | Parallel adapter latches and direction masks. No printer or IEEE-488 bus is attached. |
| 2A00–2A01 | Idle serial port. Status 02 indicates an empty transmit register. There is no external serial peer. |
| 2C00–2C03 | Display adapter port A, control A, port B, control B. Control bit 2 selects data when set, direction when clear. Both ports start configured for output. |

The CRT shows 52 × 24 cells. For each character, add the viewport origin to its screen coordinates, wrap X at 128 and Y at 32, then read `F000 + 128 × Y + X`. Port A bits 7–1 preload a counter. Eleven more character clocks elapse before the first visible cell. To show column X, write `2 × ((X − 11) mod 128) + 1` to 2C00. The low bit preserves single density. Port B bits 0–4 set the top row. Bit 5 triggers a short alarm on a rising edge, bit 6 selects A and bit 7 selects B. A takes priority if both are set.

The [technical manual's memory map](https://www.esocop.org/docs/Osborne1TechnicalManual.pdf#page=19), [I/O assignments](https://www.esocop.org/docs/Osborne1TechnicalManual.pdf#page=23), [video chapter](https://www.esocop.org/docs/Osborne1TechnicalManual.pdf#page=39) and [keyswitch matrix](https://www.esocop.org/docs/Osborne1TechnicalManual.pdf#page=64) describe the hardware. The [MAME Osborne 1 driver](https://github.com/mamedev/mame/blob/master/src/mame/osborne/osborne1.cpp) provides a cross-check on the counter offset, active-low contacts and bank selects.

## Museum shortcuts

- **Keyboard.** The host sends discrete key events. A 256-byte queue replaces electrical key holds, repeat timing, rollover and ROM translation. Matrix row reads and the two convenience ports share that queue. `IN A,(10H)` consumes an uppercase ASCII byte or returns zero. `IN A,(11H)` returns 1 if a byte is waiting. Return is 13, Backspace is 8, and left, right, up and down are 28–31 in decimal. The left arrow and Backspace share a matrix contact. Pier lights demonstrates the raw number row at 2202.
- **Video and sound.** The raster uses new block shapes and the museum's own bitmap lettering in 8 × 10 cells. Display changes are visible at the next host redraw. The simulator omits scan timing, RAM contention, interrupt handling by firmware and analog circuitry. The sound hook approximates the scan-driven alarm with a short pulse.
- **Disk.** The [single-density geometry](https://www.esocop.org/docs/Osborne1TechnicalManual.pdf#page=59) is 40 tracks of ten 256-byte sectors. The simulator numbers tracks 0–39 and sectors 1–10. The host receives unit 0 or 1 and block `10 × track + sector − 1` in the range 0–399. Transfers are synchronous. There is no motor delay, rotational latency, address-mark decoding, CRC, sector skew or double density.
- **Files.** Museum images use a machine-specific envelope outside the data blocks. Drive A starts with MC01 source records. B starts as a work disk. Mail pouch uses the final block of B for a four-byte PST1 tag and a 42-byte padded text field. It rejects a nonempty sector with a different tag. A raw note is separate from the listing catalog. Export the work disk to retain the note, and use R in Mail pouch to read it after mounting the image.

For a single-sector transfer select a drive, write the track and sector registers, then write 80 to 2100 for a read or A0 for a write. Status 03 holds busy and data request high until the Z80 has moved exactly 256 bytes through 2103. The host commits only complete writes. Status 00 means complete, 10 means an invalid address or unsupported command, 40 means a refused write and 80 means that no drive or readable block was available. Command D0 abandons a transfer, 00 restores track zero and 10 copies the data latch to the track register. The simplified controller supports these commands only.

## Verification

Run the focused suite from the project root.

```sh
node --import tsx --test machines/osborne-1/machine.test.ts
```

It runs every listing on the Z80, plays through both games, verifies bank and display behavior, exercises the keyboard and checks transfers against the host's in-memory drives. Disk tests cover both endpoints, ejection, write protection, incomplete writes, occupied data and verification failure.
