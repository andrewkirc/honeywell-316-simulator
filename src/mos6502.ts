import { opcodes, relativeTarget, type Mode } from './mos6502-opcodes'
export { assemble } from './mos6502-assembler'
export { disassemble } from './mos6502-opcodes'

const N = 0x80, V = 0x40, U = 0x20, B = 0x10, D = 8, I = 4, Z = 2, C = 1
const branchFlags = [N, V, C, Z]

/** Instruction-stepped NMOS 6502. The host owns the bus, memory and run loop.
 * See docs/6502.md for the museum's reset, BRK and unsupported opcode rules. */
export class MOS6502 {
  a = 0
  x = 0
  y = 0
  pc = 0
  sp = 0xfd
  p = U | I
  running = false

  constructor(
    private readonly read: (address: number) => number,
    private readonly write: (address: number, value: number) => void,
  ) {}

  reset(start: number) {
    this.a = this.x = this.y = 0
    this.pc = start & 0xffff
    this.sp = 0xfd
    this.p = U | I
    this.running = false
  }

  private fetch() {
    const data = this.read(this.pc)
    this.pc = (this.pc + 1) & 0xffff
    return data & 0xff
  }

  private push(byte: number) {
    this.write(0x100 | this.sp, byte & 0xff)
    this.sp = (this.sp - 1) & 0xff
  }

  private pull() {
    this.sp = (this.sp + 1) & 0xff
    return this.read(0x100 | this.sp) & 0xff
  }

  // Both zero-page pointers and NMOS JMP ($xxFF) keep the same high byte.
  private indirect(ptr: number) {
    const hi = (ptr & 0xff00) | ((ptr + 1) & 0xff)
    return (this.read(ptr) & 0xff) | ((this.read(hi) & 0xff) << 8)
  }

  private indexed(base: number, offset: number, writing: boolean) {
    const address = (base + offset) & 0xffff
    // The low-byte sum reaches the bus before carry adjusts the page.
    const tentative = (base & 0xff00) | (address & 0xff)
    if (writing || tentative !== address) this.read(tentative)
    return address
  }

  private address(mode: Exclude<Mode, 'rel'>, writing: boolean) {
    switch (mode) {
      case 'imp': case 'acc':
        this.read(this.pc) // Discarded prefetch, including stack operations.
        return 0
      case 'imm': {
        const operand = this.pc
        this.pc = (this.pc + 1) & 0xffff
        return operand
      }
      case 'zp': return this.fetch()
      case 'zpx': case 'zpy': case 'indx': {
        const base = this.fetch()
        this.read(base)
        const ptr = (base + (mode === 'zpy' ? this.y : this.x)) & 0xff
        return mode === 'indx' ? this.indirect(ptr) : ptr
      }
      case 'indy': return this.indexed(this.indirect(this.fetch()), this.y, writing)
      default: {
        const base = this.fetch() | (this.fetch() << 8)
        if (mode === 'ind') return this.indirect(base)
        if (mode === 'abs') return base
        return this.indexed(base, mode === 'absx' ? this.x : this.y, writing)
      }
    }
  }

  private nz(value: number) {
    const byte = value & 0xff
    this.p = (this.p & ~(N | Z)) | (byte & N) | (byte === 0 ? Z : 0)
    return byte
  }

  private compare(register: number, value: number) {
    this.p = (this.p & ~C) | +(register >= value)
    this.nz(register - value)
  }

  private adc(value: number) {
    const a = this.a, carry = this.p & C
    const binary = a + value + carry
    let result = binary
    if (this.p & D) {
      // NMOS ADC uses the binary sum for Z. N and V see the decimal
      // carry from the low digit, before high-digit correction.
      const low = (a & 15) + (value & 15) + carry
      result = (a & 0xf0) + (value & 0xf0) + (low < 10 ? low : 0x10 | ((low + 6) & 15))
    }
    const overflow = ~(a ^ value) & (a ^ result) & N
    this.p = (this.p & ~(N | V | Z | C)) | (result & N) |
      (overflow ? V : 0) | ((binary & 0xff) === 0 ? Z : 0)
    if ((this.p & D) && result >= 0xa0) result += 0x60
    if (result > 0xff) this.p |= C
    this.a = result & 0xff
  }

  private sbc(value: number) {
    const a = this.a, borrow = 1 - (this.p & C)
    const binary = a - value - borrow
    const overflow = (a ^ value) & (a ^ binary) & N
    this.p = (this.p & ~(V | C)) | (overflow ? V : 0) | +(binary >= 0)
    this.a = this.nz(binary)
    // Decimal subtraction corrects only the accumulator. All four flags
    // come from the original binary subtraction, even on a decimal borrow.
    if (this.p & D) {
      const low = (a & 15) - (value & 15) - borrow
      const high = (a & 0xf0) - (value & 0xf0) - (low < 0 ? 0x10 : 0)
      this.a = ((high < 0 ? high - 0x60 : high) & 0xf0) | ((low < 0 ? low - 6 : low) & 15)
    }
  }

