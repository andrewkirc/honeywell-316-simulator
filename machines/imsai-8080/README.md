# IMSAI 8080

Choose **Try it**, keep **CRT terminal** selected and press **Run**. In **Orbital station**, a little probe circles Saturn. The 8080 sends the sky once, then moves the cursor to paint the probe and leave a dotted track. At the default 100,000 instructions per second, the flight takes about four seconds. Watch for `ORBIT COMPLETE` and the light pattern `10100101` across PROGRAMMED OUTPUT.

The seven listings run as 8080 instructions. You can inspect the cursor commands in **Workbench → Editor**, change the five characters in `PROBE` and assemble the program again. The two screen-oriented programs need the ADM-3A. Switch back to the CRT and restart if you redirected their escape sequences to the printer.

## Explore the collection

| Program | What to try |
| --- | --- |
| Orbital station | Change the delay count at `MVI B,18` to change the speed of the probe. |
| Night shift | Each key flips its own bay and the adjacent bays. Press `1` and `4` in either order to solve the first round. Find the combinations for the next two. |
| Switchboard | Choose **Panel**, press **Run** and flip the left eight paddles. Compare each binary line on the terminal with the eight output lamps. |
| Field notes | Choose **Peripherals → Paper tape → Record device**. Run the program and type a line ending in Return. Select **Stop tape**, then rewind the new recording. |
| Readback | Mount **Night log** or the rewound **Field notes** recording. With the reader on, press **Run**. The first channel prints what the second reads, up to the `04H` end marker. |
| Pascal in lights | An entry in row B and column C of Pascal’s triangle is odd if every set bit in C also appears in B, counting from zero. Try the star pattern on both terminals. |
| Marquee | Set a pattern on the left paddles or leave them down for a single light. Start the program and flip A8 to reverse direction. |

## Enter a lamp pattern by hand

Stop the CPU and choose **Reset**. The address should be `0000`. Set the right eight paddles, A7 through A0 from left to right. A raised paddle means one. This exercise replaces five bytes in memory. **Restart** reloads the current listing.

| Address | Paddles | Action | Meaning |
| --- | --- | --- | --- |
| 0000 | 00111110 | Deposit | Start `MVI A` |
| 0001 | 01011010 | Deposit next | Load `5AH` |
| 0002 | 11010011 | Deposit next | Start `OUT` |
| 0003 | 11111111 | Deposit next | Select the CP-A |
| 0004 | 01110110 | Deposit next | Halt |

Press **Reset**, then **Run**. PROGRAMMED OUTPUT shows `A5H` because a zero bit lights the corresponding LED. Change the second byte and try another pattern. A physical CP-A can stop within an instruction. **Step** in this exhibit advances one complete instruction. The running panel samples the last bus transfer of an instruction. At a stop, the display shows the address and byte at the program counter. In **Try it**, the lamps over the paddles show the address, with data and status lamps listed beneath. **Restart** and a fresh **Run** rewind a paper tape that has reached its end.

## Installation and limits

This exhibit pairs a 4 KB RAM board at `0000H–0FFFH` with a CP-A front panel and an SIO 2 dual serial interface. The [8080 processor](../altair-8800/cpu.ts), [assembler](../altair-8800/assembler.ts), disassembler and checked [Intel HEX codec](../altair-8800/tapes/index.ts) are shared with the Altair. Each machine owns its RAM, device state, program catalog and paper tapes. There is no boot ROM, operating system or disk controller in this installation.

| Port | IN | OUT |
| --- | --- | --- |
| `02H` | Keyboard byte | Console character |
| `03H` | Channel A status | Channel A mode or command |
| `04H` | Reader frame | Punch frame |
| `05H` | Channel B status | Channel B mode or command |
| `FFH` | A15 through A8, in that order | Eight active-low PROGRAMMED OUTPUT lamps |

The SIO 2 base address is jumper-selectable. This installation uses base zero and models the two 8251s in polled asynchronous operation. On each status port, bit 1 means a received byte is waiting and bit 0 means the transmitter can take another byte. Status reads leave a pending byte in the receiver until the data port is read. The terminal and tape queues determine display and punch timing. The two transmitters accept bytes immediately. Baud clocks, line noise, modem controls, synchronous traffic and optional interrupt hardware are outside the model.

For brief hand-entered listings, the museum initializes both channels on load, reset and external clear with mode `4EH` and command `37H`. **Orbital station** demonstrates how software reprograms channel A. Switching between CRT and ASR-33 routes channel A in the museum. Channel B offers a logical connection to the paper reader and punch. These routes are exhibit conveniences for trying different console arrangements. Simulated power cycling retains deposited RAM. The unmodified CP-A has a power switch. The optional write-protect conversion is omitted.

## Sources

- IMS Associates, [CP-A documentation, chapter 4](https://retrocmp.de/imsai/2002_imsai-cpa_ocr.pdf#page=3), especially pages 4-3 through 4-7 for the panel signals, address switches and 8212 lamp latch. The [conversion instructions](https://retrocmp.de/imsai/2002_imsai-cpa_ocr.pdf#page=33) explain the optional write-protect switch.
- IMS Associates, [IMSAI 8080 General Assembly and Test Instructions](https://www.artisantg.com/info/imsai_8080_manual_202221165355.pdf#page=33), printed pages 37–40 for the polarity of the output lamps and manual single-cycle operation.
- IMSAI, [SIO 2 Board, revision 3, edition 2](https://www.bitsavers.org/pdf/imsai/IMSAI_SIO2-2_B_Manual.pdf#page=26), printed pages 9-20 onward for channel select and control/data addressing.
- Intel, [1979 Peripheral Design Handbook, 8251A](https://bitsavers.trailing-edge.com/components/intel/_dataBooks/1979_Intel_Peripheral_Design_Handbook.pdf#page=38), for the programmable serial interface command and status bit definitions.
- Lear Siegler, [ADM-3A Interactive Display Terminal Operator’s Manual, DP104](https://www.bitsavers.org/www.computer.museum.uq.edu.au/pdf/DP-104%20ADM-3A%20Operators%20Manual.pdf#page=43), sections 3.2.2 and 3.4.2 for cursor control and remote positioning.

The listings, observation log and ASCII artwork were written for the museum. Run `node --import tsx --test machines/imsai-8080/machine.test.ts` from the repository root to exercise the panel, channels, CRT programs, tapes and debugger-visible state.
