# How the museum reconstructs its hardware

The gallery portraits, interactive machines and downloadable GLBs use the same original Three.js geometry. Each gallery card frames one computer for identification. Open **Setup** on a front-panel system or **Computer** on a personal computer to see the whole installation. One scene unit is five inches. The year on the card identifies the computer design. An installation can include later accessories.

## Personal computers

Each reconstruction has a source list, measured or estimated dimensions and notes on the mechanism.

- [Commodore PET 2001-8](../machines/pet-2001/MODEL.md) with opening hood and cassette recorder
- [Apple II](../machines/apple-ii/MODEL.md) with a period color television, Disk II and two paddles
- [Osborne 1](../machines/osborne-1/MODEL.md) with a ribbon-connected keyboard, latches and two drives
- [Commodore 64](../machines/c64/MODEL.md) with the 1702, 1541 and joystick

The physical controls, editor and processor share the mounted [media](../src/micro-drive.ts). The museum stores an ASCII header `MUSEUM-1/<machine-id>` with a newline followed by 256-byte blocks. Program files use the [MC01 format](../src/storage.ts). The header is outside the addressable blocks. The processor reads the same bytes you can see in **Inspect data**. Work disks can hold raw data such as the last-sector message in Mail pouch.

The [Disk II manual for DOS 3.2](https://mirrors.apple2.org.za/ftp.apple.asimov.net/documentation/os/dos/DOS%203.2%20Instructional%20and%20Reference%20Manual.pdf#page=106) describes 35 tracks of 13 sectors. The [Osborne technical manual](https://www.oldsilicon.com/portables/osborne-1/docs/Osborne1TechnicalManual.pdf#page=182) describes 40 tracks of ten sectors each. The [1541 sector table](https://www.commodore.ca/gallery/magazines/ahoy/Ahoy-issue-24-02.pdf#page=3) totals 683 sectors. The museum uses the resulting block counts without reproducing the operating systems, reserved sectors, track encoding or timing. The PET cassette uses a museum limit of 256 blocks. Tape position and winding speed are illustrative. All four image types have the extension `.mcm`. The importer checks the header, machine identity and size before replacing the current medium.

## Honeywell 316 pedestal

The Computer History Museum records [object X579.85](https://www.computerhistory.org/revolution/minicomputers/11/362/2003) at 33 inches high, 25 wide and 43 deep. The [cabinet](../src/cabinet.ts) uses this envelope for both the stock and cookbook views. The [three configurations](https://commons.wikimedia.org/wiki/File:Honeywell316.jpg) and [Honeywell's H316 summary brochure, pp. 2–4](https://archive.computerhistory.org/resources/access/text/2024/06/102776813-05-0001-acc.pdf#page=3) distinguish the pedestal from the rack and tabletop versions. The pedestal has a flared black column, thin foot plate and curved writing surface. The rectangular nameplate on the upright tabletop version does not appear over the pedestal lamps.

The [museum's pedestal photograph](https://commons.wikimedia.org/wiki/File:1969_Neiman_Marcus_Kitchen_Computer.jpg) and [Valerie Aurora's photographs](https://valerieaurora.org/kitchen.html) show a dark continuous window and an expanded-metal vent underneath. The [panel close-up](https://commons.wikimedia.org/wiki/File:Detail_form_the_Honeywell_Kitchen_Computer_(5900036923).jpg) shows the individual amber lens carriers, the isolated first bit, groups of three, ivory paddles and black-edged register buttons. The [operator's manual, tables 1-2 and 1-3](https://bitsavers.trailing-edge.com/pdf/computerControlCompany/series16/h316/70130072165F_S16_Oper_Nov73.pdf#page=10) helps interpret their functions. The simulator keeps its teaching shortcuts for hand entry. It displays the current register and run state without reproducing every internal lamp circuit.

Select **Computer** or click the pedestal to inspect the cabinet. Drag up or down to see the underside. The flare profile, enamel, small clearances, vent pattern, underside of the rear overhang and the rear cable fittings are estimated. The menu cards, pencil, cookbooks and recipes are museum-created props and software.

The [seven-track transport notes](../machines/h316/DRIVE.md) distinguish the illustrated configuration from the documented operating commands.

## DEC PDP-11/40 and RK05

The [PDP-11/40](../machines/pdp-11/README.md) shows a KY11-D console and BA11-F chassis on a service bench, outside its usual vertical rack. The 19-inch-wide, 21-inch-high chassis is 24 inches deep. The key, card hardware and wire loops extend beyond the case. The [processor handbook](https://pdos.csail.mit.edu/6.828/2004/readings/pdp11-40.pdf#page=161) and [service photographs](https://www.vintagecomputer.net/digital/PDP11-40_full-height/) guided the controls, LEDs, ventilation and exposed modules. The [1973 handbook](https://archive.decromancer.ca/bitsavers.org/pdf/dec/pdp11/handbooks/PDP1105-40_Handbook_1973.pdf#page=175) documents the cabinet and console options.

The [RK05 drive](https://bitsavers.trailing-edge.com/pdf/dec/disc/rk05/DEC-00-HRK05-C-D_Nov74.pdf) holds a removable 12-sector cartridge. The [disk pack photographs](https://www.pdp8online.com/rk05/pics/pack.shtml?large) show a related variant. The [DL11 manual](https://bitsavers.org/pdf/dec/unibus/EK-DL11-OP-001_Sep76.pdf) describes how the serial interface connects to terminals. The loose sample shows the mating header and socket. The cable bends, rack position, finish, small fittings and carriage motion are estimates. The ADM-3A represents a later terminal upgrade.

## DEC, MITS and Teletype

- The [DEC exhibit notes](../machines/pdp8e/README.md) identify the tabletop PDP-8/E, single-transport TU56H, PC04 and the sources for their panel layouts. The short rack is exhibition furniture. A blank panel occupies the right side of the TU56H. Rotate the drive to see the tape between the flanges.
- The [Altair exhibit notes](../machines/altair-8800/README.md) identify the 8800 faceplate and early 88-DCDD. The Roytron 1560-AS illustrates a plausible later serial expansion based on a 1977 advertisement. Its dimensions and switch markings are estimates. The arrangement does not establish that a manufacturer shipped these devices together.
- The [ASR-33 notes](ASR33.md) identify the keyboard, printer, stand, paper and manual tape reader variants. Zoom above the clear window and run a greeting at normal speed to watch character selection.

## Cables and surface finishes

Choose **Cables** below the PDP-8/E or Altair, or **Teletype → Cable** on the Honeywell. The menu and arrows follow each lead and show a loose specimen at the same scale. Rotate it to see the contacts. Reset restores the current inspection angle. These are views of signal wiring. The exhibits omit mains cords.

| Machine | Visible details | Evidence and estimates |
| --- | --- | --- |
| Altair | Keyed DB-25 with clipped pin 1, captive screws, ribbed boots and a 37-position disk cable | [MITS instructions and hardware photographs](../machines/altair-8800/README.md) document the key and signal assignments. The Roytron connector choice is illustrative. |
| DEC | Seven flat cables, a loop under the clamp, and a Mate-N-Lok plug with two empty positions | [DEC installation notes and drawings](../machines/pdp8e/README.md) put the mated plug inside the computer. The rack tray and retaining bands are estimates. |
| Honeywell | Inline plug and socket, separate tape leads and braided frame bond | [Honeywell references](../machines/h316/DRIVE.md#follow-the-cables) document two-wire signaling and the related 516 coupling. Its two-blade design is a period reconstruction. |

The [finish generator](../src/finishes.ts) derives color, surface normals and roughness from the same seeded relief. Brushed metal has directional tool marks. Sprayed paint has rounded droplets. Plastic, rubber and paper have distinct grain, pores and fibers. Printed plates preserve their lettering. Paper and tape carry fibers under the ink and punched holes. Surface colors, gloss and wear are visual estimates.

Tiles repeat at physical scale. The browser generates 512-pixel tiles on larger displays and 256-pixel tiles for small screens and coarse pointers. The GLBs embed compact maps and tangent frames. To work in another renderer, run `npm run textures` **after** the site build. This generates 15 seamless 1024 × 1024 PNGs in `dist/textures/` with additional fine detail. Use sRGB for albedo, linear data for tangent-space normals (+Y) and the green channel for roughness. Blue leaves the base metalness unchanged. Multiply the neutral albedo by the desired paint color. One repeat covers 4.65 inches of enamel, 2.55 of molded resin, 3.60 of brushed metal, 2.25 of rubber or 3.10 of paper.

## Checks and limits

The [IMSAI 8080](../machines/imsai-8080/MODEL.md) has a 444 × 180 × 498 mm case, 22 paddles and 44 indicators. The [ADM-3A](ADM3A.md) uses the original operator manual dimensions. Download the [IMSAI cabinet](../models/IMSAI-8080.glb) or the [terminal](../models/Lear-Siegler-ADM-3A.glb) to inspect them independently. The GLBs show the final state of Orbital station.

Run `npm run posters` to refresh all four portraits and the Honeywell fallback images. Run `npm run model` to export sixteen static models, including three standalone connector samples. The exporter checks cabinet dimensions, lamp counts, one-inch paper strips, panel texture alignment, cookbook binding and finite geometry. It also runs the Khronos glTF validator. Run both builds and `npm run smoke` to test the controls and layouts.

These checks catch scale and rendering regressions. They cannot establish the exact paint color, measure hidden parts or authenticate a unique installation. Control labels that stand in for museum commands, furniture, wiring, motion speeds and simplified internals should be treated as reconstructions. No reference photographs or scanned manuals are embedded in the models.
