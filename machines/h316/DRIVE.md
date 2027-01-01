# Honeywell magnetic reel

The [3D cabinet](drive-model.ts) combines two references. The related [Honeywell DDP-516 installation manual, table 1-4 and figure 1-8](https://archive.computerhistory.org/resources/access/text/2024/06/102776804-05-0001-acc.pdf#page=22) gives a 27 × 60 × 28 inch envelope for the 4130/4140. The photograph at the bottom of [Honeywell's H316 Summary Brochure, p. 4](https://archive.computerhistory.org/resources/access/text/2024/06/102776813-05-0001-acc.pdf#page=4) shows a russet enclosure, a pale control strip, opaque left reel and transparent right reel. The model uses the photographed arrangement where it differs from the installation sketch. It does not identify an exact serial number or transport variant.

The photograph does not resolve the legends. Load, Rewind and Protect operate museum shortcuts. The status indicators reflect the simulation. The rotary fittings are visual details. Guide and head construction, reel labels, door fittings, cable exits and exact shades are estimated. The removable reel sits at the right and feeds the permanent take-up at the left. Rewind returns to record zero. Protect changes write protection. Both pause the simulator. Tape pack area follows the fraction of recorded positions traversed, so a short museum reel is easy to inspect.

The H316 has one magnetic tape transport at octal address `10`. Programs and the museum drive controls see the same records. A position counts records and file marks from zero and points at the **next** record. Rewind sets it to zero. Loading another program or clearing the processor cancels an unfinished transfer and leaves the reel mounted at its current position.

## Follow the cables

In **Cable**, choose **Inline coupling** to follow the ASR-33 lead, then **Plug and socket** to examine the two halves separately. The signal and return share a single circuit. Honeywell describes that circuit in the [H316 Central Processor Description, p. 2-29](https://archive.computerhistory.org/resources/access/text/2024/06/102776815-05-0001-acc.pdf#page=47). The related [DDP-516 installation manual, p. 3-3](https://archive.computerhistory.org/resources/access/text/2024/06/102776804-05-0001-acc.pdf#page=58) describes a short lead on the ASR-33 plugged into a 25-foot twisted pair of No. 22 wire installed in the computer.

Honeywell does not identify the in-line connector in that description. The [model](harness.ts) illustrates one period option, a round Cinch-Jones 302 style with two unequal flat blades, recessed contacts and steel cable clamps. The [1957 Lafayette catalogue, p. 98](https://www.worldradiohistory.com/Archive-Catalogs/Lafayette-Catalogs/Lafayette-1957-305.pdf#page=98) lists the P-302-CCT and S-302-CCT. The [Cinch Series 300 drawings, pp. 2-36, 2-37 and 2-46](https://www.cinch.com/media/datasheets/products/rectangular/jones-connectors/ds-ccs-ind-jones-plugs-300-series.pdf#page=11) show their construction and polarization. The sample illustrates how a coupling works. The exhibit keeps the line connected while you inspect it.

**316 connections** and **Tape transport** show two separately tagged cables and the frame bond. [Figure 3-17](https://archive.computerhistory.org/resources/access/text/2024/06/102776804-05-0001-acc.pdf#page=77) shows the two signal leads running up inside the 4100 transport to the plugs at DEA3A and DEA3B beneath its top cover. [Figure A-5](https://archive.computerhistory.org/resources/access/text/2024/06/102776804-05-0001-acc.pdf#page=102) identifies No. 28 twisted pairs and the computer-side μ-PAC connectors. The [installation procedure, p. 3-1](https://archive.computerhistory.org/resources/access/text/2024/06/102776804-05-0001-acc.pdf#page=56) describes tags and direct connections to internal control logic. Those internal plugs are out of sight in the closed cabinets.

The 516 routing is a guide for this 316 installation. The exposed lengths are shortened to fit the exhibit. The insulation thicknesses, attachment locations, braid, printed tags, wire colors and strain reliefs are illustrative.

## Write a record and read it back

Mount **a blank, writable reel** for this exercise. Writing before the end replaces everything from that position onward. Save an image of any reel you want to keep first.

Paste this program into Editor, assemble and run. It writes one word, closes the record, adds a file mark and rewinds. The last input should leave `046503` in A, the characters `MC`. The head stops just before the mark.

~~~asm
        OCP 510     ; Start a record in byte-pair mode
        LDA DATA
        OTA 10      ; Skip on success
        HLT         ; No writable reel
        OCP 1710    ; Commit the complete record
        OCP 610     ; Write a file mark
        OCP 1410    ; Rewind
        OCP 110     ; Read the first record
        INA 1010
        CRA         ; Clear A on failed input
        HLT
DATA:   OCT 46503
~~~

The result is a raw data reel. A museum program has a longer header and a source listing. Use the read-only example in the drive to inspect the first word of a program reel without writing to it.

## Programmed I/O

All operands below are octal. The [Honeywell programmer's reference, appendix E-4](https://www.series16.adrianwise.co.uk/documentation/download/bitsavers/h316/130071585C_H316PRM_May69.pdf#page=169) and [NASA's controller description, table I](https://ntrs.nasa.gov/api/citations/19760009759/downloads/19760009759.pdf#page=40) give the function codes. The simulation uses the following subset.

| Instruction | Effect |
| --- | --- |
| `OCP 10`, `OCP 410` | Start BCD read or write. Two six-bit characters occupy the top 12 bits of A. Zero on tape uses the [octal 12 substitution](https://ntrs.nasa.gov/api/citations/19760009759/downloads/19760009759.pdf#page=20). |
| `OCP 110`, `OCP 510` | Start binary read or write in the museum's byte-pair mode, high byte first. |
| `OCP 210`, `OCP 1010` | Start three-character binary read or write. The characters carry the top six bits, middle six bits and bottom four bits of A. |
| `OCP 610`, `OCP 1710` | Write a file mark or commit the pending record. |
| `OCP 710` | Select programmed I/O. |
| `OCP 1110`, `OCP 1210` | Space forward past one record or through the next file mark. |
| `OCP 1410` | Rewind to the beginning. |
| `OCP 1510`, `OCP 1610` | Backspace one record or move back to just before the previous file mark. |
| `INA 10`, `INA 1010` | OR the next word into A or clear A first. Skip on success. A short final word is padded on the right with zeros. |
| `OTA 10` | Buffer one word for output and skip on success. Finish with `OCP 1710` before issuing another control command. |
| `SKS 10`, `110`, `210`, `310` | Skip when ready to transfer, idle, free of error, or away from the load point, respectively. |
| `SKS 510`, `610`, `710`, `1110` | Skip when no end of tape has been detected, no file mark has been detected, writes are enabled, or the drive is online, respectively. |
| `SKS 410`, `1210`, `1310`, `1410` | Always skip because interrupts, DMA and rewind delays are absent. |

## Image format and limits

Images use [SIMH standard magnetic tape framing](https://opensimh.org/simdocs/simh_magtape.html). Two matching little-endian four-byte lengths surround the data. An odd record gets a pad byte before its trailer. A single zero length denotes a file mark. A final `FFFFFFFF` hex end marker is optional. Invalid lengths, gaps, error-flagged records and unsupported markers are rejected before mounting. The museum accepts up to 8 MiB per image, 8,192 records including marks and 64 KiB per record. Its own listings use 512-byte records. Paper tape files have a different format.

This is a teaching model. The [Series 16 supported seven- and nine-track transports](https://walden-family.com/impcode/70130072156_316_516_PgmrRef_Nov70.pdf#page=12). To let a program read every byte of a museum listing, the two-character binary commands here use two eight-bit characters. The historic seven-track 4100 used two six-bit characters in that mode. Use three-character binary for a full 16-bit word on seven-track media. Motion completes immediately, with one record buffered at a time. The simulation omits parity, transport timing, DMA, DMC and interrupts.
