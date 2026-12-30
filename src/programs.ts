export type ProgramId = 'chase' | 'fibonacci' | 'game' | 'kitchen'

export type Menu = {
  id: number
  code: number
  starter: string
  main: string
  side: string
  dessert: string
  recipe: string
}

// The accompanying recipe book uses one-based course numbers. A single
// 16-bit word fits all four references, read from the leftmost lamp.
const starters = [
  '',
  'Chilled melon',
  'Consommé',
  'Cucumber salad',
  'Endive salad',
  'Grapefruit cup',
  'Tomato soup',
]
const sides = [
  '',
  'Buttered corn',
  'Buttered noodles',
  'Crusty bread',
  'Green beans',
  'Parsley potatoes',
  'Rice pilaf',
  'Toast points',
  'Waldorf salad',
]
const desserts = [
  '',
  'Baked apples',
  'Cherry parfait',
  'Chocolate mousse',
  'Lemon sherbet',
  'Peach Melba',
  'Pineapple cake',
  'Vanilla custard',
]

function menu(code: number, main: string, recipe: string): Menu {
  return {
    code,
    starter: starters[code >>> 12],
    id: (code >>> 8) & 15,
    main,
    side: sides[(code >>> 4) & 15],
    dessert: desserts[code & 15],
    recipe,
  }
}

// Original recipe cards for four. The program keeps the numerical index
// in core. The names and preparation notes belong to the paper companion.
export const menus: Menu[] = [
  menu(
    0x1154,
    'Orange-glazed ham',
    'Brown four 4 oz slices of fully cooked ham in a skillet. Add ½ cup orange juice, 2 tbsp marmalade and 1 tsp mustard. Simmer for 6–8 minutes, turning the slices until the glaze is glossy.',
  ),
  menu(
    0x3225,
    'Mushroom stroganoff',
    'Brown 1½ lb sliced mushrooms and 1 chopped onion in 3 tbsp butter. Stir in 1 tbsp flour and 1 tsp paprika. Add 1 cup vegetable broth and simmer for 5 minutes. Fold in ½ cup sour cream off the heat.',
  ),
  menu(
    0x5346,
    'Tuna noodle bake',
    'Mix 4 cups cooked egg noodles, two drained 5 oz cans of tuna, one 10½ oz can of condensed mushroom soup and ½ cup milk. Spoon into a buttered dish, top with ½ cup crushed crackers and bake at 375°F for 25 minutes, until bubbling.',
  ),
  menu(
    0x6481,
    'Welsh rarebit',
    'Cook 2 tbsp each of butter and flour for 1 minute. Whisk in 1 cup milk and 1 tsp mustard. Stir until thick. Off the heat, melt in 1½ cups grated cheddar. Spread over 4 thick slices of toast and broil until golden.',
  ),
  menu(
    0x4537,
    'Ratatouille',
    'Dice 1 small eggplant, 2 zucchini, 1 bell pepper and 1 onion. Sauté in 3 tbsp olive oil for 10 minutes. Add 2 minced garlic cloves, one 14 oz can of tomatoes and 1 tsp thyme. Cover and simmer for 25 minutes. Season to taste.',
  ),
  menu(
    0x2662,
    'Creamed salmon',
    'Cook 2 tbsp each of butter and flour for 1 minute. Whisk in 1½ cups milk and stir until thick. Fold in 14 oz drained canned salmon and 1 cup cooked peas. Heat through and finish with 1 tbsp lemon juice and a little dill.',
  ),
  menu(
    0x3713,
    'Stuffed peppers',
    'Halve 4 bell peppers and remove the seeds. Fill with 2 cups cooked rice, 1 cup cooked beans, 1 cup tomato sauce and 1 tsp oregano. Cover and bake at 375°F for 30 minutes. Uncover, add ½ cup grated cheddar and bake 10 minutes more.',
  ),
  menu(
    0x5874,
    'Chicken à la king',
    'Soften 1 diced green pepper and 1 cup sliced mushrooms in 2 tbsp butter. Add 2 tbsp flour and cook for 1 minute. Stir in 1½ cups milk and simmer until thick. Add 2 cups diced cooked chicken and ¼ cup chopped pimientos. Heat through.',
  ),
]

export function menuForCode(code: number): Menu | undefined {
  return menus.find((meal) => meal.code === code)
}

const chase = `; Sense switch 1 reverses the direction.
        ORG 100
START:  LDA LIGHTS
LOOP:   SS1
        JMP LEFT
        NOP          ; Equal speed in either direction
        ARR 1
        JMP LOOP
LEFT:   ALR 1
        JMP LOOP
LIGHTS: OCT 161420
        END START`

const fibonacci = `; Display one term in A on each start.
        ORG 100
NEXT:   LDA TERM
        HLT
        LDA TERM
        ADD PRIOR
        SMI          ; Restart on signed overflow
        JMP KEEP
        CRA
        STA PRIOR
        AOA
        STA TERM
        JMP NEXT
KEEP:   IMA TERM     ; Store sum and fetch old term
        STA PRIOR
        JMP NEXT
PRIOR:  DEC 0
TERM:   DEC 1
        END NEXT`

const game = `; Deposit a guess in INPUT before each start.
; Result in A: 1 higher, 2 lower, 3 correct, 0 invalid.
        ORG 100
START:  LDA INPUT
        ANA MASK     ; Only six low bits may be set
        SZE
        JMP BAD
        LDA INPUT
        SNZ
        JMP SHOW     ; Zero is already the error code
        CAS TARGET   ; Skip 0, 1 or 2 words
        JMP LOWER
        JMP WIN
        LDA ONE
SHOW:   HLT
        JMP START
LOWER:  LDA TWO
        JMP SHOW
WIN:    LDA THREE
        JMP SHOW
BAD:    CRA
        JMP SHOW
MASK:   OCT 177700
ONE:    DEC 1
TWO:    DEC 2
THREE:  DEC 3
INPUT:  DEC 32
TARGET: DEC 42
        END START`

const kitchen = `; Menu cross-reference for the pedestal 316.
; Each four-lamp group is a recipe book reference.
; Left to right: starter, main, side, dessert.
        ORG 100
START:  LDA INPUT
        SMI
        JMP CHECK
BAD:    CRA
SHOW:   HLT
        JMP START
CHECK:  CAS MAX
        JMP BAD
        NOP
        LDX INPUT
        LDA BOOK,X
        JMP SHOW
INPUT:  DEC 1
MAX:    DEC ${menus.length}
BOOK:   OCT 0        ; No menu numbered zero
${menus.map((meal) => `        OCT ${meal.code.toString(8).padStart(6, '0')}   ; ${meal.id}. ${meal.main}`).join('\n')}
        END START`

export const programs: Record<ProgramId, { title: string; description: string; source: string }> = {
  chase: {
    title: 'Light chaser',
    description: 'Watch a pattern travel across the 16 lamps. Flip sense switch 1 to reverse it.',
    source: chase,
  },
  fibonacci: {
    title: 'Fibonacci sequence',
    description: 'Run once per term to see 1, 1, 2, 3, 5 and beyond. The sequence restarts after 28,657.',
    source: fibonacci,
  },
  game: {
    title: 'Guess the number',
    description: 'Find the secret number from 1 to 63. Each guess earns a higher or lower hint.',
    source: game,
  },
  kitchen: {
    title: 'Kitchen Computer',
    description: 'Choose an entrée and run the menu index to pair it with a starter, side and dessert.',
    source: kitchen,
  },
}
