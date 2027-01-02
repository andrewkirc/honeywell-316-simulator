import { signed } from './z80-opcodes'
export { assemble } from './z80-assembler'
export { disassemble } from './z80-opcodes'

const S = 0x80, Z = 0x40, H = 0x10, PV = 4, N = 2, C = 1, XY = 0x28
const sz = Uint8Array.from({ length: 256 }, (_, n) => (n & (S | XY)) | (n ? 0 : Z))
const szp = sz.map((flags, n) => {
  let parity = PV
  for (; n; n &= n - 1) parity ^= PV
  return flags | parity
})
const conditions = [Z, C, PV, S]
type Index = 'ix' | 'iy' | undefined

/** Instruction-level Z80. The host owns the memory map, ports and run loop. */
export class Z80 {
  // The register selectors B C D E H L (HL) A leave slot 6 free for F.
  private readonly regs = new Uint8Array(8)
  private readonly shadow = new Uint8Array(8)
  private wz = 0 // internal address latch, observable in BIT n,(HL)
  private q = 0 // flags from the preceding ALU operation, observable in SCF/CCF
  private flagsWritten = false
  private inhibit = false
  pc = 0
  sp = 0xffff
  ix = 0
  iy = 0
  i = 0
  r = 0
  im = 0
  iff1 = false
  iff2 = false
  running = false
  halted = false
  cycles = 0

  constructor(
    private readonly read: (address: number) => number,
    private readonly write: (address: number, value: number) => void,
    private readonly input: (port: number) => number,
    private readonly output: (port: number, value: number) => void,
  ) {}

  get a() { return this.regs[7] }
  set a(n: number) { this.regs[7] = n }
  get f() { return this.regs[6] }
  set f(n: number) { this.regs[6] = n; this.flagsWritten = true }
  get b() { return this.regs[0] }
  set b(n: number) { this.regs[0] = n }
  get c() { return this.regs[1] }
  set c(n: number) { this.regs[1] = n }
  get d() { return this.regs[2] }
  set d(n: number) { this.regs[2] = n }
  get e() { return this.regs[3] }
  set e(n: number) { this.regs[3] = n }
  get h() { return this.regs[4] }
  set h(n: number) { this.regs[4] = n }
  get l() { return this.regs[5] }
  set l(n: number) { this.regs[5] = n }
  get bc() { return (this.b << 8) | this.c }
  set bc(n: number) { this.b = n >>> 8; this.c = n }
  get de() { return (this.d << 8) | this.e }
  set de(n: number) { this.d = n >>> 8; this.e = n }
  get hl() { return (this.h << 8) | this.l }
  set hl(n: number) { this.h = n >>> 8; this.l = n }

  reset(start: number) {
    this.regs.fill(0)
    this.shadow.fill(0)
    this.pc = start & 0xffff
    this.sp = 0xffff
    this.ix = this.iy = this.i = this.r = this.im = this.wz = this.q = this.cycles = 0
    this.iff1 = this.iff2 = this.inhibit = this.running = this.halted = false
  }

  private byte(address: number) { return this.read(address & 0xffff) & 255 }
  private store(address: number, value: number) { this.write(address & 0xffff, value & 255) }
  private word(address: number) { return this.byte(address) | (this.byte(address + 1) << 8) }
  private fetch() {
    const value = this.byte(this.pc)
    this.pc = (this.pc + 1) & 0xffff
    return value
  }
  private fetchWord() { return this.fetch() | (this.fetch() << 8) }
  private refresh() { this.r = (this.r & 128) | ((this.r + 1) & 127) }
  private opcode() { this.refresh(); return this.fetch() }

  private push(value: number) {
    this.sp = (this.sp - 1) & 0xffff
    this.store(this.sp, value >>> 8)
    this.sp = (this.sp - 1) & 0xffff
    this.store(this.sp, value)
  }

  private pop() {
    const n = this.word(this.sp)
    this.sp = (this.sp + 2) & 0xffff
    return n
  }

  private pair(p: number, index?: Index) {
    if (p === 2 && index) return this[index]
    return p === 3 ? this.sp : (this.regs[p * 2] << 8) | this.regs[p * 2 + 1]
  }

