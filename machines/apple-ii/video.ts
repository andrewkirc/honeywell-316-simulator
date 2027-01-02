import { letters } from '../../src/phosphor'

// Original Apple II video. The 40 characters in each row start at one of
// three offsets within a 128-byte band. HGR interlaces eight such fields.
export function textRow(y: number, page = 1) {
  return page * 0x400 + (y & 7) * 128 + (y >>> 3) * 40
}
export function hiresRow(y: number, page = 1) {
  return page * 0x2000 + (y & 7) * 1024 + ((y >>> 3) & 7) * 128 + (y >>> 6) * 40
}

function character(b: number) {
  b &= 63
  return b < 32 ? b + 64 : b
}

// Approximate the tint of a color receiver. Positions 5 and 10 are
// distinct bit patterns, both close to neutral gray on color televisions.
const colors = [
  '#0a0a11', '#d52f65', '#2c269a', '#b741df',
  '#137338', '#71757d', '#387dfd', '#79b9ff',
  '#925123', '#ff7323', '#929299', '#ff9e9a',
  '#47c83d', '#ffdc49', '#61e7bb', '#fff9ea',
]
const textInk = '#f4f5e9'
const columns = letters.map(s => s.match(/../g)!.map(x => parseInt(x, 16)))

export class AppleVideo {
  readonly width = 560
  readonly height = 384
  page = 1
  graphic = false
  mixed = false
  hires = false
  flash = false
  caret = -1
  revision = 0

  constructor(readonly memory: Uint8Array) {}

  reset() {
    this.caret = -1
    this.graphic = this.mixed = this.hires = this.flash = false
    this.page = 1
    this.revision++
  }

  switch(address: number) {
    const upper = !!(address & 1)
    switch (address & 6) {
      case 0: this.graphic = !upper; break
      case 2: this.mixed = upper; break
      case 4: this.page = upper ? 2 : 1; break
      case 6: this.hires = upper; break
    }
    this.revision++
  }

  get textTop() {
    return !this.graphic ? 0 : this.mixed ? 20 : 24
  }

  text() {
    const result: string[] = []
    if (this.graphic) {
      const size = this.hires ? '280 × ' + this.textTop * 8 : '40 × ' + this.textTop * 2
      result.push('Apple II color graphics · ' + size + ' · page ' + this.page)
    }
    for (let row = this.textTop; row < 24; row++) {
      let line = ''
      const base = textRow(row, this.page)
      for (let x = 0; x < 40; x++) line += String.fromCharCode(character(this.memory[base + x]))
      result.push(line.trimEnd())
    }
    return result.join('\n').trimEnd()
  }

  draw(c: CanvasRenderingContext2D) {
    c.fillStyle = colors[0]
    c.fillRect(0, 0, this.width, this.height)
    if (this.graphic && this.hires) this.drawHires(c)
    for (let y = 0; y < 24; y++) {
      if (y < this.textTop && this.hires) continue
      const start = textRow(y, this.page)
      for (let x = 0; x < 40; x++) {
        const byte = this.memory[start + x]
        if (y < this.textTop) {
          // Low nibble above high nibble, two color blocks per byte.
          c.fillStyle = colors[byte & 15]
          c.fillRect(x * 14, y * 16, 14, 8)
          c.fillStyle = colors[byte >>> 4]
          c.fillRect(x * 14, y * 16 + 8, 14, 8)
          continue
        }
        const inverse = (byte < 64 || (byte < 128 && this.flash)) !== (this.caret === y * 40 + x)
        if (inverse) {
          c.fillStyle = textInk
          c.fillRect(x * 14, y * 16, 14, 16)
        }
        c.fillStyle = inverse ? colors[0] : textInk
        const glyph = columns[character(byte) - 32]
        for (let i = 0; i < 5; i++) {
          const line = glyph[i]
          for (let j = 0; j < 7; j++) {
            if (line & (1 << j)) c.fillRect(x * 14 + 2 + i * 2, y * 16 + j * 2, 2, 2)
          }
        }
      }
    }
  }

  // Four-color Revision 0 board. Two adjacent lit dots look white, even
  // across a byte boundary. An isolated dot takes its color from its parity.
  // Fill the gap in 101 for a solid field of violet or green.
  private drawHires(c: CanvasRenderingContext2D) {
    const dots = new Uint8Array(282)
    for (let y = 0; y < this.textTop * 8; y++) {
      const start = hiresRow(y, this.page)
      for (let n = 0; n < 40; n++) {
        const byte = this.memory[start + n]
        for (let bit = 0; bit < 7; bit++) dots[n * 7 + bit + 1] = (byte >>> bit) & 1
      }
      for (let x = 0; x < 280; x++) {
        const here = dots[x + 1]
        if (!here && !(dots[x] && dots[x + 2])) continue
        c.fillStyle = here && (dots[x] || dots[x + 2]) ? colors[15]
          : ((x + 1 - here) & 1) ? colors[12] : colors[3]
        c.fillRect(x * 2, y * 2, 2, 2)
      }
    }
  }
}
