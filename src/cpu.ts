import { MagneticReel } from '../machines/h316/drive'

/** Honeywell 316, one 4K core module, normal addressing. See machines/h316/CPU.md and BX47. */
const WORD = 0xffff,
  SIGN = 0x8000,
  MAG = SIGN - 1
const ADDR = 0o7777,
  OFFSET = 0o777,
  SECTOR = 0o1000
const INDIRECT = 0o100000,
  INDEX = 0o40000
const signed = (word: number) => (word << 16) >> 16
const pair = (hi: number, lo: number) => signed(hi) * SIGN + (lo & MAG)
const overflow = (n: number) => n < -SIGN || n > MAG

export function oct(value: number, digits = 6) {
  return (value & WORD).toString(8).padStart(digits, '0')
}

// BX47 Appendix B. Memory instructions use a four-bit op, shifts a function
// and a negated six-bit count. LDX and STX share an op, distinguished by tag.
const memoryOps = [
  '',
  'JMP',
  'LDA',
  'ANA',
  'STA',
  'ERA',
  'ADD',
  'SUB',
  'JST',
  'CAS',
  'IRS',
  'IMA',
  '',
  'STX',
  'MPY',
  'DIV',
]
const shiftOps = [
  'LRL',
  'LRS',
  'LRR',
  '',
  'LGR',
  'ARS',
  'ARR',
  '',
  'LLL',
  'LLS',
  'LLR',
  '',
  'LGL',
  'ALS',
  'ALR',
  '',
]
const ioOps = ['OCP', 'SKS', 'INA', 'OTA']
const fixed: Record<string, number> = {
  HLT: 0,
  SGL: 0o5,
  DBL: 0o7,
  SCA: 0o41,
  INK: 0o43,
  NRM: 0o101,
  IAB: 0o201,
  ENB: 0o401,
  INH: 0o1001,
  OTK: 0o171020,
  SKP: 0o100000,
  SRC: 0o100001,
  SR4: 0o100002,
  SR3: 0o100004,
  SR2: 0o100010,
  SR1: 0o100020,
  SSR: 0o100036,
  SZE: 0o100040,
  SLZ: 0o100100,
  SPN: 0o100200,
  SPL: 0o100400,
  NOP: 0o101000,
  SSC: 0o101001,
  SS4: 0o101002,
  SS3: 0o101004,
  SS2: 0o101010,
  SS1: 0o101020,
  SSS: 0o101036,
  SNZ: 0o101040,
  SLN: 0o101100,
  SPS: 0o101200,
  SMI: 0o101400,
  CHS: 0o140024,
  CRA: 0o140040,
  SSP: 0o140100,
  RCB: 0o140200,
  CSA: 0o140320,
  CMA: 0o140401,
  TCA: 0o140407,
  SSM: 0o140500,
  SCB: 0o140600,
  CAR: 0o141044,
  CAL: 0o141050,
  ICL: 0o141140,
  AOA: 0o141206,
  ACA: 0o141216,
  ICR: 0o141240,
  ICA: 0o141340,
}
const fixedName = new Map(Object.entries(fixed).map(([name, code]) => [code, name]))
const aliases: Record<string, string> = { CLA: 'CRA', DLD: 'LDA', DST: 'STA', DAD: 'ADD', DSB: 'SUB' }

function baseAddress(word: number, address: number) {
  return (word & OFFSET) | (word & SECTOR ? address & ~OFFSET : 0)
}

export function disassemble(word: number, address: number): string {
  const name = fixedName.get(word)
  if (name) return name
  const op = (word >>> 10) & 15
  if (op === 12) return ioOps[word >>> 14] + ' ' + oct(word & 0o1777, 1)
  if (op !== 0) {
    const indexed = Boolean(word & INDEX)
    const mnemonic = op === 13 && indexed ? 'LDX' : memoryOps[op]
    return (
      mnemonic +
      (word & INDIRECT ? '* ' : ' ') +
      oct(baseAddress(word, address), 4) +
      (indexed && op !== 13 ? ',X' : '')
    )
  }
  if (word >>> 14 === 1) {
    const shift = shiftOps[(word >>> 6) & 15]
    if (shift) return shift + ' ' + (-word & 63)
  }
  return 'OCT ' + oct(word)
}

export interface Image {
  words: Map<number, number>
  entry: number
  labels: Record<string, number>
}

export class H316 {
  readonly drive = new MagneticReel()
  readonly memory = new Uint16Array(ADDR + 1)
  a = 0
  b = 0
  pc = 0
  senses = 0
  carry = false
  halted = true
  steps = 0
  error: string | null = null
  output = ''
  input = ''
  onOutput?: (char: string, frame: number) => void
  teletypeIdle?: () => boolean
  doublePrecision = false
  interruptsEnabled = false
  private enablePending = false
  private shiftCount = 0
  private ttyOutput = true
  private phase = 0x8800