  private setPair(p: number, value: number, index?: Index) {
    if (p === 2 && index) this[index] = value & 0xffff
    else if (p === 3) this.sp = value & 0xffff
    else {
      this.regs[p * 2] = value >>> 8
      this.regs[p * 2 + 1] = value
    }
  }

  private transferPair(p: number, load: boolean, index?: Index) {
    const address = this.fetchWord()
    this.wz = (address + 1) & 0xffff
    if (load) this.setPair(p, this.word(address), index)
    else {
      const value = this.pair(p, index)
      this.store(address, value)
      this.store(address + 1, value >>> 8)
    }
  }

  private exchange(first: number, end: number) {
    for (let i = first; i < end; i++) {
      const n = this.regs[i]
      this.regs[i] = this.shadow[i]
      this.shadow[i] = n
    }
  }

  private effective(index: Index) {
    if (!index) return this.hl
    this.wz = (this[index] + signed(this.fetch())) & 0xffff
    return this.wz
  }

  // An explicit memory address inhibits IXH/IXL and IYH/IYL substitution.
  private reg(id: number, index: Index, address?: number) {
    if (id === 6) return this.byte(address!)
    if (index && address === undefined) {
      if (id === 4) return this[index] >>> 8
      if (id === 5) return this[index] & 255
    }
    return this.regs[id]
  }

  private setReg(id: number, value: number, index: Index, address?: number) {
    if (id === 6) this.store(address!, value)
    else if (index && address === undefined && id === 4) this[index] = ((value & 255) << 8) | (this[index] & 255)
    else if (index && address === undefined && id === 5) this[index] = (this[index] & 0xff00) | (value & 255)
    else this.regs[id] = value
  }

  private condition(id: number) { return !!(this.f & conditions[id >> 1]) === !!(id & 1) }

  private alu(op: number, b: number) {
    const a = this.a
    if (op >= 4 && op <= 6) {
      this.a = op === 4 ? a & b : op === 5 ? a ^ b : a | b
      this.f = szp[this.a] | (op === 4 ? H : 0)
      return
    }
    const carry = op === 1 || op === 3 ? this.f & C : 0
    const sub = op >= 2
    const n = sub ? a - b - carry : a + b + carry
    const overflow = (a ^ n) & (sub ? a ^ b : ~(a ^ b)) & S
    this.f = sz[n & 255] | ((a ^ b ^ n) & H) | (overflow ? PV : 0) | (sub ? N : 0) | ((n >>> 8) & C)
    if (op === 7) this.f = (this.f & ~XY) | (b & XY) // CP takes F3/F5 from its operand
    else this.a = n
  }

  private add16(index: Index, b: number, op: 'ADD' | 'ADC' | 'SBC') {
    const a = this.pair(2, index)
    this.wz = (a + 1) & 0xffff
    const carry = op === 'ADD' ? 0 : this.f & C
    const sub = op === 'SBC'
    const n = sub ? a - b - carry : a + b + carry
    const overflow = (a ^ n) & (sub ? a ^ b : ~(a ^ b)) & 0x8000
    const flags = op === 'ADD' ? this.f & (S | Z | PV)
      : ((n >>> 8) & S) | ((n & 0xffff) ? 0 : Z) | (overflow ? PV : 0) | (sub ? N : 0)
    this.f = flags | ((n >>> 8) & XY) | (((a ^ b ^ n) >>> 8) & H) | ((n >>> 16) & C)
    this.setPair(2, n, index)
  }

  private incDec(value: number, dec: boolean) {
    const n = (value + (dec ? -1 : 1)) & 255
    this.f = sz[n] | (this.f & C) | ((value ^ n) & H) | (dec ? N : 0) | (n === (dec ? 127 : 128) ? PV : 0)
    return n
  }

  private decimalAdjust() {
    const a = this.a
    const carry = a > 0x99 || !!(this.f & C)
    const correction = (carry ? 0x60 : 0) | ((a & 15) > 9 || (this.f & H) ? 6 : 0)
    this.a = a + (this.f & N ? -correction : correction)
    this.f = szp[this.a] | (this.f & N) | ((a ^ this.a) & H) | +carry
  }

