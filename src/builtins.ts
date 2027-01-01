import { createMachine as pdp8 } from '../machines/pdp8e'
import { createMachine as altair } from '../machines/altair-8800'
import { makeModel as pdpPanel } from '../machines/pdp8e/model'
import { makeModel as altairPanel } from '../machines/altair-8800/model'
import { makeDECtape } from '../machines/pdp8e/drive-model'
import { makeReader } from '../machines/pdp8e/reader-model'
import { makeFloppy } from '../machines/altair-8800/drive-model'
import { makeReader as makeSerialReader } from '../machines/altair-8800/reader-model'
import type { Definition } from './workbench'
import type { builtIns } from './exhibits-registry'

// Registration is explicit. No code supplied through a manifest runs in the host.
const definitions: Record<Exclude<typeof builtIns[number], 'h316'>, Definition> = {
  pdp8e: {
    reader: {
      make: makeReader, name: 'PC04', x: -5.6, y: -5.6, z: -.3,
      focus: { yaw: -.11, pitch: .19, x: 0, y: 3.85, z: .24, width: 4.5, height: 2.74 },
    },
    driveInstallation: {
      name: 'TU56H', make: makeDECtape, x: -5.6, y: -5.6, z: -.3, width: 4.3, depth: 4.6,
      focus: { x: 0, y: 5.92, z: .16, yaw: -.145, pitch: .15, width: 4.85, height: 2.94 },
      cable: [[-5.25, -3.97, -4.84], [-5.16, -4.05, -5.39], [-4.46, -5.53, -5.73],
        [-2.1, -5.52, -6.3], [-1.2, -4, -6], [-.96, .33, -5.72], [-.94, .53, -4.7]],
    },
    createMachine: pdp8, makeModel: pdpPanel, panelY: 1.98, widthInches: 19, depthInches: 24,
    dialect: 'PDP-8 · Octal', switchName: bit => String(11 - bit), reset: 'Clear',
    syntax: 'Addresses and 12-bit words use four octal digits. Switch 0 is the most significant bit. Start with *0200, use a comma after a label and end with $ and the entry address. Use / for comments. Try CLA IAC followed by HLT.',
    devices: 'The keyboard uses device 03 and the printer uses 04. The PC8-E connects the PC04 reader and punch at 01 and 02. The upper switches record device output and punch blank leader. The lower switches enable CPU reads and feed one row by hand. Load RIM or checksummed field-zero BIN tapes. Punch editor creates RIM.',
  },
  'altair-8800': {
    terminalOutlet: [-1.338, 1.918, -3.595],
    reader: {
      make: makeSerialReader, name: 'Roytron 1560-AS', x: -3.84, y: 0, z: -.08, extension: 3.05,
      focus: { x: 0, y: 1.02, z: -.48, yaw: -.18, pitch: .36, width: 4.15, height: 3.38 },
      cable: [[-2.99, .55, -2.54], [-2.99, .42, -2.97], [-3.29, .07, -3.7],
        [-2.7, .07, -4.66], [-1.94, .47, -4.77], [-1.338, 1.704, -4.08], [-1.338, 1.704, -3.595]],
    },
    driveInstallation: {
      name: '88-DCDD', make: makeFloppy, x: 0, y: 0, z: 0, width: 3.4, depth: 3.5, stack: 1.1,
      focus: { x: .06, y: .48, z: -.6, yaw: -.18, pitch: .26, width: 4.9, height: 3.1 },
      cable: [[-1.35, .56, -3.51], [-1.35, .56, -4.12], [-.65, .38, -4.42],
        [-.29, .55, -4.6], [-.89, 1.49, -4.19], [-.89, 1.49, -3.58]],
    },
    createMachine: altair, makeModel: altairPanel, panelY: 1.30, widthInches: 17, depthInches: 18,
    dialect: 'Intel 8080 · Hex', switchName: bit => 'A' + bit, reset: 'Reset',
    syntax: 'The panel uses hexadecimal. RAM spans 0000 to 0FFF. In source use H for hexadecimal, for example MVI A,41H then OUT 11H and HLT on separate lines. Plain numbers are decimal. Start comments with a semicolon. The AUX switches open museum tools.',
    devices: 'Terminal status and data use ports 10H and 11H. The Roytron 1560-AS reader and punch use 12H and 13H in this later expansion. Select Tape to feed rows, enable CPU reads or record device output. Programs can read the upper switches at FFH. The museum loader and punch use Intel HEX object tapes.',
  },
}

export function definition(id: string) {
  return Object.hasOwn(definitions, id) ? definitions[id as keyof typeof definitions] : undefined
}