  get receiving() {
    return !this.ttyOutput
  }

  // Address zero is the index register, including when changed via the panel.
  get x() {
    return this.memory[0]
  }
  set x(value: number) {
    this.memory[0] = value
  }

  /** BX48 table 1-4. The timing lamps sample one representative phase per step. */
  get op() {
    return (
      this.phase |
      (this.carry ? 0x100 : 0) |
      (this.interruptsEnabled ? 0x80 : 0) |
      (this.doublePrecision ? 8 : 0)
    )
  }

  /** Panel MSTR CLEAR leaves the magnetic core (including X) intact. */
  masterClear() {
    this.drive.clear()
    this.a = this.b = this.pc = this.steps = this.shiftCount = 0
    this.carry = this.doublePrecision = this.interruptsEnabled = this.enablePending = false
    this.halted = this.ttyOutput = true
    this.error = null
    this.phase = 0x8800
  }

  reset() {
    this.masterClear()
    this.memory.fill(0)
    this.senses = 0
    this.output = this.input = ''
  }

  load(image: Image) {
    this.reset()
    for (const [address, word] of image.words) this.memory[address] = word
    this.pc = image.entry
  }

  private advance(count = 1) {
    this.pc = (this.pc + count) & ADDR
  }

  private write(address: number, value: number) {
    // The key-in loader area is protected against stores by running programs.
    if (address === 0 || address >= 0o20) this.memory[address] = value
  }

  private effectiveAddress(ir: number, address: number, op: number) {
    let target = baseAddress(ir, address)
    if (ir & INDEX && op !== 13) target += this.x
    let depth = 0
    while (ir & INDIRECT) {
      if (++depth > this.memory.length) throw new Error('Indirect address loop')
      ir = this.memory[target & ADDR]
      target = ir + (ir & INDEX ? this.x : 0)
    }
    return target & ADDR
  }

  private result(value: number) {
    this.carry = overflow(value)
    this.a = value & WORD
  }

  private setPair(n: number) {
    this.a = (n >> 15) & WORD
    this.b = n & MAG
    this.shiftCount = 0
  }

  private memoryInstruction(op: number, ir: number, address: number) {
    const ea = this.effectiveAddress(ir, address, op)
    const m = this.memory[ea]
    if (this.doublePrecision && (op === 2 || op === 4 || op === 6 || op === 7)) {
      const hi = this.memory[ea & ~1],
        lo = this.memory[ea | 1]
      this.shiftCount = 0
      if (op === 2) {
        this.a = hi
        this.b = lo
      } else if (op === 4) {
        this.write(ea, this.a)
        this.write(ea | 1, this.b)
      } else {
        const n = pair(this.a, this.b) + (op === 6 ? 1 : -1) * pair(hi, lo)
        this.carry = n < -(2 ** 30) || n >= 2 ** 30
        this.setPair(n)
      }
      return
    }
    switch (op) {
      case 1:
        this.pc = ea
        break // JMP
      case 2:
        this.a = m
        break
      case 3:
        this.a &= m
        break
      case 4:
        this.write(ea, this.a)
        break
      case 5:
        this.a ^= m
        break
      case 6:
        this.result(signed(this.a) + signed(m))
        break
      case 7:
        this.result(signed(this.a) - signed(m))
        break
      case 8: // JST keeps the destination's indirect and index flags.
        this.write(ea, (m & (INDIRECT | INDEX)) | this.pc)
        this.pc = (ea + 1) & ADDR
        break
      case 9:
        this.advance(this.a === m ? 1 : signed(this.a) < signed(m) ? 2 : 0)
        break
      case 10:
        this.write(ea, m + 1)
        if (m === WORD) this.advance()
        break
      case 11:
        this.write(ea, this.a)
        this.a = m
        break
      case 13:
        if (ir & INDEX) this.x = m
        else this.write(ea, this.x)
        break
      case 14:
        this.setPair(signed(this.a) * signed(m))
        break
      case 15: {
        if (!m) {
          this.carry = true
          break
        }
        const dividend = pair(this.a, this.b)
        this.result(Math.trunc(dividend / signed(m)))
        this.b = dividend % signed(m) & WORD
        this.shiftCount = 0
        break
      }
    }
  }

