// The assembler and disassembler share these templates. Lowercase letters
// stand for data bytes (n), words (nn), branch targets (e) and offsets (d).
export interface Encoding {
  opcode: number[]
  template: string
}

export const forms = new Map<string, Encoding>()
const pages = new Map<number, Map<number, Encoding>>()

export function hex(n: number, digits: number) {
  const s = n.toString(16).toUpperCase().padStart(digits, '0')
  return (/^[A-F]/.test(s) ? '0' : '') + s + 'H'
}

function define(page: number, code: number, template: string) {
  const opcode = page > 255 ? [page >> 8, page & 255, code] : page ? [page, code] : [code]
  const encoding = { opcode, template }
  if (!pages.has(page)) pages.set(page, new Map())
  pages.get(page)!.set(code, encoding)
  forms.set(template.replace(/nn|e/g, 'n'), encoding)
}

const regs = ['B', 'C', 'D', 'E', 'H', 'L', '(HL)', 'A']
const pairs = ['BC', 'DE', 'HL', 'SP']
const conditions = ['NZ', 'Z', 'NC', 'C', 'PO', 'PE', 'P', 'M']
const alu = ['ADD A,', 'ADC A,', 'SUB ', 'SBC A,', 'AND ', 'XOR ', 'OR ', 'CP ']
const shifts = ['RLC', 'RRC', 'RL', 'RR', 'SLA', 'SRA', 'SLL', 'SRL']
const short = ['RLCA', 'RRCA', 'RLA', 'RRA', 'DAA', 'CPL', 'SCF', 'CCF']

for (const [code, op] of Object.entries({
  0x00: 'NOP', 0x02: 'LD (BC),A', 0x08: "EX AF,AF'", 0x0a: 'LD A,(BC)',
  0x10: 'DJNZ e', 0x12: 'LD (DE),A', 0x18: 'JR e', 0x1a: 'LD A,(DE)',
  0x32: 'LD (nn),A', 0x3a: 'LD A,(nn)', 0x76: 'HALT',
  0xc3: 'JP nn', 0xc9: 'RET', 0xcd: 'CALL nn', 0xd3: 'OUT (n),A',
  0xd9: 'EXX', 0xdb: 'IN A,(n)', 0xeb: 'EX DE,HL', 0xf3: 'DI', 0xfb: 'EI',
})) define(0, +code, op)

for (const [i, cc] of conditions.entries()) {
  const offset = i * 8
  define(0, offset + 7, short[i])
  if (i < 4) define(0, offset + 0x20, 'JR ' + cc + ',e')
  define(0, offset + 0xc0, 'RET ' + cc)
  define(0, offset + 0xc2, 'JP ' + cc + ',nn')
  define(0, offset + 0xc4, 'CALL ' + cc + ',nn')
  define(0, offset + 0xc6, alu[i] + 'n')
  define(0, offset + 0xc7, 'RST ' + hex(offset, 2))
}

for (const [page, hl] of [[0, 'HL'], [0xdd, 'IX'], [0xfd, 'IY']] as const) {
  const mem = page ? '(' + hl + '+d)' : '(HL)'
  const reg = (i: number) => i === 6 ? mem : page && (i === 4 || i === 5) ? hl + regs[i] : regs[i]
  define(page, 0x22, 'LD (nn),' + hl)
  define(page, 0x2a, 'LD ' + hl + ',(nn)')
  define(page, 0xe3, 'EX (SP),' + hl)
  define(page, 0xe9, 'JP (' + hl + ')')
  define(page, 0xf9, 'LD SP,' + hl)
  for (let i = 0; i < 4; i++) {
    const rr = i === 2 ? hl : pairs[i]
    const offset = i * 16
    define(page, offset + 9, 'ADD ' + hl + ',' + rr)
    if (page && i !== 2) continue
    define(page, offset + 1, 'LD ' + rr + ',nn')
    define(page, offset + 3, 'INC ' + rr)
    define(page, offset + 0x0b, 'DEC ' + rr)
    define(page, offset + 0xc1, 'POP ' + (i === 3 ? 'AF' : rr))
    define(page, offset + 0xc5, 'PUSH ' + (i === 3 ? 'AF' : rr))
  }
  for (let i = 0; i < 8; i++) {
    if (reg(i) !== regs[i] || !page) {
      define(page, 8 * i + 4, 'INC ' + reg(i))
      define(page, 8 * i + 5, 'DEC ' + reg(i))
      define(page, 8 * i + 6, 'LD ' + reg(i) + ',n')
      for (let j = 0; j < 8; j++) define(page, 0x80 + j * 8 + i, alu[j] + reg(i))
    }
    for (let j = 0; j < 8; j++) {
      if (i === 6 && j === 6) continue // HALT
      if (page && reg(i) === regs[i] && reg(j) === regs[j]) continue
      // With indexed memory, the other operand is the real H or L.
      const dst = j === 6 ? regs[i] : reg(i)
      const src = i === 6 ? regs[j] : reg(j)
      define(page, 0x40 + 8 * i + j, 'LD ' + dst + ',' + src)
    }
  }
  for (let code = 0; code < 256; code++) {
    const x = code >> 6, y = (code >> 3) & 7, z = code & 7
    if (page && x === 1 && z !== 6) continue // redundant BIT encodings
    const target = page ? mem + (z === 6 ? '' : ',' + regs[z]) : regs[z]
    const op = x === 0 ? shifts[y] + ' ' : ['', 'BIT ', 'RES ', 'SET '][x] + y + ','
    define((page << 8) | 0xcb, code, op + target)
  }
}

