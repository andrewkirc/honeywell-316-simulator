// One table for the assembler, the debugger and instruction timing. Operands
// encoded in the opcode are fixed. A trailing byte or word follows these.
export interface Opcode {
  code: number
  name: string
  fixed: string[]
  size: number
  cycles: number
}

export const opcodes: Opcode[] = []
export const instructions = new Map<string, Opcode[]>()

function define(code: number, name: string, cycles: number, size = 1, ...fixed: string[]) {
  const op = { code, name, fixed, size, cycles }
  opcodes[code] = op
  const forms = instructions.get(name) ?? []
  forms.push(op)
  instructions.set(name, forms)
}

const registers = ['B', 'C', 'D', 'E', 'H', 'L', 'M', 'A']
const alu = ['ADD', 'ADC', 'SUB', 'SBB', 'ANA', 'XRA', 'ORA', 'CMP']
const immediate = ['ADI', 'ACI', 'SUI', 'SBI', 'ANI', 'XRI', 'ORI', 'CPI']
const conditions = ['NZ', 'Z', 'NC', 'C', 'PO', 'PE', 'P', 'M']
const short = ['RLC', 'RRC', 'RAL', 'RAR', 'DAA', 'CMA', 'STC', 'CMC']

for (const [i, reg] of registers.entries()) {
  const off = i * 8
  define(0x04 + off, 'INR', i === 6 ? 10 : 5, 1, reg)
  define(0x05 + off, 'DCR', i === 6 ? 10 : 5, 1, reg)
  define(0x06 + off, 'MVI', i === 6 ? 10 : 7, 2, reg)
  define(0x07 + off, short[i], 4)
  for (const [j, src] of registers.entries()) {
    if (i !== 6 || j !== 6) define(0x40 + off + j, 'MOV', i === 6 || j === 6 ? 7 : 5, 1, reg, src)
    define(0x80 + off + j, alu[i], j === 6 ? 7 : 4, 1, src)
  }
  // Conditional returns and calls add six clocks when taken.
  define(0xc0 + off, 'R' + conditions[i], 5)
  define(0xc2 + off, 'J' + conditions[i], 10, 3)
  define(0xc4 + off, 'C' + conditions[i], 11, 3)
  define(0xc6 + off, immediate[i], 7, 2)
  define(0xc7 + off, 'RST', 11, 1, String(i))
}

for (const [i, pair] of ['B', 'D', 'H', 'SP'].entries()) {
  const off = i * 16
  define(0x01 + off, 'LXI', 10, 3, pair)
  define(0x03 + off, 'INX', 5, 1, pair)
  define(0x09 + off, 'DAD', 10, 1, pair)
  define(0x0b + off, 'DCX', 5, 1, pair)
  define(0xc1 + off, 'POP', 10, 1, i === 3 ? 'PSW' : pair)
  define(0xc5 + off, 'PUSH', 11, 1, i === 3 ? 'PSW' : pair)
  if (i < 2) {
    define(0x02 + off, 'STAX', 7, 1, pair)
    define(0x0a + off, 'LDAX', 7, 1, pair)
  }
}

define(0x00, 'NOP', 4)
define(0x22, 'SHLD', 16, 3)
define(0x2a, 'LHLD', 16, 3)
define(0x32, 'STA', 13, 3)
define(0x3a, 'LDA', 13, 3)
define(0x76, 'HLT', 7)
define(0xc3, 'JMP', 10, 3)
define(0xc9, 'RET', 10)
define(0xcd, 'CALL', 17, 3)
define(0xd3, 'OUT', 10, 2)
define(0xdb, 'IN', 10, 2)
define(0xe3, 'XTHL', 18)
define(0xe9, 'PCHL', 5)
define(0xeb, 'XCHG', 5)
define(0xf3, 'DI', 4)
define(0xf9, 'SPHL', 5)
define(0xfb, 'EI', 4)

// Undocumented 8080 aliases execute normally. Show their actual byte in
// listings so reassembly is lossless and never silently canonicalizes it.
export function canonical(code: number) {
  if (code < 0x40 && (code & 7) === 0) return 0
  if (code === 0xcb) return 0xc3
  if (code === 0xd9) return 0xc9
  if (code === 0xdd || code === 0xed || code === 0xfd) return 0xcd
  return code
}

function literal(n: number, digits: number) {
  const text = n.toString(16).toUpperCase().padStart(digits, '0')
  return (/^[A-F]/.test(text) ? '0' : '') + text + 'H'
}

export function disassemble(memory: Uint8Array, address: number) {
  const byte = (i: number) => memory[(address + i) & 0xffff] ?? 0xff
  const op = opcodes[byte(0)]
  if (!op) return 'DB ' + literal(byte(0), 2)
  const args = [...op.fixed]
  if (op.size === 2) args.push(literal(byte(1), 2))
  if (op.size === 3) args.push(literal(byte(1) | (byte(2) << 8), 4))
  return args.length ? op.name + ' ' + args.join(',') : op.name
}
