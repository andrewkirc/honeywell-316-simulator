import type { BasicIO } from './io'
import { parse, splitInput, syntax, lastNumber, maxLine, type Line, type Statement, type Value, type Target } from './syntax'
import { Values, display, number, quantity } from './values'

type Cursor = { lines: Line[]; row: number; index: number }
type Frame =
  | { kind: 'SUB' | 'WHILE', resume: Cursor }
  | { kind: 'FOR', resume: Cursor, name: string, step: number, limit: number }
type Input = Extract<Statement, { op: 'INPUT' }>
type State = 'ready' | 'running' | 'input' | 'stopped'
const maxSource = 65536
const maxLines = 4096
const maxFrames = 128

function formatError(e: unknown, line?: number) {
  const message = e instanceof Error ? e.message : 'SYNTAX'
  return '?' + message + ' ERROR' + (line === undefined ? '' : ' IN ' + line)
}

function numbered(text: string) {
  const match = /^(\d+)\s*(.*)$/.exec(text)
  if (!match) syntax()
  const line = Number(match[1])
  if (line > lastNumber) throw Error('ILLEGAL LINE NUMBER')
  try {
    return { line, body: match[2] ? parse(match[2], line) : undefined }
  } catch (e) { throw Error(formatError(e, line)) }
}

function first(lines: Line[], row = 0): Cursor { return { lines, row, index: 0 } }
function advance(pos: Cursor) {
  if (++pos.index >= pos.lines[pos.row].code.length) {
    pos.row++
    pos.index = 0
  }
}
function listingLine(line: Line) { return line.number + ' ' + line.text }

/** A tick executes bounded statements. The host handles echo, READY and
 * hardware, and can interrupt even an infinite GOTO between animation frames. */
export class Basic {
  state: State = 'ready'
  line?: number
  error = ''
  private readonly values: Values
  private readonly frames: Frame[] = []
  private lines: Line[] = []
  private readonly rows = new Map<number, number>()
  private readonly data: { line: number; value: string }[] = []
  private afterWhile = new WeakMap<Statement, Cursor>()
  private dataIndex = 0
  private pc: Cursor = first([])
  private paused?: { pc: Cursor; input?: Input; line?: number }
  private listing?: { row: number; last: number }
  private pending?: Input
  private output = 0

  constructor(private readonly io: BasicIO, private readonly id: string) {
    this.values = new Values(io, id)
  }

  source() { return this.lines.map(listingLine).join('\n') }

  /** Replace the stored listing atomically. No program is executed. */
  load(source: string) {
    if (source.length > maxSource) throw Error('PROGRAM TOO LONG')
    const lines = new Map<number, Line>()
    for (const row of source.replace(/^\uFEFF/, '').split(/\r\n?|\n/)) {
      const text = row.trim()
      if (!text) continue
      const { line, body } = numbered(text)
      if (body) lines.set(line, body)
      else lines.delete(line)
    }
    this.install([...lines.values()])
  }

  private install(lines: Line[]) {
    if (lines.length > maxLines || lines.map(listingLine).join('\n').length > maxSource) throw Error('PROGRAM TOO LONG')
    this.lines = lines.sort((a,b) => a.number! - b.number!)
    this.rows.clear()
    this.data.length = 0
    this.afterWhile = new WeakMap()
    this.indexLoops(this.lines)
    this.lines.forEach((row, i) => {
      const line = row.number!
      this.rows.set(line, i)
      for (const s of row.code) if (s.op === 'DATA')
        for (const value of s.values) this.data.push({ line, value })
    })
    // Each stored line has a link, a number and a closing zero.
    this.values.stored = lines.reduce((n, line) => n + line.text.length + 5, 0)
    this.clear()
    this.pc = first([])
    this.error = ''
    this.line = undefined
    this.state = 'ready'
  }

  private indexLoops(lines: Line[]) {
    const open: Statement[] = []
    lines.forEach((line, row) => {
      line.code.forEach((op, index) => {
        if (op.op === 'WHILE') open.push(op)
        if (op.op === 'WEND' && open.length) {
          const after = { lines, row, index }
          advance(after)
          this.afterWhile.set(open.pop()!, after)
        }
      })
    })
  }

  private clear() {
    this.frames.length = 0
    this.values.clear()
    this.dataIndex = 0
    this.pending = this.paused = this.listing = undefined
  }

