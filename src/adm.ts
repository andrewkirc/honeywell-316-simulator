// Lear Siegler DP104, ch. 3. Cursor control, 24 rows and the optional
// lower-case character generator. The host owns echo (full duplex).
export class ADM3A {
  readonly cells = new Uint8Array(80 * 24).fill(32)
  connected = false
  // The terminal has its own mains switch, independent of the computer.
  power = true
  revision = 0
  x = 0
  y = 0
  locked = false
  bell?: () => void
  private escape = 0
  private row = 0

  clear() {
    this.x = this.y = this.escape = 0
    this.cells.fill(32)
    this.locked = false
    this.revision++
  }

  private down() {
    if (this.y < 23) this.y++
    else {
      this.cells.copyWithin(0, 80)
      this.cells.fill(32, 23 * 80)
    }
  }

  write(frame: number) {
    if (!this.power) return
    const code = frame & 127
    // The address is transmitted row first, both coordinates biased by
    // ASCII space. Never partially move the cursor on a truncated sequence.
    if (this.escape) {
      const state = this.escape
      this.escape = 0
      if (state === 1 && code === 61) { this.escape = 2; return }
      if (state === 2 && code >= 32) { this.row = code - 32; this.escape = 3; return }
      if (state === 3 && code >= 32) {
        if (this.row < 24 && code < 112) {
          this.x = code - 32
          this.y = this.row
          this.revision++
        }
        return
      }
    }
    switch (code) {
      case 7: this.bell?.(); return
      case 8: this.x = Math.max(0, this.x - 1); break
      case 10: this.down(); break
      case 11: this.y = Math.max(0, this.y - 1); break
      case 13: this.x = 0; break
      case 14: this.locked = false; break
      case 15: this.locked = true; break
      case 26: this.clear(); return
      case 27: this.escape = 1; return
      case 30: this.x = this.y = 0; break
      default:
        if (code === 127 || (code < 32 && code !== 12)) return
        if (code !== 12) this.cells[this.y * 80 + this.x] = code
        if (++this.x === 80) { this.x = 0; this.down() }
    }
    this.revision++
  }

  get text() {
    const lines = []
    for (let i = 0; i < this.cells.length; i += 80)
      lines.push(String.fromCharCode(...this.cells.subarray(i, i + 80)).trimEnd())
    return lines.join('\n').trimEnd()
  }
}