  private shift(op: number, value: number, accumulator = false) {
    const carry = (op & 1) ? value & 1 : value >>> 7
    const incoming = op < 2 ? carry : op < 4 ? this.f & C : op === 5 ? value >>> 7 : op === 6 ? 1 : 0
    const n = (op & 1) ? (value >>> 1) | (incoming << 7) : ((value << 1) | incoming) & 255
    this.f = carry | (accumulator ? (this.f & (S | Z | PV)) | (n & XY) : szp[n])
    return n
  }

  private bits(index: Index) {
    // DD/FD CB d op fetches the displacement before the non-M1 final byte.
    const address = this.effective(index)
    const op = index ? this.fetch() : this.opcode()
    const x = op >> 6, y = (op >> 3) & 7, z = op & 7
    const memory = !!index || z === 6
    const value = memory ? this.byte(address) : this.regs[z]
    if (x === 1) {
      const test = value & (1 << y)
      this.f = (this.f & C) | H | (test ? test & S : Z | PV) | ((memory ? this.wz >>> 8 : value) & XY)
      return index ? 16 : memory ? 12 : 8
    }
    const n = x === 0 ? this.shift(y, value) : x === 2 ? value & ~(1 << y) : value | (1 << y)
    if (memory) this.store(address, n)
    if (z !== 6) this.regs[z] = n
    return index ? 19 : memory ? 15 : 8
  }

  // x, y and z are the 2/3/3-bit fields of the main opcode. Timings below
  // exclude DD and FD, which are charged once each by the prefix loop.
  private base(op: number, index: Index): number {
    const x = op >> 6, y = (op >> 3) & 7, z = op & 7
    const p = y >> 1, q = !!(y & 1)
    if (x === 1) {
      if (op === 0x76) {
        this.running = false
        this.halted = true
        return 4
      }
      const memory = y === 6 || z === 6
      const address = memory ? this.effective(index) : undefined
      this.setReg(y, this.reg(z, index, address), index, address)
      return memory ? index ? 15 : 7 : 4
    }
    if (x === 2) {
      this.alu(y, this.reg(z, index, z === 6 ? this.effective(index) : undefined))
      return z === 6 ? index ? 15 : 7 : 4
    }
    if (x === 0) {
      switch (z) {
        case 0: {
          if (!y) return 4
          if (y === 1) { this.exchange(6, 8); return 4 }
          const delta = signed(this.fetch())
          if (y === 2) this.b--
          const jump = y === 2 ? this.b !== 0 : y === 3 || this.condition(y - 4)
          if (jump) this.wz = this.pc = (this.pc + delta) & 0xffff
          return (y === 2 ? 8 : 7) + (jump ? 5 : 0)
        }
        case 1:
          if (q) this.add16(index, this.pair(p, index), 'ADD')
          else this.setPair(p, this.fetchWord(), index)
          return q ? 11 : 10
        case 2: {
          if (p === 2) { this.transferPair(2, q, index); return 16 }
          const address = p === 3 ? this.fetchWord() : this.pair(p)
          if (q) {
            this.a = this.byte(address)
            this.wz = (address + 1) & 0xffff
          } else {
            this.store(address, this.a)
            this.wz = (this.a << 8) | ((address + 1) & 255)
          }
          return p === 3 ? 13 : 7
        }
        case 3:
          this.setPair(p, this.pair(p, index) + (q ? -1 : 1), index)
          return 6
        case 4: case 5: case 6: {
          const address = y === 6 ? this.effective(index) : undefined
          const n = z === 6 ? this.fetch() : this.incDec(this.reg(y, index, address), z === 5)
          this.setReg(y, n, index, address)
          if (y !== 6) return z === 6 ? 7 : 4
          return z === 6 ? index ? 15 : 10 : index ? 19 : 11
        }
        case 7:
          if (y < 4) this.a = this.shift(y, this.a, true)
          else if (y === 4) this.decimalAdjust()
          else if (y === 5) {
            this.a = ~this.a
            this.f = (this.f & (S | Z | PV | C)) | H | N | (this.a & XY)
          } else {
            const carry = y === 6 || !(this.f & C) ? C : H
            const xy = (this.a | (this.f ^ this.q)) & XY
            this.f = (this.f & (S | Z | PV)) | xy | carry
          }
          return 4
      }
    }
    switch (z) {
      case 0:
        if (!this.condition(y)) return 5
        this.pc = this.wz = this.pop()
        return 11
      case 1:
        if (!q) {
          const n = this.pop()
          if (p === 3) { this.a = n >>> 8; this.regs[6] = n } // POP AF bypasses the ALU
          else this.setPair(p, n, index)
          return 10
        }
        if (p === 0) { this.pc = this.wz = this.pop(); return 10 }
        if (p === 1) { this.exchange(0, 6); return 4 }
        if (p === 2) { this.pc = this.pair(2, index); return 4 }
        this.sp = this.pair(2, index)
        return 6
      case 2: case 4:
        this.wz = this.fetchWord()
        if (!this.condition(y)) return 10
        if (z === 4) this.push(this.pc)
        this.pc = this.wz
        return z === 4 ? 17 : 10
      case 3: {
        if (y === 0) { this.pc = this.wz = this.fetchWord(); return 10 }
        if (y === 2 || y === 3) {
          const port = (this.a << 8) | this.fetch()
          if (y === 2) {
            this.output(port, this.a)
            this.wz = (this.a << 8) | ((port + 1) & 255)
          } else {
            this.a = this.input(port)
            this.wz = (port + 1) & 0xffff
          }
          return 11
        }
        if (y === 4) {
          this.wz = this.word(this.sp)
          const n = this.pair(2, index)
          this.store(this.sp + 1, n >>> 8)
          this.store(this.sp, n)
          this.setPair(2, this.wz, index)
          return 19
        }
        if (y === 5) {
          const de = this.de
          this.de = this.hl
          this.hl = de
          return 4
        }
        this.iff1 = this.iff2 = this.inhibit = y === 7
        return 4
      }
      case 5:
        if (!q) {
          this.push(p === 3 ? (this.a << 8) | this.f : this.pair(p, index))
          return 11
        }
        this.wz = this.fetchWord()
        this.push(this.pc)
        this.pc = this.wz
        return 17
      case 6:
        this.alu(y, this.fetch())
        return 7
      default:
        this.push(this.pc)
        this.pc = this.wz = y * 8
        return 11
    }
  }

