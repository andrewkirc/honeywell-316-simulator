import type { Micro } from '../micro'
import type { BasicDisplay } from './io'

// The interpreter touches the same display RAM and I/O registers as the
// assembly simulator. Constructing a display must leave a running exhibit alone.
export function makeDisplay(id: string, machine: Micro): BasicDisplay {
  if (!machine.basicDisplay) throw Error('BASIC display unavailable for ' + id)
  return machine.basicDisplay()
}
