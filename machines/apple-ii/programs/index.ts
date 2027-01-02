import type { Program } from '../../../src/computer'
import { catchGame, shuffle } from './games'
import { light } from './light'
import { card, ledger, lens, loom, paint } from './workshop'

export const programs: Program[] = [
  {
    id: 'hello', name: 'Last light', medium: 'floppy', keys: 'AHD',
    description: 'Steer a striped balloon across a mountain sunset in color.',
    brief: 'Run to launch the balloon. Change the wind with A or D, or hover with H.',
    instructions: 'Press Run to launch the balloon over the lake. A or the left arrow blows west, D or the right arrow blows east and H holds it in place. It turns back when it reaches the edge. To speed up the flight, reduce LDY #19 in the editor. Each byte of the landscape holds two colored blocks.',
    source: light,
  },
  {
    id: 'game', name: 'Orchard catch', category: 'Games', medium: 'floppy', keys: 'AGD',
    description: 'Move a basket under five apples with the paddle or keyboard.',
    brief: 'Line up the basket with the apple using the paddle or A and D. Press the paddle button or G to drop it.',
    instructions: 'Turn the paddle to move the basket. A and D move it one column at a time. Press the button, G or Space to drop the apple. Catch five to fill your basket. A missed apple returns to the tree. The processor measures the dial by counting how long the paddle timer stays high.',
    source: catchGame,
  },
  {
    id: 'train', name: 'Paint train', medium: 'magazine', category: 'Games', keys: 'ASD',
    description: 'Rearrange four painted cars to match the color samples above them.',
    brief: 'A swaps the left pair, S swaps the middle pair and D swaps the right pair. Match the top row.',
    instructions: 'Use A, S and D to swap pairs of cars below the color samples. Each key exchanges two cars. Can you match the top row in three moves? Try changing the four entries in PLAY to a different ordering of the same colors.',
    source: shuffle,
  },
  {
    id: 'ledger', name: 'Market math', medium: 'floppy', keys: 'ASD',
    description: 'Change a quantity and recalculate the sales at a fruit stand.',
    brief: 'Choose a row with A, S or D. Enter a quantity from 0 to 9 and see the total change.',
    instructions: 'Choose apples with A, pears with S or honey with D. Enter a single digit for the quantity. Try to sell exactly $50 of produce. The SED instruction makes the 6502 add in decimal, keeping two decimal digits in one byte.',
    source: ledger,
  },
  {
    id: 'paint', name: 'Tile studio', medium: 'magazine', keys: 'IJKMCX',
    description: 'Share a drawing with a friend. Each paddle controls one direction.',
    brief: 'Turn paddle 1 to draw across and paddle 2 to draw vertically. Fire 1 changes ink, Fire 2 erases. Or use I, J, K, M, C and X.',
    instructions: 'Take one paddle each and try drawing a staircase together. Paddle 1 moves across and its button changes ink. Paddle 2 moves vertically and its button erases, including while you move. Use I for up, J for left, K for right and M for down. C changes color and X clears the canvas.',
    source: paint,
  },
  {
    id: 'phase', name: 'Phase room', medium: 'listing', keys: 'PW',
    description: 'Experiment with the four colors of early Apple II high-resolution video.',
    brief: 'Press P to shift between violet and green. W switches between color and black-and-white bands.',
    instructions: 'The black-and-white dots in memory make colored bands on the CRT. Press P to change which dots light up. Press W to switch to solid groups of dots, then W again to return to color. Try replacing the first $55 in COLORS with $7F to paint a white stripe.',
    source: loom,
  },
  {
    id: 'echo', name: 'Letterpress', medium: 'listing',
    description: 'Type a banner and see the same characters in inverse video.',
    brief: 'Type a message up to 32 characters. Backspace erases and Return sets the type.',
    instructions: 'Use the model keyboard or type a message. The second line shows inverse characters created by clearing the top two bits of each key code. Use Left Arrow or Backspace to erase and Return to finish.',
    source: card,
  },
  {
    id: 'sector', name: 'Sector lens', medium: 'floppy', keys: 'NFPR',
    description: 'Read a Disk II sector into memory and inspect all 256 bytes.',
    brief: 'Run with the museum disk inserted. Find MC01 on the first line, then press N to read the next sector.',
    instructions: 'Run with a program disk in Disk II. Look for the MC01 museum file signature at the start of the disk. Read the hex values at left or the printable text at right. F flips between halves of a sector, N or P steps forward or back, and R returns to zero. The museum transfer service copies 256 bytes into $1000–$10FF without Apple DOS.',
    source: lens,
  },
]
