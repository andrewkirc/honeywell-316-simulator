import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { PDP11 } from './core'
import { packSize, RK11 } from './cpu-rk'
import { systemPack } from './rk05'

function cpuWith(...program: number[]) {
  const cpu = new PDP11(new Uint8Array(packSize))
  cpu.ram.set(program, 0o1000 / 2)
  cpu.r[7] = 0o1000
  cpu.r[6] = 0o4000
  return cpu
}

test('11/40 byte instructions use the selected half of a word and sign-extend only MOVB to Rn', () => {
  const cpu = cpuWith(
    0o112100, // MOVB (R1)+,R0
    0o105211, // INCB (R1)
    0o105000, // CLRB R0
    0o112602, // MOVB (SP)+,R2
  )
  cpu.r[1] = 0o2000
  cpu.ram[0o1000] = 0x7f81
  cpu.step()
  assert.equal(cpu.r[0], 0xff81)
  assert.equal(cpu.r[1], 0o2001)
  assert.equal(cpu.ps & 15, 8)
  cpu.step()
  assert.equal(cpu.ram[0o1000], 0x8081)
  assert.equal(cpu.ps & 15, 10)
  cpu.step()
  assert.equal(cpu.r[0], 0xff00)
  cpu.step()
  assert.equal(cpu.r[6], 0o4002)
})

test('11/40 console cycles reach registers and devices without side effects or traps', () => {
  const cpu = cpuWith()
  for (let i = 0; i < 8; i++) {
    cpu.deposit(0o777700 + i, 0o1000 + i * 2)
    assert.equal(cpu.r[i], 0o1000 + i * 2)
    assert.equal(cpu.examine(0o777700 + i), 0o1000 + i * 2)
  }
  cpu.switches = 0o212345
  assert.equal(cpu.examine(0o777570), 0o12345)
  cpu.deposit(0o777570, 0o7777) // Acknowledged. The console has no display latch.
  assert.equal(cpu.examine(0o777570), 0o12345)
  cpu.r[7] = 0o1000
  cpu.ram[0o400] = 0o777 // BR .
  cpu.input(65)
  for (let i = 0; i < 5010; i++) cpu.step()
  assert.equal(cpu.examine(0o777562), 65)
  assert.equal(cpu.examine(0o777560), 0o200) // Reading the buffer left Done set.
  assert.equal(cpu.examine(0o777404), 0o200)
  const before = [cpu.ps, ...cpu.r]
  for (const missing of [0o400000, 0o757776, 0o760000, 0o777710]) {
    assert.equal(cpu.examine(missing), undefined)
    cpu.deposit(missing, 1)
  }
  assert.deepEqual([cpu.ps, ...cpu.r], before)
  let sent = 0
  cpu.output = code => { sent = code }
  cpu.deposit(0o777566, 0o102)
  assert.equal(sent, 66)
})

test('11/40 computes autoincrement and autodecrement destinations before sampling a register source', () => {
  const cpu = cpuWith(0o010020, 0o010040, 0o000120)
  cpu.r[0] = 0o2000
  cpu.step() // MOV R0,(R0)+
  assert.equal(cpu.peek(0o2000), 0o2002)
  cpu.step() // MOV R0,-(R0)
  assert.equal(cpu.peek(0o2000), 0o2000)
  cpu.step() // JMP (R0)+
  assert.equal(cpu.r[7], 0o2002)
})

