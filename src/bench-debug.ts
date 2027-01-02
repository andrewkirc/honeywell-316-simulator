import type { Execution } from './session'
import type { BenchUI } from './workbench'
import { mountDebugger } from './work-tools'

export function debuggerUI(ui: BenchUI, s: Execution) {
  const { el, on, cmd } = ui
  const cpu = s.cpu
  const stride = cpu.memoryStride ?? 1
  const max = cpu.memory.length - stride
  const peek = (address: number) => cpu.readMemory?.(address) ?? cpu.memory[address]
  const address = el<HTMLInputElement>('address')
  const word = el<HTMLInputElement>('word')
  const follow = cmd('follow')
  const numberSystem = cpu.radix === 8 ? 'Octal' : 'Hexadecimal'
  el('radix').textContent = numberSystem + ' registers'
  const page = el('memory').closest<HTMLElement>('[data-page=debug]')!
  const renderDebug = mountDebugger(page, s, {
    radix: cpu.radix, counter: 'PC', address: n => s.address(n),
    instruction: n => cpu.disassemble(n), count: () => s.executed, stopped: () => s.status === 'Breakpoint',
  })
  let selected = cpu.pc, tracking = true
  const format = (n: number) => s.format(n)
  function parse(value: string, limit: number) {
    const pattern = cpu.radix === 8 ? /^[0-7]+$/ : /^[0-9a-f]+$/i
    // The exhibit writes addresses as 0100H, so accept that and 0x0100 too.
    const digits = cpu.radix === 16 ? value.replace(/^0x|h$/i, '') : value
    const n = parseInt(digits, cpu.radix)
    if (!pattern.test(digits) || n > limit) throw Error('Enter a ' + numberSystem.toLowerCase() +
      ' value from 0 to ' + format(limit) + '.')
    return n
  }
  function choose(at: number, track = false) {
    selected = Math.min(Math.max(at - at % stride, 0), max)
    address.value = s.address(selected)
    word.value = format(peek(selected))
    tracking = track
  }
  function target() {
    const at = parse(address.value.trim(), max)
    if (at % stride) throw Error('Use an aligned word address.')
    return at
  }
  function requireStop() {
    if (!cpu.power || cpu.running || s.loading) throw Error('Stop the powered-on CPU before editing memory.')
  }
  function jump() { choose(target()); render() }
  address.onfocus = word.onfocus = () => { tracking = false }
  address.onkeydown = e => { if (e.key === 'Enter') cmd('goto').click() }
  word.onkeydown = e => { if (e.key === 'Enter') cmd('deposit').click() }
  on('goto', jump)
  on('prev', () => choose(selected - 8 * stride))
  on('next', () => choose(selected + 8 * stride))
  on('follow', () => choose(cpu.pc, true))
  on('setpc', () => {
    requireStop()
    cpu.pc = target()
    s.status = 'Stopped'
    choose(cpu.pc, true)
  })
  on('deposit', () => {
    requireStop()
    const at = target(), value = parse(word.value.trim(), (1 << cpu.wordBits) - 1)
    if (cpu.deposit) {
      if (!cpu.deposit(at, value)) throw Error('Check the memory address and write protection.')
    } else cpu.memory[at] = value
    choose(at)
    ui.notice('Deposited at ' + s.address(at) + '.')
  })
  const rows = Array.from({ length: 9 }, () => {
    const row = document.createElement('button')
    el('memory').append(row)
    row.onclick = () => { choose(Number(row.value)); render() }
    return row
  })
  const regs = Object.keys(cpu.registers()).map(name => {
    const box = document.createElement('span')
    const value = document.createElement('b')
    box.append(name, value)
    el('registers').append(box)
    return { name, value }
  })
  function render() {
    if (tracking) choose(cpu.pc, true)
    const registers = cpu.registers()
    for (const { name, value } of regs) {
      const n = registers[name]
      const text = name === 'PC' || name === 'SP' ? s.address(n) : format(n)
      if (value.textContent !== text) value.textContent = text
    }
    if (page.dataset.workMode === 'debugger') return renderDebug()
    follow.setAttribute('aria-pressed', String(tracking))
    const start = Math.min(Math.max(selected - 4 * stride, 0), max - (rows.length - 1) * stride)
    rows.forEach((row, i) => {
      const a = start + i * stride
      row.value = String(a)
      row.classList.toggle('at-pc', a === cpu.pc)
      row.setAttribute('aria-pressed', String(selected === a))
      const text = (s.breakpoints.has(a) ? '●' : ' ') + (a === cpu.pc ? '› ' : '  ') + s.address(a) +
        '  ' + format(peek(a)) + '   ' + cpu.disassemble(a)
      if (row.textContent !== text) row.textContent = text
    })
  }
  return { reset: () => choose(cpu.pc, true), render }
}
