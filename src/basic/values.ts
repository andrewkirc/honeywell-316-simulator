import { petscii } from '../petscii'
import type { BasicIO } from './io'
import { syntax, type Expr, type Target, type Value } from './syntax'

export function number(v: Value) {
  if (typeof v !== 'number') throw Error('TYPE MISMATCH')
  if (!Number.isFinite(v)) throw Error('OVERFLOW')
  return v
}
function string(v: Value) {
  if (typeof v !== 'string') throw Error('TYPE MISMATCH')
  if (v.length > 255) throw Error('STRING TOO LONG')
  return v
}
export function quantity(v: Value, min = 0, max = 255) {
  const n = Math.trunc(number(v))
  if (n < min || n > max) throw Error('ILLEGAL QUANTITY')
  return n
}
export function display(n: number) {
  const label = String(Number(number(n).toPrecision(10))).toUpperCase()
  return label.replace(/^(-?)0\./, '$1.')
}
const signed = (n: number) => (n << 16) >> 16
const length = (n: number) => quantity(n, 0, 255)
const truth = (yes: boolean) => yes ? -1 : 0
const maxCells = 16384
const defaultFor = (name: string) => name.endsWith('$') ? '' : 0
const resultFor = (name: string, v: Value) =>
  name.endsWith('$') ? string(v) : name.endsWith('%') ? quantity(v, -32768, 32767) : number(v)

function binary(op: string, left: Value, right: Value): Value {
  if (typeof left !== typeof right) throw Error('TYPE MISMATCH')
  switch (op) {
    case '=': return truth(left === right)
    case '<>': case '><': return truth(left !== right)
    case '<': return truth(left < right)
    case '>': return truth(left > right)
    case '<=': case '=<': return truth(left <= right)
    case '>=': case '=>': return truth(left >= right)
    case '+': if (typeof left === 'string') return string(left + right)
  }
  const a = number(left), b = number(right)
  switch (op) {
    case '+': return a + b
    case '-': return a - b
    case '*': return a * b
    case '/': if (b === 0) throw Error('DIVISION BY ZERO')
      return a / b
    case '\\': case 'MOD': {
      const x = Math.round(a), y = Math.round(b)
      if (y === 0) throw Error('DIVISION BY ZERO')
      return op === 'MOD' ? x % y : Math.trunc(x / y)
    }
    case '^': if (a < 0 && !Number.isInteger(b)) throw Error('ILLEGAL QUANTITY')
      return a ** b
    case 'AND': return signed(a & b)
    case 'OR': return signed(a | b)
    case 'XOR': return signed(a ^ b)
    default: return syntax()
  }
}

interface Table { bounds: number[]; values: Value[] }
interface Formula { arg: string; value: Expr }
export class Values {
  private readonly scalars = new Map<string, Value>()
  private readonly tables = new Map<string, Table>()
  readonly functions = new Map<string, Formula>()
  private cells = 0
  private fuel = 0
  private seed = 1
  private random = 0
  stored = 0 // approximate bytes used by the listing
  constructor(private readonly io: BasicIO, private readonly id: string) { this.reseed() }

  clear() {
    this.scalars.clear()
    this.tables.clear()
    this.functions.clear()
    this.cells = 0
  }

  // An 8K PET starts with 7167 bytes free. Estimate the original storage.
  // The limit on cells stays separate, and other exhibits report cells.
  private free() {
    if (this.id !== 'pet-2001') return maxCells - this.cells - this.scalars.size
    let used = this.stored + 7 * this.scalars.size
    for (const [name, { bounds, values }] of this.tables)
      used += 5 + 2 * bounds.length + values.length * (name.endsWith('%') ? 2 : name.endsWith('$') ? 3 : 5)
    return Math.max(0, 7167 - used)
  }

  // Guard expression work separately from the statement clock. In
  // particular, a recursive DEF FN can double its work per nesting level.
  begin() { this.fuel = 4096 }

  reseed(n = Math.random() * 0x7fffffff) {
    this.seed = Math.trunc(Math.abs(n) * 65537) % 2147483646 + 1
    this.roll()
  }
  private roll() {
    this.seed = (this.seed * 16807) % 2147483647
    this.random = this.seed / 2147483647
  }

  literal(value: string) {
    return this.id === 'pet-2001' || this.id === 'c64' ? petscii(value) : value
  }

  private tickCount() { return Math.floor(performance.now() * .06) % 5184000 }
  read(name: string): Value {
    if (name === 'TI') return this.tickCount()
    if (name === 'TI$') {
      const secs = Math.floor(this.tickCount() / 60)
      return [Math.floor(secs / 3600), Math.floor(secs / 60) % 60, secs % 60].map(v => String(v).padStart(2, '0')).join('')
    }
    return this.scalars.get(name) ?? defaultFor(name)
  }
  set(name: string, value: Value) {
    if (!this.scalars.has(name) && this.cells + this.scalars.size >= maxCells) throw Error('OUT OF MEMORY')
    this.scalars.set(name, resultFor(name, value))
  }

