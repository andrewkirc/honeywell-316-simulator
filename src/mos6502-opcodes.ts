// Documented NMOS encodings, shared by execution, assembly and the debugger.
export const size = {
  imp: 1, acc: 1, imm: 2, rel: 2, zp: 2, zpx: 2, zpy: 2,
  abs: 3, absx: 3, absy: 3, ind: 3, indx: 2, indy: 2,
} as const
export type Mode = keyof typeof size
type Forms = Partial<Record<Mode, number>>

const encodings = {
  ADC: { imm: 0x69, zp: 0x65, zpx: 0x75, abs: 0x6d, absx: 0x7d, absy: 0x79, indx: 0x61, indy: 0x71 },
  AND: { imm: 0x29, zp: 0x25, zpx: 0x35, abs: 0x2d, absx: 0x3d, absy: 0x39, indx: 0x21, indy: 0x31 },
  ASL: { acc: 0x0a, zp: 0x06, zpx: 0x16, abs: 0x0e, absx: 0x1e },
  BCC: { rel: 0x90 },
  BCS: { rel: 0xb0 },
  BEQ: { rel: 0xf0 },
  BIT: { zp: 0x24, abs: 0x2c },
  BMI: { rel: 0x30 },
  BNE: { rel: 0xd0 },
  BPL: { rel: 0x10 },
  BRK: { imp: 0x00 },
  BVC: { rel: 0x50 },
  BVS: { rel: 0x70 },
  CLC: { imp: 0x18 },
  CLD: { imp: 0xd8 },
  CLI: { imp: 0x58 },
  CLV: { imp: 0xb8 },
  CMP: { imm: 0xc9, zp: 0xc5, zpx: 0xd5, abs: 0xcd, absx: 0xdd, absy: 0xd9, indx: 0xc1, indy: 0xd1 },
  CPX: { imm: 0xe0, zp: 0xe4, abs: 0xec },
  CPY: { imm: 0xc0, zp: 0xc4, abs: 0xcc },
  DEC: { zp: 0xc6, zpx: 0xd6, abs: 0xce, absx: 0xde },
  DEX: { imp: 0xca },
  DEY: { imp: 0x88 },
  EOR: { imm: 0x49, zp: 0x45, zpx: 0x55, abs: 0x4d, absx: 0x5d, absy: 0x59, indx: 0x41, indy: 0x51 },
  INC: { zp: 0xe6, zpx: 0xf6, abs: 0xee, absx: 0xfe },
  INX: { imp: 0xe8 },
  INY: { imp: 0xc8 },
  JMP: { abs: 0x4c, ind: 0x6c },
  JSR: { abs: 0x20 },
  LDA: { imm: 0xa9, zp: 0xa5, zpx: 0xb5, abs: 0xad, absx: 0xbd, absy: 0xb9, indx: 0xa1, indy: 0xb1 },
  LDX: { imm: 0xa2, zp: 0xa6, zpy: 0xb6, abs: 0xae, absy: 0xbe },
  LDY: { imm: 0xa0, zp: 0xa4, zpx: 0xb4, abs: 0xac, absx: 0xbc },
  LSR: { acc: 0x4a, zp: 0x46, zpx: 0x56, abs: 0x4e, absx: 0x5e },
  NOP: { imp: 0xea },
  ORA: { imm: 0x09, zp: 0x05, zpx: 0x15, abs: 0x0d, absx: 0x1d, absy: 0x19, indx: 0x01, indy: 0x11 },
  PHA: { imp: 0x48 },
  PHP: { imp: 0x08 },
  PLA: { imp: 0x68 },
  PLP: { imp: 0x28 },
  ROL: { acc: 0x2a, zp: 0x26, zpx: 0x36, abs: 0x2e, absx: 0x3e },
  ROR: { acc: 0x6a, zp: 0x66, zpx: 0x76, abs: 0x6e, absx: 0x7e },
  RTI: { imp: 0x40 },
  RTS: { imp: 0x60 },
  SBC: { imm: 0xe9, zp: 0xe5, zpx: 0xf5, abs: 0xed, absx: 0xfd, absy: 0xf9, indx: 0xe1, indy: 0xf1 },
  SEC: { imp: 0x38 },
  SED: { imp: 0xf8 },
  SEI: { imp: 0x78 },
  STA: { zp: 0x85, zpx: 0x95, abs: 0x8d, absx: 0x9d, absy: 0x99, indx: 0x81, indy: 0x91 },
  STX: { zp: 0x86, zpy: 0x96, abs: 0x8e },
  STY: { zp: 0x84, zpx: 0x94, abs: 0x8c },
  TAX: { imp: 0xaa },
  TAY: { imp: 0xa8 },
  TSX: { imp: 0xba },
  TXA: { imp: 0x8a },
  TXS: { imp: 0x9a },
  TYA: { imp: 0x98 },
} satisfies Record<string, Forms>

type Mnemonic = keyof typeof encodings
export const instructions = new Map<string, Forms>(Object.entries(encodings))
export const opcodes: ({ name: Mnemonic; mode: Mode } | undefined)[] = []
for (const name of Object.keys(encodings) as Mnemonic[]) {
  for (const [mode, code] of Object.entries(encodings[name])) {
    opcodes[code] = { name, mode: mode as Mode }
  }
}

export function hex(n: number, digits = 2) {
  return '$' + n.toString(16).toUpperCase().padStart(digits, '0')
}

export function relativeTarget(next: number, offset: number) {
  return (next + (offset < 128 ? offset : offset - 256)) & 0xffff
}

/** Decode one instruction from the debugger's memory image without touching I/O. */
export function disassemble(memory: Uint8Array, address: number): string {
  const byte = (i: number) => memory[(address + i) & 0xffff] ?? 0xff
  const opcode = opcodes[byte(0)]
  if (!opcode) return '.byte ' + hex(byte(0))
  const { name, mode } = opcode
  if (mode === 'imp') return name
  if (mode === 'acc') return name + ' A'
  const lo = byte(1)
  const arg = size[mode] === 3 ? hex(lo | (byte(2) << 8), 4) : hex(lo)
  switch (mode) {
    case 'imm': return name + ' #' + arg
    case 'rel': return name + ' ' + hex(relativeTarget(address + 2, lo), 4)
    case 'ind': return name + ' (' + arg + ')'
    case 'indx': return name + ' (' + arg + ',X)'
    case 'indy': return name + ' (' + arg + '),Y'
    case 'absx': case 'zpx': return name + ' ' + arg + ',X'
    case 'absy': case 'zpy': return name + ' ' + arg + ',Y'
    default: return name + ' ' + arg
  }
}
