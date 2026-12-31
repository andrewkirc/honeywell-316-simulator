import { canonical, opcodes } from './opcodes'

const SIGN = 0x80, ZERO = 0x40, AUX = 0x10, PARITY = 4, CARRY = 1
const flags = Uint8Array.from({ length: 256 }, (_, v) => {
  let odd = 0
  for (let i = v; i; i >>>= 1) odd ^= i & 1
  return (v & SIGN) | (v === 0 ? ZERO : 0) | (odd ? 0 : PARITY) | 2
})

// Bits D7-D0 in the 8080 status byte. WO is active low.
export const MEMR = 128, INP = 64, M1 = 32, OUT = 16, HLTA = 8, STACK = 4, READ = 2, INT = 1

export class Intel8080 {
  // B, C, D, E, H, L, unused (M is indirect), A
  readonly r = new Uint8Array(8)
  f = 2
  pc = 0
  sp = 0
  halted = false
  interrupts = false
  protectedRAM = false
  cycles = 0
  address = 0
  data = 0
  status = MEMR | READ | M1
  private enableNext = false

  constructor(
    readonly memory: Uint8Array,
    readonly portIn: (port: number) => number = () => 0xff,
    readonly portOut: (port: number, byte: number) => void = () => {},
  ) {}

  get a() { return this.r[7] }
  set a(n: number) { this.r[7] = n }
  get hl() { return (this.r[4] << 8) | this.r[5] }
  set hl(n: number) { this.r[4] = n >>> 8; this.r[5] = n }

  reset() {
    this.pc = 0
    this.interrupts = this.enableNext = this.halted = false
  }

  private read(address: number, status = MEMR | READ) {
    this.status = status
    this.address = address & 0xffff
    return this.data = this.memory[this.address] ?? 0xff
  }

  private write(address: number, byte: number, status = 0) {
    this.status = status
    this.address = address & 0xffff
    this.data = byte & 255
    if (!this.protectedRAM && this.address < this.memory.length) this.memory[this.address] = this.data
  }

  private fetch(status?: number) {
    const b = this.read(this.pc, status)
    this.pc = (this.pc + 1) & 0xffff
    return b
  }

  private word() {
    return this.fetch() | (this.fetch() << 8)
  }

  private pair(i: number) {
    return i === 3 ? this.sp : (this.r[2 * i] << 8) | this.r[2 * i + 1]
  }

  private setPair(i: number, value: number) {
    if (i === 3) this.sp = value & 0xffff
    else {
      this.r[i * 2] = value >>> 8
      this.r[i * 2 + 1] = value
    }
  }

  private reg(i: number) {
    return i === 6 ? this.read(this.hl) : this.r[i]
  }

  private setReg(i: number, value: number) {
    if (i === 6) this.write(this.hl, value)
    else this.r[i] = value
  }

  private push(value: number) {
    this.sp = (this.sp - 2) & 0xffff
    this.write(this.sp + 1, value >>> 8, STACK)
    this.write(this.sp, value, STACK)
  }

  private pop() {
    const n = this.read(this.sp, MEMR | READ | STACK) | (this.read(this.sp + 1, MEMR | READ | STACK) << 8)
    this.sp = (this.sp + 2) & 0xffff
    return n
  }

  private condition(n: number) {
    // NZ/Z, NC/C, PO/PE, P/M
    const flag = n < 2 ? ZERO : n < 4 ? CARRY : n < 6 ? PARITY : SIGN
    return !!(this.f & flag) === !!(n & 1)
  }

  private carry(on: boolean) {
    this.f = (this.f & ~CARRY) | +on
  }

  private alu(op: number, b: number) {
    const a = this.a
    const c = op === 1 || op === 3 ? this.f & CARRY : 0
    if (op < 2) {
      const n = a + b + c
      this.a = n
      this.f = flags[this.a] | ((a ^ b ^ n) & AUX) | +(n > 255)
    } else if (op < 4 || op === 7) {
      // SUB/SBB/CMP invert the full carry to report a borrow. The
      // auxiliary carry still comes from the adder without inversion.
      const n = a - b - c
      this.f = flags[n & 255] | (~(a ^ b ^ n) & AUX) | +(n < 0)
      if (op !== 7) this.a = n
    } else {
      this.a = op === 4 ? a & b : op === 5 ? a ^ b : a | b
      // On an 8080, ANA/ANI derive AC from bit 3 of both operands.
      this.f = flags[this.a] | (op === 4 && ((a | b) & 8) ? AUX : 0)
    }
  }

  private decimalAdjust() {
    const a = this.a
    const low = (a & 15) > 9 || !!(this.f & AUX)
    const high = a > 0x99 || !!(this.f & CARRY)
    this.a = a + (low ? 6 : 0) + (high ? 0x60 : 0)
    this.f = flags[this.a] | ((a ^ this.a) & AUX) | +high
  }