test('11/40 signed arithmetic, borrow, overflow and paired registers', () => {
  const cpu = cpuWith(
    0o070027, 3, // MUL #3,R0
    0o071027, 5, // DIV #5,R0
    0o071027, 0, // DIV #0,R0
    0o160203,    // SUB R2,R3
    0o073427, 1, // ASHC #1,R4
  )
  cpu.r[0] = 0x8000
  cpu.r[2] = 1
  cpu.r[4] = 0x4000
  cpu.step()
  assert.deepEqual([...cpu.r.slice(0, 2)], [0xfffe, 0x8000])
  assert.equal(cpu.ps & 15, 9)
  cpu.step()
  assert.deepEqual([...cpu.r.slice(0, 2)], [65536 - 19660, 65536 - 4])
  cpu.step()
  assert.equal(cpu.ps & 3, 3)
  assert.equal(cpu.r[0], 65536 - 19660)
  cpu.step()
  assert.equal(cpu.r[3], 0xffff)
  assert.equal(cpu.ps & 15, 9)
  cpu.step()
  assert.equal(cpu.r[4], 0x8000)
  assert.equal(cpu.ps & 15, 10)
})

test('11/40 WAIT resumes at the KW11-L vector and RTI restores PC and priority', () => {
  const cpu = cpuWith(0o012737, 0o100, 0o177546, 1, 0)
  cpu.ram.set([0o1200, 0o300], 0o100 / 2)
  cpu.ram[0o1200 / 2] = 2
  cpu.step()
  cpu.step()
  assert.ok(cpu.waiting)
  for (let i = 0; i < 5000 && cpu.waiting; i++) cpu.step()
  assert.equal(cpu.r[7], 0o1200)
  assert.equal(cpu.ps, 0o300)
  assert.equal(cpu.r[6], 0o3774)
  cpu.step()
  assert.equal(cpu.r[7], 0o1010)
  assert.equal(cpu.ps, 0)
  assert.equal(cpu.r[6], 0o4000)
  cpu.step()
  assert.ok(cpu.halted)
})

test('11/40 debugger reads do not consume DL11 characters or issue device writes', () => {
  const cpu = cpuWith(0o105737, 0o177560, 0o100375, 0o013700, 0o177562)
  cpu.input(65)
  for (let i = 0; i < 10000 && !(cpu.peek(0o177560) & 0o200); i++) cpu.step()
  assert.equal(cpu.peek(0o177562), 65)
  assert.equal(cpu.peek(0o177560), 0o200)
  assert.equal(cpu.poke(0o177566, 99), false)
  assert.equal(cpu.poke(1, 99), false)
  for (let i = 0; i < 8 && !cpu.halted; i++) cpu.step()
  assert.equal(cpu.r[0], 65)
  assert.equal(cpu.peek(0o177560), 0)
})

test('11/40 KT11-D preserves fault address and traps on a read-only write', () => {
  const cpu = cpuWith(
    0o012737, 0o77406, 0o172300, // page 0 is RAM
    0o012737, 0o77402, 0o172302, // page 1 read only
    0o012737, 0o2000, 0o172342,  // page 1 starts at 200000 octal
    0o012737, 0o77406, 0o172316, // page 7 maps I/O
    0o012737, 0o7600, 0o172356,
    0o012737, 1, 0o177572,       // enable translation
    0o005037, 0o20000,           // CLR @#20000
  )
  cpu.ram.set([0o1400, 0o340], 0o250 / 2)
  cpu.ram[0o100000] = 0o777
  for (let i = 0; i < 6; i++) cpu.step()
  assert.ok(cpu.mmu)
  assert.equal(cpu.peek(0o20000), 0o777)
  assert.equal(cpu.poke(0o20000, 0), false)
  assert.equal(cpu.peek(0o177572) & 0xe000, 0)
  const faultingPC = cpu.r[7]
  cpu.step()
  assert.equal(cpu.r[7], 0o1400)
  assert.equal(cpu.peek(0o177576), faultingPC)
  assert.equal(cpu.peek(0o177572), 0o20003)
  assert.equal(cpu.peek(0o20000), 0o777)
})

