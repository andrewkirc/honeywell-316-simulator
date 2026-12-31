import type { Assembly } from '../../src/computer'

export const MASK = 0o7777
export const oct = (value: number) => (value & MASK).toString(8).padStart(4, '0')

const memory = ['AND', 'TAD', 'ISZ', 'DCA', 'JMS', 'JMP']
const devices = new Map<string, number>([
  ['SKON', 0o6000], ['ION', 0o6001], ['IOF', 0o6002], ['SRQ', 0o6003],
  ['GTF', 0o6004], ['RTF', 0o6005], ['SGT', 0o6006], ['CAF', 0o6007],
  ['RPE', 0o6010], ['RSF', 0o6011], ['RRB', 0o6012], ['RFC', 0o6014], ['RCC', 0o6016],
  ['PCE', 0o6020], ['PSF', 0o6021], ['PCF', 0o6022], ['PPC', 0o6024], ['PLS', 0o6026],
  ['KCF', 0o6030], ['KSF', 0o6031], ['KCC', 0o6032], ['KRS', 0o6034], ['KIE', 0o6035], ['KRB', 0o6036],
  ['TFL', 0o6040], ['TSF', 0o6041], ['TCF', 0o6042], ['TPC', 0o6044], ['TSK', 0o6045], ['TLS', 0o6046],
  ['DTRA', 0o6761], ['DTCA', 0o6762], ['DTXA', 0o6764], ['DTLA', 0o6766],
  ['DTSF', 0o6771], ['DTRB', 0o6772], ['DTLB', 0o6774],
])
const names = new Map([...devices].map(([name, code]) => [code, name]))
const micro = new Map<string, number>([
  ['NOP', 0o7000], ['IAC', 0o7001], ['BSW', 0o7002], ['RAL', 0o7004], ['RTL', 0o7006],
  ['RAR', 0o7010], ['RTR', 0o7012], ['CML', 0o7020], ['CMA', 0o7040], ['CLL', 0o7100], ['CLA', 0o7200],
  ['CIA', 0o7041], ['STL', 0o7120], ['STA', 0o7240], ['GLK', 0o7204],
  ['HLT', 0o7402], ['OSR', 0o7404], ['SKP', 0o7410], ['SNL', 0o7420], ['SZL', 0o7430],
  ['SZA', 0o7440], ['SNA', 0o7450], ['SMA', 0o7500], ['SPA', 0o7510], ['LAS', 0o7604],
  ['MQL', 0o7421], ['MQA', 0o7501], ['SWP', 0o7521], ['CAM', 0o7621],
])

/** The page is taken from the instruction address, even when PC has just crossed a boundary. */
export function operand(word: number, at: number) {
  return (word & 0o177) | (word & 0o200 ? at & 0o7600 : 0)
}

export function disassemble(word: number, at: number): string {
  const op = word >>> 9
  if (op < 6) return memory[op] + (word & 0o400 ? ' I ' : ' ') + oct(operand(word, at))
  if (op === 6) return names.get(word) ?? 'IOT ' + oct(word & 0o777)
  const parts: string[] = []
  if (!(word & 0o400)) {
    if (word & 0o200) parts.push('CLA')
    if (word & 0o100) parts.push('CLL')
    if (word & 0o040) parts.push('CMA')
    if (word & 0o020) parts.push('CML')
    if (word & 0o001) parts.push('IAC')
    const rotation = (word >>> 1) & 7
    if (rotation > 5) return oct(word)
    if (rotation) parts.push(['', 'BSW', 'RAL', 'RTL', 'RAR', 'RTR'][rotation])
  } else if (!(word & 1)) {
    const reverse = word & 0o010
    if (word & 0o100) parts.push(reverse ? 'SPA' : 'SMA')
    if (word & 0o040) parts.push(reverse ? 'SNA' : 'SZA')
    if (word & 0o020) parts.push(reverse ? 'SZL' : 'SNL')
    if (reverse && !parts.length) parts.push('SKP')
    if (word & 0o200) parts.push('CLA')
    if (word & 0o004) parts.push('OSR')
    if (word & 0o002) parts.push('HLT')
  } else {
    if (word & 0o056) return oct(word) // Uninstalled EAE
    if (word & 0o200) parts.push('CLA')
    if ((word & 0o120) === 0o120) parts.push('SWP')
    else if (word & 0o100) parts.push('MQA')
    else if (word & 0o020) parts.push('MQL')
  }
  return parts.join(' ') || 'NOP'
}

