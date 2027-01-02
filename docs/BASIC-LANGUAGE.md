# Museum BASIC

Museum BASIC is an original interpreter for numbered listings on the PET 2001, Apple II, Osborne 1 and Commodore 64. The same interpreter drives all four. Their own video memory, keyboard, printer-style control codes, game controls and audio give each machine its character. The assembly workbench remains available separately.

## Try it

At the BASIC prompt enter one line at a time, pressing Return after each.

~~~basic
10 INPUT "HOW MANY SIDES";N
20 IF N<3 THEN PRINT "TRY AGAIN":GOTO 10
30 PRINT "INTERIOR ANGLES TOTAL";(N-2)*180
40 END
RUN
~~~

Enter `5` to get 540. Type `LIST` to inspect the program. Type `30 PRINT "DIAGONALS";N*(N-3)/2` to replace that line. A line number on its own deletes the line. Use `RUN` again, then type `?N` to inspect the last value. `?` abbreviates PRINT.

Try these as separate direct commands on the indicated computers.

| Exhibit | Enter | Result |
| --- | --- | --- |
| PET 2001 | `POKE 32768,1` | Write an A into the first cell of screen memory. |
| Apple II | `GR:COLOR=9:HLIN 5,34 AT 12` | Draw a horizontal line in low-resolution color. Return with `TEXT:HOME`. |
| Osborne 1 | `CLS:LOCATE 7,10:PRINT "OFFICE"` | Position a word on the small display. |
| Commodore 64 | `POKE 53280,2:POKE 53281,0` | Set the border to red and the background to black. |

## Editing and execution

- `LIST`, `LIST 100`, `LIST 10-40`, `LIST -40` and `LIST 100-` show all or part of the stored program. `DEL 10-40` deletes a range. `NEW` clears the listing.
- `RUN` clears variables, arrays and the control stack, then starts at the first line. `RUN 100` starts at line 100. `GOTO 100` branches without clearing variables. A program can end with `END` or run off its last line.
- Use `STOP` or the console break control to pause. Inspect a value with `PRINT`, then use `CONT` to resume. Editing the program, clearing variables, starting a new run or encountering an error discards the continuation.
- `REM` or an apostrophe starts a comment. A colon separates statements. Keywords are case insensitive. Use spaces around keywords when writing longer variable names.
- The console handles file commands separately. Use `SAVE "TEST"`, `DIR`, then `LOAD "TEST"` to work with BASIC listings on the currently selected museum medium. On the C64, `LOAD "NEON*",8` takes the first listing with that prefix and `?` matches one character. `LOAD "*",8` repeats the last loaded listing, or reads the first. Save an image to keep the file outside the session. Program text never receives browser filesystem access.

## Language reference