  private skip(ir: number) {
    // The panel numbers switches from the left. SS1 is bit 0 in the UI.
    let conditions = Number(this.carry)
    for (let i = 0; i < 4; i++) {
      if (this.senses & (1 << i)) conditions |= 0o20 >> i
    }
    if (this.a) conditions |= 0o40
    if (this.a & 1) conditions |= 0o100
    if (this.a & SIGN) conditions |= 0o400
    if (Boolean(ir & conditions) === Boolean(ir & 0o1000)) this.advance()
  }

  private shift(ir: number) {
    const fn = (ir >>> 6) & 15
    if (!shiftOps[fn]) throw new Error('Undefined shift ' + oct(ir))
    const left = Boolean(fn & 8),
      long = !(fn & 4)
    const rotate = Boolean(fn & 2),
      arithmetic = Boolean(fn & 1)
    // Arithmetic long shifts bypass the leading bit of B, giving 31 bits.
    const mask = arithmetic ? MAG : WORD
    const highBit = arithmetic ? 0x4000 : SIGN
    this.shiftCount = 0
    this.carry = false
    for (let n = -ir & 63; n > 0; n--) {
      const a = this.a,
        b = this.b
      if (left) {
        const fill = rotate ? a >>> 15 : 0
        const incoming = long ? Number(Boolean(b & highBit)) : fill
        this.a = ((a << 1) | incoming) & WORD
        if (long) this.b = (b & ~mask) | (((b << 1) | fill) & mask)
        if (arithmetic) this.carry ||= Boolean((a ^ this.a) & SIGN)
        else this.carry = Boolean(a & SIGN)
      } else {
        this.carry = Boolean((long ? b : a) & 1)
        const fill = rotate && this.carry ? SIGN : arithmetic ? a & SIGN : 0
        this.a = (a >>> 1) | fill
        if (long) this.b = (b & ~mask) | ((b & mask) >>> 1) | (a & 1 ? highBit : 0)
      }
    }
  }

  private control(ir: number) {
    switch (ir) {
      case fixed.HLT:
        this.halted = true
        break
      case fixed.SGL:
        this.doublePrecision = false
        break
      case fixed.DBL:
        this.doublePrecision = true
        break
      case fixed.ENB:
        this.enablePending = true
        break
      case fixed.INH:
        this.interruptsEnabled = this.enablePending = false
        break
      case fixed.SCA:
        this.a = this.shiftCount
        break
      case fixed.INK:
        this.a = (this.carry ? SIGN : 0) | (this.doublePrecision ? INDEX : 0) | this.shiftCount
        break
      case fixed.OTK:
        this.carry = Boolean(this.a & SIGN)
        this.doublePrecision = Boolean(this.a & INDEX)
        this.shiftCount = this.a & 31
        break
      case fixed.NRM:
        this.shiftCount = 0
        while (this.shiftCount < 32 && !((this.a ^ (this.a << 1)) & SIGN)) {
          this.a = ((this.a << 1) & WORD) | ((this.b >>> 14) & 1)
          this.b = (this.b & SIGN) | ((this.b << 1) & MAG)
          this.shiftCount++
        }
        this.shiftCount &= 31
        break
      case fixed.IAB:
        this.shiftCount = this.b & 31
        ;[this.a, this.b] = [this.b, this.a]
        break
      case fixed.CHS:
        this.a ^= SIGN
        break
      case fixed.CRA:
        this.a = 0
        break
      case fixed.SSP:
        this.a &= MAG
        break
      case fixed.SSM:
        this.a |= SIGN
        break
      case fixed.RCB:
        this.carry = false
        break
      case fixed.SCB:
        this.carry = true
        break
      case fixed.CSA:
        this.carry = Boolean(this.a & SIGN)
        this.a &= MAG
        break
      case fixed.CMA:
        this.a ^= WORD
        break
      case fixed.TCA:
        this.a = -this.a & WORD
        this.shiftCount = 0
        break
      case fixed.AOA:
        this.result(signed(this.a) + 1)
        break
      case fixed.ACA:
        this.result(signed(this.a) + Number(this.carry))
        break
      case fixed.CAR:
        this.a &= 0xff00
        break
      case fixed.CAL:
        this.a &= 0x00ff
        break
      case fixed.ICL:
        this.a >>>= 8
        break
      case fixed.ICR:
        this.a = (this.a << 8) & WORD
        break
      case fixed.ICA:
        this.a = ((this.a << 8) & WORD) | (this.a >>> 8)
        break
      default:
        throw new Error('Unsupported instruction ' + oct(ir))
    }
  }