function combine(tokens: string[]) {
  let group = 0
  let code = 0o7000
  let skip = 0
  for (const name of tokens) {
    const bits = micro.get(name)
    if (bits === undefined) throw Error('Unknown operate instruction ' + name)
    const next = name === 'CLA' ? 0 : !(bits & 0o400) ? 1 : bits & 1 ? 3 : 2
    if (next && group && next !== group) throw Error('Cannot mix operate groups')
    group ||= next
    if (group === 1 && (bits & 0o016) && (code & 0o016))
      throw Error('Choose just one rotate or swap')
    if (group === 2 && (bits & 0o170)) {
      const test = bits & 0o010 ? -1 : 1
      if (skip && skip !== test) throw Error('Cannot mix normal and reverse skips')
      skip = test
    }
    code |= bits
  }
  return code
}

const escapeBytes: Record<string, string> = { n: '\n', r: '\r', t: '\t', '0': '\0', '\\': '\\' }
function stringData(line: string) {
  const match = /^(ASCIZ|ASCII|TEXT)\s+(.)(.*)$/i.exec(line)
  if (!match) return
  const [, directive, delimiter, content] = match
  const end = content.indexOf(delimiter)
  if (end < 0 || !/^(?:\s*|\s*\/.*)$/.test(content.slice(end + 1)))
    throw Error('Check string delimiters')
  const value = content.slice(0, end).replace(/\\([nrt0\\])/g, (_, esc: string) => escapeBytes[esc])
  if (/[^\x00-\x7f]/.test(value)) throw Error('Expected ASCII text')
  const data: number[] = []
  if (directive.toUpperCase() === 'TEXT') {
    const text = value.toUpperCase()
    for (let i = 0; i <= text.length; i += 2)
      data.push(((text.charCodeAt(i) & 63) << 6) | (text.charCodeAt(i + 1) & 63))
  } else {
    for (const c of value) data.push(c.charCodeAt(0))
    if (directive.toUpperCase() === 'ASCIZ') data.push(0)
  }
  return data
}

/** Slash starts a comment and semicolon separates instructions. A string
 * directive owns the rest of its line, including punctuation inside it. */
function* statements(lines: string[]) {
  for (const [i, line] of lines.entries()) {
    let start = 0
    for (let j = 0; j <= line.length; j++) {
      if (line[j] === '"') { if (j + 1 < line.length) j++; continue }
      if (j !== line.length && line[j] !== '/' && line[j] !== ';') continue
      const part = line.slice(start, j).trim()
      if (/^(?:\w+\s*[:,]\s*)?(?:ASCIZ|ASCII|TEXT)(?:\s|$)/i.test(part)) {
        yield { line: line.slice(start).trim(), number: i + 1 }
        break
      }
      if (part) yield { line: part, number: i + 1 }
      if (line[j] !== ';') break
      start = j + 1
    }
  }
}

