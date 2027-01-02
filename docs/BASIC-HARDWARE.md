# BASIC on the museum displays

Choose **Try it → BASIC**. Enter each numbered line with Return, then type `RUN`. In the BASIC editor, paste the numbered lines together and choose **Run BASIC**. These examples are original museum listings.

The interpreter sends characters and device commands through the [display interface](../src/basic/io.ts). Each machine uses its own video RAM, character generator, keyboard handling and drawing code. The 3D glass, enlarged display and screen transcript follow the same machine. The blinking caret is drawn during rendering, so reading a character with `PEEK` gives the stored byte in both phases of the blink.

The interpreter keeps BASIC source and variables outside the simulated RAM. `PEEK` and `POKE` can operate the implemented RAM and devices. The Apple II and Osborne accept negative 16-bit addresses as well as unsigned addresses. The museum reserves raw sector writes for assembly. At the prompt, use `SAVE` and `LOAD` with a mounted medium. See [language support](BASIC-LANGUAGE.md) for the interpreter's commands.

## Commodore PET 2001

Fill the first screen row with geometric symbols and change the starting code to explore the character set.

~~~basic
10 PRINT CHR$(147)
20 FOR I=0 TO 39
30 POKE 32768+I,65+I MOD 26
40 NEXT I
50 PRINT "PET GRAPHICS"
~~~

Screen RAM begins at 32768. There are 40 columns and 25 rows. Adding 128 reverses a cell. The PET and Commodore 64 both use `CHR$(147)` to clear and home, `CHR$(19)` to home, `CHR$(18)` for reverse and `CHR$(146)` for normal. The text services also support cursor movement, delete and insert. The keyboard buffer holds ten characters. On this PET, 525 holds the count and 527 holds the next character. Addresses 515 and 516 report a brief simulated key contact and Shift.

At the prompt on either Commodore, tap Shift on the model and then a key to type its graphic. Shift with CLR/HOME clears the screen. The line editor works at the end of the line, so the cursor keys do not move through it, except that up recalls the last command. Use CHR$ for control codes inside a string.

The museum approximates an optional amplifier on the PET user port. Writes to 59467, 59464 and 59466 can trigger a short square-wave pulse. Set control to 16, choose a timer value, then write a repeating pattern of 15, 51 or 85. Output duration is limited for listening comfort. The hardware reconstruction omits continuous shift timing and other waveform patterns.

