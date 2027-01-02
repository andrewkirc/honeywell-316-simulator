import type { Assembly } from './computer'
import { forms, hex } from './z80-opcodes'

type Evaluate = (arg: string) => number

function expression(text: string, pc: number, lookup: Evaluate) {
  const tokens = text.match(/'[^']*'|"[^"]*"|[\w.]+|\S/g) ?? []
  let cursor = 0
  function term(depth: number): number {
    if (depth > 64) throw Error('Expression is nested too deeply')
    const raw = tokens[cursor++]
    if (!raw) throw Error('Expected a value')
    const token = raw.toUpperCase()
    if (token === '(') {
      const n = sum(depth + 1)
      if (tokens[cursor++] !== ')') throw Error('Missing closing parenthesis')
      return n
    }
    if (token === '+' || token === '-') return (token === '-' ? -1 : 1) * term(depth + 1)
    if (token === '$') return pc
    if (/^['"]/.test(raw)) {
      if (raw.length !== 3) throw Error('Expected one character')
      return raw.charCodeAt(1)
    }
    if (/^\d[\dA-F]*H$/.test(token)) return parseInt(token.slice(0, -1), 16)
    if (/^0X[\dA-F]+$|^0B[01]+$|^\d+$/.test(token)) return Number(token)
    if (/^[01]+B$/.test(token)) return parseInt(token.slice(0, -1), 2)
    if (/^[A-Z_][\w.]*$/.test(token)) return lookup(token)
    throw Error('Invalid value ' + raw)
  }
  function sum(depth: number) {
    let value = term(depth)
    while (tokens[cursor] === '+' || tokens[cursor] === '-') {
      const sign = tokens[cursor++] === '+' ? 1 : -1
      value += sign * term(depth)
    }
    if (!Number.isSafeInteger(value)) throw Error('Value out of range')
    return value
  }
  const result = sum(0)
  if (cursor !== tokens.length) throw Error('Unexpected token ' + tokens[cursor])
  return result
}

function parse(raw: string) {
  const args: string[] = []
  let quote = '', field = ''
  for (const c of raw) {
    if (!quote && c === ';') break
    if (!quote && c === ',') {
      args.push(field.trim())
      field = ''
      continue
    }
    if (quote === c) quote = ''
    else if (!quote && (c === '"' || (c === "'" && !/^AF$/i.test(field.trim())))) quote = c
    field += c
  }
  if (quote) throw Error('Unclosed quote')
  args.push(field.trim())
  const match = /^(?:([a-z_][\w.]*)(?:\s*:\s*|\s+(?=equ\b)))?(?:\.?([a-z]\w*)(?:\s+(.*))?)?$/i.exec(args.shift()!)
  if (!match) throw Error('Expected an instruction or a label ending with a colon')
  const [, name, mnemonic, firstArg] = match
  if (firstArg) args.unshift(firstArg)
  else if (args.length) throw Error('Missing first operand')
  if (args.some(x => !x)) throw Error('Missing operand')
  return { label: name?.toUpperCase(), op: mnemonic?.toUpperCase(), args }
}

function bounded(n: number, max: number) {
  if (n > max || n < -((max + 1) / 2)) throw Error('Value does not fit in ' + (max === 255 ? '8' : '16') + ' bits')
  return n & max
}

const register = /^(?:[ABCDEFHLIR]|AF'?|BC|DE|HL|SP|I[XY][HL]?)$/
const condition = /^(?:NZ|Z|NC|C|PO|PE|P|M)$/

function instruction(op: string, args: string[], pc: number, evaluate?: Evaluate) {
  // Normalize operands without evaluating addresses during layout. A bare
  // register, a constant and an indirect address must never match each other.
  const value = evaluate ?? (() => 0)
  let immediate = 0, displacement = 0
  const operands = args.map((raw, i) => {
    const upper = raw.toUpperCase()
    if (i === 0 && ['BIT', 'RES', 'SET', 'IM', 'RST'].includes(op)) {
      const n = value(raw)
      if (op === 'RST') {
        if (n < 0 || n > 56 || n % 8) throw Error('RST needs a multiple of 8 from 00H to 38H')
        return hex(n, 2)
      }
      if (op === 'IM') {
        if (n < 0 || n > 2) throw Error('Interrupt mode must be 0, 1 or 2')
      } else if (n < 0 || n > 7) throw Error('Bit number must be 0 to 7')
      return String(n)
    }
    const branch = op === 'JR' || op === 'JP' || op === 'CALL' || op === 'DJNZ'
    if (i === 0 && (op === 'RET' || (branch && args.length === 2)) && condition.test(upper)) return upper
    // A direct branch destination is always a symbol or expression. This
    // also permits short local labels such as "L: DJNZ L".
    if (!branch && register.test(upper)) return upper
    if (raw.startsWith('(') && raw.endsWith(')')) {
      const inner = raw.slice(1, -1).trim()
      const indexed = /^(IX|IY)\s*([+-].+)?$/i.exec(inner)
      if (indexed && op !== 'JP') {
        displacement = indexed[2] ? value(indexed[2]) : 0
        if (displacement < -128 || displacement > 127) throw Error('Index displacement out of range')
        return '(' + indexed[1].toUpperCase() + '+d)'
      }
      if (register.test(inner.toUpperCase())) return '(' + inner.toUpperCase() + ')'
      immediate = value(inner)
      return '(n)'
    }
    immediate = value(raw)
    if (op === 'OUT' && i === 1 && immediate === 0) return '0'
    return 'n'
  })
  const key = op + (args.length ? ' ' + operands.join(',') : '')
  const form = forms.get(key)
  if (!form) throw Error('Unknown instruction or invalid operands for ' + op)
  const bytes = [...form.opcode]
  if (form.template.includes('+d')) bytes.splice(2, 0, displacement & 255)
  if (form.template.includes('nn')) {
    const word = bounded(immediate, 0xffff)
    bytes.push(word & 255, word >>> 8)
  } else if (form.template.includes('n')) {
    bytes.push(bounded(immediate, 255))
  } else if (form.template.includes('e')) {
    if (immediate < 0 || immediate > 0xffff) throw Error('Branch target outside 0000H–0FFFFH')
    const delta = (immediate - (pc + 2)) & 0xffff
    if (evaluate && delta > 127 && delta < 0xff80) throw Error('Relative branch out of range')
    bytes.push(delta & 255)
  }
  return bytes
}

/** Two passes, with lazy EQU resolution to allow forward references. */
export function assemble(source: string): Assembly {
  const words = new Map<number, number>()
  const symbols = new Map<string, number>()
  const constants = new Map<string, { text: string, pc: number, line: number }>()
  const resolving = new Set<string>()
  function lookup(name: string): number {
    if (symbols.has(name)) return symbols.get(name)!
    const def = constants.get(name)
    if (!def) throw Error('Unknown symbol ' + name)
    if (resolving.has(name)) throw Error('Circular EQU definition for ' + name)
    resolving.add(name)
    const n = expression(def.text, def.pc, lookup)
    resolving.delete(name)
    symbols.set(name, n)
    return n
  }
  let start: number | undefined
  const lines = source.split(/\r\n?|\n/)
  let line = 1
  try {
    for (const emit of [false, true]) {
      let pc = 0
      for (const [i, raw] of lines.entries()) {
        line = i + 1
        const { label, op, args } = parse(raw)
        const value = (s: string) => expression(s, pc, lookup)
        const one = () => {
          if (args.length !== 1) throw Error(op + ' needs one operand')
          return args[0]
        }
        const put = (n: number) => {
          if (pc >= 65536) throw Error('Past end of 64 KB memory')
          if (emit) {
            if (words.has(pc)) throw Error('Overlapping data at ' + hex(pc, 4))
            words.set(pc, n & 255)
          }
          pc++
        }
        if (label && !emit) {
          if (symbols.has(label) || constants.has(label)) throw Error('Duplicate symbol ' + label)
          if (op === 'EQU') constants.set(label, { text: one(), pc, line })
          else symbols.set(label, pc)
        }
        if (!op) continue
        if (op === 'EQU') {
          if (!label) throw Error('EQU needs a name on the left')
        } else if (op === 'ORG') {
          pc = value(one())
          if (pc < 0 || pc > 65535) throw Error('Origin outside 0000H–0FFFFH')
        } else if (op === 'END') {
          if (emit && args.length) {
            start = value(one())
            if (start < 0 || start > 65535) throw Error('Entry point outside 0000H–0FFFFH')
          }
          break
        } else if (op === 'DS') {
          const count = value(one())
          if (count < 0 || count > 65536 - pc) throw Error('Reservation outside 64 KB memory')
          for (let j = 0; j < count; j++) put(0)
        } else if (op === 'DB' || op === 'DW') {
          if (!args.length) throw Error('Missing data')
          for (const arg of args) {
            if (op === 'DB' && /^(?:'[^']*'|"[^"]*")$/.test(arg)) {
              for (const c of arg.slice(1, -1)) put(bounded(c.charCodeAt(0), 255))
            } else {
              const n = emit ? bounded(value(arg), op === 'DB' ? 255 : 65535) : 0
              put(n)
              if (op === 'DW') put(n >>> 8)
            }
          }
        } else {
          const bytes = instruction(op, args, pc, emit ? value : undefined)
          for (const byte of bytes) put(byte)
        }
      }
      if (!emit) {
        for (const [name, def] of constants) {
          line = def.line
          lookup(name)
        }
      }
    }
  } catch (error) {
    throw Error('Line ' + line + ' · ' + (error as Error).message)
  }
  if (!words.size) throw Error('Line 1 · Add at least one instruction or data byte')
  return { words, start: start ?? words.keys().next().value! }
}