/** Two passes over a PAL-style subset. The result is sparse so gaps aren't punched on tape. */
export function assemble(source: string): Assembly {
  const words = new Map<number, number>()
  const symbols = new Map<string, number>()
  const lines = [...statements(source.replace(/\r\n?/g, '\n').split('\n'))]
  const pools = new Map<number, Map<number, number>>()
  let start: number | undefined
  let at = 0, radix = 8, lineNumber = 0

  function expression(text: string) {
    if (/^".$/.test(text)) return text.charCodeAt(1) | 0o200
    if (/^'.'$/.test(text)) return text.charCodeAt(1)
    if (!/^[+-]?\s*[.#\w]+(?:\s*[+-]\s*[.#\w]+)*$/.test(text))
      throw Error('Expected a number, symbol or expression')
    let value = 0
    for (const part of text.replace(/\s/g, '').match(/[+-]?[^+-]+/g)!) {
      const term = part.replace(/^[+-]/, '')
      const n = term === '.' ? at : /^#\d+$/.test(term) ? Number(term.slice(1))
        : (radix === 8 ? /^[0-7]+$/ : /^\d+$/).test(term) ? parseInt(term, radix)
        : symbols.get(term)
      if (n === undefined) throw Error('Unknown symbol or invalid number ' + term)
      value += part.startsWith('-') ? -n : n
    }
    if (value < -MASK - 1 || value > MASK) throw Error('Outside 12-bit range')
    return value & MASK
  }

  function destination(text: string) {
    if (!text.startsWith('(') && !text.startsWith('[')) return expression(text)
    const zero = text[0] === '['
    const page = zero ? 0 : at & 0o7600
    const value = expression(text.slice(1, text.endsWith(zero ? ']' : ')') ? -1 : undefined).trim())
    let pool = pools.get(page)
    if (!pool) pools.set(page, pool = new Map())
    const existing = pool.get(value)
    if (existing !== undefined) return existing
    const address = page + 0o177 - pool.size
    if (address < page || words.has(address)) throw Error('Literal pool overflow on page ' + oct(page))
    pool.set(value, address)
    words.set(address, value)
    return address
  }

  function instruction(line: string) {
    const tokens = line.split(/\s+/)
    const [name, ...args] = tokens
    const op = memory.indexOf(name)
    if (op >= 0) {
      const indirect = args[0] === 'I'
      if (indirect) args.shift()
      const pageZero = args[0] === 'Z'
      if (pageZero) args.shift()
      const dest = destination(args.join(' '))
      if (dest >= 0o200 && (pageZero || (dest & 0o7600) !== (at & 0o7600)))
        throw Error('Off-page address ' + oct(dest) + ' requires an indirect pointer')
      return (op << 9) | (indirect ? 0o400 : 0) | (dest >= 0o200 ? 0o200 : 0) | (dest & 0o177)
    }
    if (name === 'IOT') {
      const code = expression(args.join(' '))
      if (code > 0o777) throw Error('Expected IOT code 000–777')
      return 0o6000 | code
    }
    if (devices.has(name)) {
      const pair = tokens.slice().sort().join(' ')
      if (pair === 'RFC RRB') return 0o6016
      if (pair === 'PCF PPC') return 0o6026
      if (pair === 'KCC KRS') return 0o6036
      if (pair === 'TCF TPC') return 0o6046
      if (pair === 'DTCA DTXA') return 0o6766
      if (args.length) throw Error('Unexpected operand for ' + name)
      return devices.get(name)!
    }
    if (micro.has(name)) return combine(tokens)
    return expression(name === 'WORD' ? args.join(' ') : line)
  }

  try {
    for (const emit of [false, true]) {
      at = 0o200
      radix = 8
      function define(name: string, value: number) {
        if (emit) return
        if (symbols.has(name) || memory.includes(name) || devices.has(name) || micro.has(name))
          throw Error('Duplicate or reserved symbol ' + name)
        symbols.set(name, value)
      }
      function put(value: number) {
        if (at > MASK) throw Error('Past the end of core')
        if (emit) {
          if (words.has(at)) throw Error('Overlapping word at ' + oct(at))
          start ??= at
          words.set(at, value)
        }
        at++
      }
      for (const statement of lines) {
        lineNumber = statement.number
        let line = statement.line
        const label = /^([A-Z_]\w*)\s*[:,]/i.exec(line)
        if (label) {
          define(label[1].toUpperCase(), at)
          line = line.slice(label[0].length).trim()
        }
        const data = stringData(line)
        if (data) {
          for (const c of data) put(c)
          continue
        }
        line = line.toUpperCase()
        if (!line) continue
        if (/^(?:\$|END)(?:\s|$)/.test(line)) {
          const entry = line.replace(/^(?:\$|END)/, '').trim()
          if (emit && entry) start = expression(entry)
          break
        }
        if (line === 'OCTAL' || line === 'DECIMAL') {
          radix = line === 'OCTAL' ? 8 : 10
          continue
        }
        if (/^(?:\*|ORG\s)/.test(line)) {
          at = expression(line.replace(/^(?:\*|ORG)/, '').trim())
          continue
        }
        if (/^PAGE(?:\s|$)/.test(line)) {
          const target = line.slice(4).trim()
          at = target ? expression(target) * 128 : (at + 127) & ~127
          if (at > MASK) throw Error('Page outside 4K core')
          continue
        }
        if (/^ZBLOCK\s/.test(line)) {
          const count = expression(line.slice(6).trim())
          if (at + count > MASK + 1) throw Error('Block outside 4K core')
          if (emit) for (let i = 0; i < count; i++) put(0)
          else at += count
          continue
        }
        const symbol = /^([A-Z_]\w*)\s*=\s*(.*)$/.exec(line)
        if (symbol) {
          if (!emit) define(symbol[1], expression(symbol[2]))
          continue
        }
        put(emit ? instruction(line) : 0)
      }
    }
  } catch (error) {
    throw Error('Line ' + lineNumber + ': ' + (error as Error).message)
  }
  if (!words.size) throw Error('Line 1: No words to load')
  return { start: start!, words }
}
