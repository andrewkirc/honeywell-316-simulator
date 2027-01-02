// Program execution is independent of the CRT implementation and browser UI.
export interface BasicIO {
  print(text: string): void // LF advances to column 0 of the next row
  peek(address: number): number
  poke(address: number, value: number): void
  getKey(): string // next character or empty string
  // Display operations and hardware-dependent functions. Reject unsupported commands with an Error.
  device(name: string, args: number[]): number
  column(): number // zero based
}

export interface BasicDisplay extends BasicIO {
  reset(): void // reset machine and screen ready to print a prompt
  cursor(visible: boolean): void
  key(byte: number): void // buffer for GET or INKEY$
  // Commodore only. Resolve a host key to PETSCII, or 0 for a modifier, and
  // list the control codes that change the color or style of later characters.
  petscii?: { translate(byte: number): number, pens: readonly number[] }
}
