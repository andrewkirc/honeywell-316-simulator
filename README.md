# 3D Museum of Computing

**[Visit the museum](https://andrewkirc.github.io/3d-museum-of-computing/)** · [Boot UNIX](https://andrewkirc.github.io/3d-museum-of-computing/#pdp-11/program=unix) · [Write BASIC](https://andrewkirc.github.io/3d-museum-of-computing/#apple-ii/basic) · [Land on the moon](https://andrewkirc.github.io/3d-museum-of-computing/#h316/program=lunar)

Explore nine working computers from 1969 to 1982. Operate front-panel switches, punch paper tape, play a game on a color CRT, or edit assembly and follow the processor one instruction at a time. The models, software, sounds and historical notes run locally in your browser.

![Nine computers in the searchable museum gallery](docs/gallery.png)

**[Download the offline museum](https://github.com/andrewkirc/3d-museum-of-computing/raw/refs/heads/gh-pages/index.html)** and open the saved HTML in a modern browser. It opens on the gallery. No installation, account or server is needed.

## Explore the collection

Select **3D Museum of Computing** in the top bar to return to the [computer list](https://andrewkirc.github.io/3d-museum-of-computing/#gallery/list). Use the layout buttons to switch between model portraits and a compact list. The gallery remembers your choice when browser storage is available. The title link opens the list without changing that preference.

The browser’s **Back** button also returns from a computer to the gallery, at the same place in the list. **Escape** closes an open window first, then leaves an idle computer. While a program runs or you type into a computer, Escape stays with it. The Apple II, Osborne 1 and ADM-3A receive it as their ESC key. The address follows the **History** tab, so you can bookmark a story.

Press **/** or tap the search field. Try **UNIX**, **1977**, **Apple 2**, **Z80**, **cassette** or **ARPANET**. Filter by Minicomputers, Hobbyist, Personal or Portable, then sort by name or year. Search and filters carry across both layouts.

Choose a computer in either gallery layout to open its **History** tab. Each story covers the computer and its accessories. Choose **View in 3D** to inspect one without loading a program. Expand **Sources** beneath a passage to see its references. The stories and citations are available offline. The linked documents open online in a new tab.

**Try it** opens a program with a short introduction, illustrated sleeve and Run button. Choose **Peripherals** to inspect and operate the attached equipment or **Workbench** for the editor, memory and debugger. While a program runs, you can pause it from any tab.

The gallery’s **Programs** and **Peripherals** shortcuts open those tools directly. Each computer has its own listings, saved programs and compatible media. Opening the gallery pauses the processor and active transfers. The built-in computers keep registers, memory, paper, mounted media and editor drafts until you close or reload the page. The browser asks before closing when a draft or a changed disk has no saved copy. Choose **Resume** to continue a suspended transfer.

| Computer | Try it | Programs and media |
| --- | --- | --- |
| [Honeywell 316](machines/h316/README.md) | [Land on the moon](https://andrewkirc.github.io/3d-museum-of-computing/#h316/program=lunar) or try the Kitchen Computer | [16-bit listings](machines/h316/programs) and [H316 reels](machines/h316/tapes) |
| [DEC PDP-8/E manual](machines/pdp8e/README.md) | [Crack Vault 8](https://andrewkirc.github.io/3d-museum-of-computing/#pdp8e/program=vault) with the octal digits 0–7 | [Eight 12-bit listings](machines/pdp8e/programs) and [RIM and text reels](machines/pdp8e/tapes) |
| [DEC PDP-11/40](machines/pdp-11/README.md) | [Boot Sixth Edition UNIX](https://andrewkirc.github.io/3d-museum-of-computing/#pdp-11/program=unix) and run a shell pipeline | [Eight PDP-11 listings](machines/pdp-11/programs), [absolute tapes](machines/pdp-11/tapes) and a [system disk](machines/pdp-11/disks) |
| [Altair 8800 manual](machines/altair-8800/README.md) | [Play Dock 9](https://andrewkirc.github.io/3d-museum-of-computing/#altair-8800/program=game) against the 8080 | [Seven 8-bit listings](machines/altair-8800/programs) and [Intel HEX and text reels](machines/altair-8800/tapes) |
| [IMSAI 8080 manual](machines/imsai-8080/README.md) | [Orbit Saturn](https://andrewkirc.github.io/3d-museum-of-computing/#imsai-8080/program=hello) or solve [Night shift](https://andrewkirc.github.io/3d-museum-of-computing/#imsai-8080/program=game) on the CRT | [Seven 8080 listings](machines/imsai-8080/programs) and [three paper tapes](machines/imsai-8080/tapes) |
| [Commodore PET 2001](machines/pet-2001/README.md) | [Feed the fish](https://andrewkirc.github.io/3d-museum-of-computing/#pet-2001/program=lagoon) with F, then lift the hood | [Eight 6502 listings](machines/pet-2001/programs) on the integrated cassette |
| [Apple II](machines/apple-ii/README.md) | [Draw with two paddles](https://andrewkirc.github.io/3d-museum-of-computing/#apple-ii/program=paint) in Tile studio | [Eight 6502 listings](machines/apple-ii/programs) and Disk II |
| [Osborne 1](machines/osborne-1/README.md) | [Write a note to drive B](https://andrewkirc.github.io/3d-museum-of-computing/#osborne-1/program=pouch) and pack the keyboard into the case | [Eight Z80 listings](machines/osborne-1/programs) and two floppy drives |
| [Commodore 64](machines/c64/README.md) | [Flash a lighthouse](https://andrewkirc.github.io/3d-museum-of-computing/#c64/program=hello) with the joystick button | [Eight 6510 listings](machines/c64/programs) and a 1541 drive |

To build the museum yourself, run `npm run build` and open or copy `dist/index.html`. The single file works on its own, including from disk. Add an exhibit’s address, such as `#pdp-11` or `#h316`, to open that computer directly.

To [contribute a computer](CONTRIBUTING.md), run `npm run new:machine -- my-computer` for a display exhibit. Add `--console` after the ID to start with a working four-bit example and tests. The gallery discovers the folder at build time. Posters, 3D models and illustrated program covers can come later.

## Boot UNIX on the PDP-11/40

[Open the 11/40](https://andrewkirc.github.io/3d-museum-of-computing/#pdp-11/program=unix) and select **Run program**. Use the **rkunix** shortcut at the @ prompt and **root** at login. When # appears, type **banner unix** and press Return. Try **ls /bin | wc** or choose **Try a command**. **Backspace** sends `#`, the erase character of 1975. **Interrupt** and **End input (Ctrl-D)** are beside the screen. On a small display, **Text** enlarges the characters.

[![Sixth Edition UNIX running on the PDP-11/40](docs/pdp-11.png)](machines/pdp-11/README.md)

The emulator runs the preserved Bell Labs kernel, shell, C compiler and BASIC interpreter. See [how to compile a program, save a disk and operate the front panel](machines/pdp-11/README.md).

This product includes software developed or owned by Caldera International, Inc. See the [UNIX license](machines/pdp-11/disks/Caldera-license.txt).

## Write a BASIC program

Choose **Try it → BASIC** on the [PET 2001](https://andrewkirc.github.io/3d-museum-of-computing/#pet-2001/basic), [Apple II](https://andrewkirc.github.io/3d-museum-of-computing/#apple-ii/basic), [Osborne 1](https://andrewkirc.github.io/3d-museum-of-computing/#osborne-1/basic) or [Commodore 64](https://andrewkirc.github.io/3d-museum-of-computing/#c64/basic). Type `PRINT 6*7` and press Return. The computer should print 42. Try a numbered program next. Enter these lines one at a time or paste the whole listing into **Edit**.

~~~basic
10 INPUT "YOUR NAME";N$
20 FOR I=1 TO 3
30 PRINT "HELLO ";N$
40 NEXT I
~~~

Choose **Run BASIC** and enter your name. Type `LIST` to read the program or `30 PRINT I;N$` to change a line. Enter a line number alone to remove it. **Break** interrupts a loop and `CONT` resumes it. The assembly and BASIC workspaces keep their own RAM and drafts. Choose **Workbench → Memory** to inspect the active screen RAM. **Debugger** returns to assembly.

[![Drawing Ice giant in Museum BASIC on the Apple II](docs/basic.png)](https://andrewkirc.github.io/3d-museum-of-computing/#apple-ii/program=basic-ice-giant)

- Pick one of twelve **BASIC examples** or search for BASIC in **Browse programs**. Try [Moon moth](https://andrewkirc.github.io/3d-museum-of-computing/#pet-2001/program=basic-moon-moth), [Ice giant](https://andrewkirc.github.io/3d-museum-of-computing/#apple-ii/program=basic-ice-giant), [Terminal bloom](https://andrewkirc.github.io/3d-museum-of-computing/#osborne-1/program=basic-terminal-bloom) or [Neon twist](https://andrewkirc.github.io/3d-museum-of-computing/#c64/program=basic-neon-twist).
- Save to the browser library, download a plain-text **.bas** file, or share a link. Shared code opens for review. Use **Open .bas** in the BASIC editor to bring back an exported file.
- Use `SAVE "DEMO"`, `DIR` and `LOAD "DEMO"` at the prompt. SAVE appends a copy on the selected medium. LOAD reads the newest matching copy. On the Osborne try `SAVE "B:DEMO"` to use the work disk. Save the image to keep your media after closing the page.

[Museum BASIC](docs/BASIC-LANGUAGE.md) is an original interpreter with a common language and [machine-specific display, keyboard, memory and audio support](docs/BASIC-HARDWARE.md). It runs in the browser alongside the emulated CPUs. BASIC variables and program text live outside simulated RAM. Original ROMs, binary tokenized listings and some vendor-specific commands are unavailable.

## Personal computers and the Osborne portable

[![PET 2001 running Moonlit lagoon](docs/pet-2001.png)](https://andrewkirc.github.io/3d-museum-of-computing/#pet-2001/history)

**Try it** starts with an original, editable assembly listing. Choose **Run program**. The physical screen and the enlarged display show the same video memory. Tap a key on the model or use the keyboard field. **Read screen text** provides a transcript of character output. Graphics can also appear without text. If the browser cannot draw the 3D scene, all four screens and the software controls still work.

- **[Apple II](docs/apple-ii.png)** has two independent dials and buttons. In Tile studio, one dial draws across the screen and the other moves vertically. Fire 1 changes ink and Fire 2 erases.
- **[Osborne 1](docs/osborne-1.png)** starts with a program disk in A and a work disk in B. In Mail pouch press N, type a note and press Return. In Disk loupe choose B then L to see the last sector. **Pack case** turns the keyboard into a lid.
- **[Commodore 64](docs/c64.png)** shows moving sprites on a 1702. Use the joystick buttons, arrow keys and Space. In Seaside post, tap Control, 3, then A on the model to print a red letter.
- **PET 2001** uses character graphics. **Lift hood** reveals a reconstruction of the board. Open **Peripherals → Cassette recorder** to record a draft, rewind or load the next program.

The [6502 family](docs/6502.md) and [Z80](docs/Z80.md) execute machine instructions. Each exhibit implements selected hardware and services for its listings. Timing, sound and controller behavior are approximations. There are no bundled firmware dumps, commercial applications or bootable operating systems.

Choose **Peripherals** and a drive to inspect its blocks, mount a copy of a program, create a blank medium or append the editor listing. **Save image** exports a machine-specific `.mcm` file. Reopen it with **Open image**. Imported media start write protected. The first drive contains eight assembly and three BASIC listings. See [storage and reconstruction notes](docs/MODELS.md#personal-computers) for the format and hardware references.

## Operate the IMSAI 8080 and ADM-3A

![Orbital station running on the ADM-3A terminal](docs/imsai.png)

Open **IMSAI 8080 → Try it → Run program**. The 8080 sends characters and cursor commands over the SIO 2. Watch the probe move around Saturn. Select **Setup** to see the screen and the programmable LEDs together. Try **Field notes** with **Peripherals → Paper tape → Record device** to write your own observation log. The [operator notes](machines/imsai-8080/README.md) cover panel entry, recording and playback.

The Honeywell, DEC, Altair and IMSAI have **ASR-33** and **CRT terminal** choices in **Try it**. The IMSAI and PDP-11 start on the screen. The others start on paper. Switch before running a program to redirect its keyboard and subsequent output. Switching preserves existing paper and screen contents. Choose **Enlarge** for a closer view or **Clear** to erase the display. Drag the enlarged screen sideways on a phone. It follows the cursor while you type. Paste several lines at once and each one ends with Return. On the Honeywell, choose **Teletype greeting** or **Teletype echo** for terminal output. A panel-only light pattern will leave the screen blank.

The [terminal notes](docs/ADM3A.md) explain the 80-column display, keyboard and connection choices. The Honeywell uses a reconstructed adapter for a later terminal.

## Operate the PDP-8/E and Altair 8800

Press **Run program** for the greeting, then **Setup** to see the computer alongside the ASR-33. **Panel** moves the camera in for hand entry, and **Peripherals** lists the ASR-33, paper tape, storage drive and cables. The camera menu and sidebar both select the equipment. Drag to orbit, pinch or scroll to zoom, and use the center target to restore the current view. The side controls also work without WebGL.

![PDP-8/E with its greeting on the ASR-33](docs/pdp8e.png)

1. Select **Browse programs**, choose a listing and press **Load program**. Choose **Run program** in Try it or **Step** in Workbench → Debugger. Use **Restart** to restore the loaded image and clear the paper. The physical **Clear** or **Reset** follows that computer's hardware behavior.
2. In **Workbench → Debugger**, enter an address and choose **Set breakpoint** to stop before execution reaches it. Choose **Trace** to record the most recent instructions. In **Memory**, select an address. **Set PC** changes the next address and **Deposit** changes one word or byte while stopped. The PDP-8/E shows octal and the Altair shows hexadecimal.
3. Use **Editor** to edit the listing. **Assemble & load** replaces memory only after a successful assembly. Save a local copy, download source or share a link. Custom links open for review. **Punch tape** makes an object tape from the draft.
4. In **Peripherals → Paper tape**, choose a reel and **Load program**, then **Run**. Use **Print listing** for text. **Record ASR** captures the teletype when **ASR-33** is selected in **Try it**. **Record device** captures dedicated punch instructions. Choose **Stop tape** to keep the recording and **Save tape** to export it. Print strips or save an SVG to make a physical copy.

![Altair 8800 console and teletype](docs/altair-8800.png)

Both machines run whole instructions at adjustable teaching speeds. The display samples lamp states and the printer can run at ten characters per second or fast. The models approximate the hardware and peripheral timing. Both include a removable drive. Commercial software and operating systems are outside the collection. The machine manuals cover exact device choices, instructions, assembler syntax and limitations.

## Program library

![The Honeywell library with a Lunar landing box, magnetic tape reel and operating instructions](docs/library.png)

Open **Programs** in Gallery or **Browse programs** in **Try it** on the [Honeywell](https://andrewkirc.github.io/3d-museum-of-computing/#h316/library), [PDP-8/E](https://andrewkirc.github.io/3d-museum-of-computing/#pdp8e/library) or [Altair](https://andrewkirc.github.io/3d-museum-of-computing/#altair-8800/library). Search by title, medium, author or instructions. Filter by **Games**, **Demos** or **Saved**. Select the artwork to inspect a package, or click the program name in **Try it** to switch quickly. **View source** opens the listing in Editor without changing memory. **Load program** loads it and waits for you to press **Run**.

The boxes, magazine covers and labels are original museum illustrations. The printed sheets show lines from each program. The media reflect the [Honeywell's tape options](https://www.series16.adrianwise.co.uk/documentation/download/bitsavers/h316/130071585C_H316PRM_May69.pdf#page=15), [DECtape reels](https://www.pdp8online.com/tu56/pics/dectapes.shtml), [Altair disk system](https://altairclone.com/downloads/computer_notes/1976_01_10.pdf#page=11) and [hobbyist magazines](https://www.computerhistory.org/revolution/personal-computers/17/312/1141). You can mount a copy from the package itself. Paper tape remains available separately.

## Inspect the equipment in 3D

See the [model references and reconstruction limits](docs/MODELS.md) for the dimensions, photographs, hardware variants and later additions in each exhibit. The gallery cards frame each computer separately. Equipment in the same installation shares a scale of five inches per scene unit.

Choose **Setup** on a front-panel computer. On a personal computer, **Computer** shows the full installation. Tap a device to move closer. On the Honeywell, choose **Computer** or press **4** to inspect the pedestal on its own. Drag to rotate and pinch or scroll to zoom. Choosing the drive in **Peripherals** lets you watch the drive while a program runs. Tap the mechanism to pause and open the media controls. **Full view** returns to the same model.

| Computer | What to try |
| --- | --- |
| [Honeywell 316](machines/h316/DRIVE.md) | Tap the seven-track cabinet, mount a reel, seek to a record and use the physical Rewind or Protect key. |
| [PDP-8/E](machines/pdp8e/README.md) | Select the upper TU56H for DECtape or the PC04 below it for punched paper. Zoom in and rotate the upper unit to see the tape move between the flanges. |
| [PDP-11/40](machines/pdp-11/README.md) | Open the RK05 drive, inspect block zero or eject the cartridge and mount a fresh UNIX system. Inspect the DL11 connector in Cables. |
| [Altair 8800](machines/altair-8800/README.md) | Mount an eight-inch disk in the 88-DCDD under the CPU. Try the read example to light the disk-enable and head-load lamps. Select the Roytron 1560-AS for serial paper tape. This installation represents a later expansion. |

Choose **Cables** on the PDP-8/E or Altair, or **Teletype → Cable** on the Honeywell. Use the arrows or list to move from the installed wiring to a loose connector. Drag to turn it over. These views leave your program and all connected devices running. See [how the cables and surfaces were reconstructed](docs/MODELS.md#cables-and-surface-finishes).

On the PDP-8/E and Altair, **Peripherals → Paper tape** focuses the separate paper-tape reader and punch. Try **Feed row** with the CPU stopped. For a blank leader, choose **Record device**, **Punch leader**, then **Stop tape**. This creates a ten-row strip you can save. **ASR tape** shows the teletype's own mechanism. The operator controls and image tools remain available without WebGL. Devices use a common scale. The installations, cable routes and animation speeds are illustrative.

![Altair setup with serial reader and punch, 88-DCDD drive and ASR-33](docs/altair-setup.png)

## Floppies and magnetic reels

Open **Browse programs**, choose **Dock 9** on the Altair, **Vault 8** on the PDP-8/E or **Lunar landing** on the Honeywell, and select **Mount disk** or **Mount reel**. Other listings offer **Make disk** or **Make reel**. This creates a fresh medium containing that program. Choose **Load program** in the drive window and press **Run**. To read the device with actual CPU instructions, open **Inspect data & try CPU input**, load the read example and press **Run**.

| Drive | Image | Read example result |
| --- | --- | --- |
| [Altair 8800](https://andrewkirc.github.io/3d-museum-of-computing/#altair-8800/drive) · [88-DCDD](machines/altair-8800/README.md#88-dcdd-floppy-disk) | Raw `.dsk`, 337,568 bytes | A holds `4D` and the teletype prints M in Line mode |
| [PDP-8/E](https://andrewkirc.github.io/3d-museum-of-computing/#pdp8e/drive) · [TC08 DECtape](machines/pdp8e/README.md#dectape) | Full `.dt`, 380,292 bytes | AC holds `0115` octal |
| [Honeywell 316](https://andrewkirc.github.io/3d-museum-of-computing/#h316/drive) · [Magnetic tape](machines/h316/DRIVE.md) | SIMH record-framed `.reel.tap`, up to 8 MiB | A holds `046503` octal, the letters MC in the museum's byte-pair mode |

![The drive window with Lunar landing on a mounted Honeywell reel](docs/drive.png)

- **Drive** in **Try it** pauses the processor. The Altair, PDP-8/E and PDP-11 continue when you close the window without changing the medium. **Blank** mounts an empty medium. **Write editor** appends the current listing, including unassembled edits. Select a listing to view its source or assemble and load it. Opening the gallery preserves mounted media for this session.
- **Save image** downloads the entire medium, including changes made by a program. Save before reloading or leaving the page. **Open image** mounts a file with **Write protect** enabled. Clear the checkbox to edit the in-memory copy. On Honeywell, use **Drive** for magnetic images and **Peripherals → Paper tape** for raw paper-tape files, even though both can end in `.tap`.
- **Inspect data** shows the same bytes or words the controller reads. Seek by decimal sector, block or record number from zero. Honeywell tape writes from the CPU replace the rest of the reel from the current position. Use a blank medium for experiments.

The [museum directory](src/storage.ts) stores assembly listings with an MC01 header. **Load program** assembles a listing from this format. Other disk or tape images can contain raw CPU data or a different filesystem. The simulator can expose those blocks to the CPU, but has no boot ROM, CP/M or OS/8 filesystem reader. Drive movement and timing are illustrative.

### Save and share

- In **Editor**, choose **Save to library** and enter a title, optional author and operating instructions. The **Saved** filter lists this browser’s copies. Reusing a title asks before replacing it. On the Honeywell, **Restore previous draft** recovers the last unsaved edit replaced in the current session. Download an **.asm** copy for long-term storage, particularly if you use private browsing or open the offline file.
- **Share** in **Try it** links to the loaded program. **Share** in Editor includes the current draft. A built-in link opens the original listing ready to run. Custom links open for review. You can inspect the source, save a local copy or load it. Opening a link never starts the CPU.
- Links point to the public simulator even when you copy them from the offline version. A custom link carries the source, author and notes in the URL fragment. Anyone with the link can read them. Current register values, memory changes, printer output and game progress stay on your machine. The limit is 24 KiB of UTF-8 JSON before encoding. If a messaging app cuts off a link, share the file instead.
- **Save .tap** uses the selected computer’s paper tape format. The PDP-8/E assembles a RIM tape. The Altair and IMSAI use Intel HEX. The Honeywell exports a marked ASR source tape. To run one, choose **Peripherals → Paper tape → Open**, select the file and choose **Load program**. Press **Finish** to skip the rest of the feed. A source tape contains the listing alone. The simulator recognizes exact copies of the built-ins and restores their controls.

To contribute a listing on GitHub, include the assembly, your preferred author credit, operating instructions and an example input and expected output in a pull request. Include permission to redistribute the code. You can also share a link directly without submitting anything to the project.

## Mechanical sounds

The [audio guide](docs/AUDIO.md) describes the nine hardware profiles. Try toggling a switch on each front panel, typing on a PET and an Osborne, lifting the PET hood, or seeking a sector on the Apple II. Open **Operator guide → Listen to the hardware** on any exhibit to hear four examples. The museum combines recordings of the ASR-33 and C64 keyboard with recordings of similar switches, keyboards, tape decks and disk drives. Simulated mechanisms fill the gaps. Program sound includes the C64’s three SID voice channels, Apple speaker, Osborne alarm and an optional amplifier on the PET.

Every [picture tube](docs/AUDIO.md#picture-tubes) warms up and collapses to a fading spot with its **Power** button, including the ADM-3A terminal. All of them crackle. The color screens of the Apple II and C64 also hum as a coil demagnetizes the tube.

The sound button controls the entire mechanism. Printer strikes, keys, spacing, carriage return, platen, bell and motor use modern recordings of a working ASR-33 by [Hugh Pyle](https://github.com/hughpyle/ASR33/tree/master/sounds). The punch layers a spacing cycle and a key strike. The reader uses a [Lorenz Lo 133 reading punched tape](https://www.soundsofchanges.eu/sound/konrad-gutkowski-63/) recorded by Konrad Gutkowski for Sounds of Changes. Those recordings follow the Teletype across exhibits. The ADM-3A keyboard and buzzer have separate effects. All clips play locally. The simulator works silently when Web Audio is unavailable.

On iPhone, leave the speaker button on, turn up **media volume** and tap **Workbench → Debugger → Step** to hear a key click. Safari on iOS 17 and later supports [media playback in Silent Mode](https://bugs.webkit.org/show_bug.cgi?id=237322#c6). This can pause music from other apps. Muting the simulator or leaving the page releases the playback request. If a call interrupts the sound, tap a control to resume it. Older versions of Safari may require turning Silent Mode off.

## Reuse the model

Download the [PDP-11/40](models/DEC-PDP-11-40.glb), [RK05 drive](models/DEC-RK05.glb) and [DL11 connector](models/DEC-DL11-Berg.glb). Run `npm run model -- pdp-11 rk05 dl11` to regenerate these three exports.

Download the [PET 2001](models/Commodore-PET-2001.glb), [Apple II](models/Apple-II.glb), [Osborne 1](models/Osborne-1.glb) or [Commodore 64](models/Commodore-64.glb) with its equipment and a frame of the first program. Use `npm run model -- pet-2001 apple-ii osborne-1 c64` to regenerate the four files.

Download the [IMSAI 8080](models/IMSAI-8080.glb) and [Lear Siegler ADM-3A](models/Lear-Siegler-ADM-3A.glb) at the end of Orbital station. Run `npm run model -- imsai-8080 adm-3a` to regenerate that state.

Download the [Honeywell magnetic tape cabinet](models/Honeywell-7-Track.glb), [TU56H and PC04 rack](models/DEC-TU56H-PC04.glb), [88-DCDD disk drive](models/Altair-88-DCDD.glb) or [Roytron reader and punch](models/Serial-Reader-Punch.glb). These static snapshots include mounted media. Run `npm run model -- reel dectape floppy serial` to generate and validate just the peripheral exports. The interactive simulator builds its geometry locally and needs no GLB downloads.

Download the [DEC PDP-8/E](models/DEC-PDP-8E.glb) or [Altair 8800](models/Altair-8800.glb) at the same physical scale as the ASR-33. Each snapshot shows the lamps after the greeting halts. Run `npm run model -- pdp8e altair-8800` to regenerate those two files and check their widths.

The [keyed DB-25](models/Altair-DB25.glb), [Mate-N-Lok](models/DEC-Mate-N-Lok.glb) and [two-wire coupling](models/Two-wire-coupling.glb) are separate inspection models. Use `npm run model -- db25 mate coupling` to rebuild them. Run `npm run textures` after the site build for high-resolution PNG material maps.

The [connected H316 and ASR-33](models/H316-with-ASR33.glb) includes the signal cable. The [standalone ASR-33](models/Teletype-ASR33.glb) has a separate print carriage, paper surface and line selector. See the [terminal reconstruction notes](docs/ASR33.md).

The [standard pedestal](models/Honeywell-316.glb), [Kitchen Computer with Holiday Supper](models/Kitchen-Computer.glb) and [Kitchen Computer with Harvest Kitchen](models/Kitchen-Computer-Harvest.glb) are self-contained glTF 2.0 binary models, with Y up, the front facing +Z and the floor at Y = 0. The 316 is approximately 0.84 m high, with a root scale of 0.127 m per model unit. Each export contains a static pose. Select individual lamp nodes named Lamp 1 through Lamp 16, and use the action strings in the extras of the controls to connect your own game logic. The GLBs omit invisible pick targets, screen-space halos and room lighting.

For a working integration, see [src/scene.ts](src/scene.ts), [src/machine.ts](src/machine.ts) and [src/panel.ts](src/panel.ts). The viewer sends actions such as bit0, reg0 and start to the machine. The simulation clock calls tick with an instruction budget. The renderer uses the current panel state and recipe after each change. You can run the processor independently of Three.js.

## Build plan and checks

| Stage | Implementation | Verification |
| --- | --- | --- |
| Processor | [CPU and assembler](src/cpu.ts) | Opcode, arithmetic, skip, protection, addressing and error tests |
| Hardware | [Cabinet](src/cabinet.ts), [panel](src/panel.ts) and camera | Visually inspect profiles and presets, click a real 3D key in the browser |
| Programs | [H316 listings](machines/h316/programs) and [teletype](src/machine.ts) | Exercise every guess and target pair, every menu, and data edits |
| Kitchen | [Cookbook and printed cards](src/cookbook.ts) | Compare the returned word, readout and card |
| Teletype | [Signal cable](src/connection.ts), [ASR-33](src/teletype.ts) and [paper](src/paper.ts) | Exercise the knob, keys, ready checks, echo, roll, download and print layout |
| Paper tape | [H316 reels and loaders](machines/h316/tapes), [transport](src/paper-tape.ts), [3D feed](src/tape.ts) and [audio](src/mechanics.ts) | Boot from tape, capture live output, verify frame patterns and test playback and mute |
| IMSAI and CRT | [SIO 2](machines/imsai-8080/sio.ts), [terminal](src/adm.ts) and [raster](src/phosphor.ts) | Verify the orbit, puzzle, tape loop, terminal selection, keyboard and no-WebGL display |
| PDP-8/E and Altair | [Machine interface](src/computer.ts), [sessions](src/session.ts) and [3D view](src/workbench-view.ts) | Test CPU instructions, panel entry, assembly, games, transfer interruption, sharing, fallback display and mobile layouts |
| Removable drives | [Controllers and image format](src/storage.ts), [operator controls](src/drive-ui.ts) | Test CPU reads and writes, protection, damaged images, rewind, seek, offline downloads and remounting |
| Personal and portable | [Video and controller API](src/micro.ts), [storage](src/micro-drive.ts), [3D viewer](src/micro-view.ts) | Run editable programs and verify keyboard entry, native video, protected drive images, input and debugging |
| BASIC | [Command line](src/basic/console.ts), [interpreter](src/basic/engine.ts), [hardware](docs/BASIC-HARDWARE.md) | Verify all twelve examples, breaks, native screen memory, file import, sharing and media |
| Sound | [Mechanisms](src/acoustics.ts) and [speaker models](src/acoustics-tone.ts) | Render the audio graph, check distinct signals, silent idle, transfer events and mute |
| Collection | [Search](src/collection.ts) and [gallery](src/gallery.ts) | Verify sort, filters, search, keyboard, resume and phone widths in both layouts |
| Delivery | Single HTML and 23 GLBs | Launch from disk without network requests, exercise the UI and validate the models |

For source development use Node.js 20.14 or newer and npm. Run these commands from the project directory.

~~~sh
npm ci
npm test
npm run build
npm run smoke
npm run model
~~~

The browser tests and model exporters use Edge on Windows or Chrome elsewhere. Set BROWSER_CHANNEL or BROWSER_PATH to use another installed Chromium build. Use npm run dev for live editing. If you change the model, run npm run posters before building to refresh the WebGL fallback images. The offline HTML includes the licenses for Three.js, Lucide, Inter, IBM Plex Mono and Roboto Slab.

## GitHub Pages

GitHub Pages serves the root of the `gh-pages` branch. Build and test on `main`, then publish **`dist/index.html`** at the root of `gh-pages`. Keep the empty `.nojekyll` alongside it. The root URL opens the gallery. Every computer has its own address, such as `#h316` or `#pdp-11`. Add `/history`, `/library`, `/drive`, `/program=…` or a shared `/asm=1.…` listing to open that view.

The hosted gallery checks for a newer build when you open or resume it, when the connection returns, and every five minutes while visible. An untouched tab automatically opens the newer build at the same address, keeping links to programs and machines intact. Once you interact with the tab, **Update ready** offers to open the new build in another tab. The old one retains its running machines, editor drafts and mounted media. Save your work before closing it.

The build stamps the start of the HTML with a build time. Publish the complete file without removing that stamp. The [update check](src/updates.ts) requests only the first 512 bytes of the same site's `index.html`. If the check fails or the host ignores byte ranges, the museum keeps working. A local HTML file makes no update requests. Download a new copy for offline use. The [update smoke test](tests/update-smoke.mjs) simulates old and new deployments without contacting a live site.

When sharing from GitHub Pages, the app uses the current project path. Offline files use the public address in [src/catalog.ts](src/catalog.ts). If you move the site, update that fallback, the GitHub links and this guide, then rebuild.

## Historical references

- [DEC's PDP-8/E specifications](https://vtda.org/docs/computing/DEC/PDP-8/Dec-PDP8e-Sales-Lit.pdf#page=2) give a 19 × 10½ × 24 inch tabletop cabinet. The Altair uses the approximately 17 × 7 × 18 inch cabinet described by the [Powerhouse Collection](https://collection.powerhouse.com.au/object/167322). Both scenes use the [22-inch ASR-33](https://www.pdp8online.com/asr33/asr33.shtml) and the same world scale of five inches per unit. The table, stand details and cable routing are illustrative.

- Honeywell's [BX47 programmer’s reference](https://walden-family.com/impcode/70130072156_316_516_PgmrRef_Nov70.pdf) and [BX48 operator’s manual](https://www.bitsavers.org/pdf/computerControlCompany/series16/h316/70130072165F_S16_Oper_Nov73.pdf) provide the instruction formats, registers and control-panel operations.
- The [Computer History Museum exhibit](https://www.computerhistory.org/revolution/minicomputers/11/362) documents the 1969 Neiman Marcus offering. The [Centre for Computing History](https://www.computinghistory.org.uk/det/5819/Honeywell%20releases%20the%20H316) reproduces the original entrée-based menu planning description.
- The pedestal shape, curved worktop and controls were studied in the [museum photographs on Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Honeywell_316) and [Valerie Aurora’s photographs](https://valerieaurora.org/kitchen.html). The simulator generates its own meshes and graphics.
- Honeywell's [316/516 programmer’s reference, §III](https://www.series16.adrianwise.co.uk/documentation/download/bitsavers/h316/130071585C_H316PRM_May69.pdf#page=69) describes the ASR-33/35. The [DDP-516 installation manual, pp. 3-3](https://www.manualslib.com/manual/4069296/Honeywell-Ddp-516.html?page=37) and [3-6](https://www.manualslib.com/manual/4069296/Honeywell-Ddp-516.html?page=40) describe the signal pair. The [theory of operation manual, p. 2-46](https://www.ancientgeek.org.uk/Honeywell/130071620B_DDP-516_Instruction_Manual_Theory_of_Operation_and_Maintenance_Vol1_Oct68.pdf#page=63) describes the character framing.
- The [PDP-8 Online ASR-33 hardware gallery](https://www.pdp8online.com/asr33/asr33.shtml) informed the shape, keyboard layout, platen, tape mechanism and stand. The source photographs are external references.

## License

The [PDP-11 UNIX disk](machines/pdp-11/disks) is separately licensed under the [Caldera grant](https://www.tuhs.org/Archive/Caldera-license.pdf). The offline museum includes the [required notices](machines/pdp-11/disks/Caldera-license.txt).

The original simulator code, documentation and models are available under the [MIT License](LICENSE). Adapted audio clips retain their own licenses. The sound collection includes CC0, CC BY 3.0, CC BY 4.0 and CC BY-SA 4.0 material. See the [recording credits and edits](src/sounds/CREDITS.md). The offline build embeds third-party notices for its recordings, libraries, icons and fonts. The computer and peripheral names belong to the historical products. This independent educational project has no affiliation with their manufacturers.
