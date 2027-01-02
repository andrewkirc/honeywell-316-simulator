import { library, teletypePrograms, type BuiltIn } from './index'
import type { LibraryEntry, Medium } from '../../../src/catalog'

export type Entry = LibraryEntry<BuiltIn>

const media: Partial<Record<BuiltIn, Medium>> = {
  lunar: 'reel',
  sonar: 'reel',
  lab: 'paper',
  game: 'magazine',
  primes: 'listing',
  fibonacci: 'listing',
  kitchen: 'magazine',
}

const guide = {
  chase: {
    goal: 'Follow a rotating pattern across the sixteen lamps.',
    instructions:
      'Press Run. Toggle sense switch 1 to reverse the rotation. Pause, then use Step in Workbench → Debugger to follow the shifts in register A.',
  },
  fibonacci: {
    goal: 'Build a sequence one addition at a time.',
    instructions:
      'Press Run for each term. Watch register A or read the printed numbers. The program starts over before a signed overflow.',
  },
  game: {
    goal: 'Find the hidden number from 1 to 63 in six guesses or fewer.',
    instructions:
      'Enter a decimal guess, or set register A with the switches. Press Guess. Use the higher or lower hint to cut the remaining range in half.',
  },
  kitchen: {
    goal: 'Plan four courses with a single 16-bit word.',
    instructions:
      'Choose an entrée, press Run, then open View menu & recipe. Each group of four lamps identifies one course in the cookbook.',
  },
  tty: {
    goal: 'Print a greeting from core memory.',
    instructions:
      'Set the ASR-33 to Line and press Run. In Editor, change the message in the TEXT instruction, then assemble and run your own greeting.',
  },
  echo: {
    goal: 'Send a line through device 04 and back to paper.',
    instructions:
      'Set the ASR-33 to Line and press Run. Use the teletype keys or your keyboard, then press Return to finish the line.',
  },
  ...teletypePrograms,
}

const order: BuiltIn[] = [
  'lunar',
  'sonar',
  'lab',
  'game',
  'primes',
  'chase',
  'fibonacci',
  'tty',
  'echo',
  'kitchen',
]
export const catalog: Entry[] = order.map((id) => ({
  id,
  medium: media[id] ?? 'paper',
  art: id === 'tty' ? 'hello' : id,
  title: library[id].title,
  source: library[id].source,
  goal: guide[id].goal,
  instructions: guide[id].instructions,
  category: ['lunar', 'sonar', 'lab', 'game'].includes(id) ? 'Games' : 'Demos',
  author: 'Honeywell 316 Simulator project',
}))
