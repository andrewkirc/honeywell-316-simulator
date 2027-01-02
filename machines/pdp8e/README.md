# DEC PDP-8/E

This exhibit models a single field of 4,096 twelve-bit words, an ASR-33 connected through a KL8-E, a PC8-E paper tape reader and punch, and a TC08 DECtape controller. The console displays addresses and words in octal. Every bundled program runs as PDP-8 instructions, including the game logic and printer output.

## First visit

Press **Run**. The printer writes `HELLO FROM THE PDP-8/E!` and the accumulator holds `5252`. Choose **Read paper** for a larger view. Press **Restart** to reload the listing and begin again. With the processor stopped, **Clear** resets AC, Link, interrupt logic and I/O flags while preserving the program counter and core. It has no effect during a run.

| Program | What to try |
| --- | --- |
| Hello from the 8/E | Change the greeting in the editor, then assemble and run. |
| Walking light | Watch AC at 100,000 instructions per second. One dark interval places the bit in Link. |
| Vault 8 | Type digits from 0 to 7. Use the hints to open the vault. The first key samples a running counter. |
| Switch register to octal | Set the twelve switches and run. The printer groups them into four digits. |
| Teletype echo | Type a line and press Return. The program polls keyboard and printer flags. |
| Paper tape duplicator | Select **Observatory** under **Peripherals → Paper tape**, choose **Record device**, then **Run**. After the halt, **Stop tape** mounts the copy. |
| Star chart | Run the nested loops that draw a nine-line diamond. This is also the first RIM reel. |
| Catch the counter | At 100,000 instructions per second, try to freeze AC at 0010 with Return. Other keys trigger a brief interrupt and resume the count. |

## Physical reconstruction

