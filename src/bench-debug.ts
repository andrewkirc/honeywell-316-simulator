import type { Session } from './session'
import type { BenchUI } from './workbench'

export function debuggerUI(ui: BenchUI, s: Session) {
  const { el, on, cmd } = ui
  const cpu = s.cpu
  const max = cpu.memory.length - 1
  const address = el<HTMLInputElement>('address')
  const word = el<HTMLInputElement>('word')
  const follow = cmd('follow')
  const numberSystem = cpu.radix === 8 ? 'Octal' : 'Hexadecimal'
  el('radix').textContent = numberSystem + ' registers'
  let selected = cpu.pc, tracking = true
  const format = (n: number) => s.format(n)
  function parse(value: string, limit: number) {
    const pattern = cpu.radix === 8 ? /^[0-7]+$/ : /^[0-9a-f]+$/i
    const n = parseInt(value, cpu.radix)
    if (!pattern.test(value) || n > limit) throw Error('Enter a ' + numberSystem.toLowerCase() +
      ' value from 0 to ' + format(limit) + '.')
    return n
  }
  function choose(at: number, track = false) {
    selected = Math.min(Math.max(at, 0), max)
    address.value = s.address(selected)
    word.value = format(cpu.memory[selected])
    tracking = track
  }
  function target() { return parse(address.value.trim(), max) }
  function requireStop() {
    if (!cpu.power || cpu.running || s.activity === 'load') throw Error('Stop the powered-on CPU before editing memory.')
  }
  function jump() { choose(target()); render() }
  address.onfocus = word.onfocus = () => { tracking = false }
  address.onkeydown = e => { if (e.key === 'Enter') cmd('goto').click() }
  word.onkeydown = e => { if (e.key === 'Enter') cmd('deposit').click() }
  on('goto', jump)
  on('prev', () => choose(selected - 8))
  on('next', () => choose(selected + 8))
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
  on('breakpoint', () => {
    const at = target()
    if (!s.breakpoints.delete(at)) s.breakpoints.add(at)
    choose(at)
  })
  on('trace', () => {
    s.tracing = !s.tracing
    cmd('trace').textContent = s.tracing ? 'Stop trace' : 'Trace'
    if (s.tracing) s.trace.length = 0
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
    follow.setAttribute('aria-pressed', String(tracking))
    const start = Math.min(Math.max(selected - 4, 0), max - rows.length + 1)
    rows.forEach((row, i) => {
      const a = start + i
      row.value = String(a)
      row.classList.toggle('at-pc', a === cpu.pc)
      row.setAttribute('aria-pressed', String(selected === a))
      const text = (s.breakpoints.has(a) ? '●' : ' ') + (a === cpu.pc ? '› ' : '  ') + s.address(a) +
        '  ' + format(cpu.memory[a]) + '   ' + cpu.disassemble(a)
      if (row.textContent !== text) row.textContent = text
    })
    cmd('breakpoint').textContent = s.breakpoints.has(selected) ? 'Unbreak' : 'Break'
    el('breaks').textContent = s.breakpoints.size ?
      'Breakpoints · ' + [...s.breakpoints].map(n => s.address(n)).join(', ') : ''
    el('count').textContent = s.executed.toLocaleString() + ' instructions'
    el('trace').textContent = s.trace.join('\n')
  }
  return { reset: () => choose(cpu.pc, true), render }
}
