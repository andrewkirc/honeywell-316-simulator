// KD11-A CPU, KE11-E integer instructions and KT11-D relocation.
// DEC PDP-11/40 Processor Handbook, chapters 3–5
// https://pdos.csail.mit.edu/6.828/2004/readings/pdp11-40.pdf
// https://www.bitsavers.org/pdf/dec/unibus/EK-DL11-OP-001_Sep76.pdf
// https://www.bitsavers.org/pdf/dec/pdp11/1120/PDP-11_Handbook_Second_Edition_1970.pdf
import { packSize, RK11 } from './cpu-rk'

const N = 8, Z = 4, V = 2, C = 1, trace = 16
const ready = 0o200, enable = 0o100
const busError = 4, reserved = 0o10, fault = 0o250
const signed = (n: number) => (n << 16) >> 16
/** The general registers have one console address each. */
export const isRegister = (address: number) => (address & ~7) === 0o777700

/** Addresses on the CPU side are bytes. The debugger can look through the
 * current process map with peek() or inspect physical words directly in ram. */
export class PDP11 {
  readonly ram = new Uint16Array(65536)
  readonly r = new Uint16Array(8)
  ps = 0
  halted = false
  waiting = false
  switches = 0
  output: (code: number) => void = () => {}

  private readonly rk: RK11
  get reads() { return this.rk.reads }
  get writes() { return this.rk.writes }
  get sector() { return this.rk.sector }
  set sector(value: number) {
    if (Number.isInteger(value) && value >= 0 && value < packSize / 512) this.rk.sector = value
  }
  get mmu() { return !!(this.sr0 & 1) }
  get mounted() { return this.rk.mounted }
  set mounted(value) { this.rk.mounted = value }
  get protected() { return this.rk.protected }
  set protected(value) { this.rk.protected = value }

  private readonly sp = new Uint16Array(4)
  private readonly par = new Uint16Array(16)
  private readonly pdr = new Uint16Array(16)
  private sr0 = 0
  private sr2 = 0
  private time = 0
  private clock = 0
  private tick = false
  private rx = 0
  private tx = ready
  private receive = 0
  private rxInterrupt = false
  private txInterrupt = false
  private rxDelay = 0
  private txDelay = 0
  private readonly queue: number[] = []

  constructor(disk: Uint8Array) {
    this.rk = new RK11(disk)
  }

  /** Processor initialization preserves physical core, switch settings and pack. */
  reset() {
    this.halted = this.waiting = false
    this.ps = 0
    this.r.fill(0)
    this.sp.fill(0)
    this.par.fill(0)
    this.pdr.fill(0)
    this.queue.length = 0
    this.initBus()
  }

  private initBus() {
    this.sr0 = this.sr2 = this.rx = this.receive = this.clock = this.time = 0
    this.tx = ready
    this.rxDelay = this.txDelay = 0
    this.tick = this.rxInterrupt = this.txInterrupt = false
    this.rk.reset()
  }

  get idle() { return this.waiting && !this.queue.length && !(this.rx & ready) }

  input(code: number) {
    if (this.queue.length >= 4096) return false
    // Allow a freshly printed prompt to finish setting the terminal mode
    // before its first reply arrives. This also applies to guided keystrokes.
    if (!this.queue.length && !(this.rx & ready)) this.rxDelay = 5000
    this.queue.push(code & 0xff)
    return true
  }

  // Simulated time, including WAIT, follows the instruction budget. At 300k
  // steps/s the KW11-L ticks at 60 Hz. Pace pasted keys one character at a
  // time so the receiver need only expose the single hardware buffer.
  private poll() {
    if (++this.time >= 5000) {
      this.time = 0
      this.clock |= ready
      if (this.clock & enable) this.tick = true
    }
    if (this.txDelay && --this.txDelay === 0) {
      this.tx |= ready
      if (this.tx & enable) this.txInterrupt = true
    }
    if (this.rxDelay) this.rxDelay--
    else if (this.queue.length && !(this.rx & ready)) {
      this.rx |= ready
      this.receive = this.queue.shift()!
      if (this.rx & enable) this.rxInterrupt = true
    }
    const priority = (this.ps >> 5) & 7
    if (priority < 6 && this.tick) { this.tick = false; return 0o100 }
    if (priority < 5 && this.rk.interrupt) { this.rk.interrupt = false; return 0o220 }
    if (priority < 4 && this.rxInterrupt) { this.rxInterrupt = false; return 0o60 }
    if (priority < 4 && this.txInterrupt) { this.txInterrupt = false; return 0o64 }
    return 0
  }