  /** The keyboard owner echoes the submitted line. Immediate commands, just
   * like stored programs, are clocked by tick so a direct loop is stoppable. */
  submit(line: string) {
    if (this.state === 'running') return
    this.error = ''
    try {
      if (line.length > maxLine || /[\r\n]/.test(line)) throw Error('LINE TOO LONG')
      if (this.state === 'input' && this.pending) return this.answer(line)
      const text = line.trim()
      this.line = undefined
      if (!text) return
      if (/^\d/.test(text)) {
        const { line, body } = numbered(text)
        const lines = this.lines.filter(row => row.number !== line)
        if (body) lines.push(body)
        return this.install(lines)
      }
      const command = parse(text)
      this.pc = first([command])
      this.indexLoops(this.pc.lines)
      this.state = 'running'
    } catch (e) { this.fail(e) }
  }

  private print(text: string) {
    this.output += text.length
    if (this.output > 8192) throw Error('STRING TOO LONG')
    this.io.print(text)
  }

  private fail(e: unknown) {
    this.state = 'ready'
    this.error = e instanceof Error && e.message.startsWith('?') ? e.message : formatError(e, this.line)
    this.listing = this.pending = this.paused = undefined
    this.frames.length = 0
    this.io.print(this.error + '\n')
  }

  stop() {
    if (this.state !== 'running' && this.state !== 'input') return
    this.paused = { pc: { ...this.pc }, input: this.pending, line: this.line }
    this.pending = this.listing = undefined
    this.state = 'stopped'
    this.io.print('BREAK' + (this.line === undefined ? '' : ' IN ' + this.line) + '\n')
  }

  tick(budget: number) {
    this.output = 0
    const count = Math.min(Math.trunc(budget), 1000)
    try {
      for (let i = 0; i < count && this.state === 'running' && this.output < 2048; i++) {
        if (this.listing) {
          const row = this.lines[this.listing.row]
          if (row && row.number! <= this.listing.last) {
            this.print(this.values.literal(listingLine(row)) + '\n')
            this.listing.row++
            continue
          }
          this.listing = undefined
        }
        const row = this.pc.lines[this.pc.row]
        if (!row) { this.finish(); return }
        this.line = row.number
        const s = row.code[this.pc.index]
        const here = { ...this.pc }
        advance(this.pc)
        this.values.begin()
        if (s) this.execute(s, here)
        if (this.state === 'running' && !this.listing && this.pc.row >= this.pc.lines.length) this.finish()
      }
    } catch (e) { this.fail(e) }
  }

  private finish() {
    this.state = 'ready'
    this.listing = this.pending = undefined
    if (!this.paused) this.frames.length = 0
    this.line = undefined
  }

