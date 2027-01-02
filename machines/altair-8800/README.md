# MITS Altair 8800

Press **Run** with **First transmission** loaded. The teletype prints `ALTAIR 8800` and `8080 READY`. The processor halts at `000C` with `55` on the data lamps. All seven programs are original, editable 8080 assembly. The CPU executes the same bytes whether you assemble the source, load the paper tape or enter them with the switches.

## Enter a program by hand

Stop the machine and press **Reset** to address `0000`. Make sure **PROT** is dark. In **Try it**, the status line under the switches names the lit lamps. Set A7 through A0 from left to right using the table. Up means one. The sequence overwrites the first five bytes in RAM.

| Address | A7 through A0 | Control | Result |
| --- | --- | --- | --- |
| 0000 | 00111110 | Deposit | Begin `MVI A` |
| 0001 | 01000001 | Deposit next | Load ASCII A |
| 0002 | 11010011 | Deposit next | Begin `OUT` |
| 0003 | 00010001 | Deposit next | Select the ASR-33 data port |
| 0004 | 01110110 | Deposit next | Halt |

Press **Reset** and **Run**. The printer types one A. To repeat, press **Reset** and then **Single step** three times. **Examine** sets the program counter from all sixteen switches. **Examine next** increments it before reading. **Protect** and **Unprotect** act on the entire installed 4 KB board when its address is selected. **RESET** returns the program counter to zero. A running program carries on from there, as the RUN/STOP latch is separate. Only OFF/ON stays thrown; the other levers spring back. **CLR** resets the disk controller and both serial channels, including queued input. The AUX switches open the museum tools.

## Explore the programs

| Program | Try this |
| --- | --- |
| First transmission | Change the message in the two `DB` lines and assemble it again. |
| Dock 9 | Unload one to three crates each turn. Take the last crate to win against the 8080. |
| Walking light | Watch the data lamps at 100,000 instructions per second. Replace `RRC` with `RLC` to reverse direction. |
| Switch translator | Run, then flip A15 through A8 to print the new setting in hex. |
| Tape typist | In **Peripherals → Paper tape** press **Record device**, then run from **Try it**. Type a message and press Enter. Press **Stop tape** and **Rewind**. |
| Tape dispatch | Opening it mounts **Harbor report** if a program tape was loaded. You can select a rewound recording instead. The program reads the mounted tape until byte `04`. **Restart** rewinds a tape that has run out. |
| Decimal register | Open **Workbench → Debugger** and step through the decimal adjustment, then inspect byte `0080`. The expected packed result is `75`. |

## Configuration and limits

[The processor](cpu.ts) implements Intel 8080 registers, flags, all 244 documented opcode encodings, stack operations, interrupt acknowledgement and instruction clock counts. The twelve extra byte values execute as opcode aliases. [The disassembler](opcodes.ts) preserves those bytes as `DB`. The instruction scheduler uses the selected instruction rate. Lamps sample a bus transfer per instruction while running and show the addressed byte when stopped. Single step runs one whole instruction; the original advanced one machine cycle. A halt with interrupts disabled pauses execution, and Run or Step resumes at the following byte. After `EI`, `HLT` instead keeps the machine running with **HLTA** lit until an interrupt arrives.

[The console](index.ts) has one 4 KB memory board at `0000H–0FFFH`. Addresses wrap at 16 bits. Unpopulated memory reads as `FFH` and ignores writes. Reset returns PC to zero and disables interrupts. Power cycling preserves the visitor's RAM and releases write protection. Loading a listing or a validated program tape clears RAM and the registers. The configuration includes one floppy drive. No boot ROM or commercial software is bundled.

