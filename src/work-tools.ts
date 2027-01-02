import './work-tools.css'
import { disassemble, oct } from './cpu'
import type { Machine } from './machine'
import type { Execution } from './session'

export type WorkTool = 'editor' | 'memory' | 'debugger'
const tools: WorkTool[] = ['editor', 'memory', 'debugger']

/** Secondary navigation only. The exhibit owns page transitions, focus and execution. */
export function setupWorkTools(root: HTMLElement, select: (tab: WorkTool) => void, machine?: Machine,
  basic?: () => void) {
  const bar = document.createElement('div')
  bar.className = 'work-tools'
  bar.hidden = true
  bar.setAttribute('role', 'group')
  bar.setAttribute('aria-label', 'Workbench tools')
  const buttons = tools.map(tool => {
    const button = document.createElement('button')
    button.dataset.workTool = tool
    button.textContent = tool[0].toUpperCase() + tool.slice(1)
    button.onclick = () => select(tool)
    bar.append(button)
    return button
  })
  if (basic) {
    const button = document.createElement('button')
    button.dataset.workTool = 'basic'
    button.textContent = 'BASIC'
    button.onclick = basic
    buttons[0].textContent = 'Assembly'
    buttons[0].after(button)
    buttons.push(button)
  }
  root.querySelector(machine ? 'aside > nav' : '.wb-tabs')!.after(bar)
  const memory = !machine && root.querySelector<HTMLElement>('[data-page=debug]')
  const render = machine && honeywellDebugger(root, machine)
  let last: string | undefined
  return (name: string) => {
    const mode = name === 'debug' ? 'memory' : name
    if (last !== mode) {
      last = mode
      bar.hidden = !buttons.some(button => button.dataset.workTool === mode)
      buttons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.workTool === mode)))
      if (memory && !bar.hidden) {
        memory.dataset.workMode = mode
        memory.scrollTop = 0
      }
    }
    if (mode === 'debugger') render?.()
  }
}

function honeywellDebugger(root: HTMLElement, m: Machine) {
  const page = root.querySelector<HTMLElement>('#debugger')!
  page.insertAdjacentHTML('beforeend', '<h2>Octal registers</h2><div class="debug-registers"></div>')
  const cpu = m.cpu
  const regs = (['a', 'b', 'p', 'x'] as const).map(key => {
    const label = document.createElement('span')
    const value = document.createElement('b')
    label.append(key.toUpperCase(), value)
    page.querySelector('.debug-registers')!.append(label)
    return () => set(value, m.power ? (key === 'p' ? oct(cpu.pc, 4) : oct(cpu[key])) : '—')
  })
  const render = mountDebugger(page, m, {
    radix: 8, counter: 'P', address: n => oct(n, 4),
    instruction: n => disassemble(cpu.memory[n], n),
    count: () => cpu.steps,
    stopped: () => m.atBreakpoint,
  })
  return () => {
    for (const update of regs) update()
    render()
  }
}

function set(el: HTMLElement, value: string) {
  if (el.textContent !== value) el.textContent = value
}

