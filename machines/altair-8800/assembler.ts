import type { Assembly } from '../../src/computer'
import { instructions } from './opcodes'

export const ramSize = 0x1000
const precedence = new Map([
  ['|', 1], ['^', 2], ['&', 3], ['<<', 4], ['>>', 4],
  ['+', 5], ['-', 5], ['*', 6], ['/', 6], ['%', 6],
])

function number(text: string) {
  if (/^0X[\dA-F]+$/.test(text)) return parseInt(text.slice(2), 16)
  if (/^\d[\dA-F]*H$/.test(text)) return parseInt(text.slice(0, -1), 16)
  if (/^[01]+B$/.test(text)) return parseInt(text.slice(0, -1), 2)
  if (/^0B[01]+$/.test(text)) return parseInt(text.slice(2), 2)
  if (/^[0-7]+[OQ]$/.test(text)) return parseInt(text.slice(0, -1), 8)
  if (/^\d+D?$/.test(text)) return parseInt(text, 10)
  throw Error('Invalid number ' + text)
}

function expression(text: string, pc: number, symbols: Map<string, number>) {
  const tokens = text.match(/'[^']'|"[^"]"|[\w.]+|<<|>>|\S/g) ?? []
  let cursor = 0
  function read(min = 1, depth = 0): number {
    if (depth > 64) throw Error('Expression is nested too deeply')
    const raw = tokens[cursor++]
    if (!raw) throw Error('Expected a value')
    const token = raw.toUpperCase()
    let n: number
    if (token === '(') {
      n = read(1, depth + 1)
      if (tokens[cursor++] !== ')') throw Error('Missing closing parenthesis')
    } else if (token === '-' || token === '+' || token === '~') {
      const term = read(7, depth + 1)
      n = token === '-' ? -term : token === '~' ? ~term : term
    } else if (token === '$') n = pc
    else if (/^\d/.test(token)) n = number(token)
    else if (/^['"]/.test(token) && raw.length === 3) n = raw.charCodeAt(1)
    else if (symbols.has(token)) n = symbols.get(token)!
    else throw Error('Unknown symbol ' + raw)
    while ((precedence.get(tokens[cursor]) ?? 0) >= min) {
      const op = tokens[cursor++]
      const b = read(precedence.get(op)! + 1, depth + 1)
      if ((op === '/' || op === '%') && b === 0) throw Error('Division by zero')
      switch (op) {
        case '+': n += b; break
        case '-': n -= b; break
        case '*': n *= b; break
        case '/': n = Math.trunc(n / b); break
        case '%': n %= b; break
        case '|': n |= b; break
        case '&': n &= b; break
        case '^': n ^= b; break
        case '<<': n <<= b; break
        case '>>': n >>= b; break
      }
      if (!Number.isSafeInteger(n)) throw Error('Value out of range')
    }
    if (!Number.isSafeInteger(n)) throw Error('Value out of range')
    return n
  }
  const value = read()
  if (cursor !== tokens.length) throw Error('Unexpected token ' + tokens[cursor])
  return value
}

// Split outside quotes only, so DB 'ICE, ICE; ICE' needs no escaping.
function parse(raw: string) {
  const parts: string[] = []
  let quote = '', field = ''
  for (const c of raw) {
    if (!quote && c === ';') break
    if (!quote && c === ',') {
      parts.push(field.trim())
      field = ''
      continue
    }
    if (quote === c) quote = ''
    else if (!quote && (c === '"' || c === "'")) quote = c
    field += c
  }
  if (quote) throw Error('Unclosed quote')
  parts.push(field.trim())
  const first = parts.shift()!
  const match = /^(?:([a-z_][\w.]*)(?:\s*:\s*|\s+(?=equ\b)))?(?:\.?([a-z]\w*)(?:\s+(.*))?)?$/i.exec(first)
  if (!match) throw Error('Expected an instruction or a label ending with a colon')
  const [, label, mnemonic, firstArg] = match
  if (firstArg) parts.unshift(firstArg)
  else if (parts.length) throw Error('Missing first operand')
  if (parts.some(x => !x)) throw Error('Missing operand')
  return { label: label?.toUpperCase(), op: mnemonic?.toUpperCase(), args: parts }
}

function bounded(value: number, max: number) {
  if (value > max || value < -((max + 1) / 2)) throw Error('Value does not fit in ' + (max === 255 ? '8' : '16') + ' bits')
  return value & max
}

/** Absolute two-pass assembler. Layout directives take already defined values. */
export function assemble(source: string): Assembly {
  const symbols = new Map<string, number>()
  const words = new Map<number, number>()
  let start: number | undefined
  const lines = source.split(/\r\n?|\n/)
  for (const emit of [false, true]) {
    let pc = 0
    for (const [i, line] of lines.entries()) {
      try {
        const { label, op, args } = parse(line)
        const value = (arg: string) => expression(arg, pc, symbols)
        const one = () => {
          if (args.length !== 1) throw Error(op + ' needs one operand')
          return value(args[0])
        }
        const put = (n: number) => {
          if (pc >= ramSize) throw Error('Past end of 4 KB RAM at 0FFFH')
          if (emit) {
            if (words.has(pc)) throw Error('Overlapping data at ' + pc.toString(16).toUpperCase() + 'H')
            words.set(pc, n & 255)
          }
          pc++
        }
        if (label && !emit) {
          if (symbols.has(label)) throw Error('Duplicate symbol ' + label)
          symbols.set(label, op === 'EQU' ? one() : pc)
        }
        if (!op) continue
        if (op === 'EQU') {
          if (!label) throw Error('EQU needs a name on the left')
        } else if (op === 'ORG') {
          pc = one()
          if (pc < 0 || pc >= ramSize) throw Error('Origin outside 0000H–0FFFH')
        } else if (op === 'END') {
          if (emit && args.length) {
            start = one()
            if (start < 0 || start >= ramSize) throw Error('Entry point outside 0000H–0FFFH')
          }
          break
        } else if (op === 'DS') {
          const count = one()
          if (count < 0 || count > ramSize - pc) throw Error('Reservation outside 4 KB RAM')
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
          const forms = instructions.get(op)
          if (!forms) throw Error('Unknown instruction ' + op)
          if (op === 'RST') {
            const n = emit ? one() : 0
            if (n < 0 || n > 7) throw Error('RST vector must be 0 to 7')
            put(0xc7 + 8 * n)
            continue
          }
          const form = forms.find(f => args.length === f.fixed.length + +(f.size > 1)
            && f.fixed.every((arg, j) => args[j].toUpperCase() === arg))
          if (!form) throw Error('Invalid operands for ' + op)
          const n = form.size > 1 && emit ? bounded(value(args.at(-1)!), form.size === 2 ? 255 : 65535) : 0
          put(form.code)
          if (form.size >= 2) put(n)
          if (form.size === 3) put(n >>> 8)
        }
      } catch (error) {
        throw Error('Line ' + (i + 1) + ' · ' + (error as Error).message)
      }
    }
  }
  if (!words.size) throw Error('Line 1 · Add at least one instruction or data byte')
  return { words, start: start ?? words.keys().next().value! }
}