  private io(ir: number) {
    if ((ir & 0o77) === 0o10) {
      const fn = (ir >>> 6) & 0o17
      switch (ir >>> 14) {
        case 0: return this.drive.control(fn)
        case 1:
          if (this.drive.skip(fn)) this.advance()
          return
        case 2: {
          if (fn !== 0 && fn !== 0o10) throw Error('Unsupported magnetic tape input')
          if (fn) this.a = 0
          const word = this.drive.readWord()
          if (word !== undefined) {
            this.a |= word
            this.advance()
          }
          return
        }
        case 3:
          if (fn) throw Error('Unsupported magnetic tape output')
          if (this.drive.writeWord(this.a)) this.advance()
          return
      }
    }
    // A standalone CPU has an always-connected, instantaneous terminal.
    const idle = this.teletypeIdle?.() ?? true
    switch (ir) {
      case fixed.OTK:
        this.control(ir)
        break
      case 0o030004:
        this.ttyOutput = false
        break
      case 0o030104:
        this.ttyOutput = true
        break
      case 0o070004:
        if (idle && (this.ttyOutput || this.input.length)) this.advance()
        break
      case 0o070104:
        if (idle) this.advance()
        break
      case 0o130004:
      case 0o131004:
        if (ir & 0o1000) this.a = 0
        if (idle && !this.ttyOutput && this.input.length) {
          this.a |= this.input.charCodeAt(0) & 0xff
          this.input = this.input.slice(1)
          this.advance()
        }
        break
      case 0o170004:
        if (idle && this.ttyOutput) {
          const char = String.fromCharCode(this.a & 0x7f)
          this.output = (this.output + char).slice(-8192)
          this.advance()
          this.onOutput?.(char, this.a & 0xff)
        }
        break
      default:
        throw new Error('Unsupported I/O ' + disassemble(ir, this.pc - 1))
    }
  }

  /** Execute one instruction, even after a halt. Faults leave P at the bad word. */
  step() {
    const address = this.pc & ADDR
    const ir = this.memory[address]
    const op = (ir >>> 10) & 15
    // T3/I for indirection, T1/F for single-cycle operations, T4/A otherwise.
    if (op !== 0 && op !== 12 && ir & INDIRECT) this.phase = 0x2400
    else if (op === 1 || (op === 0 && ir >>> 14 !== 1)) this.phase = 0x8800
    else this.phase = 0x1200
    this.halted = false
    this.error = null
    this.steps++
    this.advance()
    if (this.enablePending) {
      this.interruptsEnabled = true
      this.enablePending = false
    }
    try {
      if (op === 12) this.io(ir)
      else if (op !== 0) this.memoryInstruction(op, ir, address)
      else if (ir >>> 14 === 1) this.shift(ir)
      else if (ir >>> 14 === 2) this.skip(ir)
      else this.control(ir)
    } catch (e) {
      this.pc = address
      this.halted = true
      this.error = (e instanceof Error ? e.message : String(e)) + ' at ' + oct(address, 4)
    }
  }
}

type Symbols = Record<string, number>

