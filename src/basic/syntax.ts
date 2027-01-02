/** Parse one numbered line or immediate statement. No generated JavaScript.
 * A conditional skips to another statement in the same line. A line-number
 * transfer always uses the separate, ordered program directory. */
export type Value = number | string
export interface Target { name: string, indices: Expr[] }
export type Expr =
  | { kind: 'literal', value: Value }
  | { kind: 'read', target: Target }
  | { kind: 'unary', op: string, value: Expr }
  | { kind: 'binary', op: string, left: Expr, right: Expr }
  | { kind: 'call', fn: string, args: Expr[] }
export type Statement =
  | { op: 'REM' | 'RETURN' | 'END' | 'STOP' | 'CONT' | 'NEW' | 'CLEAR' | 'WEND' }
  | { op: 'PRINT', parts: (Expr | ',' | ';')[] }
  | { op: 'LET', target: Target, value: Expr }
  | { op: 'FOR', name: string, initial: Expr, limit: Expr, step?: Expr }
  | { op: 'NEXT', name?: string }
  | { op: 'IF', test: Expr, skip: number }
  | { op: 'ELSE', skip: number }
  | { op: 'WHILE', test: Expr }
  | { op: 'GOTO' | 'GOSUB', line: number }
  | { op: 'ON', index: Expr, gosub: boolean, lines: number[] }
  | { op: 'RUN' | 'RESTORE', line?: number }
  | { op: 'LIST' | 'DELETE', first: number, last: number }
  | { op: 'INPUT', prompt: string, targets: Target[], whole: boolean }
  | { op: 'READ' | 'DIM', targets: Target[] }
  | { op: 'GET', target: Target }
  | { op: 'DATA', values: string[] }
  | { op: 'POKE', at: Expr, byte: Expr }
  | { op: 'DEVICE', name: string, args: Expr[] }
  | { op: 'DEF', fn: string, arg: string, value: Expr }
  | { op: 'RANDOMIZE', seed?: Expr }

export interface Line {
  number?: number
  code: Statement[]
  text: string
}

export const lastNumber = 65529
export const maxLine = 1024
export function syntax(): never { throw Error('SYNTAX') }

// Read a CSV field using BASIC quotes. A colon ends unquoted DATA but
// is part of a typed answer. Keep empty fields and quoted spaces intact.
function field(text: string, pos: number, data: boolean) {
  while (/\s/.test(text[pos] ?? '')) pos++
  if (text[pos] === '"') {
    const end = text.indexOf('"', pos + 1)
    if (end < 0) syntax()
    return { value: text.slice(pos + 1, end), next: end + 1 }
  }
  const start = pos
  while (pos < text.length && text[pos] !== ',' && !(data && text[pos] === ':')) pos++
  return { value: text.slice(start, pos).trim(), next: pos }
}

export function splitInput(text: string) {
  const values: string[] = []
  let pos = 0
  do {
    const { value, next } = field(text, pos, false)
    values.push(value)
    pos = next
    while (/\s/.test(text[pos] ?? '')) pos++
    if (pos === text.length) return values
    if (text[pos++] !== ',') syntax()
  } while (pos <= text.length)
  return values
}

