import type { Menu } from '../machines/h316/programs/lessons'

function advancesCarriage(code: number) {
  return code === 9 || (code >= 32 && code < 127)
}

/** The teletype's visible paper and the bytes still awaiting the mechanism. */
export class Paper {
  static readonly width = 72
  readonly lines = ['']
  column = 0
  revision = 0
  feeds = 0
  onStrike?: (frame: number) => void

  private readonly buffer = new Uint8Array(8192)
  private head = 0
  private queued = 0

  get pending() {
    return this.queued
  }

  get text() {
    return this.lines.join('\n')
  }

  /** Whether the line will still have ink or spacing once the queue drains. */
  get needsLineFeed() {
    for (let i = this.queued - 1; i >= 0; i--) {
      const code = this.buffer[(this.head + i) % this.buffer.length]
      if ((code & 127) === 10) return false
      if (advancesCarriage(code & 127)) return true
    }
    return this.lines[this.lines.length - 1].length > 0
  }

  clear() {
    this.lines.splice(0, this.lines.length, '')
    this.column = this.feeds = this.head = this.queued = 0
    this.revision++
  }

  enqueue(text: string) {
    for (const ch of text) {
      const code = ch.charCodeAt(0)
      this.enqueueFrame(code < 128 ? code : 63)
    }
  }

  enqueueFrame(frame: number) {
    // Print from seven bits, but preserve channel eight for the punch.
    if (this.queued === this.buffer.length) this.advance(1)
    this.buffer[(this.head + this.queued) % this.buffer.length] = frame
    this.queued++
  }

  advance(count: number) {
    const n = Math.min(this.queued, Math.floor(count))
    for (let i = 0; i < n; i++) {
      const frame = this.buffer[this.head]
      this.strike(frame & 127)
      this.onStrike?.(frame)
      this.head = (this.head + 1) % this.buffer.length
      this.queued--
    }
  }

  private feed() {
    this.lines.push('')
    if (this.lines.length > 400) this.lines.shift()
    this.column = 0
    this.feeds++
  }

  private strike(code: number) {
    if (code === 10) {
      // Accept either LF or CR LF from the simulator's programs.
      this.feed()
    } else if (code === 13) {
      this.column = 0
    } else if (advancesCarriage(code)) {
      // Delay a margin wrap until the next printable character, so an
      // explicit newline immediately after column 72 never doubles the feed.
      if (this.column === Paper.width) this.feed()
      const last = this.lines.length - 1
      const line = this.lines[last]
      if (code === 9 || code === 32) {
        // Spaces and tabs move over previously struck ink without erasing it.
        this.column += code === 9 ? 8 - (this.column % 8) : 1
        this.lines[last] = line.padEnd(this.column)
      } else {
        // The type wheel has capitals only. The frame keeps its original bits.
        if (code > 96 && code < 123) code -= 32
        this.lines[last] = line.slice(0, this.column) + String.fromCharCode(code) + line.slice(this.column + 1)
        this.column++
      }
    } else {
      return // NUL, BEL, BS, DEL and other controls neither print nor move the carriage
    }
    this.revision++
  }
}

function ascii(text: string) {
  return text
    .replace(/(\d)(?=[¼½¾⅓⅔⅛⅜⅝⅞])/g, '$1 ')
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/⁄/g, '/')
    .replace(/°/g, ' DEG. ')
    .replace(/[–—]/g, '-')
    .replace(/[‘’]/g, "'")
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .replace(/[^ -~]/g, '?')
}

function wrap(text: string, label = '') {
  const width = 68 - label.length
  const lines: string[] = []
  let line = ''
  // Keep mixed fractions and oven temperatures together at the margin.
  for (let word of ascii(text).match(/\d+ (?:\d\/\d|DEG\. F)\S*|\S+/g) ?? []) {
    if (line && line.length + word.length + 1 > width) {
      lines.push(line)
      line = ''
    }
    while (word.length > width) {
      lines.push(word.slice(0, width))
      word = word.slice(width)
    }
    line += (line ? ' ' : '') + word
  }
  lines.push(line)
  return lines.map((item, i) => (i ? ' '.repeat(label.length) : label) + item)
}

/** Printable companion to the Kitchen program's four lamp groups. */
export function menuPrintout(menu: Menu) {
  const bits = menu.code.toString(2).padStart(16, '0').match(/.{4}/g)!.join(' ')
  return [
    'HONEYWELL 316    KITCHEN COMPUTER    MENU ' + String(menu.id).padStart(2, '0'),
    'REGISTER A      ' + bits,
    '',
    ...wrap(menu.starter, 'STARTER    '),
    ...wrap(menu.main, 'ENTREE     '),
    ...wrap(menu.side, 'SIDE       '),
    ...wrap(menu.dessert, 'DESSERT    '),
    '',
    'PREPARATION    SERVES 4',
    ...wrap(menu.recipe),
    '',
  ].join('\n')
}