  private extended(op: number): number {
    if ((op & 0xe4) === 0xa0) return this.block(op)
    if ((op & 0xc0) !== 0x40) return 8 // unassigned ED opcodes
    const y = (op >> 3) & 7, p = y >> 1
    switch (op & 7) {
      case 0: {
        this.wz = (this.bc + 1) & 0xffff
        const n = this.input(this.bc) & 255
        if (y !== 6) this.regs[y] = n
        this.f = szp[n] | (this.f & C)
        return 12
      }
      case 1:
        this.wz = (this.bc + 1) & 0xffff
        this.output(this.bc, y === 6 ? 0 : this.regs[y])
        return 12
      case 2:
        this.add16(undefined, this.pair(p), y & 1 ? 'ADC' : 'SBC')
        return 15
      case 3:
        this.transferPair(p, !!(y & 1))
        return 20
      case 4: {
        const value = this.a
        this.a = 0
        this.alu(2, value)
        return 8
      }
      case 5:
        this.pc = this.wz = this.pop()
        this.iff1 = this.iff2
        return 14
      case 6:
        this.im = [0, 0, 1, 2][y & 3]
        return 8
      default:
        if (y === 0) this.i = this.a
        else if (y === 1) this.r = this.a
        else if (y < 4) {
          this.a = y === 2 ? this.i : this.r
          this.f = (this.f & C) | sz[this.a] | (this.iff2 ? PV : 0)
        } else if (y < 6) {
          const n = this.byte(this.hl)
          this.wz = (this.hl + 1) & 0xffff
          this.store(this.hl, y === 4 ? (this.a << 4) | (n >>> 4) : (n << 4) | (this.a & 15))
          this.a = (this.a & 0xf0) | (y === 4 ? n & 15 : n >>> 4)
          this.f = (this.f & C) | szp[this.a]
          return 18
        } else return 8
        return 9
    }
  }