The [MITS operator's manual, pp. 29–32](https://vtda.org/docs/computing/MITS/MITS_Altari8800OperatorsManual_1975.pdf#page=31) describes the switches and indicators. The [88-4MCS manual](https://deramp.com/downloads/altair/hardware/MITS%2088-4MCS%204K%20Static%20RAM.pdf#page=30) describes board-wide memory protection. See the [Intel 8080/8085 programming manual](https://www.bitsavers.org/components/intel/MCS80/9800301D_8080_8085_Assembly_Language_Programming_Manual_May81.pdf) for the 8080 instruction set and differences from the 8085.

### Cabinet and historical configuration

The [computer model](model.ts) shows the original 8800 with the branded Rev. 1 faceplate. Its nominal 17 × 7 × 18 inch case follows [Roberts and Yates in *Popular Electronics*, January 1975](https://www.historybit.it/wp-content/uploads/2020/04/197501-Popular-Electronics.pdf#page=34). The [branded panel](https://www.vintagecomputer.net/MITS/8800/altair_8800_front.jpg) and [a surviving open chassis](https://www.dvq.com/oldcomp/photos2/altair1.JPG) show the different sense and address groupings, red lenses, tapered metal toggles, double bank of rear ventilation slots and connector openings. The unmarked AUX pair operates museum shortcuts.

This installation combines the 1975 design with later expansion hardware, including a serial reader advertised in 1977. It represents a possible upgraded kit. Individual builders chose their own interfaces and rear connections. Connector placement, vent spacing, paint shades and surface finishes are estimates. The serial plates are deliberately unnumbered. The closed cases show the controls and exterior hardware, with simplified interiors and wiring.

### Rear connections

In **Cables**, select **DB-25 plug** and turn the plug to face you. The top left contact was clipped at assembly. The [MITS 88-2SIO diagram on printed page 30](https://altairclone.com/downloads/manuals/Altair%202SIO%20Serial%20I-O.pdf#page=46) calls for a matching block in socket 1 on the Altair. This key identifies the current-loop lead. Its four conductors connect positions 2 through 5 to the terminal strip inside the ASR-33. The separate specimen shows a cross section through this cable. The intact cable stays connected in the setup.

The disk cable has **18 twisted pairs** in a flat jacket. The [MITS connection instructions](https://deramp.com/downloads/mfe_archive/010-S100%20Computers%20and%20Boards/00-MITS/30-Disk%20Storage%20Devices/20-88-DCDD%208%20inch%20Floppy%20System/Other%20Manual%20Scans/Altair%2088-DCDD%20Disk%20Drive%20System.pdf#page=4) show a bracket spanning two Altair cutouts. The male 37-position plug fits this bracket's socket. The female end goes to the lower drive connector, leaving the upper socket free for another drive. See [the original rear panel](https://www.vintagecomputer.net/MITS/88-DCDD/MITS_Altair_88-DCDD_rear.jpg), [the exposed pairs](https://www.vintagecomputer.net/MITS/88-DCDD/88-DCDD_cable_before-repair.jpg) and [MITS assembly instructions, printed page 116](https://deramp.com/downloads/mfe_archive/010-S100%20Computers%20and%20Boards/00-MITS/30-Disk%20Storage%20Devices/20-88-DCDD%208%20inch%20Floppy%20System/Other%20Manual%20Scans/Altair%2088-DCDD%20Disk%20Drive%20System.pdf#page=124). Position 12 was unwired.

The [connector faces](hardware.ts) follow the standard-density [Cannon DB and DC dimensions](https://files.iczoom.com/images/public/basicproduct/1496686836077_DBE25PU.pdf#page=64). The [harnesses](harness.ts) approximate the specified ten-foot Teletype and six-foot disk leads. The paths, grip and boot contours, fastener styles, jacket colours, edge tracer and Roytron rear connections are reconstructions. The round lead to the Roytron represents the other serial channel in RS-232C mode. The illustrations omit mains wiring and internal terminations.

### 88-DCDD floppy disk

The [3D drive](drive-model.ts) sits below the computer in **Computer** and **Setup**. The [MITS description](https://www.vintagecomputer.net/mits/MITS_Computer_Notes_Nov_1975.pdf#page=110) specifies a Pertec FD-400 in a 17 × 5½ × 17½ inch Optima cabinet. The three-lamp face, ribbed door and catch follow [photographs of an early 88-DCDD](https://www.vintagecomputer.net/MITS/88-DCDD_rev0/). The fan grille, fuse holder and stacked connectors follow [a surviving drive's rear panel](https://www.vintagecomputer.net/MITS/88-DCDD/MITS_Altair_88-DCDD_rear.jpg). The disk has [32 sector holes and one index hole](https://www.bitsavers.org/pdf/3M/3M_Diskette_Reference_Manual_May83.pdf#page=21). The jacket hides most of them.

The diskette follows [Tektronix's eight-inch construction drawing, figure 1](https://w140.com/tekwiki/images/1/1f/Wizards_workshop_issue_11-4_mar_6_1981.pdf#page=10). A 7.8-inch oxide disc with a 1.5-inch spindle opening sits inside a folded jacket. The jacket and punched film are separate parts.

Select the door to open media controls. The small write-protection tag is a museum addition. The controller drives the disk-enable and head-load lamps. The separate supply is shown on.

The [floppy controller](floppy.ts) and the museum’s storage tools use the same disk. Drive 0 takes a [raw Altair disk image](https://retrocmp.de/hardware/altair-8800/altair-floppy.htm) of exactly 337,568 bytes. Each of the 77 tracks holds 32 sectors of 137 bytes. Track and sector numbers start at zero. For instance, sector 31 on track 1 is block 63. Software chooses the meaning of each byte. The museum stores its own source listings on disk. Other file systems require their own software, and a disk image alone cannot boot the machine.

The port assignments follow the [MITS controller I/O instructions](https://deramp.com/downloads/mfe_archive/010-S100%20Computers%20and%20Boards/00-MITS/30-Disk%20Storage%20Devices/20-88-DCDD%208%20inch%20Floppy%20System/Other%20Manual%20Scans/Altair%2088-DCDD%20Disk%20Drive%20System.pdf#page=11). Addresses and control masks below are hexadecimal.

| Port | IN | OUT |
| --- | --- | --- |
| 08H | Active-low status. FFH means unavailable. | Select drive 0 with 00H. Disable with 80H. |
| 09H | Sector in bits 5–1. Bit 0 is clear at the start of a sector. | Step in 01H, step out 02H, load head 04H, unload 08H, enable sector interrupts 10H, disable 20H, start writing 80H. |
| 0AH | Read the next byte. | Write the next byte when enabled. |

On port 08H a **clear** bit indicates ready for a write byte (0), free to move the head (1), head loaded (2), CPU interrupts enabled (5), track zero (6) or a byte ready to read (7). Disk write protection is independent of the panel’s RAM protection. Reset, loading a listing and cycling power leave the disk and its position intact.

**Try a write and readback on a fresh blank disk.** This example overwrites the entire first sector. Mount a new writable blank disk, assemble the following in Editor and press **Run**. The first byte is the sync byte. The remaining 136 bytes are ASCII A. The final zero clocks out the write and falls outside the stored sector. The program waits for sector zero to return, reads past the sync byte and prints one A.

```asm
        XRA A
        OUT 08H
        MVI A,4
        OUT 09H
START:  IN 09H
        ANI 3FH
        JNZ START
        MVI A,80H
        OUT 09H
        OUT 0AH
        MVI B,136
        MVI A,'A'
FILL:   OUT 0AH
        DCR B
        JNZ FILL
        XRA A
        OUT 0AH
WAIT:   IN 09H
        ANI 3FH
        JNZ WAIT
        IN 0AH
        IN 0AH
        OUT 11H
        HLT
```

For single-stepping, head motion and byte readiness are instantaneous. Consecutive sector polls alternate between the sector pulse and the gap. With disk interrupts enabled, the controller can also advance after about 10,417 CPU clocks per sector, based on the [MITS disk specifications](https://vtda.org/docs/computing/MITS/MITS_AltairFloppyDisk88-DCDD_Specs.pdf#page=2). It shares the museum’s RST 7 vector with the serial devices. The model omits analog head current, sync-bit detection, lost bytes, automatic erase and write timing. Partial writes change only bytes actually sent.

### Serial and tape I/O

Choose **Peripherals → Paper tape** for the [Roytron 1560-AS reader and punch](reader-model.ts). Sweda International advertised [this RS-232C model in October 1977](https://www.worldradiohistory.com/Archive-Electronic-Design/1977/Electronic-Design-V25-N22-1977-1025.pdf#page=89) with a manual mode suitable for a dedicated serial line. The exposed optical reader, enclosed punch, raised bin, front-right switch bank and tape exit also appear in [the company's photograph of the related 1560-S](https://ftpmirror.your.org/pub/misc/bitsavers/pdf/datamation/197702.pdf#page=188). The case dimensions are estimated from the one-inch tape. The stock, tape path, colors, rear fittings and legends are interpretations of the published views. This third-party device illustrates the second 88-2SIO channel.

The four working keys on the right panel use museum labels. **READER** enables CPU reads and its **FEED** advances one row. **PUNCH** starts or stops recording and its **FEED** punches ten rows of leader. The power and mode settings stay fixed. Automatic control codes, local duplication and the original serial timing are outside this simulation. **ASR tape** inspects the separate teletype mechanism.

The two channels follow the port layout in the [MITS 88-2SIO manual](https://altairclone.com/downloads/manuals/Altair%202SIO%20Serial%20I-O.pdf), with address selection set to octal 020–023. The museum connects the first channel to the ASR-33 and the second to the reader and punch.

| Port | IN | OUT |
| --- | --- | --- |
| 10H | Terminal status | Terminal control |
| 11H | Next queued keyboard byte | Print one byte |
| 12H | Tape status | Tape control |
| 13H | Next mounted tape byte | Send one byte to the device punch |
| FFH | [A15 through A8](https://rhysre.net/running-altair-basic-on-a-modern-computer-part-3-emulating-a-teletype.html) | Ignored |

Status bit 0 indicates available input, bit 1 indicates transmitter ready, and bit 7 signals an interrupt. A tape status read can prefetch one byte. A data read consumes it. The keyboard queue holds 128 bytes. Setting the two low control bits to 11 resets the selected channel. Control bit 7 enables receive interrupts and bits 6–5 set to 01 enable transmit interrupts. An enabled interrupt supplies `RST 7` at `0038H` after the EI delay. Output uses museum printer pacing with an always-ready transmitter. The model omits baud division, modem lines, framing errors and electrical bus timing.

[Program tapes](tapes/index.ts) use checksummed ASCII [Intel HEX](https://www.keil.com/support/docs/1584/_hlp_hexfile.htm). Punching emits data and end records, plus a type 05 start record when execution begins above or below the first data address. Loading accepts record types 00 through 05 within installed RAM. It rejects bad checksums, overlaps, missing end records and invalid addresses before writing memory. Text tapes go through Tape dispatch or the ASR-33. Raw binary and proprietary bootstrap formats require their own reader programs.

## Assembly and development

[The assembler](assembler.ts) supports a compact Intel-style dialect. Use comma-separated operands, colon-terminated labels, and a semicolon for comments. Symbols are case-insensitive. Write numbers as decimal, `0FFH`, `0xFF`, `377Q`, `377O`, `11111111B` or `0b11111111`. Character literals preserve case. Expressions support parentheses, arithmetic, shifts, bitwise operators and `$` for the current location. Register pairs are B, D, H and SP, with PSW for the accumulator and flags in PUSH and POP.

- `ORG` sets the address. `EQU` names a value. `DS` reserves zeroed bytes. These directives require values known on the first pass.
- `DB` emits bytes and quoted strings. `DW` emits little-endian words. Instructions and data can reference labels defined later.
- `END` accepts an optional entry address. The default is the first emitted byte. The assembler omits macros, relocation and external modules.

Add a listing to [programs/index.ts](programs/index.ts) with a stable ID. Add a corresponding test to [machine.test.ts](machine.test.ts). From the repository root run `npx tsx --test machines/altair-8800/machine.test.ts`. The tests exercise every encoding, arithmetic flags, packed decimal sums, the panel, both serial channels, tape validation and all seven programs.
