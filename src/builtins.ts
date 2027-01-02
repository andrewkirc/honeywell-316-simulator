import { createMachine as imsai } from '../machines/imsai-8080'
import { makeModel as imsaiPanel } from '../machines/imsai-8080/model'
import * as ims from '../machines/imsai-8080/harness'
import { createMachine as pdp8 } from '../machines/pdp8e'
import { createMachine as altair } from '../machines/altair-8800'
import { makeModel as pdpPanel } from '../machines/pdp8e/model'
import { makeModel as altairPanel } from '../machines/altair-8800/model'
import { makeDECtape } from '../machines/pdp8e/drive-model'
import { makeReader } from '../machines/pdp8e/reader-model'
import { makeFloppy } from '../machines/altair-8800/drive-model'
import { makeReader as makeSerialReader } from '../machines/altair-8800/reader-model'
import * as dec from '../machines/pdp8e/harness'
import * as mits from '../machines/altair-8800/harness'
import { createMachine as eleven } from '../machines/pdp-11'
import rootImage from '../machines/pdp-11/disks/v6root.gz?inline'
import { makeModel as elevenPanel } from '../machines/pdp-11/model'
import * as dec11 from '../machines/pdp-11/harness'
import { unixGuide } from '../machines/pdp-11/guide'
import type { Definition } from './workbench'
import { microDefinition } from './micros'
import type { panelIds } from './exhibits-registry'

