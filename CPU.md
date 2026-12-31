# Programming the Honeywell 316

This simulator uses a 4,096-word core store, 16-bit words, normal addressing and the high-speed arithmetic option. The supplied programs assemble to machine words. Changing a word in core changes what the processor executes.

## Try a short program

The program below adds two numbers and halts. The first press of Start leaves 42 in A. On the panel that is octal **000052**, or binary **0000 0000 0010 1010**. Start again to subtract 12 and leave 30 in A. A jump after the second halt lets you repeat the exercise.

~~~asm
        ORG 100
START:  LDA FIRST
        ADD SECOND
        HLT
        SUB SECOND
        HLT
        JMP START
FIRST:  DEC 30
SECOND: DEC 12
        END START
~~~

You can also deposit the eight words directly and begin at address **0100**. The standalone sign lamp is bit 1. Each group of three following lamps represents an octal digit, with the rightmost lamp worth one.

| Address | Word | Operation |
| --- | --- | --- |
| 0100 | 004106 | Load A from 0106 |
| 0101 | 014107 | Add the word at 0107 |
| 0102 | 000000 | Halt with A = 000052 |
| 0103 | 016107 | Subtract the word at 0107 |
| 0104 | 000000 | Halt with A = 000036 |
| 0105 | 002100 | Jump to 0100 |
| 0106 | 000036 | First addend |
| 0107 | 000014 | Second addend |

## Assembler

Use one statement per line. Names are case-insensitive. A label begins with a letter or underscore, contains letters, digits or underscores, and ends in a colon. A semicolon starts a comment outside a quoted string. Forward references work in instructions and data.

| Form | Meaning |
| --- | --- |
| `ORG 100` | Set the next address in octal. The default is 0100. |
| `END START` | Set the entry address. Without an argument the first word emitted is the entry. |
| `OCT 177777` or `WORD -1` | Deposit a word. The default radix is eight. |
| `DEC -25, 20, 10` | Deposit three decimal values in successive words. |
| `WORD TABLE+1` | Deposit an address. Expressions accept one addition or subtraction. |
| `TEXT "READY\n"` | One ASCII character per word, preserving case. Use JSON escapes. Add `DEC 0` separately for a terminator. |
| `LDA TABLE,X` | Add X to the address and load A from that location. |
| `LDA* LINK` | Follow an indirect pointer. `LINK: WORD TABLE` can point to a different sector. |
| `ALR 12` | Rotate A left twelve places. Shift counts are decimal from 0 through 63. |

Explicit prefixes `0o` or `'`, `0d` and `0x` select octal, decimal and hexadecimal. The assembler reports the source line for errors including invalid digits, unknown names, overlaps and impossible direct references. It generates absolute code and supports a small, modern syntax inspired by the Series 16 mnemonics. Historical DAP-16 source may require changes.

## Machine reference

- **A and B** are 16-bit registers. Signed values use two's complement. C records signed arithmetic overflow. Logical shifts and rotates leave the last bit shifted out in C. Arithmetic left shifts set C if the sign changes during the operation.
- **P** identifies the next instruction. Instructions normally advance P by one. `HLT` leaves P pointing past the halt. `JST LINK` writes the return address into the low 14 bits of LINK and continues at LINK + 1. Return with `JMP* LINK`.
- **X** shares its value with core location 0000. Stored programs cannot overwrite the key-in loader area 0001–0017. Direct deposits can change it. No bootstrap is preinstalled.
- **Addressing** uses eight sectors of 512 words each. A direct operand must lie in sector zero or the instruction's sector. Normal mode applies indexing before indirection. Each pointer can also request indexing (octal 040000) or further indirection (100000). Physical addresses wrap to 12 bits on this machine.
- **OP** displays C in lamp 8, interrupt permission in lamp 9 and double precision in lamp 13. For the transient lamps the simulator samples a representative phase of the last instruction. A fetch shows T1/F, an indirect reference T3/I and other multi-cycle operations T4/A.
- **Sense switches** 1–4 occupy bits 0–3 of the simulator's `senses` number. `SS1` skips when switch 1 is set. `SR1` skips when it is reset. On a 316, down is set.

