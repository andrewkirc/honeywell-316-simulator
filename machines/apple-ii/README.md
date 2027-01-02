# Apple II

Open [Museum BASIC](https://andrewkirc.github.io/honeywell-316-simulator/#apple-ii/basic) in **Try it**, or choose [Ice giant](https://andrewkirc.github.io/honeywell-316-simulator/#apple-ii/program=basic-ice-giant) and press **Run BASIC**. Try `GR:COLOR=9:HLIN 5,34 AT 12`. Type `TEXT:HOME` to return. `PRINT PDL(0),PDL(1)` reads both paddles.

Three [BASIC listings](programs/basic.ts) accompany the eight assembly programs. The [language guide](../../docs/BASIC-LANGUAGE.md) and [hardware notes](../../docs/BASIC-HARDWARE.md) describe the interpreter, supported commands and differences from historical software.

The exhibit combines the [1977 Apple II](https://www.computerhistory.org/revolution/personal-computers/17/300/1162) with 48 KB of RAM, a color CRT, game paddles and one Disk II drive in a circa-1979 installation. The first motherboards displayed four colors at high resolution. The museum follows those [Revision 0 video rules](https://www.apple2history.org/history/ah04/). See [the reconstruction notes](MODEL.md) for the equipment.

## Try the computer

Choose **Try it** and run **Last light**. The 6502 paints a mountain sunset, copies a balloon onto the screen, then restores the scenery as it drifts across. Press **H** to hover. In **Workbench → Assembly**, change `LDY #19` to `LDY #8`, assemble and run. The delay is shorter, so the balloon moves faster.

| Program | What to try |
| --- | --- |
| Last light | Steer west with A or the left arrow, east with D or the right arrow, and hold with H. Other keys leave the wind alone. |
| Orchard catch | Turn the paddle until the basket lines up with the fruit. Press Fire to drop it. A and D move in smaller steps. G also drops an apple. |
| Paint train | Use A, S and D to exchange pairs of cars. Try A, D, S to solve the starting puzzle. |
| Market math | Choose apples with A, pears with S or honey with D. Enter a one-digit quantity. A9S4D4 yields $50. Step through SED and ADC to see decimal arithmetic. |
| Tile studio | Take a paddle each and draw a staircase. The first dial moves across and the second moves vertically. Fire 1 changes ink and Fire 2 erases. You can also draw with I, J, K and M. C steps through the palette, X clears the board. |
| Phase room | Use P to reverse the violet and green bands. W alternates color stripes with white ones. |
| Letterpress | Type a banner, erase with Backspace and press Return to finish. Each character appears in ordinary and inverse video. |
| Sector lens | Find MC01 on sector zero. Press F to flip to the second half. N and P step through all 455 sectors. R goes home. |

These are original, editable [assembly listings](programs). Graphics, scoring, input handling and disk requests all run on the simulated processor. No Apple system ROM, game ROM, VisiCalc or operating system is included. The machine boots into the selected example through the museum loader. **Restart** installs a fresh copy and preserves the mounted disk.

## Write to the screen

Use the [6502 assembler](../../docs/6502.md) in Workbench. Assemble this example and step through it. The first two stores put “HI” at the upper left. The second row starts 128 bytes after the first, so `$0480` draws an inverse exclamation mark below the H.

~~~asm
        .org $0800
        LDA #$C8
        STA $0400
        LDA #$C9
        STA $0401
        LDA #$21
        STA $0480
        BRK
~~~

The [CPU adapter](index.ts) routes bus reads and writes to RAM or the Apple II soft switches. RAM ends at `$BFFF`. The display uses [interleaved scan lines](video.ts) and reads the same memory you see in Workbench. BRK stops the museum processor. The ready label is an overlay and disappears on the first instruction.

| Addresses | Behavior |
| --- | --- |
| `$0400` and `$0800` | Text or low-resolution pages 1 and 2. Each low-resolution byte packs two blocks, low nibble above high. Move your listing out of page 2 before using it. |
| `$2000` and `$4000` | High-resolution pages 1 and 2. Seven dots per byte, low bit first. |
| `$C000`, `$C010` | Bit 7 marks a new key. Read or write the second address to acknowledge it. |
| `$C030` | Toggle the speaker output. |
| `$C050–$C057` | Select graphics or text, full or mixed, page 1 or 2, low or high resolution. Access either member of each pair. |
| `$C061`, `$C062` | Read bit 7 to check each paddle’s push button. |
| `$C064`, `$C065`, `$C070` | The trigger at `$C070` starts both paddle timers. Each dial controls how long bit 7 stays set on its own timer. |

Use Shift on the model for the upper legends. Shift with P gives @, Shift with N gives ^, Shift with M gives ] and Shift with 2 gives a double quote. In BASIC, CTRL then G sounds the bell. ESC reaches a running program as code 27, while CTRL then C or the Break button stops it. Apple's ESC screen editing is not simulated. Drag a paddle dial to turn it, or tap it to step.

The reconstruction approximates color fringing, speaker waveforms and timer pulses. Each paddle delay counts simulated bus accesses. The keyboard keeps a short queue for pasted text and touch typing. The raster uses the museum’s own lettering. Floating bus behavior, cassette recording, hardware interrupts and power-on behavior are outside this simulation.

## Read or write one sector

The original Disk II layout had [35 tracks of 13 sectors](https://www.apple2history.org/history/ah14/). The exhibit fits 455 blocks of 256 bytes in a museum disk image. Use **Peripherals → Disk II → Manage disks** to save images and mount copies. The supplied disk contains the eight program sources in [MC01 records](../../src/storage.ts).

**Sector lens** uses an educational block service at otherwise unused slot 7 addresses. It reads from the same medium that the disk manager edits. This service omits the Disk II controller’s bit stream, stepper and timing. Images use the museum’s `.mcm` container and cannot boot Apple DOS.

1. Store the low and high bytes of a zero-based sector number at `$C0F0` and `$C0F1`.
2. Store the high byte of the RAM buffer address at `$C0F2`. For example, `$10` selects `$1000–$10FF`.
3. Write 1 to `$C0F3` to read, or 2 to replace that sector from RAM. Use a spare writable disk for experiments.
4. Read `$C0F3`. Zero signals success. Bit 7 signals failure, including an absent disk, protected write or out-of-range sector.

## Sources and tests

The [History tab](machine.json) includes sources for each accessory. For the keyboard and mode switches, see the [1978 Apple II Reference Manual](https://apple2history.org/dl/Apple_II_Redbook.pdf#page=38). Steve Wozniak’s [May 1977 description](https://www.callapple.org/docs/ap2/Woz_System_Description.pdf#page=6) explains the split screen, video modes and game controls. Apple’s [technical notes](https://mirrors.apple2.org.za/Apple%20II%20Documentation%20Project/Companies/Apple/Documentation/Apple%20II%20Technical%20Notes%201989-09.pdf#page=78) describe paddle timing.

Run `node --import tsx --test machines/apple-ii/machine.test.ts` from the project root. The tests exercise all eight programs, keyboard, controls, video addresses, sector transfers and RAM boundaries.