  private setPS(value: number) {
    if ((value ^ this.ps) & 0xc000) {
      this.sp[this.ps >> 14] = this.r[6]
      this.r[6] = this.sp[value >> 14]
    }
    this.ps = value & 0xf0ff
  }

  // Both sets of page registers are on the upper 8 KiB I/O page.
  private readIO(address: number, inspect: boolean) {
    switch (address) {
      case 0o177776: return this.ps
      case 0o177570: return this.switches & 0xffff
      case 0o177572: return this.sr0
      case 0o177574: return 0
      case 0o177576: return this.sr2
      case 0o177546: {
        const value = this.clock
        if (!inspect) this.clock &= ~ready
        return value
      }
      case 0o177560: return this.rx
      case 0o177562:
        if (!inspect) {
          this.rx &= ~ready
          this.rxInterrupt = false
          this.rxDelay = 500
        }
        return this.receive
      case 0o177564: return this.tx
      case 0o177566: return 0
    }
    const page = ((address >> 1) & 7) + ((address & 0o4000) ? 8 : 0)
    switch (address & 0o177760) {
      case 0o172300: case 0o177600: return this.pdr[page]
      case 0o172340: case 0o177640: return this.par[page]
      case 0o177400: return this.rk.read(address)
    }
    throw busError
  }

  private writeIO(address: number, value: number) {
    switch (address) {
      case 0o177776: this.setPS(value); return
      // The DATA lamps follow the processor's data multiplexer. The switch
      // register acknowledges a write, but nothing in the KY11-D holds it.
      // DEC EK-KD11A-MM-001, sections 3.2.1 and 6.2.1.
      case 0o177570: return
      case 0o177572: this.sr0 = value & 0xe17f; return
      case 0o177574: case 0o177576: return
      case 0o177546:
        this.clock &= value & ready
        this.clock |= value & enable
        if (!(value & enable)) this.tick = false
        return
      case 0o177560:
        if (!(value & enable)) this.rxInterrupt = false
        else if (this.rx === ready) this.rxInterrupt = true
        this.rx = (this.rx & ready) | (value & enable)
        return
      case 0o177562: return
      case 0o177564:
        if (!(value & enable)) this.txInterrupt = false
        else if (this.tx === ready) this.txInterrupt = true
        this.tx = (this.tx & ready) | (value & enable)
        return
      case 0o177566:
        this.tx &= ~ready
        this.txInterrupt = false
        this.txDelay = 120
        this.output(value & 0xff)
        return
    }
    const page = ((address >> 1) & 7) + ((address & 0o4000) ? 8 : 0)
    switch (address & 0o177760) {
      case 0o172300: case 0o177600: this.pdr[page] = value & 0x7f0e; return
      case 0o172340: case 0o177640:
        this.par[page] = value & 0xfff
        this.pdr[page] &= ~0x40
        return
      case 0o177400: return this.rk.write(address, value, this.ram)
    }
    throw busError
  }

  private map(address: number, mode: number, write: boolean, inspect = false) {
    if (!(this.sr0 & 1)) return address < 0xe000 ? address : address | 0x30000
    const page = (address >> 13) + (mode ? 8 : 0)
    const d = this.pdr[page], length = d >> 8, block = (address >> 6) & 127
    const abort = !(d & 2) || (mode !== 0 && mode !== 3) ? 0x8000 :
      (d & 8 ? block < length : block > length) ? 0x4000 : write && !(d & 4) ? 0x2000 : 0
    if (abort) {
      // Freeze SR0 and SR2 at the first fault. System software uses these to
      // reconstruct addressing-mode side effects when growing a user stack.
      if (!inspect && !(this.sr0 & 0xe000))
        this.sr0 = abort | (mode << 5) | ((page & 7) << 1) | 1
      throw fault
    }
    if (write && !inspect) this.pdr[page] |= 0x40
    return ((this.par[page] << 6) + (address & 0x1fff)) & 0x3ffff
  }

  private word(address: number, mode = this.ps >> 14, inspect = false) {
    if (address & 1) throw busError
    const physical = this.map(address, mode, false, inspect)
    if (physical < this.ram.byteLength) return this.ram[physical >> 1]
    if (physical >= 0x3e000) return this.readIO(physical & 0xffff, inspect)
    throw busError
  }

  private store(address: number, value: number, byte = false, mode = this.ps >> 14) {
    if (!byte && (address & 1)) throw busError
    const physical = this.map(address, mode, true)
    const index = physical >> 1, io = physical & 0xfffe
    if (physical >= this.ram.byteLength && physical < 0x3e000) throw busError
    if (byte) {
      if ((physical & 1) && io === 0o177566 && physical >= 0x3e000) return
      const old = physical < 0x3e000 ? this.ram[index] : this.readIO(io, true)
      value = physical & 1 ? (old & 255) | (value << 8) : (old & 0xff00) | (value & 255)
    }
    if (physical < 0x3e000) this.ram[index] = value
    else this.writeIO(io, value & 0xffff)
  }

