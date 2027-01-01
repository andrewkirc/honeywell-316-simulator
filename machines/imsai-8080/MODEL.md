# IMSAI 8080 cabinet and CP-A

This is an exterior reconstruction of a blue desktop IMSAI with the CP-A power switch on the right. The builder has fitted the optional fan and two DB-25 sockets. Kit builders chose their own combinations of boards and rear wiring. No single museum specimen has all the features shown here.

## How to inspect it

In **Panel**, try the two banks of eight paddles. The left byte doubles as the programmed input. The right byte supplies data for a deposit. Press the upper or lower half of a control paddle, or select the corresponding printed legend above it. The five spring-centred controls return to rest after the action. Both directions of **Single step** advance one instruction. The far-right paddle latches power.

The 44 indicators include a separate byte of programmed output at the top left. Load this listing in the editor and run it. The eight lights should read `01010101` from left to right because a zero written to port FFH lights its LED.

```asm
MVI A,0AAH
OUT 0FFH
HLT
```

## Construction and sources

- [Powerhouse, IMSAI 8080 kit, object 153559](https://collection.powerhouse.com.au/object/153559) gives the enclosure dimensions used here, 444 mm wide, 180 mm high and 498 mm deep. The [Smithsonian’s IMSAI](https://www.si.edu/object/imsai-8080-microcomputer%3Anmah_1422364) independently confirms the long axis runs front to back. Individual cabinets and covers vary. Buttons, paddle tips, screws and connected plugs can project beyond that envelope.
- [IMS Associates, 8080 Chassis, July 1976, exploded view](https://www.dvq.com/docs/s100/IMSAI_Schematics.pdf#page=2) shows the order of the front mask, acrylic, switch surround and eight button-head fasteners. The [CP-A Rev. 4 assembly instructions, step 31](https://www.parastream.com/downloads/support3rd/IMSAI%20CP-A%20Reference%20Manual.pdf#page=16) distinguish the 16 address switches, five spring-return controls and power switch.
- [Retro Computing, CP-A photographs](https://www.retrocmp.de/imsai/imsai_p03_cpa.htm), [the restoration of 005293](https://www.retrocmp.de/imsai/imsai_p01_restoration.htm) and [Parastream’s mask catalogue](https://www.parastream.com/imsai/parts/parts/front-panel/photo-masks.aspx) informed the blue wordmark, nibble groups, paddle profile and slight offset of the original control legends. The model draws the printing and geometry locally. It embeds no scan, photograph or ROM.
- [Ross Milbourne, Cambridge restoration, rear view](https://retrocmp.de/imsai/2020-01-19_IMSAI-8080.pdf#page=19) shows the wire fan guard, cable clamp and ten connector openings. The [cover photograph](https://retrocmp.de/imsai/2020-01-19_IMSAI-8080.pdf#page=96) shows the short and long rows of slots on the power-supply side. The left bank of vents, paint shade, screw spacing, pivot angles and guard profile are visual estimates.

The model uses the shared cabinet grid and five-inch scene units. Rear socket centres are at `(-0.23, 0.98, -3.79)` and `(-1.11, 0.98, -3.79)`, facing negative Z, measured from the front centre at table height. The fan is stationary. The enclosed card cage, power circuitry and mains lead are omitted. The serial number field is intentionally blank.
