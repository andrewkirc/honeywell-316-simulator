import type { Micro, MicroModel } from './micro'
import type { HistoryView, microIds } from './exhibits-registry'
import { color, mono, type Glass } from './tube'
import { createMachine as pet } from '../machines/pet-2001'
import { makeModel as petModel } from '../machines/pet-2001/model'
import { createMachine as apple } from '../machines/apple-ii'
import { makeModel as appleModel } from '../machines/apple-ii/model'
import { createMachine as osborne } from '../machines/osborne-1'
import { makeModel as osborneModel } from '../machines/osborne-1/model'
import { createMachine as c64 } from '../machines/c64'
import { makeModel as c64Model } from '../machines/c64/model'

export interface Device {
  view: HistoryView
  title: string
  caption: string
  detail?: string // replaces the general connector advice
}
export interface MicroDefinition {
  createMachine(): Micro
  makeModel(screen: HTMLCanvasElement): MicroModel
  glass: Glass // how the picture tube warms up and shuts down
  dialect: string
  equipment: Device[]
  blocks: number
  controller?: 'paddle' | 'joystick'
  cassette?: boolean
  case?: 'hood' | 'pack'
  escape?: boolean // the keyboard has an ESC key
}

const rear: Device = { view: 'cable', title: 'Cables and connectors', caption: 'Follow the connections at the back' }
const keyboard = (title: string): Device => ({ view: 'keyboard', title, caption: 'Press a key on the model or type your own' })
const crt = (title: string, caption: string): Device => ({ view: 'crt', title, caption })
const disk = (title: string, second = false): Device => ({ view: second ? 'media1' : 'transport', title, caption: '5¼-inch floppy disks' })

// Block counts are museum image limits. See the operator guide for the format.
export const micros: Record<typeof microIds[number], MicroDefinition> = {
  'pet-2001': {
    createMachine: pet, makeModel: petModel, glass: mono('#cdeaff'), dialect: 'MOS 6502', blocks: 256, cassette: true, case: 'hood',
    equipment: [
      crt('Built-in CRT', 'Monochrome · 40 columns × 25 lines'),
      keyboard('Chiclet keyboard'),
      { view: 'transport', title: 'Cassette recorder', caption: 'Load, record or rewind a data cassette' },
      { view: 'inside', title: 'Inside the PET', caption: 'Lift the hood to see the electronics' }, rear,
    ],
  },
  'apple-ii': {
    createMachine: apple, makeModel: appleModel, glass: color(.5), dialect: 'MOS 6502', blocks: 455, controller: 'paddle', escape: true,
    equipment: [
      crt('Color display', 'Text and graphics over composite video'),
      keyboard('Apple II keyboard'), disk('Disk II'),
      { view: 'controller', title: 'Game paddles', caption: 'Drag a dial to turn it, or use the sliders in Try it' }, rear,
    ],
  },
  'osborne-1': {
    createMachine: osborne, makeModel: osborneModel, glass: mono('#cdeaff', .6), dialect: 'Zilog Z80', blocks: 400, case: 'pack', escape: true,
    equipment: [
      crt('Five-inch CRT', '52 columns × 24 lines · scroll across a wider page'),
      keyboard('Detachable keyboard'), disk('Drive A'), disk('Drive B', true),
      { view: 'packed', title: 'Carrying case', caption: 'Close the computer for travel' },
      { view: 'cable', title: 'Power and handle', caption: 'Inlet, fuse and switch at the back',
        detail: 'The power inlet and switch sit beside the handle. The serial, modem, IEEE-488 and video connectors are on the front panel.' },
    ],
  },
  c64: {
    createMachine: c64, makeModel: c64Model, glass: color(0, 2), dialect: 'MOS 6510', blocks: 683, controller: 'joystick',
    equipment: [
      crt('Commodore 1702', 'Color monitor · character and sprite graphics'),
      keyboard('Commodore keyboard'), disk('Commodore 1541'),
      { view: 'controller', title: 'Joystick', caption: 'Move in four directions and press Fire' }, rear,
    ],
  },
}
export function microDefinition(id: string) {
  return Object.hasOwn(micros, id) ? micros[id as keyof typeof micros] : undefined
}