| Feature | Forms and behavior |
| --- | --- |
| Assignment | `LET X=3`, `X=X+1`, `NAME$="AL"`. A missing numeric value starts at zero. A missing string starts empty. `%` variables hold signed 16-bit integers. `CLR` or `CLEAR` removes variables, arrays and definitions. |
| Numbers | Decimal, scientific notation such as `1.2E-3`, hexadecimal `&HFF`, octal `&O77`. Operators include `+`, `-`, `*`, `/`, integer division `\`, `MOD` and `^`. |
| Decisions | `IF X=3 THEN 90`, `IF X>0 THEN PRINT X ELSE PRINT 0`, `ON X GOTO 50,70,90` and `ON X GOSUB 100,200`. IF covers the remainder of the physical line. Comparisons return −1 for true and 0 for false. AND, OR, NOT and XOR operate on 16-bit values. |
| Loops | `FOR I=9 TO 1 STEP -2`, `NEXT I`, `NEXT J,I`, `WHILE X<20` and `WEND`. FOR tests its limit at NEXT, so the loop body executes at least once. |
| Subroutines | `GOSUB 100` and `RETURN`. Define a one-argument function with `DEF FN D(X)=2*X` and use `PRINT FN D(7)`. |
| Arrays and data | `DIM A(4,8),N$(6)`, `DATA 1,2,"NORTH"`, `READ A(1,2),X,N$(2)`, `RESTORE`, `RESTORE 100`. Subscripts run from zero through the declared maximum. An undeclared array defaults to maximum index 10 per dimension. |
| Output | PRINT appends a newline unless the list ends in a semicolon or comma. The comma advances to the next print zone. Use `TAB(n)`, `SPC(n)` and `POS(0)` for spacing. `CHR$(n)` passes a raw character code to the selected display. |
| Input | `INPUT "NAME";N$`, `INPUT A,B$`, `LINE INPUT A$`, `GET K$` and `INKEY$`. Separate fields with commas and quote strings containing commas. A malformed answer repeats the prompt. Apple GET waits for a key. On the other machines an empty keyboard returns an empty string. |
| Arithmetic | ABS, ATN, CDBL, CINT, COS, CSNG, EXP, FIX, INT, LOG, SGN, SIN, SQR and TAN. Trigonometric functions take radians. PI is available without parentheses. The `π` character works too, typed with Shift and ↑ on a Commodore model. |
| Strings | ASC, CHR$, HEX$, INSTR, LEFT$, LEN, MID$, OCT$, RIGHT$, SPACE$, STR$, STRING$ and VAL. The first position is 1. Plus concatenates strings. PET and C64 uppercase ASCII letters in literals, typed answers and DATA. Listings for these two can contain graphic signs such as `"♥"`, which print as their PETSCII characters. |
| Random and time | `RND(1)` produces a fraction below 1. `RND(0)` repeats the previous value. Use a negative argument to reproduce a sequence. RANDOMIZE accepts an optional seed. TI and TI$ use elapsed browser time, wrapped every 24 hours. |
| Memory, display and sound | `PEEK(address)`, `POKE address,byte`, `HOME`, `CLS`, `LOCATE row,column`, `BEEP` and `SOUND frequency,duration`. Hardware adapters check ranges. SOUND uses hertz and approximately 18.2 ticks per second. |
| Apple display | TEXT, GR, HGR, HGR2, INVERSE, NORMAL, FLASH, HTAB, VTAB, COLOR=, HCOLOR=, PLOT, HLIN, VLIN, HPLOT, SCRN and PDL. Use `HGR:HCOLOR=3:HPLOT 10,40 TO 240,90` for a line or `HPLOT TO 120,40` to continue it. |

## Scope and safety

The [parser](../src/basic/syntax.ts) builds statements with a bounded expression tree. The [execution clock](../src/basic/engine.ts) runs only a limited number of statements per tick. INPUT returns control to the browser while it waits. LIST yields between lines. The interpreter never evaluates JavaScript supplied by a program.

The museum accepts lines numbered 0–65529, up to 1,024 characters per submitted line, 4,096 stored lines and 65,536 characters of source. Limits also apply to expressions, 255-character strings, 16,384 combined variable and array cells, eight array dimensions, 256 user functions and 128 nested control frames. FRE returns available cells. On the PET it instead estimates the bytes left in an 8 KB machine, starting at 7167. These are exhibit limits.

This is a shared teaching dialect. It uses full variable names, JavaScript double-precision arithmetic and its own random generator. It does not load a vendor BASIC ROM, CP/M, tokenized binary images or disk operating systems. There is no native machine-code escape, user file I/O from stored programs, PRINT USING or vendor-specific error trap. Some cross-dialect conveniences, such as ELSE and LOCATE, are available on all four systems. Program text, variables and the interpreter stack live outside simulated RAM. PEEK and POKE reach the machine adapter. Original ROM routines and addresses containing BASIC variables are unavailable.

## Reference material

- [Commodore PET 2001 user manual, BASIC statements and functions](https://www.commodore.ca/wp-content/uploads/2018/11/Commodore_PET_2001_User_Manual.pdf#page=22)
- [Commodore 64 Programmer’s Reference Guide, chapter 2](https://www.commodore.ca/wp-content/uploads/2018/11/c64-programmers_reference_guide-02-basic_language_vocabulary.pdf)
- [Apple Computer, Applesoft II reference manual, 1978](https://mirrors.apple2.org.za/ftp.apple.asimov.net/documentation/programming/basic/Applesoft_Reference_Manual_1978-%20bluebook.pdf)
- [Apple Computer, Applesoft II graphics revision, April 1978](https://mirrors.apple2.org.za/ftp.apple.asimov.net/images/programming/basic/Applesoft%20II%20revision%204-17-1978.pdf#page=5)
- [Microsoft BASIC-80 reference manual, 1979, including CP/M notes](https://bitsavers.org/pdf/microsoft/cpm/Microsoft_BASIC-80_5.0_Reference_1979.pdf)
