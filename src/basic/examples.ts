import type { Program } from '../computer'
import { appleBasic } from '../../machines/apple-ii/programs/basic'
import { c64Basic } from '../../machines/c64/programs/basic'
import { osborneBasic } from '../../machines/osborne-1/programs/basic'
import { petBasic } from '../../machines/pet-2001/programs/basic'

export function basicExamples(id: string): Program[] {
  switch (id) {
    case 'apple-ii': return appleBasic
    case 'c64': return c64Basic
    case 'osborne-1': return osborneBasic
    case 'pet-2001': return petBasic
    default: return []
  }
}
