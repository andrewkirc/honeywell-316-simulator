import type { Assembly } from './computer'
import { hex, instructions, size, type Mode } from './mos6502-opcodes'

type Tokens = string[]
type Statement =
  | { kind: 'constant'; name: string; value: Tokens }
  | { kind: 'origin'; value: Tokens }
  | { kind: 'data'; width: 1 | 2; values: (number | Tokens)[] }
  | { kind: 'instruction'; name: string; mode: Mode; wide?: Mode; operand: Tokens }

interface Line {
  number: number
  address: number
  label?: string
  statement?: Statement
}

const identifier = /^[A-Z_][\w.]*$/
const quoted = /^(?:'[^']*'|"[^"]*")$/

function character(c: string) {
  const byte = c.charCodeAt(0)
  if (byte > 255) throw Error('Character does not fit in one byte')
  return byte
}

function expression(tokens: Tokens, resolve: (name: string) => number, pc?: number) {
  let i = 0
  function term(depth: number): number {
    if (depth > 64) throw Error('Expression is nested too deeply')
    const token = tokens[i++]
    if (!token) throw Error('Expected a value')
    if (token === '+' || token === '-') return (token === '-' ? -1 : 1) * term(depth + 1)
    if (token === '(') {
      const value = sum(depth + 1)
      if (tokens[i++] !== ')') throw Error('Missing closing parenthesis')
      return value
    }
    if (token === '*') {
      if (pc === undefined) throw Error('Current address is unavailable in a constant')
      return pc
    }
    if (identifier.test(token)) return resolve(token)
    if (quoted.test(token) && token.length === 3) return character(token[1])
    if (/^\$[0-9A-F]+$/.test(token)) return parseInt(token.slice(1), 16)
    if (/^%[01]+$/.test(token)) return parseInt(token.slice(1), 2)
    if (/^\d+$/.test(token)) return Number(token)
    throw Error('Invalid value ' + token)
  }
  function sum(depth: number): number {
    const part = tokens[i]
    if (part === '<' || part === '>') i++
    let n = term(depth)
    if (!Number.isSafeInteger(n)) throw Error('Value out of range')
    while (tokens[i] === '+' || tokens[i] === '-') {
      const sign = tokens[i++] === '+' ? 1 : -1
      const next = term(depth)
      n += sign * next
      if (!Number.isSafeInteger(next) || !Number.isSafeInteger(n)) throw Error('Value out of range')
    }
    if (part === '<') return n & 0xff
    if (part === '>') return (n >>> 8) & 0xff
    return n
  }
  const n = sum(0)
  if (i !== tokens.length) throw Error('Unexpected token ' + tokens[i])
  return n
}

function data(name: string, tokens: Tokens): Statement {
  const values: (number | Tokens)[] = []
  let start = 0
  for (let i = 0; i <= tokens.length; i++) {
    if (i < tokens.length && tokens[i] !== ',') continue
    const arg = tokens.slice(start, i)
    if (!arg.length) throw Error('Missing data after ' + (start ? 'comma' : name))
    if (name !== '.WORD' && arg.length === 1 && quoted.test(arg[0])) {
      for (const c of arg[0].slice(1, -1)) values.push(character(c))
    } else if (name === '.TEXT') throw Error('.text needs a quoted string')
    else values.push(arg)
    start = i + 1
  }
  return { kind: 'data', width: name === '.WORD' ? 2 : 1, values }
}

function instruction(name: string, tokens: Tokens): Statement {
  const forms = instructions.get(name)
  if (!forms) throw Error('Unknown instruction ' + name)
  let mode: Mode, wide: Mode | undefined, operand = tokens
  if (forms.acc !== undefined && (!tokens.length || (tokens.length === 1 && tokens[0] === 'A'))) {
    mode = 'acc'
    operand = []
  } else if (!tokens.length) mode = 'imp'
  else if (tokens[0] === '#') {
    mode = 'imm'
    operand = tokens.slice(1)
  } else if (forms.rel !== undefined) mode = 'rel'
  else if (tokens[0] === '(') {
    const suffix = tokens.slice(-3).join('')
    if (suffix === ',X)') mode = 'indx'
    else if (suffix === '),Y') mode = 'indy'
    else if (tokens.at(-1) === ')') mode = 'ind'
    else throw Error('Invalid indirect operand for ' + name)
    operand = tokens.slice(1, mode === 'ind' ? -1 : -3)
  } else {
    let short: Mode = 'zp', long: Mode = 'abs'
    if (tokens.at(-2) === ',') {
      if (tokens.at(-1) === 'X') { short = 'zpx'; long = 'absx' }
      else if (tokens.at(-1) === 'Y') { short = 'zpy'; long = 'absy' }
      else throw Error('Expected X or Y after comma')
      operand = tokens.slice(0, -2)
    }
    // Retain an explicit four-digit absolute address, even on page zero.
    const absolute = operand.length === 1 && /^\$[0-9A-F]{4}$/.test(operand[0])
    if (forms[short] === undefined || (absolute && forms[long] !== undefined)) mode = long
    else {
      mode = short
      if (forms[long] !== undefined) wide = long
    }
  }
  if (forms[mode] === undefined || (size[mode] > 1 && !operand.length)) {
    throw Error('Invalid operand for ' + name)
  }
  return { kind: 'instruction', name, mode, wide, operand }
}

