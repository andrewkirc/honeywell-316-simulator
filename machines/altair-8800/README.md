# MITS Altair 8800

Press **Run** with **First transmission** loaded. The teletype prints `ALTAIR 8800` and `8080 READY`. The processor halts at `000C` with `55` on the data lamps. All seven programs are original, editable 8080 assembly. The CPU executes the same bytes whether you assemble the source, load the paper tape or enter them with the switches.

## Enter a program by hand

Stop the machine and press **Reset** to address `0000`. Make sure **PROT** is dark. Set A7 through A0 from left to right using the table. Up means one. The sequence overwrites the first five bytes in RAM.

| Address | A7 through A0 | Control | Result |
| --- | --- | --- | --- |
| 0000 | 00111110 | Deposit | Begin `MVI A` |
| 0001 | 01000001 | Deposit next | Load ASCII A |
| 0002 | 11010011 | Deposit next | Begin `OUT` |
| 0003 | 00010001 | Deposit next | Select the ASR-33 data port |
| 0004 | 01110110 | Deposit next | Halt |

Press **Reset** and **Run**. The printer types one A. To repeat, press **Reset** and then **Single step** three times. **Examine** sets the program counter from all sixteen switches. **Examine next** increments it before reading. **Protect** and **Unprotect** act on the entire installed 4 KB board when its address is selected. **CLR** resets the two serial channels, including queued input. The AUX switches open the museum tools.

## Explore the programs

| Program | Try this |
| --- | --- |
| First transmission | Change the message in the two `DB` lines and assemble it again. |
| Dock 9 | Unload one to three crates each turn. Take the last crate to win against the 8080. |
| Walking light | Watch the data lamps at 100,000 instructions per second. Replace `RRC` with `RLC` to reverse direction. |
| Switch translator | Run, then flip A15 through A8 to print the new setting in hex. |
| Tape typist | Choose **Record device** and run. Type a message and press Enter. Stop recording and rewind. |
| Tape dispatch | Select the **Harbor report** text tape or the rewound recording, then run. The program reads the mounted tape until byte `04`. |
| Decimal register | Step through a decimal adjustment and inspect byte `0080`. The expected packed result is `75`. |

## Configuration and limits

[The processor](cpu.ts) implements Intel 8080 registers, flags, all 244 documented opcode encodings, stack operations, interrupt acknowledgement and instruction clock counts. The twelve extra byte values execute as opcode aliases. [The disassembler](opcodes.ts) preserves those bytes as `DB`. The instruction scheduler uses the selected instruction rate. Lamps sample a bus transfer per instruction while running and show the addressed byte when stopped. A hardware halt pauses execution. Run or Step resumes at the following byte.

[The console](index.ts) has one 4 KB memory board at `0000H–0FFFH`. Addresses wrap at 16 bits. Unpopulated memory reads as `FFH` and ignores writes. Reset returns PC to zero and disables interrupts. Power cycling preserves the visitor's RAM and releases write protection. Loading a listing or a validated program tape clears RAM and the registers. There is no boot ROM, disk controller or bundled commercial software.

The [MITS operator's manual, pp. 29–32](https://vtda.org/docs/computing/MITS/MITS_Altari8800OperatorsManual_1975.pdf#page=31) describes the switches and indicators. The [88-4MCS manual](https://deramp.com/downloads/altair/hardware/MITS%2088-4MCS%204K%20Static%20RAM.pdf#page=30) describes board-wide memory protection. See the [Intel 8080/8085 programming manual](https://www.bitsavers.org/components/intel/MCS80/9800301D_8080_8085_Assembly_Language_Programming_Manual_May81.pdf) for the 8080 instruction set and differences from the 8085.

### Serial and tape I/O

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