test('RK11-D transfers across a track and the 64 KiB boundary, and protects the pack', () => {
  const memory = new Uint16Array(65536)
  const disk = new Uint8Array(packSize)
  const rk = new RK11(disk)
  function transfer(cs: number) {
    rk.write(0o177412, 11, memory)
    rk.write(0o177410, 0xfe00, memory)
    rk.write(0o177406, 65536 - 512, memory)
    rk.write(0o177404, cs, memory)
  }
  memory[0x7f00] = 0xabcd
  memory[0x8000] = 0x1234
  transfer(0o103)
  assert.ok(rk.interrupt)
  assert.equal(rk.writes, 2)
  assert.equal(rk.sector, 12)
  assert.equal(rk.read(0o177412), 0o21)
  assert.equal(rk.read(0o177404) & 0o60, 0o20)
  assert.deepEqual([...disk.slice(6144, 6146)], [0x34, 0x12])
  memory.fill(0)
  rk.protected = true
  transfer(3)
  assert.ok(rk.read(0o177404) & 0x8000)
  assert.equal(rk.writes, 2)
  rk.protected = false
  transfer(3)
  assert.equal(rk.writes, 2, 'write lockout latches until reset')
  rk.reset()
  transfer(5)
  assert.equal(memory[0x7f00], 0xabcd)
  assert.equal(memory[0x8000], 0x1234)
  assert.equal(rk.reads, 2)
  rk.mounted = false
  transfer(5)
  assert.ok(rk.read(0o177404) & 0x8000)
  assert.equal(rk.reads, 2)
})

test('RK11-D format read supplies one cylinder field per sector without modifying disk data', () => {
  const memory = new Uint16Array(4)
  const rk = new RK11(new Uint8Array(packSize))
  rk.write(0o177412, 0o33, memory) // cylinder 0, head 1, sector 11
  rk.write(0o177406, 65533, memory)
  rk.write(0o177404, 0o2005, memory)
  assert.deepEqual([...memory], [0, 0o40, 0o40, 0])
  assert.equal(rk.sector, 25)
  assert.equal(rk.reads, 3)
  assert.equal(rk.writes, 0)
})

test('11/40 boots V6, runs a pipeline and BASIC, then compiles a C program that survives a reboot', () => {
  const disk = systemPack(readFileSync(new URL('./disks/v6root.gz', import.meta.url)))
  const cpu = new PDP11(disk)
  let output = ''
  cpu.output = byte => {
    const c = byte & 127
    if (c && c !== 127 && c !== 13) output += String.fromCharCode(c)
  }
  function prompt(suffix: string, command = '') {
    output = ''
    if (command) for (const char of command + '\r') assert.ok(cpu.input(char.charCodeAt(0)))
    for (let i = 0; i < 5_000_000 && !cpu.halted; i++) {
      cpu.step()
      if (output.endsWith(suffix)) return output
    }
    assert.fail('Expected ' + suffix + ' after ' + command + ', got ' + output.slice(-300))
  }
  function boot() {
    cpu.reset()
    cpu.ram.fill(0)
    // Independent of the assembler and program library. RK05 column in
    // https://www.tuhs.org/Archive/Distributions/Research/Documentation/v6_setup.html
    cpu.ram.set([0o012700, 0o177414, 0o005040, 0o005040, 0o010040,
      0o012740, 0o000005, 0o105710, 0o002376, 0o005007], 0o40000)
    cpu.r[7] = 0o100000
    cpu.switches = 1
    prompt('@')
    assert.match(prompt('login:', 'rkunix'), /mem = \d+/)
    assert.ok(cpu.mmu)
    prompt('# ', 'root')
  }
  boot()
  assert.match(prompt('# ', 'echo one two three | wc'), /\n\s*1\s+3\s*\n/)
  assert.match(prompt('# ', "echo 'print 6*7' | bas"), /\n42\n/)
  prompt('# ', `echo 'main() { printf("%d\\n", 6*7); }' > check.c`)
  prompt('# ', 'cc check.c')
  assert.match(prompt('# ', './a.out'), /\n42\n/)
  assert.ok(cpu.reads > 100 && cpu.writes > 0)
  prompt('# ', 'sync')
  const writes = cpu.writes
  boot()
  assert.ok(cpu.writes > writes)
  assert.match(prompt('# ', './a.out'), /\n42\n/)
})
