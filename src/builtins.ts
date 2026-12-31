import { createMachine as pdp8 } from '../machines/pdp8e'
import { createMachine as altair } from '../machines/altair-8800'
import { makeModel as pdpPanel } from '../machines/pdp8e/model'
import { makeModel as altairPanel } from '../machines/altair-8800/model'
import type { Definition } from './workbench'
import type { builtIns } from './exhibits-registry'

// Registration is explicit. No code supplied through a manifest runs in the host.
const definitions: Record<Exclude<typeof builtIns[number], 'h316'>, Definition> = {
  pdp8e: {
    createMachine: pdp8, makeModel: pdpPanel, panelY: 1.98, widthInches: 19, depthInches: 24,
    dialect: 'PDP-8 · Octal', switchName: bit => String(11 - bit), reset: 'Clear',
    syntax: 'Addresses and 12-bit words use four octal digits. Switch 0 is the most significant bit. Start with *0200, use a comma after a label and end with $ and the entry address. Use / for comments. Try CLA IAC followed by HLT.',
    devices: 'The keyboard uses device 03 and the printer uses 04. The separate PC8-E reader and punch use 01 and 02. Load RIM or checksummed field-zero BIN tapes. Punch editor creates RIM.',
  },
  'altair-8800': {
    createMachine: altair, makeModel: altairPanel, panelY: 1.30, widthInches: 17, depthInches: 18,
    dialect: 'Intel 8080 · Hex', switchName: bit => 'A' + bit, reset: 'Reset',
    syntax: 'The panel uses hexadecimal. RAM spans 0000 to 0FFF. In source use H for hexadecimal, for example MVI A,41H then OUT 11H and HLT on separate lines. Plain numbers are decimal. Start comments with a semicolon. The AUX switches open museum tools.',
    devices: 'Terminal status and data use ports 10H and 11H. The tape uses 12H and 13H. Programs can read the upper switches at FFH. The museum loader and punch use Intel HEX object tapes.',
  },
}

export function definition(id: string) {
  return Object.hasOwn(definitions, id) ? definitions[id as keyof typeof definitions] : undefined
}
