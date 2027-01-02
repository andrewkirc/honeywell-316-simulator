# Add a computer to 3D Museum of Computing

A contribution can start as a museum label. A working simulator can follow in the same folder. The gallery discovers folders at build time and embeds their artwork and optional consoles for offline use.

## Try a working example

With Node 20.14 or newer, run these commands in the repository root. Use an unused ID for your computer.

~~~sh
npm ci
npm run new:machine -- workshop-4 --console
node --test machines/workshop-4/test.mjs
npm run dev
~~~

Open `/#gallery` on the local site. Choose **WORKSHOP 4** and press **Step**. The accumulator should show `0001`. The starter copies a working [four-bit console](examples/teaching-4) with three programs and a test file. Replace the example CPU, listings, tests and metadata with your own. The ID is part of the folder name, so keep it stable. The generator refuses to replace an existing folder.

For a label alone, skip `--console` and follow the steps below. You can add your own standalone HTML later. Guest consoles own their interface. The shared native workbench takes additional integration and review.

## Create your own

1. Run `npm run new:machine -- my-computer`. This creates `machines/my-computer/machine.json` and refuses to replace an existing directory. Use a stable, lowercase ID starting with a letter. Digits and single hyphens are allowed, up to 48 characters.
2. Replace the example text. The five fields below are sufficient for a display exhibit.
3. Optionally add one `poster.svg`, `poster.png`, `poster.webp` or `poster.jpg` up to 1 MiB. Transparent artwork with space around the machine works well. The museum displays a stock card with the computer’s initials if the poster is absent or fails to load.
4. For a working machine, add a self-contained `index.html` in the same folder. **View exhibit** opens the history first when you supply one. Otherwise **Open console** launches the simulator directly.
5. Run `npm test` and `npm run build`. Open `dist/index.html#gallery` in a browser. Check both layout modes, the 320 px phone layout and disconnected operation. Run `npm run smoke` for the browser suite. See [browser requirements](README.md#build-plan-and-checks).

```json
{
  "version": 1,
  "name": "Workshop 8",
  "summary": "Try the front panel on this fictional eight-bit teaching computer.",
  "author": "Your name or handle",
  "license": "MIT"
}
```

Use the terms that actually cover your contribution. Supply attribution and any required license texts. The gallery treats these fields as plain text. The name may contain 56 characters, summary 240, author 80 and license 120.

| Optional field | Meaning |
| --- | --- |
| `intro` | One sentence about the computer’s historical significance, up to 120 characters. Both gallery layouts fall back to the summary. |
| `history` | Optional list of sections with sources for the computer and its accessories. |
| `collection` | Up to 40 characters. Reuse Minicomputers, Hobbyist, Personal or Portable when appropriate. A new value adds a filter. Missing values appear under Other. |
| `keywords` | Up to 240 characters of search aliases, makers, processors and compatible accessories. Separate words with spaces. The search also covers names, IDs, dates, memory, summaries and historical text. |
| `year` | Positive integer up to 9999. Omit it for fictional or undated machines. Cards sort by year, then ID. |
| `bits` | Positive integer for the machine word size when applicable. |
| `memory` | Description up to 30 characters, such as `4K words`. |
| `color` | `coral`, `ochre`, `blue` or the default `green`. |
| `source` | HTTPS reference for an exhibit. Include primary documentation in your submission when available. |
| `tools` | Optional shortcuts on a working machine. Use `["programs"]`, `["tapes"]` or both. Omit this for a display exhibit. |

The folder ID, poster and runnable page come from the filesystem. The [built-in IDs](src/exhibits-registry.ts) belong to reviewed modules. Do not put a guest `index.html` under those IDs.

## Write a History tab

See [the PDP-8/E manifest](machines/pdp8e/machine.json) for a complete example. Put the computer’s story first in `history`. Each following section describes one accessory. Give each section a `title`, plain `text` (separate paragraphs with `\n\n`) and a nonempty `sources` array. Each citation needs a descriptive `label` and an HTTPS `url`. Name the publisher and the document and link to the relevant page when possible. Cite the gallery claim in the first section. Distinguish original equipment from later additions and museum reconstructions.

Display exhibits show this text in **View exhibit**. Guest consoles get a **History** button outside the sandboxed frame. Native consoles show a **History** tab. The optional `view` field links a native accessory to its 3D camera. Use `printer` for the Teletype, `crt` for the ADM-3A, `tape` for paper tape, `transport` for storage or `cable` for the connector. Omit it when the camera is unavailable. The text and citations work offline. Opening the linked documents requires a connection.

## Share the 3D workbench

The built-in exhibits use **History**, **Try it**, **Peripherals** and **Workbench**. Keep the shared controls in [exhibit-ui.ts](src/exhibit-ui.ts) and [work-tools.ts](src/work-tools.ts). Supply machine-specific models, wire views and drive types in the machine definition. The Peripherals list and the camera menu share one equipment description. A missing thumbnail gets a stock image. Run `node scripts/peripheral-art.mjs` to regenerate the [peripheral portraits](src/peripheral-art). The build embeds them in each offline edition.

Use a program’s optional `brief` for a first-visit introduction and `keys` for one-character choices such as the digits in Vault 8. Leave full instructions in the library. Check every new control at phone widths, with WebGL disabled and with an existing program running.

Finger-sized targets and short windows are handled in [touch.css](src/touch.css), which loads last. Check a phone on its side as well as upright. Front panel switches need at least 30 by 44 px on a 320 px screen, and text fields need 16 px type on phones because iOS zooms into anything smaller.

For a computer with a front panel and serial devices, see [the Altair](machines/altair-8800) and [the PDP-8/E](machines/pdp8e). The shared workbench supplies camera controls, the ASR-33, audio, paper, program library, editor, memory view, breakpoints, trace, paper-tape transport and machine-specific saves and links. A guest page remains an option for other architectures.

1. Implement [Computer](src/computer.ts) in your machine folder. Use the processor's own addressing units. Provide a working first program, at least one reel, a validating assembler and tape decoder, plus tests for panel entry, I/O and invalid input. Keep listings and encodings in that folder. Register the tests in [package.json](package.json).
2. You can omit `makeModel` while the art is in progress. The workbench displays a poster or the stock card and keeps the console controls active. When ready, export a Three.js model with a group and an update function. Put the front at Z = 0 facing +Z and the base at Y = 0. The tabletop models use [a 1,260-point drawing grid](src/model-parts.ts) scaled to 6.3 units across. Give each interactive mesh a matching `userData.action`. The shared viewer fits the physical width to the existing 22-inch teletype and zooms separately for controls.
3. Reserve the ID in [exhibits-registry.ts](src/exhibits-registry.ts) and register the factories, real width and depth in inches, panel center in drawing-scale units, dialect and device notes in [builtins.ts](src/builtins.ts). This code runs in the host document and requires source review. Manifests alone cannot register executable host code.
4. Try `#your-id`, `#your-id/program=hello` with a real program ID and a custom shared source. Check that leaving the console pauses execution and preserves unfinished work. Verify the geometry alongside the teletype, especially if the original drawing was normalized for a standalone view.

### Computers with their own video hardware

See [the PET](machines/pet-2001) for a compact example. Its processor writes to screen RAM. The same canvas supplies the 3D glass, **Try it** and the enlarged view. No WebGL calls belong in the processor or video bus.

1. Implement [Micro](src/micro.ts) with `createMachine()`, a memory map, keyboard input, a raster and a text description. Supply listings under `programs/` and a focused test in your folder. The [6502](docs/6502.md) and [Z80](docs/Z80.md) each include an assembler and disassembler.
2. Register the ID in `microIds` and a reviewed entry in [micros.ts](src/micros.ts). Add the category and alias fields to the manifest. History views include `crt`, `keyboard`, `controller`, `transport`, `media1`, `cable`, `inside` and `packed`. Match every equipment item to a camera and a cited passage.
3. Return a [MicroModel](src/micro.ts) from `makeModel(screen)`. One world unit represents five inches. Aim the positive Z axis at the visitor. The viewer maps crt to screen, cable to rear, and transport to media0. Use key-65 for A, media-0 for the first drive and screen to focus the display. Supply touch and keyboard alternatives for new hardware.
4. The [storage bridge](src/micro-drive.ts) shares 256-byte blocks between the program and controls. Include a read example and document any host shortcuts. Use cassette, floppy, magazine or listing as the program medium. Test the library, image round trip, malformed source, power and keyboard with the [microcomputer smoke suite](tests/micro-smoke.mjs).
5. Run `npm run posters -- your-id` for the poster and peripheral thumbnails. Include an entry in [the export list](scripts/export.mjs) for a downloadable GLB. Check its textures, physical scale and opening program.

### BASIC and sound

For native video machines, supply a `basicDisplay()` adapter implementing [BasicDisplay](src/basic/io.ts). The adapter owns cursor position, screen control codes and access to the relevant memory map. The host keeps BASIC and assembly memory independent. Match the established [hardware tests](tests/basic-hardware.test.ts). Add examples in the machine's `programs/basic.ts`, use `language: 'basic'` and register them in [examples.ts](src/basic/examples.ts). Check the numbered source with [the interpreter](src/basic/engine.ts) and a real display adapter. The library, links and MC01 media keep the language tag.

Select a hardware profile in [acoustics.ts](src/acoustics.ts) using dimensions and mechanism references. See [AUDIO.md](docs/AUDIO.md) for the event routing. Keep sounds tied to real control actions and transfers, and test mute, idle, switching and no-WebGL operation.

### Serial terminals

Attach [typedInput](src/typing.ts) to every keyboard field. Phone keyboards compose whole words, and a plain input handler loses them.

[The IMSAI](machines/imsai-8080) demonstrates a screen-first installation. Its 8080 shares instruction decoding with the Altair, while the machine owns its serial ports and panel. Pass raw bytes to `output` and receive keystrokes via `input`. The [session](src/session.ts) routes output to the selected peripheral. Keep control codes and row and column bytes intact. In [builtins.ts](src/builtins.ts), supply the monitor cable path and set `primary` for the two-device desk with CRT initially selected. Test the screen with and without WebGL using [the CRT suite](tests/crt-smoke.mjs).

## Programs and paper tape

Keep listings, demonstration reels, encodings and boot routines with their computer. Each machine has separate [programs](machines/pdp8e/programs) and [tapes](machines/pdp8e/tapes) directories. Old links and `h316.library.v1` saves still refer to Honeywell programs. An ASR-33 can print a text strip for several architectures, but a raw tape carries no machine identifier. Check the intended format before loading.

The built-in consoles share [one program browser](src/library-ui.ts). For a [workbench listing](src/computer.ts), provide a stable `id`, `name`, `description`, `instructions` and `source`. The library defaults to a demo on punched paper tape. Set `category: 'Games'` for a game and add an optional `author`. Pick a `medium` from `paper`, `reel`, `dectape`, `floppy`, `magazine` or `listing` appropriate to the computer. Select an illustration with `art` or add a drawing keyed by the program ID in [jackets.ts](src/jackets.ts). See [Dock 9](machines/altair-8800/programs/index.ts) for an example. The Honeywell supplies these fields in [its catalog](machines/h316/programs/catalog.ts).

The [package view](src/packaging.ts) prints the title and source excerpt automatically. Keep the art local and the text plain. An unrecognized illustration key gives the program a blank ruled jacket. **Save .tap** uses the computer's own paper tape encoder. A machine can optionally expose a [RemovableDrive](src/storage.ts) to mount copies from its packages. Match `medium` to the drive kind for the **Mount** action. Other presentations can still make a copy on that computer's drive. Test the gallery shortcut, game and demo filters, phone layout, source review and a tape round trip.

### Native disk images and byte-addressed processors

The [PDP-11/40](machines/pdp-11) uses the same workbench with two-byte word alignment, a virtual address map and physical panel switches. Supply `memoryStride` and a non-destructive `readMemory` to show words at byte addresses. Set `monitor.lowerCase` for case-sensitive software. A `consoleGuide` can offer keystrokes based on the current prompt, choose what Backspace sends and pace a long paste. Always let the emulated system handle input and produce output.

A native boot disk can supply `drive.system` to reserve its sectors for the guest filesystem. Provide a ready check, a restore action and the boot program ID. Keep a pristine reference image, verify its source and distribution terms, and embed the required notices in the offline builds. See [RK05](machines/pdp-11/rk05.ts) and the [boot and persistence tests](machines/pdp-11/machine.test.ts).

### Adding a storage device

Wire the device to the CPU's I/O instructions and expose the same object as `drive`. Mounting must validate an image before replacing any existing data. Keep the medium across CPU resets. Use zero-based positions, non-destructive block inspection, a revision counter for all writes and a small read example that works after a rewind. A new type of controller also needs an image description in [drive-ui.ts](src/drive-ui.ts) and a transport illustration in [transport.ts](src/transport.ts). Existing controller kinds already include these.

The [3D drive model](src/drive-model.ts) is optional. Add a factory inside the machine directory and place it with `driveInstallation` in [builtins.ts](src/builtins.ts). Without a model, the drive window keeps its fallback illustration. Use one scene unit per five inches, positive Z toward the operator, and the front base at the origin. Define the camera, cable and optional stack height alongside the factory. A separate `reader` can supply a paper tape reader and punch using [paperStrip](src/tape.ts) for the perforations.

Keep rendering independent from the CPU. A model receives a read-only view of device state and elapsed seconds. Return true while parts are moving and settle immediately for reduced motion. Use `mounts` for media replacements and `transfers` for CPU reads that can finish between frames. Tag physical targets with `drive-open`, `drive-home` or `drive-protect` and keep equivalent controls available without WebGL. Run [the peripheral smoke test](tests/peripherals-smoke.mjs) against the gallery build.

Each museum file begins with `MC01`, a little-endian 32-bit payload length and a little-endian 16-bit Fletcher check of the UTF-8 payload. JSON holds the machine ID, title, author, operating notes and assembly source. Each file starts on a fresh block and ends with zero padding. See [storage tests](tests/storage.test.ts) for round trips and CPU reads.

### Guest shortcuts

A guest console receives its initial view through `window.name`. A normal launch uses `core-memory:console`. Each shortcut the guest declares opens its own console with `core-memory:programs` or `core-memory:tapes`. Open the corresponding view without starting execution or loading an unreviewed file. The [Teaching 4 example](examples/teaching-4/index.html) offers three programs and has no tape reader.

The host passes only the requested view. Embed the guest's own programs and tape assets in its standalone HTML, even if you maintain their sources in subdirectories. The host never hands a guest the H316 library, user drafts or mounted reels.

## Standalone consoles

The gallery loads the contributed HTML only after a visitor selects it, inside an iframe with `sandbox="allow-scripts"`. Embed your code, styles, fonts, assets and notices. Avoid runtime imports, external fetches, remote scripts, storage assumptions, navigation of the parent and requests for credentials. Code runs in its own document with no same-origin access. Returning to the gallery removes that document and ends the session. Keep keyboard handlers inside the frame. The host provides the museum title link back to the computer list and a close button.

A standalone console owns its instruction set, timing, devices and display. Any language or toolchain that produces this single HTML file can work. Include editable source, repeatable build instructions and tests. This first integration does not expose the H316 device objects to guests. Extra simulator bytes add to the offline download, so check the size before submitting.

## Review checklist

- Keep the change in one machine directory when possible. Include the machine description, historical references, original or redistributable art and permission for any ROMs, software, audio or scans.
- Record what works, what is approximate, a short example a reviewer can run, and the expected result. Add at least one instruction or I/O test for a simulator.
- Check keyboard and touch controls, readable labels and returning to the gallery. Verify that H316 links, saved programs and offline startup are intact.
- Submit a pull request with the source and results. Maintainers should review HTML and scripts before running contributions. The sandbox is only one precaution. Build the tracked offline HTML after review to avoid conflicts between contributions.

## Documenting a physical model

Record the specific version, the units and a reference for each important dimension or distinguishing feature in the exhibit's README. Identify later peripherals, optional equipment, estimates and museum controls. The [model guide](docs/MODELS.md) gives examples. A photograph of a different cabinet revision can be misleading even when the model number matches.

For built-in models, [the portrait renderer](scripts/portrait.ts) frames the CPU alone. Run `npm run posters` after geometry changes. It writes the built-in portraits and the Honeywell fallback images. Pass a machine ID to update only its portraits. Contributors can still supply a poster in any supported format, or leave it blank. The workbench also accepts an optional `terminalOutlet` coordinate in scene units for the rear cable. Use the assembled cabinet height if it sits on a disk drive.

For a detailed installation, add an optional [wiring definition](src/wiring.ts) next to the cabinet in [builtins.ts](src/builtins.ts). Supply a harness factory, loose sample and named camera views. Set the sample caption on its view. Keep the cable connected in the running exhibit. A contributor who only has endpoint coordinates can keep the default cord. Cite a manual or photo and label estimated hardware in the machine notes.

[Surface finishes](src/finishes.ts) apply after batching and scaling. Use `surface(material, 'rubber')` or another finish to specify a material explicitly. Use `printedSurface(material, 'enamel', widthInches, heightInches)` to keep an existing panel's UVs. Check [texture sizes and export conventions](docs/MODELS.md#cables-and-surface-finishes) when adding a finish.