function parse(source: string, number: number): Line {
  // Quoted strings are indivisible, so even ',' and ';' work as characters.
  const tokens: Tokens = []
  for (const token of source.match(/'[^']*'|"[^"]*"|;.*|\.[a-z]+|[a-z_][\w.]*|\$[\da-f]+|%[01]+|\d+|\S/gi) ?? []) {
    if (token.startsWith(';')) break
    if (token === "'" || token === '"') throw Error('Unclosed quote')
    tokens.push(quoted.test(token) ? token : token.toUpperCase())
  }
  const line: Line = { number, address: 0 }
  if (tokens[1] === ':' || tokens[1] === '=') {
    const [name, op] = tokens.splice(0, 2)
    if (!identifier.test(name)) throw Error('Invalid symbol ' + name)
    if (op === '=') {
      line.statement = { kind: 'constant', name, value: tokens }
      return line
    }
    line.label = name
  }
  const name = tokens.shift()
  if (name === '.ORG') line.statement = { kind: 'origin', value: tokens }
  else if (name === '.BYTE' || name === '.WORD' || name === '.TEXT') line.statement = data(name, tokens)
  else if (name) line.statement = instruction(name, tokens)
  return line
}

function address(n: number, max = 0xffff) {
  if (n < 0 || n > max) throw Error(max === 255 ? 'Address outside zero page' : 'Address outside $0000–$FFFF')
  return n
}

function dataValue(n: number, width: number) {
  const limit = width === 1 ? 256 : 65536
  if (n < -limit / 2 || n >= limit) throw Error('Value does not fit in ' + (8 * width) + ' bits')
  return n & (limit - 1)
}

/** Absolute assembly with forward references. Start with the shortest legal
 * encodings and repeat layout only when a zero-page operand needs widening. */
export function assemble(source: string): Assembly {
  const lines: Line[] = []
  const names = new Set<string>()
  const constants = new Map<string, Tokens>()
  const symbols = new Map<string, number>()
  const resolving = new Set<string>()
  const words = new Map<number, number>()
  let number = 1

  function resolve(name: string): number {
    const known = symbols.get(name)
    if (known !== undefined) return known
    const value = constants.get(name)
    if (!value) throw Error('Unknown symbol ' + name)
    if (resolving.has(name)) throw Error('Circular definition of ' + name)
    if (resolving.size >= 128) throw Error('Too many nested constants')
    resolving.add(name)
    const n = expression(value, resolve)
    resolving.delete(name)
    symbols.set(name, n)
    return n
  }

  try {
    for (const [i, raw] of source.split(/\r\n?|\n/).entries()) {
      number = i + 1
      const line = parse(raw, number)
      const s = line.statement
      const name = s?.kind === 'constant' ? s.name : line.label
      if (name) {
        if (names.has(name)) throw Error('Duplicate symbol ' + name)
        names.add(name)
        if (s?.kind === 'constant') constants.set(name, s.value)
      }
      if (s || line.label) lines.push(line)
    }

    let changed: boolean
    do {
      let pc = 0x0800
      symbols.clear()
      for (const line of lines) {
        number = line.number
        line.address = pc
        if (line.label) symbols.set(line.label, address(pc))
        const s = line.statement
        if (s?.kind === 'origin') pc = address(expression(s.value, resolve, pc))
        if (s?.kind === 'data') pc += s.width * s.values.length
        if (s?.kind === 'instruction') pc += size[s.mode]
        if (pc > 0x10000) throw Error('Program extends past $FFFF')
      }
      changed = false
      for (const line of lines) {
        number = line.number
        const s = line.statement
        if (s?.kind === 'constant') resolve(s.name)
        if (s?.kind === 'instruction' && s.wide && expression(s.operand, resolve, line.address) > 255) {
          s.mode = s.wide
          s.wide = undefined
          changed = true
        }
      }
    } while (changed)

    for (const line of lines) {
      number = line.number
      let pc = line.address
      const put = (n: number) => {
        if (words.has(pc)) throw Error('Overlapping data at ' + hex(pc, 4))
        words.set(pc++, n & 0xff)
      }
      const s = line.statement
      if (s?.kind === 'data') {
        for (const arg of s.values) {
          const n = typeof arg === 'number' ? arg : dataValue(expression(arg, resolve, pc), s.width)
          put(n)
          if (s.width === 2) put(n >>> 8)
        }
      } else if (s?.kind === 'instruction') {
        const { name, mode, operand } = s
        put(instructions.get(name)![mode]!)
        if (size[mode] === 1) continue
        let n = expression(operand, resolve, line.address)
        if (mode === 'rel') {
          n = (address(n) - (line.address + 2)) & 0xffff
          if (n > 127 && n < 0xff80) throw Error('Branch out of range (−128 to +127 bytes)')
        } else if (mode === 'imm') n = dataValue(n, 1)
        else address(n, size[mode] === 2 ? 255 : 65535)
        put(n)
        if (size[mode] === 3) put(n >>> 8)
      }
    }
  } catch (error) {
    throw Error('Line ' + number + ' · ' + (error as Error).message)
  }
  if (!words.size) throw Error('Line 1 · Add at least one instruction or data byte')
  return { words, start: words.keys().next().value! }
}