// Registration is explicit. No code supplied through a manifest runs in the host.
const definitions: Record<Exclude<typeof panelIds[number], 'h316'>, Definition> = {
  'pdp-11': {
    createMachine: () => eleven(rootImage), makeModel: elevenPanel, widthInches: 19, depthInches: 24, panelY: 5.22,
    monitor: { primary: true, lowerCase: true, lead: dec11.monitorLead },
    driveInstallation: dec11.driveInstallation, wiring: dec11.wiring, terminalOutlet: dec11.terminalOutlet,
    dialect: 'PDP-11 · Octal', switchName: bit => String(bit), reset: 'Initialize',
    consoleGuide: unixGuide, rate: 500000,
    syntax: 'Use octal byte addresses. Each word occupies two bytes. Try MOV #12345,R0 then HALT on the next line. Use # for an immediate value and @# for an absolute address. A trailing dot means decimal. Memory follows the current virtual map. The panel addresses physical core.',
    devices: 'Try it starts with the RK05 bootstrap. Run it, then type rkunix at @ and root at login. Press Return after each. The CRT accepts lowercase. UNIX uses # to erase a character and @ to erase the line. Backspace sends # while UNIX runs. Delete interrupts a command and Ctrl-D ends input. Log in from the ASR-33 to use it, because it types capitals only. Run sync before saving a disk image. Restart resets memory and keeps the disk. Use Drive to restore a fresh pack.',
  },
  'imsai-8080': {
    monitor: { primary: true, lowerCase: true, lead: ims.monitorLead }, tapeChannel: true,
    terminalOutlet: ims.terminalOutlet,
    wiring: {
      guide: 'The two DB-25 plugs lead to the ADM-3A and the ASR-33. The cable layout is a reconstruction.',
      makeHarness: ims.makeHarness, makeSample: ims.makeSample, skirt: true,
      views: [
        { label: 'IMSAI · rear', focus: { x: -.72, y: .88, z: -3.92, yaw: 3.65, pitch: .31, width: 2.48, height: 1.74 } },
        { label: 'DB-25 plug', sample: 'Serial plug · 25 contacts', focus: { x: 0, y: 0, z: -.12, yaw: -.46, pitch: .18, width: .72, height: .55 } },
        { label: 'ADM-3A', focus: { x: -3.72, y: .68, z: -3.79, yaw: 3.67, pitch: .23, width: 1.7, height: 1.23 } },
        { label: 'ASR-33 clamp', focus: { x: 6.997, y: -.32, z: -3.35, yaw: 2.52, pitch: .24, width: 1.18, height: .86 } },
        { label: 'Complete setup', focus: { x: 1, y: -1.72, z: -2.68, yaw: 3.36, pitch: .34, width: 16.25, height: 11.2 } },
      ],
    },
    createMachine: imsai, makeModel: imsaiPanel, panelY: 1.28, widthInches: 444 / 25.4, depthInches: 498 / 25.4,
    dialect: 'Intel 8080 · Hex', switchName: bit => 'A' + bit, reset: 'Reset',
    syntax: 'RAM runs from 0000H to 0FFFH. Add H for hexadecimal, or enter decimal numbers. Try MVI A,41H then OUT 02H and HLT on separate lines. IN 0FFH reads the left eight paddles. OUT 0FFH lights a programmed output lamp for each zero bit.',
    devices: 'The SIO 2 console uses 02H for data and 03H for status and control. Bit 0 means output ready, bit 1 means input ready. The second channel at 04H and 05H handles ASR-33 tape. Choose Paper tape to load Intel HEX or record device bytes. On the ADM-3A, send 26 to clear the screen or ESC, =, row + 32, column + 32 to move the cursor. Count from zero.',
  },
  pdp8e: {
    monitor: { lead: dec.monitorLead },
    wiring: {
      guide: 'The eight-position Mate-N-Lok connection sits inside the super cover. The cable leaves through a clamp.',
      makeHarness: dec.makeHarness, makeSample: dec.makeSample,
      views: [
        { label: 'PDP-8/E · rear', focus: { x: -.52, y: .99, z: -4.99, yaw: Math.PI + .52, pitch: .10, width: 2.8, height: 2.27 } },
        { label: 'Mate-N-Lok', sample: 'Six contacts inside the PDP-8/E cover', focus: { x: .024, y: 0, z: -.09, yaw: -.57, pitch: .21, width: .56, height: .344 } },
        { label: 'ASR-33 stand', focus: { x: 7.299, y: -5.091, z: -3.177, yaw: Math.PI - .65, pitch: .22, width: 1.32, height: .92 } },
        { label: 'Rack cables', focus: { x: -5.5, y: -5.25, z: -4.925, yaw: Math.PI + .68, pitch: .36, width: 1.88, height: 1.25 } },
        { label: 'Complete setup', focus: { x: .2, y: -2.04, z: -3.55, yaw: 3.32, pitch: .35, width: 18.2, height: 10.4 } },
      ],
    },
    reader: {
      make: makeReader, name: 'PC04', x: -5.6, y: -5.6, z: -.3,
      focus: { yaw: -.11, pitch: .19, x: 0, y: 3.85, z: .24, width: 4.5, height: 2.74 },
    },
    driveInstallation: {
      name: 'TU56H', make: makeDECtape, x: -5.6, y: -5.6, z: -.3, width: 4.3, depth: 4.6,
      focus: { x: 0, y: 5.92, z: .16, yaw: -.145, pitch: .15, width: 4.85, height: 2.94 },
      cable: [[-5.55, -5.35, -4.865], [-.329, 1.118, -4.682]],
    },
    createMachine: pdp8, makeModel: pdpPanel, panelY: 1.98, widthInches: 19, depthInches: 24,
    dialect: 'PDP-8 · Octal', switchName: bit => String(11 - bit), reset: 'Clear',
    syntax: 'Addresses and 12-bit words use four octal digits. Switch 0 is the most significant bit. Start with *0200, use a comma after a label and end with $ and the entry address. Use / for comments. Try CLA IAC followed by HLT.',
    devices: 'The keyboard uses device 03 and the printer uses 04. The PC8-E connects the PC04 reader and punch at 01 and 02. The upper switches record device output and punch blank leader. The lower switches enable CPU reads and feed one row by hand. Load RIM or checksummed field-zero BIN tapes. Punch editor creates RIM.',
  },
  'altair-8800': {
    monitor: { lead: mits.monitorLead },
    terminalOutlet: [-1.338, 1.918, -3.557],
    wiring: {
      guide: 'The ASR-33 uses a DB-25 plug with pin 1 clipped for keying. The 88-DCDD uses a separate 37-position cable.',
      makeHarness: mits.makeHarness, makeSample: mits.makeSample, skirt: true,
      views: [
        { label: 'Altair · rear', focus: { x: -1.22, y: 1.33, z: -3.8, yaw: 3.92, pitch: .24, width: 2.5, height: 2.1 } },
        { label: 'DB-25 plug', sample: 'Pin 1 is clipped to key the teletype plug', focus: { x: 0, y: 0, z: -.12, yaw: -.46, pitch: .18, width: .7, height: .53 } },
        { label: 'ASR-33 clamp', focus: { x: 6.997, y: -.32, z: -3.35, yaw: 2.52, pitch: .24, width: 1.18, height: .86 } },
        { label: '88-DCDD', focus: { x: -1.34, y: .64, z: -3.72, yaw: 3.89, pitch: .24, width: 1.36, height: .95 } },
        { label: 'Roytron reader', focus: { x: -2.99, y: .55, z: -2.6, yaw: 2.67, pitch: .26, width: 1.36, height: 1.03 } },
        { label: 'Complete setup', focus: { x: 1, y: -1.92, z: -2.68, yaw: 3.36, pitch: .34, width: 16.25, height: 10.8 } },
      ],
    },
    reader: {
      make: makeSerialReader, name: 'Roytron 1560-AS', x: -3.84, y: 0, z: -.08, extension: 3.05,
      focus: { x: 0, y: 1.02, z: -.48, yaw: -.18, pitch: .36, width: 4.15, height: 3.38 },
      cable: [[-2.99, .55, -2.506], [-1.338, 1.704, -3.557]],
    },
    driveInstallation: {
      name: '88-DCDD', make: makeFloppy, x: 0, y: 0, z: 0, width: 3.4, depth: 3.5, stack: 1.1,
      focus: { x: .06, y: .48, z: -.6, yaw: -.18, pitch: .26, width: 4.9, height: 3.1 },
      cable: [[-1.35, .56, -3.498], [-1.117, 1.491, -3.593]],
    },
    createMachine: altair, makeModel: altairPanel, panelY: 1.30, widthInches: 17, depthInches: 18,
    dialect: 'Intel 8080 · Hex', switchName: bit => 'A' + bit, reset: 'Reset',
    syntax: 'The panel uses hexadecimal. RAM spans 0000 to 0FFF. In source use H for hexadecimal, for example MVI A,41H then OUT 11H and HLT on separate lines. Plain numbers are decimal. Start comments with a semicolon. The AUX switches open museum tools.',
    devices: 'Terminal status and data use ports 10H and 11H. The Roytron 1560-AS reader and punch use 12H and 13H in this later expansion. Open Peripherals → Paper tape to feed rows, enable CPU reads or record device output. Programs can read the upper switches at FFH. The museum loader and punch use Intel HEX object tapes.',
  },
}

export function definition(id: string) {
  return microDefinition(id) ?? panelDefinition(id)
}
export function panelDefinition(id: string) {
  return Object.hasOwn(definitions, id) ? definitions[id as keyof typeof definitions] : undefined
}
