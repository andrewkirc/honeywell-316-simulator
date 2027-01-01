# How the museum reconstructs its hardware

The gallery portraits, interactive machines and downloadable GLBs use the same original Three.js geometry. Each gallery card frames one computer for identification. Open **Setup** to compare equipment at a common physical scale. One scene unit is five inches. The year on the card identifies the computer design. An installation can include later accessories.

## Honeywell 316 pedestal

The Computer History Museum records [object X579.85](https://www.computerhistory.org/revolution/minicomputers/11/362/2003) at 33 inches high, 25 wide and 43 deep. The [cabinet](../src/cabinet.ts) uses this envelope for both the stock and cookbook views. The [three configurations](https://commons.wikimedia.org/wiki/File:Honeywell316.jpg) and [Honeywell's H316 summary brochure, pp. 2–4](https://archive.computerhistory.org/resources/access/text/2024/06/102776813-05-0001-acc.pdf#page=3) distinguish the pedestal from the rack and tabletop versions. The pedestal has a flared black column, thin foot plate and curved writing surface. The rectangular nameplate on the upright tabletop version does not appear over the pedestal lamps.

The [museum's pedestal photograph](https://commons.wikimedia.org/wiki/File:1969_Neiman_Marcus_Kitchen_Computer.jpg) and [Valerie Aurora's photographs](https://valerieaurora.org/kitchen.html) show a dark continuous window and an expanded-metal vent underneath. The [panel close-up](https://commons.wikimedia.org/wiki/File:Detail_form_the_Honeywell_Kitchen_Computer_(5900036923).jpg) shows the individual amber lens carriers, the isolated first bit, groups of three, ivory paddles and black-edged register buttons. The [operator's manual, tables 1-2 and 1-3](https://bitsavers.trailing-edge.com/pdf/computerControlCompany/series16/h316/70130072165F_S16_Oper_Nov73.pdf#page=10) helps interpret their functions. The simulator keeps its teaching shortcuts for hand entry. It displays the current register and run state without reproducing every internal lamp circuit.

Select **Computer** or click the pedestal to inspect the cabinet. Drag up or down to see the underside. The flare profile, enamel, small clearances, vent pattern, underside of the rear overhang and the rear cable fittings are estimated. The menu cards, pencil, cookbooks and recipes are museum-created props and software.

The [seven-track transport notes](../machines/h316/DRIVE.md) distinguish the illustrated configuration from the documented operating commands.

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
