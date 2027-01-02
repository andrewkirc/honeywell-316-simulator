# Honeywell 316

[Open the computer](https://andrewkirc.github.io/3d-museum-of-computing/#h316/history) · [Land on the moon](https://andrewkirc.github.io/3d-museum-of-computing/#h316/program=lunar) · [Browse programs](https://andrewkirc.github.io/3d-museum-of-computing/#h316/library) · [Use the magnetic tape](https://andrewkirc.github.io/3d-museum-of-computing/#h316/drive)

Use the 16 switches, step through assembly in core memory, or plan dinner on the Kitchen Computer. Rotate with a finger or mouse and pinch or scroll to zoom. If WebGL 2 is unavailable, a still view appears and the console, memory and editor remain usable.

![Kitchen Computer with a menu selected and the ASR-33 beside it](../../docs/installation.png)

## First two minutes

1. In **Try it**, press **Run program** on the loaded Light chaser. The yellow lights display A. Press sense switch **1** to reverse the pattern. Pause and use **Workbench → Debugger → Step** to follow the machine one instruction at a time.
2. Click **Panel** to move the camera to the controls. Select a register, then press any of the 16 data keys. The leftmost key toggles bit 1. Use the black lamp bank in the sidebar for the same operation. **Restart** restores the original program and data. With the panel in view, the sidebar also has **Master clear**, **Fetch/Store** and **P + 1**. Master clear sets P to 0000, so press **Restart** before running the program again.
3. Click the program title to load another example. Run **Fibonacci sequence** repeatedly for the next term or try **Guess the number**. The game chooses a secret from 1 to 63. Enter decimal guesses or key them into A. With each reply, cut the remaining range in half to win in at most six guesses.
4. Switch to **Kitchen Computer**. Pick an entrée and press **Run**. Choose **View menu & recipe** for a readable recipe or **Cookbook** to see the index card on the counter. The eight recipes each serve four.
5. Try **Teletype greeting**. Press **Run** and watch the printer. To change the greeting, edit the TEXT line in **Editor**, choose **Assemble & load** and press **Run**.
6. For a two-way test, choose **Teletype echo** and press **Run**. Type on the model or your own keyboard. The processor reads the keys and sends each character back to the printer. Return ends the line.
7. Open **Peripherals → Paper tape** and click **Print listing**. The ASR-33 reads the Bell & printer test tape, types two lines and rings its bell. Choose **Read paper** to see the result.

Run and Step set the corresponding mode for you. The physical START key follows the mode lever. In MA it performs a FETCH or STORE at P, incrementing first if P+1 is selected. **Memory** provides an octal view of the same core. Its disassembler interprets all words, including data, as potential instructions. Select a row, change the word and click **Deposit**. **Set P** sets the next instruction address.

The in-app **Operator guide** covers the switches and keyboard shortcuts. [CPU.md](CPU.md) describes the instruction set, assembler, teletype, and a short exercise you can hand-key into memory. **.asm** downloads the editor contents as plain assembly text. **Open file** imports a saved source. Save before reloading the page or changing programs. Edits to core are temporary and do not rewrite the source.

## Programs to try

These four listings are original programs written for the museum. The H316 executes the arithmetic, decisions and printing from assembly. Each can also run from a source tape. Set the teletype to **Line** and press **Run**. At each game prompt, enter one digit with the on-screen keys, the 3D teletype or your keyboard. There is no need to press Return.

| Program | What to try | Experiment |
| --- | --- | --- |
| [Lunar landing](https://andrewkirc.github.io/3d-museum-of-computing/#h316/program=lunar) | Start 42 meters above the Moon. Burn 0–5 units per turn to land at 2 m/s or less. | Set sense switch 1 before launch for a smaller tank. |
| [Sonar patrol](https://andrewkirc.github.io/3d-museum-of-computing/#h316/program=sonar) | Find a submarine in four tries. Enter a row and column from 1 to 8. A miss prints a direction and the total horizontal and vertical distance. | The first keystroke determines the target. Sense switch 1 selects a repeatable training patrol. |
| [The midnight relay](https://andrewkirc.github.io/3d-museum-of-computing/#h316/program=lab) | Investigate a distress call at a snowbound laboratory in 1969. Read the log, decode a punched key and patch the line. | Try a different shift with sense switch 1. The final register A identifies one of three endings. |
| [Prime numbers](https://andrewkirc.github.io/3d-museum-of-computing/#h316/program=primes) | Watch the processor divide each candidate by trial factors and print 25 primes through 100. | Edit the decimal LIMIT in the source to a value from 2 through 999. Assemble and run again. |

These listings start at 4,800 instructions per second and 8× paper speed. Use the speed slider or switch the teletype to 1× to follow the mechanism. **Replay** starts a fresh run with the current sense switches. The paper stays on the roll.

Teletype greeting, Teletype echo and your own listings that print also start at 4,800 instructions per second, but leave the paper speed as you set it, so at 1× the printer runs at ten characters a second.

## Choosing the cookbook and reading results

In **Kitchen Computer**, open **Book cover** next to the configuration buttons. On narrow screens it appears as a small cover thumbnail. Select **Holiday Supper** for the red photo cover or **Harvest Kitchen** for the illustrated one. The camera moves to the book and the current menu stays in place. The choice persists when local storage is available.

The pedestal has no built-in screen. Operators read numbers from the register lamps. In Kitchen mode, **View menu & recipe** translates the 16 lamps into four cookbook references. The simulator also sends a copy of the decoded menu and the recipe to the ASR-33. That printout and the guided results for Guess and Fibonacci are modern conveniences. The Light chaser uses the lamps alone.

## Using the ASR-33

![Teletype with a printed menu above the carriage](../../docs/teletype.png)

Select **Peripherals → ASR-33 Teletype** or click the printer in Setup. Select **Cable** to inspect the twisted signal pair behind the two cabinets. Use **Keys** to return. The selector knob and the menu at the top control the same switch.

| Selector | Behavior |
| --- | --- |
| Line | Programs can read and print on device 04. A busy printer makes output instructions retry. The echo example buffers keystrokes between reads. |
| Off | The mechanism stops. Programs polling the teletype wait until the line is available. |
| Local | Keystrokes go straight to paper. The computer has no access to the terminal. |

The normal **1×** setting allows ten characters per second. **8×** accelerates the mechanism. The CPU speed slider sets a separate instruction rate. Click the roll or **Read paper** to read the last 400 lines. **Finish** advances the queued impressions, **Save text** downloads a plain text file and **Print** opens the browser's print dialog. Saving and printing include the pending queue. **New roll** clears the paper and pending characters. Reset keeps the paper. Loading another program finishes the previous job when the printer is on. Reloading the page starts a new session.

The greeting and echo listings execute device instructions, as can your own programs. Try it and the editor show raw processor output for the current listing. The roll also records local typing and guided results. When a program has not requested input, typing in the Teletype or Tape view prints locally. The Editor's input field lets you queue data for a later read. On the model, tap **SHIFT** or **CTRL** and then another key. The Model 33 prints capitals only and cannot backspace.

The installation represents a two-wire current loop at 110 baud. Eleven bit times make a character. The simulator models the resulting delay and the processor's ready and busy tests at the character level. It does not model electrical signals. The exposed cable length, slack and cabinet entries are illustrative. The physical routing follows the related 516 installation manual, since the exact exits on a 316 pedestal could not be established. [See the rear connection](../../docs/connection.png).

## Paper tape

![The ASR-33 reading a test tape, with one frame highlighted in the magnified strip](../../docs/tape.png)

Choose **Peripherals → Paper tape** in the sidebar or click the ASR-33 reader in the Teletype view. The red window shows a frame in binary, octal and ASCII. Each channel corresponds to one bit. The smaller holes drive the feed wheel. The tape moves at 10 frames per second, or 80 at 8×.

- **Load a program.** Set the selector to Line. Choose a program tape and click **Load program**. At the end of the tape, the simulator assembles its source into core. Run it in **Try it**. The ten supplied listings retain their guided controls when read back unchanged.
- **Try a binary boot.** Choose **Key-in loader · 316** and click **Boot from tape**. The simulator installs the 15-word ASR routine from Honeywell's [programmer’s reference, figure 2-15](https://walden-family.com/impcode/70130072156_316_516_PgmrRef_Nov70.pdf#page=29). The processor then reads the tape through device 04 and executes the new program. It halts with decimal 316 in A, shown as octal 000474.
- **Send input.** Select Teletype echo in **Try it**. In Peripherals → Paper tape, choose **Line test · HELLO 316**, then **Send to computer** and **Run CPU**. The reader waits between input requests. Select raw bytes to preserve channel eight for your own programs.
- **Punch source.** Choose the loaded program or the current Editor draft, then **Punch**. This copies the listing, including comments. Edits made directly to core are separate. The tape stays in the selector for this session.
- **Record output.** Press the 3D punch ON key or choose **Live printout** and **Punch**. Type in Local or run a printing program in Line. Wait for the last strike, then press OFF or **Stop**. The new tape contains each printed frame, including controls. Choose **Print listing** to replay it.
- **Operate the reader.** START begins or resumes reading. STOP pauses it. FREE rewinds the strip in this simulation. **Simulate jam** deliberately stalls a reader or source punch. **Clear jam** resumes at the same frame. **Finish** skips the remaining wait for a listing, source load or source punch.
- **Keep a tape.** Use **Save .tap** before reloading the page. Open accepts up to 65,536 frames. SVG and Print produce one-inch templates with ten frames per inch and a calibration mark. Use 100% scale on portrait Letter or A4. These printouts are cutting and punching guides.

The reader and punch share one simulated path. Software threads the strip and adds a short visual leader. The hanging section stops growing when it reaches the floor. The complete data remains available for export. [CPU.md](CPU.md#tape-formats) describes source framing, binary input and compatibility limits.

## What is simulated

- A 16-bit Series 16 processor with 4,096 words of core and high-speed arithmetic. The ten examples assemble to executable words. The switches, lamp display, editor and virtual teletype share a single processor.
- Interactive 3D pedestal with a sculpted red shell, cream worktop, access panels, switches, register buttons and individually lit lamps. Both configurations use the pedestal. Kitchen mode adds a book, menu cards and a pencil.
- The Kitchen program stores the index in core. A helper deposits the entrée number at INPUT. The processor bounds-checks it, indexes BOOK using X, loads the packed word into A and halts. Reading the bits in groups of four gives the starter, main, side and dessert references from left to right. The cookbook provides the text. For example, dish 05 returns hexadecimal 4537, or binary 0100 0101 0011 0111. Changing the table in Memory changes the meal returned by the machine.
- The original recipes and menu software here are a reconstruction of the advertised workflow. The 33 × 25 × 43 inch pedestal follows the [Computer History Museum measurements](https://www.computerhistory.org/revolution/minicomputers/11/362/2003). The curves, materials and small fittings are reconstructed from photographs. Do not use it as a fabrication drawing.
- The simulator executes whole instructions at an adjustable teaching speed. It combines P and Y at the next instruction, samples OP phases, and simplifies single-step and standby behavior. It omits external interrupts, DMA, extended memory and the separate high-speed tape devices. The assembler uses a compact modern syntax.

The [magnetic reel notes](DRIVE.md) cover the seven-track cabinet, its cables and the record format. The museum’s [references](../../README.md#historical-references) list the Honeywell manuals.
