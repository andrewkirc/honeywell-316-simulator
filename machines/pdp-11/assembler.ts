import type { Assembly } from '../../src/computer'

// A small absolute assembler for the workbench, independent of UNIX as(1).
// DEC, PDP-11/40 Processor Handbook (1972), chapters 3–4 and appendix A.
// https://bitsavers.org/pdf/dec/pdp11/handbooks/PDP-11_40_Processor_Handbook_1972.pdf
export const IO_PAGE = 0o160000 // power-on virtual address of the first device
const oct = (n: number) => (n & 0xffff).toString(8).padStart(6, '0')
const regs = ['R0', 'R1', 'R2', 'R3', 'R4', 'R5', 'SP', 'PC']
const register = (s: string) => s === 'R6' ? 6 : s === 'R7' ? 7 : regs.indexOf(s)
const mask = {
  none: 0, reg: 7, mark: 0o77, single: 0o77, trap: 0o377, branch: 0o377,
  regDest: 0o777, srcReg: 0o777, sob: 0o777, double: 0o7777,
}
type Form = keyof typeof mask
const instructions = new Map<string, { code: number; form: Form }>()
const decode = new Map<number, Map<number, { name: string; form: Form }>>()

// Share one opcode table between the assembler and disassembler. The low
// bits occupied by the operands determine the stride for each instruction.
function group(form: Form, first: number, names: string) {
  const bits = mask[form]
  let lookup = decode.get(bits)
  if (!lookup) decode.set(bits, lookup = new Map())
  for (const name of names.split(' ')) {
    instructions.set(name, { form, code: first })
    lookup.set(first, { form, name })
    first += bits + 1
  }
}
group('none', 0, 'HALT WAIT RTI BPT IOT RESET RTT')
group('none', 0o240, 'NOP CLC CLV')
group('none', 0o244, 'CLZ')
group('none', 0o250, 'CLN')
group('none', 0o257, 'CCC')
group('none', 0o261, 'SEC SEV')
group('none', 0o264, 'SEZ')
group('none', 0o270, 'SEN')
group('none', 0o277, 'SCC')
group('reg', 0o200, 'RTS')
group('single', 0o100, 'JMP')
group('single', 0o300, 'SWAB')
group('single', 0o5000, 'CLR COM INC DEC NEG ADC SBC TST ROR ROL ASR ASL')
group('single', 0o105000, 'CLRB COMB INCB DECB NEGB ADCB SBCB TSTB RORB ROLB ASRB ASLB')
group('mark', 0o6400, 'MARK')
group('single', 0o6500, 'MFPI MTPI SXT')
group('branch', 0o400, 'BR BNE BEQ BGE BLT BGT BLE')
group('branch', 0o100000, 'BPL BMI BHI BLOS BVC BVS BCC BCS')
group('trap', 0o104000, 'EMT TRAP')
group('regDest', 0o4000, 'JSR')
group('srcReg', 0o70000, 'MUL DIV ASH ASHC')
group('regDest', 0o74000, 'XOR')
group('sob', 0o77000, 'SOB')
group('double', 0o10000, 'MOV CMP BIT BIC BIS ADD')
group('double', 0o110000, 'MOVB CMPB BITB BICB BISB SUB')
instructions.set('BHIS', instructions.get('BCC')!)
instructions.set('BLO', instructions.get('BCS')!)

export function disassemble(address: number, peek: (byteAddress: number) => number): string {
  let pc = address & 0xffff
  function next() {
    const word = peek(pc)
    pc = (pc + 2) & 0xffff
    return word
  }
  function operand(bits: number): string {
    const r = regs[bits & 7]
    const mode = (bits >> 3) & 7
    switch (mode) {
      case 0: return r
      case 1: return '(' + r + ')'
      case 2: return r === 'PC' ? '#' + oct(next()) : '(' + r + ')+'
      case 3: return r === 'PC' ? '@#' + oct(next()) : '@(' + r + ')+'
      case 4: return '-(' + r + ')'
      case 5: return '@-(' + r + ')'
      default: {
        const offset = next()
        return (mode === 7 ? '@' : '') + (r === 'PC' ? oct(pc + offset) : oct(offset) + '(' + r + ')')
      }
    }
  }
  const word = next()
  const reg = regs[(word >> 6) & 7]
  for (const [bits, lookup] of decode) {
    const op = lookup.get(word & ~bits)
    if (!op) continue
    const prefix = op.name + ' '
    switch (op.form) {
      case 'none': return op.name
      case 'reg': return prefix + regs[word & 7]
      case 'mark':
      case 'trap': return prefix + (word & bits).toString(8)
      case 'branch': return prefix + oct(pc + ((word << 24) >> 24) * 2)
      case 'sob': return prefix + reg + ',' + oct(pc - (word & 63) * 2)
      case 'single': return prefix + operand(word)
      case 'regDest': return prefix + reg + ',' + operand(word)
      case 'srcReg': return prefix + operand(word) + ',' + reg
      case 'double': return prefix + operand(word >> 6) + ',' + operand(word)
    }
  }
  return '.WORD ' + oct(word)
}