References include the [PET 2001 Pocket Reference Guide, memory map](https://www.commodore.ca/wp-content/uploads/2018/11/commodore_pet_2001_quick_reference.pdf#page=2), [The Transactor, keyboard matrix](https://www.commodore.ca/wp-content/uploads/2015/12/the_best_of_the_transactor_volume_1-www-commodore-ca.pdf#page=8) and [CB2 shift register and frequency table](https://www.commodore.ca/wp-content/uploads/2015/12/the_best_of_the_transactor_volume_1-www-commodore-ca.pdf#page=13).

## Apple II

Turn the paddles and run this color chart again. The last line prints both dial positions using the text window below the graphics.

~~~basic
10 GR
20 FOR I=0 TO 39
30 COLOR=I MOD 16
40 VLIN 0,39 AT I
50 NEXT I
60 PRINT PDL(0);",";PDL(1)
~~~

`GR` supplies a 40 × 40 drawing area and four lines of text. Each byte holds a pair of vertically adjacent color cells. `PLOT`, `HLIN`, `VLIN` and `SCRN` access them directly. Rows 40–47 share the text area and are available for full-screen techniques. Text rows use the machine's interleaved layout. `HOME` clears the active text window. `HTAB` and `VTAB` use one-based screen positions. `INVERSE`, `FLASH` and `NORMAL` set the attributes of subsequent output. Flash follows the command prompt's blink.

~~~basic
10 HGR
20 HCOLOR=3
30 HPLOT 0,159 TO 140,0 TO 279,159
~~~

`HGR` shows the first high-resolution page with 280 × 160 visible pixels. `HGR2` uses page two with 280 × 192 pixels and hides the text prompt. Type `TEXT` and then `HOME` to return. The Revision 0 model displays four high-resolution colors. The phase bit for the later palette is stored in RAM, with the colors rendered by the existing [video model](../machines/apple-ii/video.ts).

`PDL(0)` and `PDL(1)` return the two connected dials. The two unused inputs return 255. Read bit 7 of 49249 or 49250 for the push buttons. `PEEK(-16384)` reads the keyboard latch. `POKE -16368,0` acknowledges it. Accessing the speaker switch at −16336 causes a transition. The museum groups transitions into pulses and estimates elapsed cycles between BASIC accesses. `PRINT CHR$(7)` rings the bell. The left arrow erases at the prompt, as it did on the original keyboard. A held key does not repeat in a running program. Use REPT on the model.

See the [Apple II Reference Manual, keyboard, speaker and paddles](https://apple2history.org/dl/Apple_II_Redbook.pdf#page=39), [Applesoft BASIC Programming Reference Manual, graphics](https://mirrors.apple2.org.za/ftp.apple.asimov.net/documentation/programming/basic/Applesoft%20BASIC%20Programming%20Reference%20Manual%20-%20Apple%20Computer.pdf#page=96) and [Apple II BASIC Quick Reference Guide, high-resolution modes](https://mirrors.apple2.org.za/ftp.apple.asimov.net/documentation/programming/basic/apple-ii-basic-quick-reference-guide.pdf#page=7).

In BASIC, ESC on the model reaches a running program as code 27 and CTRL then C stops it. CTRL then G at the prompt sounds the bell.

## Osborne 1

This program clears the screen and places a word on the sixth line, starting in column eleven. The two bytes after ESC and the equals sign use row and column offsets from 32.

~~~basic
10 PRINT CHR$(26);
20 PRINT CHR$(27);"=";CHR$(37);CHR$(42);
30 PRINT "AHOY";CHR$(7)
~~~

The terminal wraps at 52 columns. Each row starts 128 bytes after the last in screen RAM at 61440. The upper bit underlines a character. The monitor uses a separate brightness plane. The interpreter supports cursor home, bell, screen clearing, character and line insertion or deletion, erase to end of line, and selected escape codes for positioning, dimming, graphics and underline. ESC followed by S selects the viewport using the museum's row and column convention. Text keeps its place in screen memory while the window moves with ESC S or CTRL and an arrow, so a shifted window can hide the prompt. ESC followed by [ or CTRL and ] returns it. The BASIC line editor treats Backspace and the left arrow as erase and line feed as a new line. These console services run without booting CP/M.

See the [Osborne 1 Technical Manual, video memory](https://www.esocop.org/docs/Osborne1TechnicalManual.pdf#page=39) and [chapter 10, console routines](https://www.esocop.org/docs/Osborne1TechnicalManual.pdf#page=91).

## Commodore 64

Paint the border red, make the background black and choose white for new characters. Move the joystick to see the input byte change. Press any key to stop.

~~~basic
10 PRINT CHR$(147);
20 POKE 53280,2:POKE 53281,0
30 PRINT CHR$(5);"MOVE THE JOYSTICK"
40 PRINT CHR$(19);CHR$(17);PEEK(56320);" ";
50 GET K$:IF K$="" THEN 40
~~~

Character codes normally start at 1024 and color RAM starts at 55296. The display follows the VIC-II configuration, including the sprite and bitmap registers implemented by the [C64 simulator](../machines/c64/README.md). The keyboard count is at 198, with the first byte at 631. Locations 197 and 203 approximate the current key during a short contact. Joystick port 2 pulls the low five bits of 56320 low for up, down, left, right and fire.

SID gate changes pass the selected voice, waveform, frequency, attack, decay, sustain, release, volume and pulse width to the sound system. This is an approximation of the chip. The museum also offers the common `BEEP` and `SOUND` commands for short effects across all four exhibits.

See the [Commodore 64 User's Guide, character control codes](https://www.commodore.ca/manuals/c64_users_guide/c64-users_guide-05-advanced_color_graphic_commands.pdf#page=4), [Programmer's Reference Guide, video memory](https://www.commodore.ca/wp-content/uploads/2018/11/c64-programmers_reference_guide-03-programming_graphics.pdf#page=3), [SID registers](https://www.commodore.ca/wp-content/uploads/2018/11/c64-programmers_reference_guide-07-appendices.pdf#page=90) and [COMPUTE!'s Gazette, current key values](https://www.commodore.ca/gallery/magazines/gazette/Compute-Gazette-Issue-06-01.pdf#page=16).
