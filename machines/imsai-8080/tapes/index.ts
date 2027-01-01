import type { Computer } from '../../../src/computer'
import { assemble } from '../../altair-8800/assembler'
import { encodeTape } from '../../altair-8800/tapes'
import { programs } from '../programs'

export function tapes(): Computer['tapes'] {
  const reels = programs.filter(p => p.id === 'hello' || p.id === 'game').map(p => ({
    name: p.name,
    description: 'Intel HEX · ' + p.description,
    bytes: encodeTape(assemble(p.source)),
  }))
  reels.push({
    name: 'Night log',
    description: 'Text · Run Readback to send this observation log to the terminal.',
    bytes: new TextEncoder().encode('NIGHT LOG   /   STATION 04\r\n22:05  DOME OPEN\r\n23:41  SATURN IN VIEW\r\n00:18  END OF WATCH\r\n\x04'),
  })
  return reels
}
