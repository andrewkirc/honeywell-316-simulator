# Teletype Model 33 ASR

All three computers use the same [terminal](../src/teletype.ts), [keyboard](../src/tty-keys.ts) and [paper tape assembly](../src/tape.ts). The exhibit depicts a friction-feed terminal with a manual reader, a simple line selector, and a fixed-foot stand. Options varied by installation.

## Visual references

- The [PDP-8 Online hardware survey](https://www.pdp8online.com/asr33/asr33.shtml) gives a 22 × 18½ × 34 inch envelope on the stand, excluding the paper holder. The museum uses five inches per model unit. The 4.4-unit cabinet and 8.44-inch-wide, 4½-inch-diameter roll follow those measurements. The paper, knob and loose tape can project beyond the cabinet.
- The [front](https://www.pdp8online.com/asr33/pics/large/front.jpg) and [rear](https://www.pdp8online.com/asr33/pics/med/rear.jpg) photographs show the inset nameplate, cream hood, two screws in the call control cover, single left platen knob, offset stand and paper roll recess. The model omits the optional wheels, handle and copyholder. The [transparent catch bin](https://www.pdp8online.com/asr33/pics/med/teletype_chad.jpg) hangs under the punch.
- The [keyboard photograph](https://www.pdp8online.com/asr33/pics/large/kbd_top.jpg) shows the stagger, three wider modifier plungers, short space bar and arrow legends on O and N. Teletype [section 574-100-101TC, figure 6](https://deramp.com/downloads/teletype/Model%2033/TTY-33%20Overview.pdf#page=14) illustrates keyboard variants.
- Teletype [figure 13](https://deramp.com/downloads/teletype/Model%2033/TTY-33%20Overview.pdf#page=20) shows the three positions on the manual reader. Machines equipped with the automatic option have an additional AUTO position. The [CDC operator reference, section 9](https://bitsavers.trailing-edge.com/pdf/cdc/cyber/nos/60455250C_Interactive_Facility_Version_1_Reference_Aug79.pdf#page=123) describes the four punch buttons. The [manufacturer's paper feed data](https://deramp.com/downloads/teletype/Model%2033/TTY-33%20Overview.pdf#page=27) give six lines per inch. The model spaces characters at ten per inch, with 72 positions per line.
- Teletype [Bulletin 310B, volume 1, section 574-122-100TC, figures 18–21](https://www.navy-radio.com/manuals/tty/310B-v1-7409.pdf#page=145) describes character selection and printing. The [main assembly](https://www.pdp8online.com/asr33/pics/med/main_front.jpg) and [carriage photograph](https://www.pdp8online.com/asr33/pics/med/main_type.jpg) show the two traveling ribbon spools, guide rods, belt and codebars. The museum draws its own mirrored type on the wheel in four levels of sixteen positions. To see it turn and rise, zoom in and orbit above the clear lid while printing at 1×.

## Where the cable goes

The [Model 33 wiring diagram](https://deramp.com/downloads/teletype/Model%2033/Wiring%20Diagrams1.pdf#page=10) shows the terminal strip used for signal connections. The [1977 Kilobaud article](https://deramp.com/downloads/mfe_archive/030-Terminals/Teletype/Model%2033/Kilobaud%20July%201977%20Inside%20the%20Amazing%20ASR%2033.pdf#page=3) describes the terminal strip and the optional plug connection behind the cover. A clamp on the outside can therefore be quite authentic.

The museum uses a [skirt clamp](../src/wiring.ts) on the Honeywell and MITS installations. Its shape and position are estimates. The [DEC installation](../machines/pdp8e/README.md) uses the lower stand exit specified in [section 2.2.6 of the maintenance manual](https://bitsavers.org/pdf/dec/pdp8/pdp8e/DEC-8E-HMM1A-D-D_PDP-8e_Maintenance_Manual_Volume_1_Processor_Sep73.pdf#page=32). The sample plugs show the other ends of the leads.

## Reconstruction limits

The external shape follows photographs. Small clearances, the rear identification plate, colors, monogram, mounting hardware and cable exit are visual approximations. The paper and ribbon paths are simplified under the cover. The punch residue is static. The mechanism illustrates the print cycle without modeling every linkage, spring, ratchet or the internal wiring.

The simulator places the last printed line just above the window edge for readability and keeps a short length of paper visible. The print carriage follows the most recent character in an accelerated batch. Reduced motion skips the stroke. The roll keeps its diameter as paper feeds. Tap SHIFT or CTRL on the model and it stays down for the next key, so SHIFT then 2 types a quotation mark and CTRL then G sends BELL. HERE IS, REPT and BREAK have no function and say so.

The paper prints letters as capitals, since [the type wheel carries 64 characters](https://www.pdp8online.com/asr33/asr33.shtml). A punched tape keeps the original bytes. The keyboard had RUB OUT but no backspace, so a backspace code does not move the carriage and printed characters stay. In Local, Return on your own keyboard also feeds the paper. The RETURN key on the model sends only a carriage return, as the original did, and LINE FEED is the key beside it. On the Honeywell, both start a new line. The museum retains support for the few punctuation marks outside the historical wheel's repertoire.

The linked images and manuals are external references. All visible geometry and lettering are generated locally and require no network connection.