The tabletop PDP-8/E has a 19 × 10½ × 24 inch enclosure (width, height, depth). The key, selector, paddles and rear cable hardware project beyond that envelope. The light-colored wraparound cover carries a dark filter in a removable frame on each side. It stands on a black base. See DEC’s [Processor Maintenance Manual, figures 1-1 and 2-1 and §1.2.2](https://bitsavers.org/pdf/dec/pdp8/pdp8e/DEC-8E-HMM1A-D-D_PDP-8e_Maintenance_Manual_Volume_1_Processor_Sep73.pdf#page=20) and the [illustrated parts breakdown, figure 3](https://www.pdp8online.com/miscdocs/pdp8e-IPB.pdf#page=9).

The [console](model.ts) follows the [Retro-Computing Society of Rhode Island’s surviving PDP-8/E](https://rcsri.org/collection/pdp-8e/). The artwork, paddle profiles, key and fluted selector are original reconstructions. The model shows a complete set of paddles and omits the collection labels and wear specific to that specimen. Small fittings, paint colors, paper folds and mechanical travel are estimated from photographs and drawings.

### Rear wiring

The [wiring model](harness.ts) follows the tabletop installation. DEC’s [1972 engineering drawings, sheet 3, view C-C and section H-H](https://deramp.com/downloads/mfe_archive/011-Digital%20Equipment%20Corporation/02%20PDP-8e/01%20PDP-8e%20Documentation/PDP-8e%20Engineering%20Drawings%20and%20Documents/PDP-8E%20Engineering%20Drawings%20RevAD%20Dec72.pdf#page=7) show the cables leaving the lower rear opening, looping back in under a sliding clamp and emerging again above it. The adjacent two outlets, six fuse caps and breaker follow the [H724 assembly drawing](https://deramp.com/downloads/mfe_archive/011-Digital%20Equipment%20Corporation/02%20PDP-8e/01%20PDP-8e%20Documentation/PDP-8e%20Engineering%20Drawings%20and%20Documents/PDP-8E%20Engineering%20Drawings%20RevAD%20Dec72.pdf#page=73). The museum traces signal cables only and omits mains leads.

- **ASR-33.** The current-loop lead runs from the lower left of the stand as seen from the rear. The mating connector is normally hidden inside the computer cover, as specified in the [processor maintenance manual, §§2.1.2 and 2.2.6](https://bitsavers.org/pdf/dec/pdp8/pdp8e/DEC-8E-HMM1A-D-D_PDP-8e_Maintenance_Manual_Volume_1_Processor_Sep73.pdf#page=32). The museum shows the pin end separately for inspection. Six contacts occupy positions 2 through 7 of the eight-position Mate-N-Lok. The internal 7008360 lead goes from the mating half to the 40-pin KL8-E board connection. See [DEC drawing 7008360](https://deramp.com/downloads/mfe_archive/011-Digital%20Equipment%20Corporation/02%20PDP-8e/01%20PDP-8e%20Documentation/PDP-8e%20Engineering%20Drawings%20and%20Documents/PDP-8E%20Engineering%20Drawings%20RevAD%20Dec72.pdf#page=52) and [photographs of the pin housing and polarizing tongue](https://avitech.com.au/?p=252). The housing shape is reconstructed from photographs. Wire colors are illustrative.
- **Peripheral rack.** The seven flat cables represent three KA8-E positive I/O connections and two KD8-E data break connections for the TC08, plus two PC8-E cables for the reader and punch. See DEC’s [option arrangement](https://deramp.com/downloads/mfe_archive/011-Digital%20Equipment%20Corporation/02%20PDP-8e/01%20PDP-8e%20Documentation/PDP-8e%20Engineering%20Drawings%20and%20Documents/PDP-8E%20Engineering%20Drawings%20RevAD%20Dec72.pdf#page=12) and [magnetic tape options table](https://deramp.com/downloads/mfe_archive/011-Digital%20Equipment%20Corporation/02%20PDP-8e/03%20PDP-8e%20Options/TD8-E%20M868%20M960%20M961%20TU56%20DECTape/01%20Documentation/TC08%20DECTape.pdf#page=1). The rack’s bottom cable tray, retaining bands, cable colors, bend radii and slack are estimates. The closed rack omits the electronics and internal connections between the TC08 and TU56H.

## Toggle in a two-word program

1. Stop the processor. Divide the switch register into four groups of three, left to right. Within each group the switches contribute 4, 2 and 1 when up. For example, `0200` has only the middle switch of the second group up.
2. Set `0200` and press **Addr load**. Set `7201` and press **Dep**. Set `7402` and press **Dep** again. The memory address should advance to `0202`.
3. Load address `0200` again and press **Exam** twice. The MD display should show `7201` then `7402`.
4. Load address `0200` once more. Turn the selector to AC and press **Run**. The first word clears and increments AC. The second halts. AC now reads `0001`.

## Assembler

[assembler.ts](assembler.ts) implements a two-pass PAL-style subset. Origin defaults to `0200`. The first emitted instruction or data word is the default entry point. Specify another with `$ START` or `END START`. Forward labels work in instructions and data. Origins, block sizes and symbol definitions need values known on the first pass.

```text
*0200
START,  CLA CLL
        TAD (7          / Current-page literal
        TAD [1          / Page-zero literal
        HLT             / AC = 0010
$ START
```

- Use `NAME,` or `NAME:` for a label, `NAME=17` for a constant and `.` for the current address. Slash introduces a comment. A semicolon separates instructions. Give string directives their own line.
- Use `*0200` or `ORG 0200` for an origin, `PAGE` or `PAGE n` to align, and `ZBLOCK n` for zeroed words. Expressions allow addition, subtraction, octal numbers, `#` decimal numbers, `OCTAL` and `DECIMAL` modes.
- Address memory directly on page zero or the instruction's own 128-word page. Use `TAD I PTR` for indirection and `JMP I (FAR` to jump via a literal containing a distant address. Pointers at `0010` through `0017` auto-increment before use. Literal pools grow downward from each page's last word.
- `TEXT /AB/` packs two six-bit characters per word and terminates with six zero bits. `ASCII` and `ASCIZ` produce a word per ASCII character. The latter appends a zero word. Escapes include `\r` and `\n`. A single character preceded by a double quote, such as `"A`, sets the mark bit.
- Combine compatible operations on a line, for example `CLA CLL IAC` or `SNA CLA`. The assembler diagnoses overlapping words, unsupported combinations and off-page references. It omits macros, conditional assembly, relocation, automatic off-page links and the OS/8 toolchain.

## CPU and I/O

[index.ts](index.ts) implements AND, TAD, ISZ, DCA, JMS, JMP, IOT and OPR. It includes 13-bit Link/AC rotation, BSW, Group 2 normal and reverse skips, Group 3 MQ transfers, switch-register reads and interrupts. An interrupt stores the return PC at `0000` and starts the handler at `0001`. ION allows the next instruction to finish before a request can be taken. See [Catch the counter](programs/index.ts) for an example.

| Device | Instructions |
| --- | --- |
| 00, processor | SKON, ION, IOF, SRQ, GTF, RTF, CAF |
| 01, high-speed reader | RPE, RSF, RRB, RFC, RCC (RRB RFC) |
| 02, high-speed punch | PCE, PSF, PCF, PPC, PLS |
| 03, keyboard | KCF, KSF, KCC, KRS, KIE, KRB |
| 04, printer | TFL, TSF, TCF, TPC, TSK, TLS |
| 76, TC08 command | DTRA, DTCA, DTXA, DTLA |
| 77, TC08 status | DTSF, DTRB, DTLB |

The keyboard sets the high bit and queues up to 4,096 frames. Use `AND (177` after `KRB` for seven-bit ASCII. Printer output preserves the full byte for recording. Use TFL to prime a TSF loop after Clear. The dedicated reader supplies all eight bits on request. An RFC with no frame available stays pending. The duplicator uses octal `004` as an end marker by convention.

**Load program** validates and deposits a complete object tape in core. It accepts RIM and checksummed field-zero BIN sections. **Punch editor** produces RIM. See [tapes/index.ts](tapes/index.ts) for the formats. RIM uses two six-bit frames each for address and data, channel 7 on the first address frame, and octal `200` leader and trailer. It has no checksum or entry point. The museum punches the start word first and starts a loaded image at its first data address. Set PC manually for a different entry point. **Record ASR** captures the teletype stream. **Record device** captures PC8-E punch instructions.

## DECtape

Choose **Setup** to see the [TU56H](drive-model.ts) above the [PC04](reader-model.ts). The TU56H left rocker changes write protection and the reverse arrow rewinds the museum reel. The other controls open the drive window. On the PC04 the upper rockers record device output and feed blank leader. The lower pair enable CPU reads and advance the reader by one row. The museum uses a single selected paper tape and captures output to a new strip when recording stops.

Both devices have 19 × 10½ inch fronts. The 36 inch short rack, its cable route and the blank paper inventory tag are museum fittings. The cabinet stays closed. The scene models the exposed mechanisms and omits the internal electronics.

- **TU56H.** The left-hand transport and blank right side follow [a surviving single unit](https://so-much-stuff.com/pdp8/tu56/tu56.php). The rocker bank, lamps, split guides and forked hubs use [David Gesswein’s TU56 close-ups](https://www.pdp8online.com/tu56/tu56.shtml). The removable supply reel is on the left, smaller flange toward the motor. The ¾ inch tape passes over the guides and head to the right take-up reel. Each 3⅞ inch reel turns according to its wound diameter, using 260 feet of 1.25 mil stock for a full pack. The museum slows rotation for visibility, uses **Remote Select** to show controller activity and offers a rewind shortcut on the reverse arrow. DEC required **Local** for manual motion. See the [TU56 maintenance manual, tables 1-1 and 1-3 and §2.4](https://bitsavers.org/pdf/dec/dectape/tu56/DEC-00-HRTC-D_TU56_Mantenance_Manual_Jan73.pdf#page=9).
- **PC04BL.** The PDP-8/E reader and punch use separate tape paths. The reader pulls one-inch stock from the right bin under the hold-down bracket toward the left bin. The feed wheel advances one revolution per 100 frames. The punch feeds down a chute beside the rockers. See the [PC04/PC05 manual, table 1-1, chapter 3 and §4.1.1](https://bitsavers.org/pdf/dec/papertape/DEC-00-PC0A-D_PC04_Manual.pdf#page=7) and [Gesswein’s PC04 photographs](https://www.pdp8online.com/pc04/pc04.shtml).

The [TC08 controller](dectape.ts) and the museum program library share one mounted reel on unit 8 (select code 0). **Clear** and loading another program leave the reel mounted. The [SIMH PDP-8 image format](https://opensimh.org/simdocs/simh_doc.html) uses 1,474 blocks of 129 words. Each 12-bit word occupies a little-endian 16-bit slot, giving a full image of 380,292 bytes. Use a full PDP-8 image with the upper four bits of each slot clear. The museum library stores one byte per word. A PDP-8 program can use all twelve bits.

To read the first word, rewind a museum program reel and run this in Editor. The accumulator should show `0115`, the letter M at the start of the museum header. A missing reel reports `4400`.

```text
*0200
        TAD (-1
        DCA I (7754     / Transfer one word
        TAD (0377
        DCA I (7755     / Buffer address minus one
        TAD (0320       / Forward continuous read
        DTLA
        DTSF
        JMP .-1
        DTCA            / Stop and keep status
        DTRB
        SPA
        HLT             / Error, inspect AC
        CLA
        TAD I (0400
        HLT
$ 0200
```

To try a write, **mount a blank, writable reel**. Replace `0320` with `0340` and insert two lines before `$ 0200` containing `*0400` and `1234`. The write replaces a whole block and pads the remaining words with zeros. Rewind and run the original read example to check that AC now contains `1234`. Export the image to keep the data.

The [DEC TC08 manual, sections 2.3–2.6](https://www.bitsavers.org/pdf/dec/dectape/tc08/DEC-08-H3DA-D_TC08_Jun70.pdf#page=19), describes motion, the registers and the data break interface. `DTLA` combines `DTCA` and `DTXA`. Command `0600` rewinds to the reverse end zone, which raises the expected end flag. `0210` searches for the next block number and deposits it at the fixed address in `7755`. Switch immediately to a read or write command to transfer that block. Data transfers increment `7755` before each word. Normal mode signals each block. Continuous mode (add `0100`) signals when the negative count at `7754` reaches zero. Add `0004` to enable the controller's interrupt request. `DTSF` skips on completion or error. `DTRB` reports completion in bit 11 and any error in bit 0.

The model transfers a block at a time with instruction-based delays. It supports movement, search, read and write in either direction, including the reversed order and inverted polarity of the tape lines. It reports end-of-tape, select and unserviced-flag timing errors. Write protection, uninstalled units, nonzero DMA fields and unsupported data functions raise a select error. It omits inertia, individual track timing, parity faults, read-all and write-all operations, track formatting and OS/8 filesystem support.

## Scope and verification

The model steps complete instructions. It approximates device timing and panel signals. Printer and punch flags return after two instruction ticks, while the host controls visible paper speed. STATE samples the fetch boundary and BUS shows the last memory transfer. Exam and Dep select MD automatically. The readout names the register chosen by the selector. The HALT key stays down after **Pause** and comes up with **Run**, **Restart** or a power cycle, where the operator of a real machine would lift it. An `HLT` instruction leaves it up. The single-step control advances an instruction. EXTD ADDR has no effect in field zero. SW appears in STATE. There is no memory extension, time sharing, EAE, bootstrap ROM or operating system. Uninstalled IOT devices ignore requests and the optional SGT condition is always false.

From the project root, run `node --import tsx --test machines/pdp8e/machine.test.ts`. The [tests](machine.test.ts) exercise every bundled listing, all 4,096 disassembly inputs, instruction semantics, device flags, interrupts, panel entry and tape validation.

The simulator, listings and sample reels are original project contributions under the [project license](../../LICENSE). No DEC executables, firmware or scans are bundled.

## References

- DEC, [PDP-8/E Small Computer Handbook, 1972](https://www.grc.com/pdp-8/docs/PDP-8_Small_Computer_Handbook_1972.pdf), chapters 2–4, covers the console, tape formats, processor and addressing.
- Douglas W. Jones, University of Iowa, documents the [KL8-E](https://homepage.divms.uiowa.edu/~jones/pdp8/man/tty.html), [PC8-E](https://homepage.divms.uiowa.edu/~jones/pdp8/man/papertape.html) and [interrupt logic](https://homepage.divms.uiowa.edu/~jones/pdp8/man/intrupt.html).
- DEC, [PAL-D Disk Assembler](https://www.bitsavers.org/www.computer.museum.uq.edu.au/pdf/DEC-D8-ASAA-D%20PDP-8-I%20PAL-D%20Disk%20Assembler.pdf#page=20), describes literal pools and character constants.
- Intersil, [Application Bulletin M006, IM6100 Operator Console](https://hb9aik.ch/computer/AN%20M006.pdf#page=5), describes BIN frame ordering, field markers and checksums.