  /** One instruction or a peripheral-supplied RST on interrupt acknowledge. */
  step(request: number | undefined = undefined) {
    if (request !== undefined && this.interrupts) {
      this.halted = this.interrupts = this.enableNext = false
      this.push(this.pc)
      this.pc = (request & 7) * 8
      this.status = INT | M1 | READ
      this.address = this.pc
      this.data = this.pc | 0xc7
      this.cycles += 11
      return
    }
    if (this.halted) return
    if (this.enableNext) {
      this.interrupts = true
      this.enableNext = false
    }
    const op = canonical(this.fetch(MEMR | M1 | READ))
    this.cycles += opcodes[op].cycles
    const dst = (op >>> 3) & 7
    const src = op & 7
    const pair = dst >>> 1
    if (op === 0x76) {
      this.halted = true
      this.read(this.pc, HLTA | MEMR | READ)
      return
    }
    if (op >= 0x40 && op < 0x80) return this.setReg(dst, this.reg(src))
    if (op >= 0x80 && op < 0xc0) return this.alu(dst, this.reg(src))
    if (op < 0x40) {
      if (src === 4 || src === 5) {
        const n = (this.reg(dst) + (src === 4 ? 1 : -1)) & 255
        const ac = src === 4 ? (n & 15) === 0 : (n & 15) !== 15
        this.f = flags[n] | (this.f & CARRY) | (ac ? AUX : 0)
        return this.setReg(dst, n)
      }
      if (src === 6) return this.setReg(dst, this.fetch())
      if (src === 3) return this.setPair(pair, this.pair(pair) + (op & 8 ? -1 : 1))
      if (src === 1) {
        if (!(op & 8)) return this.setPair(pair, this.word())
        const sum = this.hl + this.pair(pair)
        this.hl = sum
        return this.carry(sum > 0xffff)
      }
    } else {
      if (src === 0) {
        if (this.condition(dst)) {
          this.cycles += 6
          this.pc = this.pop()
        }
        return
      }
      if (src === 2 || src === 4) {
        const target = this.word()
        if (this.condition(dst)) {
          if (src === 4) {
            this.cycles += 6
            this.push(this.pc)
          }
          this.pc = target
        }
        return
      }
      if ((op & 15) === 1) {
        const value = this.pop()
        if (pair !== 3) return this.setPair(pair, value)
        this.a = value >>> 8
        this.f = (value & 0xd5) | 2
        return
      }
      if ((op & 15) === 5) return this.push(pair === 3 ? (this.a << 8) | this.f : this.pair(pair))
      if (src === 6) return this.alu(dst, this.fetch())
      if (src === 7) {
        this.push(this.pc)
        this.pc = op & 0x38
        return
      }
    }
    switch (op) {
      case 0x00: break
      case 0x02: case 0x12: this.write(this.pair(pair), this.a); break
      case 0x0a: case 0x1a: this.a = this.read(this.pair(pair)); break
      case 0x07: case 0x17: {
        const bit = this.a >>> 7
        this.a = (this.a << 1) | (op === 7 ? bit : this.f & CARRY)
        this.carry(!!bit)
        break
      }
      case 0x0f: case 0x1f: {
        const bit = this.a & 1
        this.a = (this.a >>> 1) | ((op === 15 ? bit : this.f & CARRY) << 7)
        this.carry(!!bit)
        break
      }
      case 0x22: {
        const addr = this.word()
        this.write(addr, this.r[5])
        this.write(addr + 1, this.r[4])
        break
      }
      case 0x27: this.decimalAdjust(); break
      case 0x2a: {
        const addr = this.word()
        this.hl = this.read(addr) | (this.read(addr + 1) << 8)
        break
      }
      case 0x2f: this.a = ~this.a; break
      case 0x32: this.write(this.word(), this.a); break
      case 0x37: this.carry(true); break
      case 0x3a: this.a = this.read(this.word()); break
      case 0x3f: this.f ^= CARRY; break
      case 0xc3: this.pc = this.word(); break
      case 0xc9: this.pc = this.pop(); break
      case 0xcd: {
        const target = this.word()
        this.push(this.pc)
        this.pc = target
        break
      }
      case 0xd3: case 0xdb: {
        const port = this.fetch()
        this.address = port * 0x101
        if (op === 0xdb) {
          this.status = INP | READ
          this.a = this.portIn(port)
        } else {
          this.status = OUT
          this.portOut(port, this.a)
        }
        this.data = this.a
        break
      }
      case 0xe3: {
        const value = this.pop()
        this.push(this.hl)
        this.hl = value
        break
      }
      case 0xe9: this.pc = this.hl; break
      case 0xeb: {
        const value = this.hl
        this.hl = this.pair(1)
        this.setPair(1, value)
        break
      }
      case 0xf3: this.interrupts = this.enableNext = false; break
      case 0xf9: this.sp = this.hl; break
      case 0xfb: this.enableNext = true; break
    }
  }
}