const precedence = new Map([
  ['OR', 1], ['XOR', 1], ['AND', 2],
  ['<>', 4], ['<=', 4], ['>=', 4], ['><', 4], ['=<', 4], ['=>', 4], ['=', 4], ['<', 4], ['>', 4],
  ['+', 5], ['-', 5], ['MOD', 6], ['\\', 7], ['*', 8], ['/', 8], ['^', 10],
])
const functions = new Set([
  'ABS','ASC','ATN','CHR$','COS','EXP','FIX','FRE','INT','INSTR','LEFT$','LEN',
  'LOG','MID$','PEEK','PDL','POS','RIGHT$','RND','SCRN','SGN','SIN','SPACE$','SPC',
  'SQR','STR$','STRING$','TAB','TAN','VAL','HEX$','OCT$','CINT','CSNG','CDBL',
])
const devices = ['BEEP','CLS','HOME','TEXT','HGR2','HGR','GR','NORMAL','INVERSE','FLASH']
const numberSyntax = /^(?:\d+(?:\.\d*)?|\.\d+)(?:E[+-]?\d+)?/
export function parse(text: string, number?: number): Line {
  if (text.length > maxLine) throw Error('LINE TOO LONG')
  // Fold ASCII identifiers only. Unicode expansions must not shift offsets.
  const upper = text.replace(/[a-z]/g, c => c.toUpperCase())
  const code: Statement[] = []
  let pos = 0
  function ws() { while (/\s/.test(upper[pos] ?? '')) pos++ }
  function at(s: string) { ws(); return upper.startsWith(s, pos) }
  function eat(s: string) {
    if (!at(s)) return false
    pos += s.length
    return true
  }
  function expect(s: string) { if (!eat(s)) syntax() }
  function done() { ws(); return pos === text.length || at(':') || at('ELSE') || at("'") }
  function read(re: RegExp) {
    ws()
    const m = re.exec(upper.slice(pos))
    if (!m) syntax()
    pos += m[0].length
    return m[0]
  }
  function targetLine() {
    const n = Number(read(/^\d+/))
    if (n > lastNumber) throw Error('UNDEFINED STATEMENT')
    return n
  }
  function quoted() {
    expect('"')
    const end = text.indexOf('"', pos)
    // Listings often omit a closing quote at the very end of PRINT.
    const value = text.slice(pos, end < 0 ? undefined : end)
    pos = end < 0 ? text.length : end + 1
    if (value.length > 255) throw Error('STRING TOO LONG')
    return value
  }
  function identifier() {
    // Permit IF A THEN 20 and IFATHEN20 with the same parse. Preserve
    // longer descriptive names rather than silently aliasing two letters.
    return read(/^[A-Z](?:(?!THEN|GOTO|ELSE|STEP|TO\d)[A-Z0-9_])*[$%!#]?/)
  }
  function args(depth: number) {
    const values: Expr[] = []
    do { values.push(expression(0, depth + 1)) } while (eat(','))
    expect(')')
    return values
  }
  function target(): Target {
    const name = identifier()
    return { name, indices: eat('(') ? args(0) : [] }
  }
  function targets() {
    const items = [target()]
    while (eat(',')) items.push(target())
    return items
  }
  function primary(depth: number): Expr {
    if (eat('(')) {
      const value = expression(0, depth + 1)
      expect(')')
      return value
    }
    for (const op of ['-', '+', 'NOT']) if (eat(op))
      return { kind: 'unary', op, value: expression(op === 'NOT' ? 3 : 9, depth + 1) }
    if (at('"')) return { kind: 'literal', value: quoted() }
    if (eat('&H')) return { kind: 'literal', value: parseInt(read(/^[0-9A-F]+/), 16) }
    if (eat('&O')) return { kind: 'literal', value: parseInt(read(/^[0-7]+/), 8) }
    if (/[0-9.]/.test(upper[pos] ?? '')) return { kind: 'literal', value: Number(read(numberSyntax)) }
    if (eat('π')) return { kind: 'call', fn: 'PI', args: [] }
    const name = eat('FN') ? 'FN' + identifier() : identifier()
    const indexed = eat('(')
    const params = indexed ? args(depth) : []
    if (functions.has(name) || name.startsWith('FN') || name === 'INKEY$' || name === 'PI')
      return { kind: 'call', fn: name, args: params }
    return { kind: 'read', target: { name, indices: params } }
  }
  function expression(min = 0, depth = 0): Expr {
    if (depth > 48) throw Error('FORMULA TOO COMPLEX')
    let left = primary(depth)
    let count = 0
    while (true) {
      ws()
      const op = /^(?:<>|<=|>=|><|=<|=>|[<>+=*\/^\\-]|MOD|XOR|AND|OR)/.exec(upper.slice(pos))?.[0]
      if (!op || precedence.get(op)! < min) return left
      if (++count > 96) throw Error('FORMULA TOO COMPLEX')
      pos += op.length
      const right = expression(precedence.get(op)! + (op === '^' ? 0 : 1), depth + 1)
      left = { kind: 'binary', op, left, right }
    }
  }
  function emitDevice(name: string, args: Expr[] = []) { code.push({ op: 'DEVICE', name, args }) }
  function pair() {
    const a = expression()
    expect(',')
    return [a, expression()]
  }
  function range(op: 'LIST' | 'DELETE') {
    const first = at('-') || done() ? undefined : targetLine()
    const last = eat('-') || eat(',') ? (done() ? lastNumber : targetLine()) : first
    if (op === 'DELETE' && first === undefined && last === undefined) syntax()
    code.push({ op, first: first ?? 0, last: last ?? lastNumber })
  }
  function statement(depth: number) {
    if (eat('REM') || eat("'")) { pos = text.length; code.push({ op: 'REM' }); return }
    if (eat('DATA')) {
      const values: string[] = []
      do {
        const { value, next } = field(text, pos, true)
        values.push(value)
        pos = next
      } while (eat(','))
      code.push({ op: 'DATA', values })
      return
    }
    if (eat('PRINT') || eat('?')) {
      const parts: (Expr | ',' | ';')[] = []
      while (!done()) {
        if (eat(',')) parts.push(',')
        else if (eat(';')) parts.push(';')
        else parts.push(expression())
      }
      code.push({ op: 'PRINT', parts })
      return
    }
    if (eat('IF')) {
      if (depth > 32) throw Error('FORMULA TOO COMPLEX')
      const branch: Statement = { op: 'IF', test: expression(), skip: 0 }
      code.push(branch)
      if (!eat('THEN') && !at('GOTO')) syntax()
      sequence(depth + 1)
      if (eat('ELSE')) {
        const alternative: Statement = { op: 'ELSE', skip: 0 }
        code.push(alternative)
        branch.skip = code.length
        sequence(depth + 1)
        alternative.skip = code.length
      } else branch.skip = code.length
      return
    }
    if (eat('FOR')) {
      const name = identifier()
      expect('=')
      const initial = expression()
      expect('TO')
      const limit = expression()
      code.push({ op: 'FOR', name, initial, limit, step: eat('STEP') ? expression() : undefined })
      return
    }
    if (eat('NEXT')) {
      do code.push({ op: 'NEXT', name: done() ? undefined : identifier() })
      while (eat(','))
      return
    }
    if (eat('WHILE')) { code.push({ op: 'WHILE', test: expression() }); return }
    if (eat('ON')) {
      const index = expression()
      const gosub = eat('GOSUB')
      if (!gosub) { expect('GO'); expect('TO') }
      const lines = [targetLine()]
      while (eat(',')) lines.push(targetLine())
      code.push({ op: 'ON', index, gosub, lines })
      return
    }
    if (eat('GO')) {
      const sub = eat('SUB')
      if (!sub) expect('TO')
      code.push({ op: sub ? 'GOSUB' : 'GOTO', line: targetLine() })
      return
    }
    if (depth && /^\d/.test(upper.slice(pos))) { code.push({ op: 'GOTO', line: targetLine() }); return }
    if (eat('LIST')) { range('LIST'); return }
    if (eat('DELETE') || eat('DEL')) { range('DELETE'); return }
    if (eat('RUN')) { code.push({ op: 'RUN', line: done() ? undefined : targetLine() }); return }
    if (eat('RESTORE')) { code.push({ op: 'RESTORE', line: done() ? undefined : targetLine() }); return }
    if (eat('CLR') || eat('CLEAR')) { code.push({ op: 'CLEAR' }); return }
    for (const op of ['RETURN','END','STOP','CONT','NEW','WEND'] as const)
      if (eat(op)) { code.push({ op }); return }
    if (eat('DEF')) {
      expect('FN')
      const fn = 'FN' + identifier()
      expect('(')
      const arg = identifier()
      expect(')')
      expect('=')
      code.push({ op: 'DEF', fn, arg, value: expression() })
      return
    }
    if (eat('RANDOMIZE')) { code.push({ op: 'RANDOMIZE', seed: done() ? undefined : expression() }); return }
    const whole = eat('LINE')
    if (whole || at('INPUT')) {
      expect('INPUT')
      let prompt = '? '
      if (at('"')) {
        prompt = quoted()
        if (eat(';')) prompt += '? '
        else expect(',')
      }
      code.push({ op: 'INPUT', prompt, targets: targets(), whole })
      return
    }
    // Treat each target as a resumable operation. Apple GET waits for a
    // single key, so a partial group must not consume its earlier keys twice.
    if (eat('GET')) {
      for (const item of targets()) code.push({ op: 'GET', target: item })
      return
    }
    for (const op of ['READ','DIM'] as const) if (eat(op)) { code.push({ op, targets: targets() }); return }
    if (eat('POKE')) { const [addr, byte] = pair(); code.push({ op: 'POKE', at: addr, byte }); return }
    if (eat('HPLOT')) {
      emitDevice(eat('TO') ? 'HPLOT TO' : 'HPLOT', pair())
      while (eat('TO')) emitDevice('HPLOT TO', pair())
      return
    }
    if (eat('HLIN') || eat('VLIN')) {
      const name = upper.slice(pos - 4, pos)
      const args = pair()
      expect('AT')
      emitDevice(name, [...args, expression()])
      return
    }
    for (const name of ['HCOLOR','COLOR'] as const) if (eat(name)) {
      expect('=')
      emitDevice(name, [expression()])
      return
    }
    for (const name of ['HTAB','VTAB']) if (eat(name)) { emitDevice(name, [expression()]); return }
    for (const name of ['PLOT','LOCATE','SOUND']) if (eat(name)) { emitDevice(name, pair()); return }
    for (const name of devices) if (eat(name)) { emitDevice(name); return }
    eat('LET')
    const lhs = target()
    expect('=')
    code.push({ op: 'LET', target: lhs, value: expression() })
  }
  function sequence(depth: number) {
    ws()
    const start = code.length
    while (pos < text.length && !at('ELSE')) {
      if (eat(':')) continue
      statement(depth)
      if (at("'")) { pos = text.length; break }
      if (!done()) syntax()
    }
    if (depth && code.length === start) syntax()
  }
  sequence(0)
  if (pos !== text.length) syntax()
  return { number, code, text }
}