function valueOf(text: string, labels: Symbols, base = 8): number {
  const token = text.trim().toUpperCase()
  if (!token) throw new Error('Expected an operand')
  const expression = /^([^+\-\s]+)\s*([+\-])\s*([^+\-\s]+)$/.exec(token)
  if (expression) {
    const lhs = valueOf(expression[1], labels, base)
    const rhs = valueOf(expression[3], labels, base)
    return expression[2] === '+' ? lhs + rhs : lhs - rhs
  }
  if (Object.hasOwn(labels, token)) return labels[token]
  if (/^[A-Z_]\w*$/.test(token)) throw new Error('Unknown label ' + token)
  const parts = /^([+-]?)(0X|0D|0O|')?([A-F0-9]+)$/.exec(token)
  if (!parts) throw new Error('Invalid operand ' + text)
  const radix = parts[2] === '0X' ? 16 : parts[2] === '0D' ? 10 : parts[2] ? 8 : base
  const digits = parts[3]
  if (radix === 8 && /[^0-7]/.test(digits)) throw new Error('Invalid octal number ' + text)
  if (radix === 10 && /[^0-9]/.test(digits)) throw new Error('Invalid decimal number ' + text)
  return (parts[1] === '-' ? -1 : 1) * parseInt(digits, radix)
}

function checkAddress(address: number) {
  if (!(address >= 0 && address <= ADDR)) throw new Error('Address outside core (0000–7777 octal)')
  return address
}

function encode(instruction: string, operand: string, address: number, labels: Symbols): number {
  if (['DEC', 'OCT', 'WORD'].includes(instruction)) {
    const n = valueOf(operand, labels, instruction === 'DEC' ? 10 : 8)
    if (!(n >= -SIGN && n <= WORD)) throw new Error('Value does not fit in a 16-bit word')
    return n & WORD
  }
  const indirect = instruction.endsWith('*')
  const basic = indirect ? instruction.slice(0, -1) : instruction
  const name = aliases[basic] ?? basic
  if (!indirect && Object.hasOwn(fixed, name)) {
    if (operand) throw new Error(name + ' takes no operand')
    return fixed[name]
  }
  const shift = shiftOps.indexOf(name)
  if (!indirect && shift >= 0) {
    const count = valueOf(operand, labels, 10)
    if (count < 0 || count > 63) throw new Error('Shift count must be 0–63')
    return 0o40000 | (shift << 6) | (-count & 63)
  }
  const io = ioOps.indexOf(name)
  if (!indirect && io >= 0) {
    const device = operand.toUpperCase() === 'TTY' ? 4 : valueOf(operand, labels)
    if (device < 0 || device > 0o1777) throw new Error('I/O address must be 0000–1777 octal')
    return 0o30000 | (io << 14) | device
  }
  const op = name === 'LDX' ? 13 : memoryOps.indexOf(name)
  if (op <= 0) throw new Error('Unknown instruction ' + instruction)
  const indexed = /,\s*X$/i.test(operand)
  if (op === 13 && indexed) throw new Error(name + ' cannot be indexed')
  const target = checkAddress(valueOf(operand.replace(/,\s*X$/i, ''), labels))
  if (target > OFFSET && (address & ~OFFSET) !== (target & ~OFFSET)) {
    throw new Error(
      'Address ' +
        oct(target, 4) +
        ' lies outside sector zero and the current sector. Use an indirect pointer.',
    )
  }
  return (
    (op << 10) |
    (indirect ? INDIRECT : 0) |
    (indexed || name === 'LDX' ? INDEX : 0) |
    (target > OFFSET ? SECTOR : 0) |
    (target & OFFSET)
  )
}

function parseText(src: string) {
  let data: unknown
  try {
    data = JSON.parse(src)
  } catch {
    /* report a uniform syntax error below */
  }
  if (typeof data !== 'string' || /[^\x00-\x7f]/.test(data)) {
    throw new Error('TEXT expects a double-quoted ASCII string')
  }
  return data
}

/** Small absolute two-pass assembler. All names are case-insensitive. */
export function assemble(source: string): Image {
  const labels: Symbols = Object.create(null)
  const words = new Map<number, number>()
  const pending: { line: number; address: number; instruction: string; operand: string }[] = []
  let pc = 0o100
  let line = 0
  let end = ''
  let endLine = 0
  try {
    for (const raw of source.split(/\r?\n/)) {
      line++
      // A semicolon inside TEXT belongs to the string, even after an escaped quote.
      const code = raw.replace(/"(?:\\.|[^"\\])*"|;.*/g, (part) => (part.startsWith(';') ? '' : part)).trim()
      if (!code) continue
      if (endLine) throw new Error('Unexpected statement after END')
      const label = /^([A-Za-z_]\w*)\s*:/.exec(code)
      if (label) {
        const key = label[1].toUpperCase()
        if (Object.hasOwn(labels, key)) throw new Error('Duplicate label ' + key)
        labels[key] = checkAddress(pc)
      }
      const statement = code.slice(label?.[0].length ?? 0).trim()
      if (!statement) continue
      const [token] = statement.split(/\s+/, 1)
      const instruction = token.toUpperCase()
      const operand = statement.slice(token.length).trim()
      if (instruction === 'ORG') {
        pc = checkAddress(valueOf(operand, labels))
      } else if (instruction === 'END') {
        end = operand
        endLine = line
      } else if (instruction === 'TEXT') {
        const data = parseText(operand)
        for (const ch of data) {
          pending.push({
            line,
            address: checkAddress(pc++),
            instruction: 'DEC',
            operand: String(ch.charCodeAt(0)),
          })
        }
      } else {
        const operands = ['DEC', 'OCT', 'WORD'].includes(instruction) ? operand.split(',') : [operand]
        for (const arg of operands)
          pending.push({ line, address: checkAddress(pc++), instruction, operand: arg.trim() })
      }
    }
    if (!pending.length) throw new Error('No instructions or data to assemble')
    for (const item of pending) {
      line = item.line
      if (words.has(item.address)) throw new Error('Duplicate word at ' + oct(item.address, 4))
      words.set(item.address, encode(item.instruction, item.operand, item.address, labels))
    }
    line = endLine
    const entry = end ? checkAddress(valueOf(end, labels)) : pending[0].address
    return { words, entry, labels }
  } catch (e) {
    throw new Error('Line ' + line + ' — ' + (e instanceof Error ? e.message : String(e)))
  }
}