const escapes = new Map([['r', '\r'], ['n', '\n'], ['t', '\t'], ['0', '\0'], ['\\', '\\']])
function stringBytes(text: string) {
  const delimiter = text[0]
  if (delimiter !== '"' && delimiter !== '/' && delimiter !== "'")
    throw Error('Enclose ASCII text in quotes or slashes')
  const bytes: number[] = []
  for (let i = 1; i < text.length; i++) {
    let c = text[i]
    if (c === delimiter) {
      if (!/^\s*(?:;.*)?$/.test(text.slice(i + 1))) throw Error('Unexpected text after string')
      return bytes
    }
    if (c === '\\') {
      const key = text[++i]
      if (key !== delimiter && !escapes.has(key)) throw Error('Invalid string escape')
      c = escapes.get(key) ?? key
    }
    if (c.charCodeAt(0) > 127) throw Error('Expected ASCII text')
    bytes.push(c.charCodeAt(0))
  }
  throw Error('Unclosed ASCII string')
}

/** The program counter, labels, branches and map keys use byte addresses.
 * Only the stored values in Assembly.words are 16-bit little-endian words. */
export function assemble(source: string): Assembly {
  const words = new Map<number, number>()
  const symbols = new Map<string, number>()
  const lines = source.split(/\r\n?|\n/)
  const used = new Uint8Array(IO_PAGE)
  let pc = 0, line = 0, emit = false, start: number | undefined

  function expression(text: string, layout = false): number {
    // Layout (origins, counts and constants) must be known on pass one.
    if (!emit && !layout) return 0
    if (!/^[+-]?\s*[\w.$]+(?:\s*[+-]\s*[\w.$]+)*$/.test(text))
      throw Error('Expected a number, label or sum')
    let total = 0
    for (const term of text.replace(/\s/g, '').match(/[+-]?[^+-]+/g)!) {
      const s = term.replace(/^[+-]/, '')
      const n = s === '.' ? pc : /^[0-7]+$/.test(s) ? parseInt(s, 8)
        : /^\d+\.$/.test(s) ? parseInt(s, 10) : /^0X[\dA-F]+$/.test(s) ? parseInt(s, 16)
        : symbols.get(s)
      if (n === undefined) throw Error('Unknown label or invalid octal number ' + s)
      total += term.startsWith('-') ? -n : n
    }
    if (total < -32768 || total > 65535) throw Error('Value outside 16-bit range')
    return total
  }
  function define(key: string, value: number) {
    if (emit) return
    if (register(key) >= 0 || symbols.has(key)) throw Error('Reserved or duplicate label ' + key)
    symbols.set(key, value)
  }
  function byte(n: number) {
    if (pc >= IO_PAGE) throw Error('Program reaches the I/O page at 160000')
    // Catch overlapping reservations during layout too. Repeated .ORG /
    // .BLKW directives must never make either pass expand past installed RAM.
    if (used[pc]) throw Error('Overlapping data at ' + oct(pc))
    used[pc] = 1
    if (emit) {
      const at = pc & ~1
      start ??= at
      words.set(at, (words.get(at) ?? 0) | ((n & 255) << ((pc & 1) * 8)))
    }
    pc++
  }
  function word(n: number) {
    if (pc & 1) throw Error('Odd word address, use .EVEN first')
    byte(n)
    byte(n >> 8)
  }
  function reg(s: string) {
    const r = register(s)
    if (r < 0) throw Error('Expected R0–R7, SP or PC')
    return r
  }
  function instruction(name: string, args: string[]) {
    const op = instructions.get(name)
    if (!op) throw Error('Unknown instruction ' + name)
    const { code, form } = op
    const count = form === 'none' ? 0 : ['regDest', 'srcReg', 'double', 'sob'].includes(form) ? 2 : 1
    if (form === 'trap' && !args.length) args.push('0')
    if (args.length !== count || args.some(s => !s)) throw Error('Wrong operand count for ' + name)
    const extra: number[] = []
    function operand(arg: string) {
      const deferred = arg.startsWith('@')
      const s = deferred ? arg.slice(1).trimStart() : arg
      const mode = deferred ? 8 : 0
      if (s.startsWith('#')) {
        extra.push(expression(s.slice(1).trim()))
        return 0o27 + mode
      }
      if (register(s) >= 0) return mode + reg(s)
      const indirect = /^\((\w+)\)(\+?)$/.exec(s)
      if (indirect) {
        const r = reg(indirect[1])
        if (indirect[2]) return 0o20 + mode + r
        if (!deferred) return 0o10 + r
        extra.push(0) // @(Rn) is shorthand for @0(Rn)
        return 0o70 + r
      }
      const pre = /^-\((\w+)\)$/.exec(s)
      if (pre) return 0o40 + mode + reg(pre[1])
      const indexed = /^(.+)\((\w+)\)$/.exec(s)
      if (indexed) {
        extra.push(expression(indexed[1].trim()))
        return 0o60 + mode + reg(indexed[2])
      }
      // PC-relative displacement is based on the PC after *this* index
      // word, even when both operands need their own extension words.
      extra.push(expression(s) - (pc + 4 + 2 * extra.length))
      return 0o67 + mode
    }
    const [a, b] = args
    let value = 0
    switch (form) {
      case 'none': break
      case 'reg': value = reg(a); break
      case 'mark':
      case 'trap':
        value = expression(a)
        if (value < 0 || value > mask[form]) throw Error(name + ' operand out of range')
        break
      case 'branch':
      case 'sob': {
        const back = form === 'sob'
        // Account for a relative branch that wraps through address zero.
        const displacement = expression(back ? b : a) - pc - 2
        const delta = ((displacement << 16) >> 16) / 2
        if (emit && (!Number.isInteger(delta) || (back ? delta < -63 || delta > 0 : delta < -128 || delta > 127)))
          throw Error(name + ' needs an even target within branch range')
        value = back ? reg(a) << 6 | (-delta & 63) : delta & 255
        break
      }
      case 'single': value = operand(a); break
      case 'regDest': value = reg(a) << 6 | operand(b); break
      case 'srcReg': value = reg(b) << 6 | operand(a); break
      case 'double': value = operand(a) << 6 | operand(b); break
    }
    word(code | value)
    for (const n of extra) word(n)
  }
  function pass() {
    pc = 0
    used.fill(0)
    for (line = 0; line < lines.length; line++) {
      let text = lines[line].trim()
      const label = /^([a-z_$][\w.$]*)\s*:/i.exec(text)
      if (label) {
        define(label[1].toUpperCase(), pc)
        text = text.slice(label[0].length).trim()
      }
      const ascii = /^\.ASCI(I|Z)\s+(.+)$/i.exec(text)
      if (ascii) {
        for (const n of stringBytes(ascii[2])) byte(n)
        if (ascii[1].toUpperCase() === 'Z') byte(0)
        continue
      }
      text = text.split(';', 1)[0].trim().toUpperCase()
      if (!text) continue
      const set = /^([A-Z_$][\w.$]*|\.)\s*=\s*(.*)$/.exec(text)
      if (set && set[1] !== '.') {
        define(set[1], expression(set[2], true))
        continue
      }
      const first = /^\S+/.exec(text)![0]
      const name = set ? '.ORG' : first
      const params = set ? set[2] : text.slice(first.length).trim()
      const args = params ? params.split(',').map(s => s.trim()) : []
      switch (name) {
        case '.ORG':
          pc = expression(params, true)
          if (pc < 0 || pc >= IO_PAGE) throw Error('Origin outside RAM')
          break
        case '.END':
          if (params && emit) start = expression(params)
          return
        case '.EVEN':
          if (params) throw Error('.EVEN takes no operands')
          if (pc & 1) byte(0)
          break
        case '.WORD':
        case '.BYTE':
          if (!args.length) throw Error('Missing data')
          for (const arg of args) {
            const n = expression(arg)
            if (name === '.WORD') word(n)
            else if (n < -128 || n > 255) throw Error('Value outside byte range')
            else byte(n)
          }
          break
        case '.BLKB':
        case '.BLKW': {
          const count = expression(params || '1', true)
          if (count < 0) throw Error('Negative block size')
          for (let i = 0; i < count; i++) name === '.BLKW' ? word(0) : byte(0)
          break
        }
        default: instruction(name, args)
      }
    }
  }
  try {
    pass()
    emit = true
    pass()
    if (!words.size) throw Error('No words to load')
    if (start === undefined || !words.has(start)) throw Error('Entry point must be an assembled word')
    return { words, start }
  } catch (error) {
    throw Error('Line ' + Math.min(line + 1, lines.length) + ': ' + (error as Error).message)
  }
}