  /** Inspect without clearing device flags, consuming input or raising a fault. */
  peek(address: number): number {
    try { return this.word(address & 0xfffe, this.ps >> 14, true) }
    catch (e) { if (typeof e !== 'number') throw e; return 0 }
  }

  /** The memory editor only writes accessible, aligned RAM. */
  poke(address: number, value: number) {
    if (!Number.isInteger(address) || address < 0 || address > 0xffff || (address & 1)) return false
    try {
      const p = this.map(address, this.ps >> 14, true, true)
      if (p >= this.ram.byteLength) return false
      this.ram[p >> 1] = value
      return true
    } catch (e) { if (typeof e !== 'number') throw e; return false }
  }

  /** A console EXAM of an 18-bit physical address. R0 to R7 answer at 777700
   * to 777707. Undefined means that nothing responded. */
  examine(address: number) {
    if (address < this.ram.byteLength) return this.ram[address >> 1]
    if (isRegister(address)) return this.r[address & 7]
    if (address < 0x3e000) return
    try { return this.readIO(address & 0xfffe, true) }
    catch (e) { if (typeof e !== 'number') throw e }
  }

  /** A console DEP. As on the KY11-D, a missing address raises no error. */
  deposit(address: number, value: number) {
    if (address < this.ram.byteLength) this.ram[address >> 1] = value
    else if (isRegister(address)) this.r[address & 7] = value
    else if (address >= 0x3e000) {
      try { this.writeIO(address & 0xfffe, value) }
      catch (e) { if (typeof e !== 'number') throw e }
    }
  }

  private fetch() {
    const address = this.r[7]
    this.r[7] += 2
    return this.word(address)
  }
  private push(value: number) {
    this.r[6] -= 2
    this.store(this.r[6], value)
  }
  private pop() {
    const value = this.word(this.r[6])
    this.r[6] += 2
    return value
  }

  // Negative addresses represent register operands. All other results are
  // virtual byte addresses. An indexed PC refers past the displacement word.
  private ea(spec: number, byte = false) {
    const reg = spec & 7, step = byte && reg < 6 ? 1 : 2
    const a = this.r[reg]
    switch (spec >> 3) {
      case 0: return ~reg
      case 1: return a
      case 2: this.r[reg] += step; return a
      case 3: this.r[reg] += 2; return this.word(a)
      case 4: this.r[reg] -= step; return this.r[reg]
      case 5: this.r[reg] -= 2; return this.word(this.r[reg])
      case 6: return (this.fetch() + this.r[reg]) & 0xffff
      default: return this.word((this.fetch() + this.r[reg]) & 0xffff)
    }
  }
  private read(a: number, byte = false) {
    if (a < 0) return this.r[~a] & (byte ? 255 : 65535)
    return byte ? (this.word(a & ~1) >> ((a & 1) * 8)) & 255 : this.word(a)
  }
  private write(a: number, value: number, byte = false) {
    if (a < 0) this.r[~a] = byte ? (this.r[~a] & 0xff00) | (value & 255) : value
    else this.store(a, value, byte)
  }
  private flags(value: number, sign = 0x8000, overflow = false, carry = !!(this.ps & C)) {
    const nz = value & sign ? N : value & (sign - 1) ? 0 : Z
    this.ps = (this.ps & ~15) | nz | (overflow ? V : 0) | (carry ? C : 0)
  }

  private double(op: number, group: number) {
    const byte = group >= 9 && group <= 13
    const sign = byte ? 128 : 32768
    const src = this.ea((op >> 6) & 63, byte)
    // On the 11/40 a register source is sampled *after* computing the
    // destination. The RK05 bootstrap exploits this with MOV R0,-(R0).
    // DEC-11-OTUGA-A-D, §5.7.3, Autoincrement Mode.
    let s = src >= 0 ? this.read(src, byte) : 0
    const dst = this.ea(op & 63, byte)
    if (src < 0) s = this.read(src, byte)
    const d = (group & 7) === 1 ? 0 : this.read(dst, byte)
    let v: number
    switch (group & 7) {
      case 1: // MOVB to a register is the only byte store that sign extends.
        this.flags(s, sign)
        if (dst < 0 && byte) this.r[~dst] = (s << 24) >> 24
        else this.write(dst, s, byte)
        return
      case 2: // CMP subtracts the destination from the source.
        this.flags(s - d, sign, !!((s ^ d) & (s ^ (s - d)) & sign), s < d)
        return
      case 3: this.flags(s & d, sign); return
      case 4: v = d & ~s; break
      case 5: v = d | s; break
      default:
        v = group === 6 ? d + s : d - s
        this.flags(v, sign, !!((group === 6 ? ~(s ^ d) : s ^ d) & (d ^ v) & sign), v < 0 || v > 65535)
        this.write(dst, v)
        return
    }
    this.flags(v, sign)
    this.write(dst, v, byte)
  }