for (const [code, op] of Object.entries({
  0x44: 'NEG', 0x45: 'RETN', 0x46: 'IM 0', 0x47: 'LD I,A',
  0x4d: 'RETI', 0x4f: 'LD R,A', 0x56: 'IM 1', 0x57: 'LD A,I',
  0x5e: 'IM 2', 0x5f: 'LD A,R', 0x67: 'RRD', 0x6f: 'RLD',
  0xa0: 'LDI', 0xa1: 'CPI', 0xa2: 'INI', 0xa3: 'OUTI',
  0xa8: 'LDD', 0xa9: 'CPD', 0xaa: 'IND', 0xab: 'OUTD',
  0xb0: 'LDIR', 0xb1: 'CPIR', 0xb2: 'INIR', 0xb3: 'OTIR',
  0xb8: 'LDDR', 0xb9: 'CPDR', 0xba: 'INDR', 0xbb: 'OTDR',
})) define(0xed, +code, op)

for (const [i, rr] of pairs.entries()) {
  define(0xed, 0x42 + 16 * i, 'SBC HL,' + rr)
  define(0xed, 0x4a + 16 * i, 'ADC HL,' + rr)
  if (i === 2) continue // LD (nn),HL and LD HL,(nn) have shorter encodings
  define(0xed, 0x43 + 16 * i, 'LD (nn),' + rr)
  define(0xed, 0x4b + 16 * i, 'LD ' + rr + ',(nn)')
}
for (const [i, reg] of regs.entries()) {
  define(0xed, 0x40 + 8 * i, i === 6 ? 'IN (C)' : 'IN ' + reg + ',(C)')
  define(0xed, 0x41 + 8 * i, 'OUT (C),' + (i === 6 ? '0' : reg))
}

export function signed(byte: number) { return byte < 128 ? byte : byte - 256 }

export function disassemble(memory: Uint8Array, address: number): string {
  const byte = (i: number) => memory[(address + i) & 0xffff] ?? 0xff
  let page = 0, code = byte(0), pos = 1
  const indexed = code === 0xdd || code === 0xfd
  if (indexed || code === 0xcb || code === 0xed) {
    page = code
    code = byte(pos++)
    if (indexed && code === 0xcb) {
      page = (page << 8) | 0xcb
      code = byte(3)
    }
  }
  const form = pages.get(page)?.get(code)
  if (!form) {
    // Preserve aliases and undefined opcodes as data. An ignored index
    // prefix stands alone so the next byte can be decoded independently.
    const count = page > 255 || (page === 0xed && (code === 0x63 || code === 0x6b)) ? 4 : indexed ? 1 : pos
    return 'DB ' + Array.from({ length: count }, (_, i) => hex(byte(i), 2)).join(',')
  }
  return form.template.replace(/nn|n|e|\+d/g, field => {
    const lo = byte(pos++)
    if (field === 'nn') return hex(lo | (byte(pos++) << 8), 4)
    if (field === 'e') return hex((address + pos + signed(lo)) & 0xffff, 4)
    if (field === '+d') return (lo < 128 ? '+' : '') + signed(lo)
    return hex(lo, 2)
  })
}