| Group | Supported mnemonics |
| --- | --- |
| Transfer and logic | LDA STA LDX STX IMA IAB CRA ANA ERA CMA CHS SSP SSM CSA |
| Arithmetic and C | ADD SUB TCA AOA ACA SCB RCB |
| Byte operations | CAL CAR ICA ICL ICR |
| Control | HLT NOP JMP JST CAS IRS SKP INK OTK ENB INH |
| Conditional skips | SZE SNZ SPL SMI SLZ SLN SRC SSC SR1–SR4 SS1–SS4 SSR SSS SPN SPS |
| Shifts and rotations | LGL LGR ALS ARS ALR ARR LLL LRL LLS LRS LLR LRR |
| High-speed arithmetic | MPY DIV NRM SCA DBL SGL DLD DST DAD DSB |
| Teletype | OCP SKS INA OTA for the specific functions below |

`CLA` is accepted as an alias for Honeywell's `CRA`. `CAS` compares signed A with a memory word and skips zero instructions for greater, one for equal and two for less. `IRS` increments the referenced word and skips on wrap to zero. `SPL` includes zero. `SLZ` and `SLN` test the low bit for zero and one.

`DBL` changes LDA, STA, ADD and SUB to operate on word pairs until `SGL`. DLD, DST, DAD and DSB are aliases for those same machine words and require double precision mode. Use even addresses for pairs and clear the high bit of the second word. Arithmetic combines all 16 bits of A with the lower 15 bits of B. MPY produces that pair. DIV returns the quotient in A and the remainder in B. Divide by zero sets C.

## Teletype example

For the magnetic tape controller at device 10 octal, see [Honeywell reel instructions and a write/read example](machines/h316/DRIVE.md). The following transfers use the teletype on device 04.

Output is ready at reset. `OCP 104` selects output and `OCP 4` selects input. `SKS 4` skips when ready and `SKS 104` skips when idle. `OTA 4` appends the low seven bits of A to the output buffer. `INA 4` ORs one queued byte into A. `INA 1004` clears A first. A successful transfer skips the next instruction, so a retry jump can follow the I/O instruction.

In the browser the device is available in **Line** mode. Until the last character prints, `SKS 104` reports busy and a second `OTA 4` cannot transfer or skip. The real-time paper mechanism advances independently of CPU execution, so the last character can still appear after HLT. A program using a retry jump waits in its loop for the device to become available. The **Teletype echo** listing demonstrates both transfer directions.

The paper accepts 72 characters per line. CR returns the carriage for overtyping. LF advances to the left margin of the next line, so both LF and CR LF terminate a line. The browser retains lowercase printing for custom text and interprets tabs and backspace. These are conveniences for modern source files.

~~~asm
        ORG 100
START:  OCP 104
NEXT:   LDA* PTR
        SNZ
        HLT
PRINT:  OTA 4
        JMP PRINT
        IRS PTR
        JMP NEXT
PTR:    WORD MSG
MSG:    TEXT "HELLO FROM THE 316\n"
        DEC 0
        END START
~~~

## Tape formats