/** Share the actions without assuming a machine's address width, assembly dialect or radix. */
export function mountDebugger(page: HTMLElement, state: Machine | Execution, display: {
  radix: number
  counter: string
  address(n: number): string
  instruction(n: number): string
  count(): number
  stopped(): boolean
}) {
  const { cpu, trace, breakpoints } = state
  const { radix, counter, address, instruction } = display
  const numeric = radix === 8 ? 'octal' : 'hexadecimal'
  const stride = 'memoryStride' in cpu ? cpu.memoryStride ?? 1 : 1
  const max = cpu.memory.length - stride
  const box = document.createElement('div')
  box.className = 'debug-tools'
  box.innerHTML = `
    <div class="debug-line">
      <span class="debug-label">Next instruction</span>
      <span data-el="count"></span>
    </div>
    <div class="debug-current"><code></code><span role="status" hidden>Breakpoint</span></div>
    <div class="debug-line">
      <span class="debug-label">Breakpoint · ${numeric}</span>
      <button data-cmd="break-here" title="Use the address of the next instruction">Use current ${counter}</button>
    </div>
    <div class="debug-line">
      <input aria-label="Breakpoint address in ${numeric}" data-el="break-address"
        type="text" inputmode="${radix === 8 ? 'numeric' : 'text'}" autocomplete="off" autocorrect="off" spellcheck="false">
      <button class="outline" data-cmd="breakpoint">Set breakpoint</button>
    </div>
    <div data-el="breaks" role="group" aria-label="Breakpoints"></div>
    <div class="debug-line">
      <span class="debug-label">Instruction trace</span>
      <button data-cmd="trace">Start trace</button>
    </div>
    <pre data-el="trace" aria-label="Instruction trace, newest first"></pre>
    <p class="debug-hint">Trace records the last 24 instructions, newest first.</p>`
  page.append(box)
  const get = <T extends HTMLElement = HTMLElement>(q: string) => box.querySelector<T>(q)!
  const count = get('[data-el=count]')
  const current = get('code')
  const stopped = get('.debug-current span')
  const input = get<HTMLInputElement>('[data-el=break-address]')
  const toggle = get('[data-cmd=breakpoint]')
  const breaks = get('[data-el=breaks]')
  const capture = get('[data-cmd=trace]')
  const log = get('[data-el=trace]')
  let image = state.image
  let follow = true
  let listed = ''

  function value() {
    const raw = radix === 16 ? input.value.trim().replace(/^0x|h$/i, '') : input.value.trim()
    if ((radix === 8 ? /^[0-7]+$/ : /^[0-9a-f]+$/i).test(raw)) {
      const n = parseInt(raw, radix)
      if (n <= max && n % stride === 0) return n
    }
  }
  function label() {
    const n = value()
    set(toggle, n !== undefined && breakpoints.has(n) ? 'Clear breakpoint' : 'Set breakpoint')
  }
  function refresh() {
    const pc = cpu.pc
    set(current, address(pc) + '   ' + instruction(pc))
    stopped.hidden = !display.stopped()
    const total = display.count()
    set(count, total.toLocaleString() + (total === 1 ? ' instruction' : ' instructions'))
    if (image !== state.image) {
      image = state.image
      follow = true
      input.setCustomValidity('')
    }
    if (follow && input.value !== address(pc)) input.value = address(pc)
    label()
    const signature = [...breakpoints].join(',')
    if (signature !== listed) {
      listed = signature
      breaks.replaceChildren()
      for (const at of breakpoints) {
        const remove = document.createElement('button')
        remove.textContent = address(at) + ' ×'
        remove.setAttribute('aria-label', 'Clear breakpoint at ' + address(at))
        remove.onclick = () => { breakpoints.delete(at); refresh() }
        breaks.append(remove)
      }
    }
    set(capture, state.tracing ? 'Stop trace' : 'Start trace')
    capture.setAttribute('aria-pressed', String(state.tracing))
    set(log, trace.join('\n'))
  }
  input.onfocus = () => { follow = false }
  input.oninput = () => { input.setCustomValidity(''); label() }
  input.onkeydown = e => { if (e.key === 'Enter') toggle.click() }
  get('[data-cmd=break-here]').onclick = () => {
    follow = true
    input.setCustomValidity('')
    refresh()
  }
  toggle.onclick = () => {
    const n = value()
    if (n === undefined) {
      input.setCustomValidity('Enter ' + (stride === 2 ? 'an even ' : '') + numeric + ' address from 0 to ' + address(max) + '.')
      input.reportValidity()
      return
    }
    if (!breakpoints.delete(n)) breakpoints.add(n)
    refresh()
  }
  capture.onclick = () => {
    state.tracing = !state.tracing
    if (state.tracing) trace.length = 0
    refresh()
  }
  return refresh
}