  private single(op: number) {
    const byte = !!(op & 0x8000)
    const sign = byte ? 128 : 32768, mask = sign * 2 - 1
    const fn = ((op & 0o7777) - 0o5000) >> 6
    const dst = this.ea(op & 63, byte)
    const a = fn === 0 || fn === 15 ? 0 : this.read(dst, byte)
    const c = this.ps & C
    let x: number
    switch (fn) {
      case 0: x = 0; this.flags(0, sign, false, false); break
      case 1: x = ~a; this.flags(x, sign, false, true); break
      case 2: x = a + 1; this.flags(x, sign, x === sign); break
      case 3: x = a - 1; this.flags(x, sign, a === sign); break
      case 4: x = -a; this.flags(x, sign, a === sign, !!a); break
      case 5: x = a + c; this.flags(x, sign, !!c && x === sign, x > mask); break
      case 6: x = a - c; this.flags(x, sign, !!c && a === sign, x < 0); break
      case 7: this.flags(a, sign, false, false); return
      case 8: case 9: case 10: case 11: {
        const carry = !!(a & (fn & 1 ? sign : 1))
        x = fn === 8 ? (a >> 1) | (c * sign) : fn === 9 ? (a << 1) | c :
          fn === 10 ? (a >> 1) | (a & sign) : a << 1
        this.flags(x, sign, !!(x & sign) !== carry, carry)
        break
      }
      case 15: x = this.ps & N ? -1 : 0; this.flags(x); break
      default: throw reserved
    }
    this.write(dst, x, byte)
  }

  private eis(op: number) {
    const fn = (op >> 9) & 7, reg = (op >> 6) & 7
    if (fn === 7) {
      this.r[reg]--
      if (this.r[reg]) this.r[7] -= 2 * (op & 63)
      return
    }
    if (fn > 4) throw reserved
    const dst = this.ea(op & 63), s = signed(this.read(dst)), d = signed(this.r[reg])
    if (fn === 4) {
      const result = this.r[reg] ^ s
      this.flags(result)
      this.write(dst, result)
      return
    }
    const pair = (d << 16) | this.r[reg | 1]
    if (fn === 0) {
      const product = d * s
      this.r[reg] = product >> 16
      this.r[reg | 1] = product
      this.flags(product, 0x80000000, false, product !== signed(product))
      return
    }
    if (fn === 1) {
      const quotient = Math.trunc(pair / s)
      if (!s || quotient !== signed(quotient)) {
        this.ps = (this.ps & ~15) | V | (!s ? C : 0)
        return
      }
      this.r[reg] = quotient
      this.r[reg | 1] = pair % s
      this.flags(quotient, 0x8000, false, false)
      return
    }
    const wide = fn === 3
    const sign = wide ? 0x80000000 : 0x8000
    let value = wide ? pair : d
    let count = (s << 26) >> 26, carry = false, overflow = false
    while (count > 0) {
      carry = !!(value & sign)
      value <<= 1
      if (!!(value & sign) !== carry) overflow = true
      count--
    }
    while (count < 0) { carry = !!(value & 1); value >>= 1; count++ }
    this.flags(value, sign, overflow, carry)
    if (wide) this.r[reg] = value >> 16
    this.r[wide ? reg | 1 : reg] = value
  }

  private branch(op: number) {
    const negative = !!(this.ps & N), zero = !!(this.ps & Z)
    const overflow = !!(this.ps & V), carry = !!(this.ps & C)
    const less = negative !== overflow
    let take: boolean
    switch (op >> 8) {
      case 1: take = true; break
      case 2: take = !zero; break
      case 3: take = zero; break
      case 4: take = !less; break
      case 5: take = less; break
      case 6: take = !zero && !less; break
      case 7: take = zero || less; break
      case 128: take = !negative; break
      case 129: take = negative; break
      case 130: take = !carry && !zero; break
      case 131: take = carry || zero; break
      case 132: take = !overflow; break
      case 133: take = overflow; break
      case 134: take = !carry; break
      default: take = carry
    }
    if (take) this.r[7] += (op << 24) >> 23
  }