  // Repeating ED instructions re-fetch the opcode between iterations. This
  // permits interrupts, breakpoints and self-modifying code midway through.
  private block(op: number) {
    const kind = op & 3, delta = op & 8 ? -1 : 1
    let repeat: boolean
    if (kind < 2) {
      const n = this.byte(this.hl)
      this.hl += delta
      this.bc--
      let xy: number
      if (kind === 0) {
        this.store(this.de, n)
        this.de += delta
        this.f &= S | Z | C
        xy = this.a + n
      } else {
        const diff = (this.a - n) & 255
        const half = (this.a ^ n ^ diff) & H
        this.f = (this.f & C) | (sz[diff] & (S | Z)) | half | N
        this.wz = (this.wz + delta) & 0xffff
        xy = diff - (half ? 1 : 0)
      }
      this.f |= (xy & 8) | ((xy & 2) << 4) | (this.bc ? PV : 0)
      repeat = !!this.bc && (kind === 0 || !(this.f & Z))
    } else {
      // IN uses the old B on the bus, OUT uses the decremented value.
      const port = this.bc
      const n = kind === 2 ? this.input(port) & 255 : this.byte(this.hl)
      this.b--
      if (kind === 2) this.store(this.hl, n)
      else this.output(this.bc, n)
      this.hl += delta
      this.wz = ((kind === 2 ? port : this.bc) + delta) & 0xffff
      const sum = n + (kind === 2 ? (this.c + delta) & 255 : this.l)
      this.f = sz[this.b] | (n & 128 ? N : 0) | (sum > 255 ? H | C : 0) | (szp[(sum & 7) ^ this.b] & PV)
      repeat = !!this.b
    }
    if (!(op & 16) || !repeat) return 16
    this.pc = (this.pc - 2) & 0xffff
    this.wz = (this.pc + 1) & 0xffff
    this.f = (this.f & ~XY) | ((this.pc >>> 8) & XY)
    if (kind >= 2) {
      // The five extra T-states of a repeating I/O operation also affect
      // half carry and parity, visible to an intervening interrupt handler.
      const adjusted = this.b + (this.f & C ? this.f & N ? -1 : 1 : 0)
      this.f = (this.f & ~H) | ((this.b ^ adjusted) & H)
      this.f ^= (szp[adjusted & 7] ^ PV) & PV
    }
    return 21
  }

  private execute(op: number) {
    this.flagsWritten = false
    let index: Index
    let prefixes = 0
    while (op === 0xdd || op === 0xfd) {
      index = op === 0xdd ? 'ix' : 'iy'
      this.q = 0
      this.cycles += 4
      if (++prefixes === 65536) return // a full address space of prefixes
      op = this.opcode()
    }
    if (op === 0xcb) this.cycles += this.bits(index)
    else if (op === 0xed) this.cycles += this.extended(this.opcode())
    else this.cycles += this.base(op, index)
    this.q = this.flagsWritten ? this.f : 0
  }

  /** The panel may single-step even after HALT. PC points beyond the HALT. */
  step(): void {
    this.halted = this.inhibit = false
    this.execute(this.opcode())
  }

  private acknowledge() {
    if (this.halted) this.running = true
    this.halted = this.iff1 = this.inhibit = false
    this.q = 0
    this.refresh()
  }

  /** Present INT between instructions. EI inhibits it for one instruction. */
  interrupt(data = 0xff): boolean {
    if (!this.iff1 || this.inhibit) return false
    this.acknowledge()
    this.iff2 = false
    if (this.im === 0) {
      this.cycles += 2
      this.execute(data & 255)
    } else {
      this.push(this.pc)
      this.pc = this.wz = this.im === 1 ? 0x38 : this.word((this.i << 8) | (data & 255))
      this.cycles += this.im === 1 ? 13 : 19
    }
    return true
  }

  nmi(): void {
    this.acknowledge()
    this.push(this.pc)
    this.pc = this.wz = 0x66
    this.cycles += 11
  }
}