  private makeTable(name: string, dimensions: number[]) {
    if (this.tables.has(name)) throw Error("REDIM'D ARRAY")
    if (!dimensions.length || dimensions.length > 8 || dimensions.some(n => n < 0)) throw Error('BAD SUBSCRIPT')
    const bounds = dimensions.map(n => n + 1)
    const size = bounds.reduce((a, b) => a * b, 1)
    if (this.cells + size + this.scalars.size > maxCells) throw Error('OUT OF MEMORY')
    this.cells += size
    const table = { bounds, values: new Array<Value>(size).fill(defaultFor(name)) }
    this.tables.set(name, table)
    return table
  }
  dim(t: Target) {
    this.makeTable(t.name, t.indices.map(e => Math.trunc(this.num(e))))
  }
  private element(t: Target, depth: number) {
    const indices = t.indices.map(arg => Math.trunc(number(this.eval(arg, depth + 1))))
    const table = this.tables.get(t.name) ?? this.makeTable(t.name, indices.map(() => 10))
    const { bounds, values } = table
    if (bounds.length !== indices.length) throw Error('BAD SUBSCRIPT')
    let offset = 0
    for (let i = 0; i < indices.length; i++) {
      const n = indices[i]
      if (n < 0 || n >= bounds[i]) throw Error('BAD SUBSCRIPT')
      offset = offset * bounds[i] + n
    }
    return { values, offset }
  }
  store(t: Target, value: Value) {
    if (!t.indices.length) return this.set(t.name, value)
    const { values, offset } = this.element(t, 0)
    values[offset] = resultFor(t.name, value)
  }

  num(e: Expr) { return number(this.eval(e)) }
  eval(e: Expr, depth = 0): Value {
    if (depth > 128 || --this.fuel < 0) throw Error('FORMULA TOO COMPLEX')
    let result: Value
    switch (e.kind) {
      case 'literal': return typeof e.value === 'string' ? this.literal(e.value) : number(e.value)
      case 'read': {
        if (!e.target.indices.length) return this.read(e.target.name)
        const { values, offset } = this.element(e.target, depth)
        return values[offset]
      }
      case 'unary': {
        const n = number(this.eval(e.value, depth + 1))
        return e.op === '-' ? -n : e.op === 'NOT' ? signed(~n) : n
      }
      case 'binary':
        result = binary(e.op, this.eval(e.left, depth + 1), this.eval(e.right, depth + 1))
        break
      case 'call':
        result = this.call(e.fn, e.args.map(arg => this.eval(arg, depth + 1)), depth + 1)
        break
    }
    return typeof result === 'string' ? string(result) : number(result)
  }

  private call(fn: string, args: Value[], depth: number): Value {
    const [a, b, c] = args
    function arity(min: number, max = min) {
      if (args.length < min || args.length > max) syntax()
    }
    switch (fn) {
      case 'INKEY$': arity(0); return this.io.getKey()
      case 'PI': arity(0); return Math.PI
      case 'RND':
        arity(0,1)
        if (a === undefined || number(a) > 0) this.roll()
        else if (number(a) < 0) this.reseed(number(a))
        return this.random
      case 'LEFT$': arity(2); return string(a).slice(0, length(number(b)))
      case 'RIGHT$': arity(2); return string(a).slice(Math.max(0, string(a).length - length(number(b))))
      case 'MID$': {
        arity(2, 3)
        const start = quantity(b, 1) - 1
        return string(a).slice(start, c === undefined ? undefined : start + length(number(c)))
      }
      case 'INSTR': {
        arity(2, 3)
        if (c === undefined) return string(a).indexOf(string(b)) + 1
        return string(b).indexOf(string(c), quantity(a, 1) - 1) + 1
      }
      case 'STRING$': {
        arity(2)
        const ch = typeof b === 'string' ? b[0] : String.fromCharCode(quantity(b))
        if (!ch) throw Error('ILLEGAL QUANTITY')
        return ch.repeat(quantity(a))
      }
      case 'SCRN': arity(2); return this.io.device(fn, [number(a), number(b)])
    }
    arity(1)
    if (fn.startsWith('FN')) {
      const body = this.functions.get(fn)
      if (!body) throw Error("UNDEF'D FUNCTION")
      const old = this.scalars.get(body.arg)
      this.set(body.arg, a)
      try { return resultFor(fn, this.eval(body.value, depth + 1)) }
      finally {
        if (old === undefined) this.scalars.delete(body.arg)
        else this.scalars.set(body.arg, old)
      }
    }
    switch (fn) {
      case 'ASC': if (!string(a).length) throw Error('ILLEGAL QUANTITY')
        return string(a).charCodeAt(0) & 255
      case 'LEN': return string(a).length
      case 'VAL': return Number(/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:E[+-]?\d+)?/i.exec(string(a).trim())?.[0] ?? 0)
      case 'FRE': return this.free()
    }
    const n = number(a)
    switch (fn) {
      case 'ABS': return Math.abs(n)
      case 'ATN': return Math.atan(n)
      case 'COS': return Math.cos(n)
      case 'EXP': return Math.exp(n)
      case 'FIX': return Math.trunc(n)
      case 'INT': return Math.floor(n)
      case 'CINT': return quantity(Math.round(n), -32768, 32767)
      case 'CDBL': case 'CSNG': return n
      case 'LOG': if (n <= 0) throw Error('ILLEGAL QUANTITY')
        return Math.log(n)
      case 'SGN': return Math.sign(n)
      case 'SIN': return Math.sin(n)
      case 'SQR': if (n < 0) throw Error('ILLEGAL QUANTITY')
        return Math.sqrt(n)
      case 'TAN': return Math.tan(n)
      case 'CHR$': return String.fromCharCode(quantity(n))
      case 'HEX$': return (n & 65535).toString(16).toUpperCase()
      case 'OCT$': return (n & 65535).toString(8)
      case 'SPACE$': case 'SPC': return ' '.repeat(length(n))
      case 'TAB': return ' '.repeat(Math.max(0, quantity(n) - (this.id === 'apple-ii' ? 1 : 0) - this.io.column()))
      case 'STR$': return (n < 0 ? '' : ' ') + display(n)
      case 'PEEK': return this.io.peek(quantity(n, -32768, 65535))
      case 'PDL': case 'POS': return this.io.device(fn, [n])
      default: return syntax()
    }
  }
}
