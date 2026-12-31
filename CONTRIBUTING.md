# Add a computer to 3D Museum of Computing

A contribution can start as a museum label. A working simulator can follow in the same folder. The gallery discovers folders at build time and embeds their artwork and optional consoles for offline use.

## Try a working example

With Node 20.14 or newer installed, run `npm ci` in the repository root. Copy [examples/teaching-4](examples/teaching-4) to `machines/teaching-4`, start `npm run dev`, and open `/#gallery` on the local site. Choose **Teaching 4**. Press **Step** once and look for 0001. This fictional processor has four lamps, an editable program and its own tests. Keep it under examples alone when submitting an unrelated exhibit.

## Create your own

1. Run `npm run new:machine -- my-computer`. This creates `machines/my-computer/machine.json` and refuses to replace an existing directory. Use a stable, lowercase ID starting with a letter. Digits and single hyphens are allowed, up to 48 characters.
2. Replace the example text. The five fields below are sufficient for a display exhibit.
3. Optionally add one `poster.svg`, `poster.png`, `poster.webp` or `poster.jpg` up to 1 MiB. Transparent artwork with space around the machine works well. A monogram appears without a poster.
4. For a working machine, add a self-contained `index.html` in the same folder. The card automatically switches from **View exhibit** to **Open console**.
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
| `intro` | Card description up to 120 characters. Otherwise the card uses the summary. |
| `year` | Positive integer up to 9999. Omit it for fictional or undated machines. Cards sort by year, then ID. |
| `bits` | Positive integer for the machine word size when applicable. |
| `memory` | Description up to 30 characters, such as `4K words`. |
| `color` | `coral`, `ochre`, `blue` or the default `green`. |
| `source` | HTTPS reference for an exhibit. Include primary documentation in your submission when available. |
| `tools` | Optional shortcuts on a working machine. Use `["programs"]`, `["tapes"]` or both. Omit this for a display exhibit. |

The folder ID, poster and runnable page come from the filesystem. The built-in `h316` ID belongs to the existing Honeywell console. Do not add an `index.html` under that ID.

## Programs and paper tape

Keep listings, demonstration reels, encodings and boot routines with their computer. The H316 has separate [programs](machines/h316/programs) and [tapes](machines/h316/tapes) directories. Its old links and `h316.library.v1` saves still refer to Honeywell programs. An ASR-33 can print a text strip for several architectures, but a raw tape carries no machine identifier. Check the intended format before loading.

A guest console receives its initial view through `window.name`. A normal launch uses `core-memory:console`. Each shortcut the guest declares opens its own console with `core-memory:programs` or `core-memory:tapes`. Open the corresponding view without starting execution or loading an unreviewed file. The [Teaching 4 example](examples/teaching-4/index.html) offers three programs and has no tape reader.

The host passes only the requested view. Embed the guest's own programs and tape assets in its standalone HTML, even if you maintain their sources in subdirectories. The host never hands a guest the H316 library, user drafts or mounted reels.

## Standalone consoles

The gallery loads the contributed HTML only after a visitor selects it, inside an iframe with `sandbox="allow-scripts"`. Embed your code, styles, fonts, assets and notices. Avoid runtime imports, external fetches, remote scripts, storage assumptions, navigation of the parent and requests for credentials. Code runs in its own document with no same-origin access. Returning to the gallery removes that document and ends the session. Keep keyboard handlers inside the frame. The host provides a Gallery button.

A standalone console owns its instruction set, timing, devices and display. Any language or toolchain that produces this single HTML file can work. Include editable source, repeatable build instructions and tests. This first integration does not expose the H316 device objects to guests. Extra simulator bytes add to the offline download, so check the size before submitting.

## Review checklist

- Keep the change in one machine directory when possible. Include the machine description, historical references, original or redistributable art and permission for any ROMs, software, audio or scans.
- Record what works, what is approximate, a short example a reviewer can run, and the expected result. Add at least one instruction or I/O test for a simulator.
- Check keyboard and touch controls, readable labels and returning to the gallery. Verify that H316 links, saved programs and offline startup are intact.
- Submit a pull request with the source and results. Maintainers should review HTML and scripts before running contributions. The sandbox is only one precaution. Build the tracked offline HTML after review to avoid conflicts between contributions.