  private readField(t: Target, input: string): Value {
    if (t.name.endsWith('$')) return this.values.literal(input)
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:E[+-]?\d+)?$/i.test(input.trim())) throw Error('TYPE MISMATCH')
    return number(Number(input))
  }

  private ask(s: Input) {
    this.pending = s
    this.io.print(this.values.literal(s.prompt))
    this.state = 'input'
  }

  private answer(line: string) {
    const request = this.pending!
    let converted: Value[]
    try {
      const fields = request.whole ? [line] : splitInput(line)
      if (fields.length !== request.targets.length) syntax()
      converted = request.targets.map((t, i) => this.readField(t, fields[i]))
    } catch {
      this.io.print('?REDO FROM START\n')
      this.ask(request)
      return
    }
    this.values.begin()
    request.targets.forEach((t, i) => this.values.store(t, converted[i]))
    this.pending = undefined
    this.state = 'running'
  }

  private push(frame: Frame) {
    if (this.frames.length >= maxFrames) throw Error('OUT OF MEMORY')
    this.frames.push(frame)
  }

  private jump(n: number, sub = false) {
    const index = this.rows.get(n)
    if (index === undefined) throw Error('UNDEFINED STATEMENT')
    if (sub) this.push({ kind: 'SUB', resume: { ...this.pc } })
    this.pc = first(this.lines, index)
  }

  private execute(s: Statement, here: Cursor) {
    const v = this.values
    switch (s.op) {
      case 'REM': case 'DATA': return
      case 'LET': return v.store(s.target, v.eval(s.value))
      case 'PRINT': {
        for (const part of s.parts) {
          if (part === ';') continue
          if (part === ',') {
            const zone = this.id === 'osborne-1' ? 14 : this.id === 'apple-ii' ? 16 : 10
            this.print(' '.repeat(zone - this.io.column() % zone))
            continue
          }
          const value = v.eval(part)
          if (typeof value === 'string') this.print(value)
          else if (this.id === 'apple-ii') this.print(display(value))
          else this.print((value >= 0 ? ' ' : '') + display(value) + ' ')
        }
        const end = s.parts.at(-1)
        if (end !== ',' && end !== ';') this.print('\n')
        return
      }
      case 'INPUT': return this.ask(s)
      case 'GET': {
        const ch = this.io.getKey()
        if (!ch && this.id === 'apple-ii') { this.pc = here; return }
        v.store(s.target, s.target.name.endsWith('$') ? ch : Number(ch) || 0)
        return
      }
      case 'IF': case 'ELSE':
        if (s.op === 'IF' && v.num(s.test)) return
        this.pc = here
        this.pc.index = s.skip - 1
        advance(this.pc)
        return
      case 'ON': {
        const index = quantity(v.num(s.index))
        if (index && index <= s.lines.length) this.jump(s.lines[index - 1], s.gosub)
        return
      }
      case 'GOTO': case 'GOSUB': return this.jump(s.line, s.op === 'GOSUB')
      case 'RETURN':
        while (this.frames.length) {
          const f = this.frames.pop()!
          if (f.kind === 'SUB') { this.pc = f.resume; return }
        }
        throw Error('RETURN WITHOUT GOSUB')
      case 'FOR': {
        v.set(s.name, v.num(s.initial))
        const limit = v.num(s.limit), step = s.step ? v.num(s.step) : 1
        // A new FOR on the same variable cancels the previous loop and
        // its children, up to a subroutine boundary.
        for (let i = this.frames.length - 1; i >= 0; i--) {
          const frame = this.frames[i]
          if (frame.kind !== 'FOR') break
          if (frame.name === s.name) { this.frames.length = i; break }
        }
        this.push({ kind: 'FOR', name: s.name, step, limit, resume: { ...this.pc } })
        return
      }
      case 'NEXT': {
        while (this.frames.length) {
          const f = this.frames.at(-1)!
          if (f.kind !== 'FOR') break
          if (s.name && f.name !== s.name) { this.frames.pop(); continue }
          const n = number(v.read(f.name)) + f.step
          v.set(f.name, n)
          if (f.step < 0 ? n >= f.limit : n <= f.limit) this.pc = { ...f.resume }
          else this.frames.pop()
          return
        }
        throw Error('NEXT WITHOUT FOR')
      }
      case 'WHILE': {
        const after = this.afterWhile.get(s)
        if (!after) throw Error('WHILE WITHOUT WEND')
        if (v.num(s.test)) this.push({ kind: 'WHILE', resume: here })
        else this.pc = { ...after }
        return
      }
      case 'WEND': {
        const f = this.frames.pop()
        if (f?.kind !== 'WHILE') throw Error('WEND WITHOUT WHILE')
        this.pc = f.resume
        return
      }
      case 'READ':
        for (const target of s.targets) {
          const item = this.data[this.dataIndex++]
          if (!item) throw Error('OUT OF DATA')
          v.store(target, this.readField(target, item.value))
        }
        return
      case 'RESTORE': {
        const n = s.line
        if (n !== undefined && !this.rows.has(n)) throw Error('UNDEFINED STATEMENT')
        this.dataIndex = n === undefined ? 0 : this.data.findIndex(item => item.line >= n)
        if (this.dataIndex < 0) this.dataIndex = this.data.length
        return
      }
      case 'DIM': for (const t of s.targets) v.dim(t)
        return
      case 'DEF':
        if (v.functions.size >= 256 && !v.functions.has(s.fn)) throw Error('OUT OF MEMORY')
        v.functions.set(s.fn, s)
        return
      case 'RANDOMIZE': v.reseed(s.seed ? v.num(s.seed) : undefined); return
      case 'DEVICE': this.io.device(s.name, s.args.map(arg => v.num(arg))); return
      case 'POKE': this.io.poke(quantity(v.num(s.at), -32768, 65535), quantity(v.num(s.byte))); return
      case 'STOP': this.stop(); return
      case 'END': this.finish(); return
      case 'RUN':
        this.clear()
        this.pc = first(this.lines)
        if (s.line !== undefined) this.jump(s.line)
        return
      case 'LIST': {
        const row = this.lines.findIndex(line => line.number! >= s.first)
        if (row >= 0) this.listing = { row, last: s.last }
        return
      }
      case 'CONT':
        if (!this.paused) throw Error("CAN'T CONTINUE")
        this.pc = this.paused.pc
        this.line = this.paused.line
        if (this.paused.input) this.ask(this.paused.input)
        this.paused = undefined
        return
      case 'CLEAR': this.clear(); return
      case 'NEW': return this.install([])
      case 'DELETE': return this.install(this.lines.filter(row => row.number! < s.first || row.number! > s.last))
    }
  }
}