Each byte of a `.tap` file is a frame, in feed order, with no header. Channel 1 is the least significant bit and channel 8 the most significant. The small feed holes have no data bit. The viewer and the one-inch print templates place channel 8 at the top, following [ECMA-10, figure 1](https://www.polyomino.org.uk/computer/ECMA-10/figa1.png). Hole pitch and offsets follow [USAS X3.18-1967](https://nvlpubs.nist.gov/nistpubs/Legacy/FIPS/fipspub26.pdf#page=7).

**Source.** The guided punch writes ten zero frames at each end. Each source line uses octal 212 (LF), the text with channel 8 set, 215 (CR), 223 (X-OFF) and 377 (rubout), following [BX48 §VI](https://www.bitsavers.org/pdf/computerControlCompany/series16/h316/70130072165F_S16_Oper_Nov73.pdf#page=92). The modern assembler preserves case and literal backslashes and transliterates accented comments for ASCII. The guided reader handles record boundaries automatically. It can also assemble a plain ASCII listing. Source loads assemble after the last frame and preserve the old core on an assembly error. This is a convenience for the simulator’s syntax. Original DAP-16 programs may need conversion.

**Device 04.** In Line mode, `OCP 4` selects input. The reader presents one frame to the existing input register and waits for software to remove it before offering another. `INA 1004` clears A first, while `INA 4` ORs the new bits into A. ASCII mode clears the eighth channel. Raw mode preserves it, even on zero frames. Both modes pass control bytes through. On output, `OTA 4` sends the low byte of A. The printer uses the seven low bits for characters and the live punch retains all eight bits. Guided output and local typing punch their ASCII bytes at impression time.

**Key-in loader.** The Boot action installs the ASR routine from [BX47 figure 2-15](https://walden-family.com/impcode/70130072156_316_516_PgmrRef_Nov70.pdf#page=29) at 0001–0017 and starts at 0001. It skips zero leader, takes the first nonzero frame as a pointer, then packs pairs of bytes high first. This demonstration expects octal 020 followed by the word 002010 at 0020. That jump loops to 0010 after each nonzero word. Storing the first zero word skips the jump and transfers to 0021. The supplied demo loads 004023, 002024, 000474 and 000000 at 0021–0024. Inspect the listing in Editor and the deposited words in Memory. Boot runs the tape program and replaces core. Use raw input to experiment with other loaders. There is no built-in decoder for later 4/6/6 object blocks.

## Integrating the processor

`H316`, `assemble`, `disassemble` and `oct` are exported by [src/cpu.ts](src/cpu.ts). An assembled image has a map of addresses to words, an entry address and a dictionary of uppercase labels. The example executes at most 1,000 instructions even if the source contains an endless loop.

~~~ts
import { H316, assemble, oct } from './src/cpu'

const cpu = new H316()
cpu.load(assemble('LDA VALUE\nAOA\nHLT\nVALUE: DEC 41'))
for (let i = 0; i < 1000; i++) {
  cpu.step()
  if (cpu.halted) break
}
console.log(cpu.error ?? oct(cpu.a)) // 000052
~~~

`step()` always attempts one instruction, even when halted. A fault sets `error`, stops the processor and leaves P on the offending word for inspection or repair. `masterClear()` clears CPU state and the instruction counter while retaining core, X, switches and the teletype buffers. `reset()` clears everything. `load(image)` resets, deposits the words and leaves P at the entry address with execution stopped. A host can append text to `cpu.input` and read the most recent 8,192 output characters from `cpu.output`.

## Scope and sources

The model executes instructions atomically. Panel timing lamps and the teletype approximate hardware timing. A standalone CPU has an immediately available terminal by default. A host can provide `cpu.teletypeIdle` for readiness and `cpu.onOutput` for individual successful transfers. The browser sets `machine.timedTeletype` and advances the paper at the selected rate. The interrupt-enable flag changes with ENB and INH, but no device raises an interrupt. Parity tests assume healthy memory. Extended addressing, memory lockout, DMA, physical tape handling, special peripherals and undocumented operations are outside this implementation. Unsupported devices, invalid operations and indirect address loops stop with diagnostic messages.

Instruction formats, arithmetic, addressing and opcodes follow Honeywell's [Models 316 and 516 Programmers’ Reference Manual, BX47, November 1970](https://walden-family.com/impcode/70130072156_316_516_PgmrRef_Nov70.pdf), sections II–IV and appendix B. The panel, MSTR CLEAR and loader protection follow the [Series 16 Equipment Operators’ Manual, BX48, November 1973](https://www.bitsavers.org/pdf/computerControlCompany/series16/h316/70130072165F_S16_Oper_Nov73.pdf), section I. Implementation details were cross-checked against the [SIMH 316 processor](https://github.com/simh/simh/blob/master/H316/h316_cpu.c) and [teletype model](https://github.com/simh/simh/blob/master/H316/h316_stddev.c).
