// Commodore character codes, shared by the PET and C64 displays, keycaps,
// transcripts and BASIC listings. Screen codes 64-127 in order. Every sign is
// distinct, so a listing keeps the exact character after a round trip.
export const graphics =
  '─♠∣━⎻⎺⎼⎢⎥╮╰╯⎣╲╱⎡' +
  '⎤●⎽♥⎸╭╳○♣⎹♦┼░│π◥' +
  ' ▌▄▔▁▏▒▕▓◤┃├▗└┐▂' +
  '┌┴┬┤▎▍▐‾▀▃⎦▖▝┘▘▚'

/** Printable PETSCII to the code stored in screen memory. */
export function screenCode(byte: number) {
  if (byte === 255) return 94
  return byte < 96 ? byte & 63 : byte < 128 ? byte - 32 : byte < 192 ? byte - 64 : byte - 128
}
/** The sign for a printable byte from 160 to 255. */
export const sign = (byte: number) => graphics[screenCode(byte) - 64]

const bytes = new Map([...Array.from(graphics, (c, i) => [c, i < 32 ? i + 192 : i + 128] as const)
  .filter(([c]) => c !== ' '), ['£', 92] as const])

/** Listings and typed lines hold signs. Programs and displays handle bytes. */
export function petscii(text: string) {
  return text.replace(/[a-z]|[^\0-\x7f]/g, c => {
    const byte = bytes.get(c)
    return byte === undefined ? c <= 'z' ? c.toUpperCase() : c : String.fromCharCode(byte)
  })
}
export const untypeable = new RegExp('[^ -~£' + graphics + ']', 'g')