  /** Execute once, including when the operator has stopped the machine. */
  step(): void {
    const code = this.fetch()
    const op = opcodes[code]
    if (!op || op.name === 'BRK') {
      this.running = false
      return
    }
    const { name, mode } = op
    if (mode === 'rel') {
      const offset = this.fetch()
      // Branch opcodes select N/V/C/Z with bits 7–6 and polarity with bit 5.
      if (!!(this.p & branchFlags[code >>> 6]) === !!(code & 0x20)) {
        this.read(this.pc)
        const target = relativeTarget(this.pc, offset)
        if ((target ^ this.pc) & 0xff00) this.read((this.pc & 0xff00) | (target & 0xff))
        this.pc = target
      }
      return
    }
    if (name === 'JSR') {
      // The stack writes precede the high operand fetch on real hardware.
      const lo = this.fetch()
      this.read(0x100 | this.sp)
      this.push(this.pc >>> 8)
      this.push(this.pc)
      this.pc = lo | (this.fetch() << 8)
      return
    }

    const modify = name === 'INC' || name === 'DEC' || name === 'ASL' ||
      name === 'LSR' || name === 'ROL' || name === 'ROR'
    const address = this.address(mode, modify || name === 'STA' || name === 'STX' || name === 'STY')
    if (modify) {
      const old = mode === 'acc' ? this.a : this.read(address) & 0xff
      if (mode !== 'acc') this.write(address, old) // NMOS read, write old, write new.
      let next: number
      if (name === 'INC' || name === 'DEC') {
        next = old + (name === 'INC' ? 1 : -1)
      } else if (name === 'ASL' || name === 'ROL') {
        next = (old << 1) | (name === 'ROL' ? this.p & C : 0)
        this.p = (this.p & ~C) | (old >>> 7)
      } else {
        next = (old >>> 1) | (name === 'ROR' ? (this.p & C) << 7 : 0)
        this.p = (this.p & ~C) | (old & 1)
      }
      const byte = this.nz(next)
      if (mode === 'acc') this.a = byte
      else this.write(address, byte)
      return
    }
    switch (name) {
      case 'JMP': this.pc = address; return
      case 'NOP': return
      case 'STA': this.write(address, this.a); return
      case 'STX': this.write(address, this.x); return
      case 'STY': this.write(address, this.y); return
      case 'TAX': this.x = this.nz(this.a); return
      case 'TAY': this.y = this.nz(this.a); return
      case 'TXA': this.a = this.nz(this.x); return
      case 'TYA': this.a = this.nz(this.y); return
      case 'TSX': this.x = this.nz(this.sp); return
      case 'TXS': this.sp = this.x; return
      case 'INX': this.x = this.nz(this.x + 1); return
      case 'INY': this.y = this.nz(this.y + 1); return
      case 'DEX': this.x = this.nz(this.x - 1); return
      case 'DEY': this.y = this.nz(this.y - 1); return
      case 'CLC': this.p &= ~C; return
      case 'SEC': this.p |= C; return
      case 'CLI': this.p &= ~I; return
      case 'SEI': this.p |= I; return
      case 'CLD': this.p &= ~D; return
      case 'SED': this.p |= D; return
      case 'CLV': this.p &= ~V; return
      case 'PHA': this.push(this.a); return
      case 'PHP': this.push(this.p | U | B); return
      case 'PLA': case 'PLP': case 'RTS': case 'RTI':
        this.read(0x100 | this.sp)
        if (name === 'PLA') this.a = this.nz(this.pull())
        if (name === 'PLP' || name === 'RTI') this.p = (this.pull() | U) & ~B
        if (name === 'RTS' || name === 'RTI') {
          this.pc = this.pull() | (this.pull() << 8)
          if (name === 'RTS') this.fetch() // Read the saved address and advance past it.
        }
        return
    }
    const value = this.read(address) & 0xff
    switch (name) {
      case 'LDA': this.a = this.nz(value); break
      case 'LDX': this.x = this.nz(value); break
      case 'LDY': this.y = this.nz(value); break
      case 'ORA': this.a = this.nz(this.a | value); break
      case 'AND': this.a = this.nz(this.a & value); break
      case 'EOR': this.a = this.nz(this.a ^ value); break
      case 'ADC': this.adc(value); break
      case 'SBC': this.sbc(value); break
      case 'CMP': this.compare(this.a, value); break
      case 'CPX': this.compare(this.x, value); break
      case 'CPY': this.compare(this.y, value); break
      case 'BIT':
        this.p = (this.p & ~(N | V | Z)) | (value & (N | V)) | (this.a & value ? 0 : Z)
        break
    }
  }
}
