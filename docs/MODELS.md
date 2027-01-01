# How the museum reconstructs its hardware

The gallery portraits, interactive machines and downloadable GLBs use the same original Three.js geometry. Each gallery card frames one computer for identification. Open **Overview** or **Setup** to compare equipment at a common physical scale. One scene unit is five inches. The year on the card identifies the computer design. An installation can include later accessories.

## Honeywell 316 pedestal

The Computer History Museum records [object X579.85](https://www.computerhistory.org/revolution/minicomputers/11/362/2003) at 33 inches high, 25 wide and 43 deep. The [cabinet](../src/cabinet.ts) uses this envelope for both the stock and cookbook views. The [three configurations](https://commons.wikimedia.org/wiki/File:Honeywell316.jpg) and [Honeywell's H316 summary brochure, pp. 2–4](https://archive.computerhistory.org/resources/access/text/2024/06/102776813-05-0001-acc.pdf#page=3) distinguish the pedestal from the rack and tabletop versions. The pedestal has a flared black column, thin foot plate and curved writing surface. The rectangular nameplate on the upright tabletop version does not appear over the pedestal lamps.

The [museum's pedestal photograph](https://commons.wikimedia.org/wiki/File:1969_Neiman_Marcus_Kitchen_Computer.jpg) and [Valerie Aurora's photographs](https://valerieaurora.org/kitchen.html) show a dark continuous window and an expanded-metal vent underneath. The [panel close-up](https://commons.wikimedia.org/wiki/File:Detail_form_the_Honeywell_Kitchen_Computer_(5900036923).jpg) shows the individual amber lens carriers, the isolated first bit, groups of three, ivory paddles and black-edged register buttons. The [operator's manual, tables 1-2 and 1-3](https://bitsavers.trailing-edge.com/pdf/computerControlCompany/series16/h316/70130072165F_S16_Oper_Nov73.pdf#page=10) helps interpret their functions. The simulator keeps its teaching shortcuts for hand entry. It displays the current register and run state without reproducing every internal lamp circuit.

Select **316** or click the pedestal to inspect the cabinet. Drag up or down to see the underside. The flare profile, enamel, small clearances, vent pattern, underside of the rear overhang and the rear cable fittings are estimated. The menu cards, pencil, cookbooks and recipes are museum-created props and software.

The [seven-track transport notes](../machines/h316/DRIVE.md) distinguish the illustrated configuration from the documented operating commands.

## DEC, MITS and Teletype

- The [DEC exhibit notes](../machines/pdp8e/README.md) identify the tabletop PDP-8/E, single-transport TU56H, PC04 and the sources for their panel layouts. The short rack is exhibition furniture. A blank panel occupies the right side of the TU56H. Rotate the drive to see the tape between the flanges.
- The [Altair exhibit notes](../machines/altair-8800/README.md) identify the 8800 faceplate and early 88-DCDD. The Roytron 1560-AS illustrates a plausible later serial expansion based on a 1977 advertisement. Its dimensions and switch markings are estimates. The arrangement does not establish that a manufacturer shipped these devices together.
- The [ASR-33 notes](ASR33.md) identify the keyboard, printer, stand, paper and manual tape reader variants. Zoom above the clear window and run a greeting at normal speed to watch character selection.

## Checks and limits

Run `npm run posters` to refresh all three portraits and the Honeywell fallback images. Run `npm run model` to export eleven static models. The exporter checks cabinet dimensions, lamp counts, one-inch paper strips, panel texture alignment, cookbook binding and finite geometry. It also runs the Khronos glTF validator. Run both builds and `npm run smoke` to test the controls and layouts.

These checks catch scale and rendering regressions. They cannot establish the exact paint color, measure hidden parts or authenticate a unique installation. Control labels that stand in for museum commands, furniture, wiring, motion speeds and simplified internals should be treated as reconstructions. No reference photographs or scanned manuals are embedded in the models.