  private previous(op: number) {
    const mode = (this.ps >> 12) & 3
    const transferTo = !!(op & 0o200)
    // Effective address in the current map, operand in the previous map.
    const dst = this.ea(op & 63)
    if (dst < 0 && dst !== ~6) throw reserved
    if (transferTo) {
      const fromStack = this.pop()
      if (dst >= 0) this.store(dst, fromStack, false, mode)
      else if (mode === (this.ps >> 14)) this.r[6] = fromStack
      else this.sp[mode] = fromStack
      this.flags(fromStack)
    } else {
      const value = dst >= 0 ? this.word(dst, mode) : mode === (this.ps >> 14) ? this.r[6] : this.sp[mode]
      this.push(value)
      this.flags(value)
    }
  }

  private jumpTarget(spec: number) {
    const target = this.ea(spec)
    if (target < 0) throw busError
    // Mode 2 increments before the jump on the 11/40.
    return (spec >> 3) === 2 ? this.r[spec & 7] : target
  }

  private execute(op: number) {
    const group = op >> 12
    if (group === 7) return this.eis(op)
    if (group === 15) throw reserved
    if (group & 7) return this.double(op, group)
    if ((op >= 0o400 && op < 0o4000) || (op >= 0o100000 && op < 0o104000))
      return this.branch(op)
    if ((op >= 0o5000 && op < 0o6400) || (op >= 0o6700 && op < 0o7000) ||
        (op >= 0o105000 && op < 0o106400)) return this.single(op)
    if ((op >= 0o106500 && op < 0o106700) || (op >= 0o6500 && op < 0o6700))
      return this.previous(op)
    if (op >= 0o104000 && op < 0o105000) throw op & 0o400 ? 0o34 : 0o30
    if (op >= 0o4000 && op < 0o5000) {
      const target = this.jumpTarget(op & 63), link = (op >> 6) & 7
      this.push(this.r[link])
      this.r[link] = this.r[7]
      this.r[7] = target
      return
    }
    if (op >= 0o7000) throw reserved
    if (op >= 0o6400) {
      this.r[6] = this.r[7] + 2 * (op & 63)
      this.r[7] = this.r[5]
      this.r[5] = this.pop()
      return
    }
    if (op >= 0o300) {
      const dst = this.ea(op & 63), a = this.read(dst)
      const value = (a >> 8) | (a << 8)
      this.flags(value, 128, false, false)
      this.write(dst, value)
      return
    }
    if (op >= 0o240) {
      if (op & 16) this.ps |= op & 15
      else this.ps &= ~(op & 15)
      return
    }
    if (op >= 0o210) throw reserved
    if (op >= 0o200) {
      this.r[7] = this.r[op & 7]
      this.r[op & 7] = this.pop()
      return
    }
    if (op >= 0o100) {
      this.r[7] = this.jumpTarget(op & 63)
      return
    }
    switch (op) {
      case 0:
        if (this.ps & 0xc000) throw reserved
        this.halted = true
        return
      case 1: this.waiting = true; return
      case 2: case 6: {
        const pc = this.pop(), ps = this.pop()
        this.r[7] = pc
        this.setPS(this.ps & 0xc000 ? (ps & 31) | (this.ps & ~31) : ps)
        return
      }
      case 3: throw 0o14
      case 4: throw 0o20
      case 5: if (!(this.ps & 0xc000)) this.initBus(); return
      default: throw reserved
    }
  }

  private trap(vector: number) {
    this.waiting = false
    const pc = this.r[7], ps = this.ps
    try {
      const handler = this.word(vector, 0)
      this.setPS((this.word(vector + 2, 0) & ~0x3000) | ((ps >> 2) & 0x3000))
      this.push(ps)
      this.push(pc)
      this.r[7] = handler
    } catch (e) {
      // A second bus failure during vector fetch or trap stacking stops the CPU.
      if (typeof e !== 'number') throw e
      this.halted = true
    }
  }

  step() {
    if (this.halted) return
    const vector = this.poll()
    if (vector) return this.trap(vector)
    if (this.waiting) return
    if (!(this.sr0 & 0xe000)) this.sr2 = this.r[7]
    try {
      const tracing = this.ps & trace
      const op = this.fetch()
      this.execute(op)
      // RTI honors the restored trace bit immediately. RTT defers it until
      // the following instruction. Other operations use the bit at fetch.
      if (!this.halted && op !== 6 && (op === 2 ? this.ps & trace : tracing)) this.trap(0o14)
    } catch (e) {
      if (typeof e !== 'number') throw e
      this.trap(e)
    }
  }
}
