// One table for the keyboard. It supplies the codes a key sends with each
// modifier, its contact on the switch matrix and the graphics on its front.

// PA selects a column, PB reads active-low rows. Non-printing keys use
// their GETIN codes. A host keystroke is a pulse, not a held key.
export const columns = [
  [20,13,29,136,133,134,135,17],
  ...['3WA4ZSE_', '5RD6CFTX', '7YGU8HBV', '9IJ0MKON', '+PL-.:@,', '\\*;__=/^', '1__2 _Q_']
    .map(row => [...row].map(c => c === '_' ? -1 : c.charCodeAt(0))),
]
columns[6][3] = 19
columns[7][1] = 95
columns[7][7] = 3
export const hostKey: Record<number, number> = { 8: 20, 12: 19, 28: 157, 29: 29, 30: 145, 31: 17 }
export const inks = [144,5,28,159,156,30,31,158,129,149,150,151,152,153,154,155]

const shift: Record<number, number> = {
  8: 148, 12: 147, 29: 28, 31: 30, 42: 192, 43: 219, 44: 60, 45: 221, 46: 62, 47: 63, 58: 91, 59: 93,
  64: 186, 92: 169, 94: 222,
}
for (let n = 49; n <= 57; n++) shift[n] = n - 16
for (let n = 65; n <= 90; n++) shift[n] = n + 128
for (let n = 133; n <= 136; n++) shift[n] = n + 4

// PETSCII order of the Commodore-key graphics, beginning at $A1. A
// backslash stands for the £ key. Spaces are codes that only Shift sends.
const logo: Record<number, number> = { 42: 223, 45: 220, 94: 222 }
Array.from('KIT@G+M\\ NQDZSPAERWHJLYUO FCXVB').forEach((c, i) => { if (c !== ' ') logo[c.charCodeAt(0)] = 161 + i })
for (let n = 0; n < 8; n++) logo[49 + n] = inks[8 + n]

export const shifted = (byte: number) => shift[byte] ?? byte
export const logoKey = (byte: number) => logo[byte] ?? byte

/** Front legends, Commodore on the left and Shift on the right. */
export function fronts(byte: number) {
  const pair = [logoKey(byte), shifted(byte)]
  return pair.every(code => code >= 160) ? pair : undefined
}

// Invert the table for programs that scan the switches directly.
const contacts = new Map<number, { key: number, modifier?: 'shift' | 'commodore' }>()
const cells = columns.flat().filter(n => n >= 0)
for (const key of cells) contacts.set(key, { key })
for (const [modifier, table] of [['shift', shifted], ['commodore', logoKey]] as const) for (const key of cells) {
  const code = table(Number(Object.keys(hostKey).find(n => hostKey[Number(n)] === key) ?? key))
  const sent = hostKey[code] ?? code
  if (!contacts.has(sent)) contacts.set(sent, { key, modifier })
}
export const contact = (code: number) => contacts.get(code)
