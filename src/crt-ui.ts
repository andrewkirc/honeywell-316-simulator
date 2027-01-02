import type { ADM3A } from './adm'
import { raster } from './phosphor'
import { mono, tube } from './tube'
import { controlCode, keepKeyboard, pastedText, typedInput } from './typing'
import './crt.css'

type Icon = (name: string) => SVGElement

export function keyLabel(action: string) {
  const id = action.slice('crt-key-'.length)
  const code = Number(id)
  if (!Number.isFinite(code)) return id.replace('-right', '').toUpperCase()
  return ({ 8: 'Backspace', 10: 'Line feed', 13: 'Return', 27: 'Escape', 32: 'Space', 127: 'Rub out' } as Record<number, string>)[code] || String.fromCharCode(code)
}

export interface TerminalHost {
  /** What the Backspace key sends. The ADM-3A itself has no such key. */
  erase?(): string
  /** Return true after taking over a pasted text. */
  paste?(text: string): boolean
  /** Controls to keep in reach of the enlarged screen. */
  beside?(): HTMLElement[]
}

/** Keep a single raster for the glass, the accessible sidebar and the magnifier.
 * Enlarging the screen must not change focus to a second simulated keyboard. */
export function terminalUI(
  icon: Icon, display: ADM3A, host: HTMLElement, send: (key: string) => void,
  select: (crt: boolean) => void, repaint: (glow: number) => void, sound: (on: boolean) => void, lowerCase = false,
  { erase, paste, beside }: TerminalHost = {},
) {
  const video = raster(display)
  const canvas = document.createElement('canvas')
  const crt = tube(video.canvas, canvas, mono('#a0ffd0'), () => repaint(crt.level))
  const bar = document.createElement('div')
  bar.className = 'terminal-select'
  bar.setAttribute('role', 'group')
  bar.setAttribute('aria-label', 'Console terminal')
  const station = document.createElement('div')
  station.className = 'crt-station'
  station.innerHTML = `
    <div class="crt-head"><b>ADM-3A</b><span>80 × 24</span>
      <button class="crt-power" title="Terminal power" aria-pressed="true">Power</button>
      <button class="crt-clear">Clear</button>
      <button class="crt-expand" title="Enlarge screen">Enlarge</button>
    </div>
    <div class="crt-glass"></div>
    <p class="crt-swipe">Swipe sideways to see all 80 columns.</p>
    <pre class="crt-text" aria-label="CRT output"></pre>
    <form class="crt-input">
      <input aria-label="CRT keyboard" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false" placeholder="Type to the ADM-3A">
      <button class="outline">Return</button>
    </form>`
  const modal = document.createElement('dialog')
  modal.className = 'crt-pop'
  modal.setAttribute('aria-label', 'Enlarged ADM-3A screen')
  modal.tabIndex = -1
  const slot = document.createElement('div')
  host.append(bar, slot)
  slot.append(station)
  const parent = host.closest('dialog') ?? document.body
  parent.append(modal)
  const form = station.querySelector('form')!
  const field = station.querySelector('input')!
  if (lowerCase) field.setAttribute('autocapitalize', 'off')
  const output = station.querySelector('pre')!
  const power = station.querySelector<HTMLButtonElement>('.crt-power')!
  const clear = station.querySelector<HTMLButtonElement>('.crt-clear')!
  const expand = station.querySelector<HTMLButtonElement>('.crt-expand')!
  const glass = station.querySelector<HTMLElement>('.crt-glass')!
  canvas.setAttribute('aria-hidden', 'true')
  glass.append(canvas)
  function option(crt: boolean, text: string) {
    const b = document.createElement('button')
    b.dataset.terminal = crt ? 'crt' : 'printer'
    b.append(icon(b.dataset.terminal), text)
    b.onclick = () => select(crt)
    bar.append(b)
    return b
  }
  const printer = option(false, 'ASR-33')
  const monitor = option(true, 'CRT terminal')
  const companions = new Map<HTMLElement, Comment>()
  function toggle() {
    if (modal.open) { modal.close(); return }
    modal.append(station)
    for (const item of beside?.() ?? []) {
      const place = document.createComment('')
      item.replaceWith(place)
      companions.set(item, place)
      modal.append(item)
    }
    expand.replaceChildren(icon('x'), 'Close')
    expand.title = 'Close enlarged screen'
    modal.showModal()
    // Type at once with a real keyboard. Do not raise a touch keyboard yet.
    const fine = matchMedia('(pointer: fine)').matches
    ;(fine && !field.disabled ? field : modal).focus({ preventScroll: true })
    following = false
    glass.scrollLeft = 0
  }
  expand.prepend(icon('maximize'))
  expand.onclick = toggle
  if (lowerCase) {
    // Wide UNIX output can be hard to read at 80 columns on a phone.
    const text = document.createElement('button')
    text.textContent = 'Text'
    text.title = 'Switch between the CRT and a larger text view'
    text.setAttribute('aria-pressed', 'false')
    text.onclick = () => {
      const reading = station.classList.toggle('reading')
      text.setAttribute('aria-pressed', String(reading))
      glass.hidden = reading
      if (reading) output.scrollTop = output.scrollHeight
    }
    output.tabIndex = -1
    expand.before(text)
  }
  glass.onclick = () => { if (modal.open) field.focus({ preventScroll: true }); else toggle() }
  modal.onclose = () => {
    slot.append(station)
    for (const [item, place] of companions) place.replaceWith(item)
    companions.clear()
    expand.replaceChildren(icon('maximize'), 'Enlarge')
    expand.title = 'Enlarge screen'
    if (expand.offsetWidth) expand.focus({ preventScroll: true })
  }
  modal.addEventListener('click', e => { if (e.target === modal) modal.close() })
  function light(on: boolean, animate = true) {
    if (crt.on === on) return
    crt.power(on, animate, () => {
      glass.classList.toggle('dark', !on)
      if (animate) sound(on)
    })
  }
  power.prepend(icon('power'))
  power.onclick = () => {
    display.power = !display.power
    // Display memory does not survive the switch.
    if (display.power) display.clear()
    light(display.power)
    sync()
  }
  clear.onclick = () => { display.clear(); sync() }
  // On a narrow enlarged screen, keep the cursor in view while typing and
  // return to the margin with Return. Output alone never moves the view.
  let following = false
  function follow() {
    if (!modal.open || !following) return
    const cell = canvas.clientWidth / 80, room = glass.clientWidth
    const x = canvas.offsetLeft + (display.x + 1) * cell
    if (x + cell * 2 < room) glass.scrollLeft = 0
    else if (x > glass.scrollLeft + room - cell * 2 || x < glass.scrollLeft + cell * 2) glass.scrollLeft = x - room * .6
  }
  function type(text: string) {
    text = Array.from(lowerCase ? text : text.toUpperCase()).filter(key => key.charCodeAt(0) <= 127).join('')
    if (!text) return
    following = !text.endsWith('\r')
    if (!following) glass.scrollLeft = 0
    send(text)
  }
  const backspace = () => type(erase?.() ?? '\b')
  const entry = typedInput(field, value => { field.value = ''; type(value) }, { erase: backspace })
  keepKeyboard(form)
  form.onsubmit = e => { e.preventDefault(); entry.flush(); type('\r') }
  function press(e: KeyboardEvent) {
    // Code 229 belongs to an input method that is still composing.
    const target = e.target as HTMLElement, button = target.closest('button')
    // The ADM-3A has an ESC key. In the enlarged view it closes the window.
    if (e.metaKey || e.altKey || e.keyCode === 229 || e.key === 'Escape' && (modal.open || target !== field)) return
    if (target.closest('select')) return
    const special: Record<string, string> = {
      ArrowLeft: '\b', ArrowDown: '\n', ArrowUp: '\v', ArrowRight: '\f',
      Backspace: erase?.() ?? '\b', Delete: '\x7f', Home: '\x1e', Enter: '\r', Escape: '\x1b',
    }
    let key = target === field ? controlCode(e) ?? special[e.key] : special[e.key]
    if (target === field) {
      // Leave editing keys to a word that has not been committed.
      if (field.value && key !== '\r' && !e.ctrlKey) return
    } else if (!modal.open) {
      if (e.key === 'Enter') return
    } else if (button && (e.key === 'Enter' || e.key === ' ')) return
    else if (e.ctrlKey) return
    else if (!key && e.key.length === 1) key = e.key
    if (!key) return
    e.preventDefault()
    e.stopPropagation()
    entry.flush()
    // A letter typed over a button must not let the next space press it.
    if (modal.open && target !== field) field.focus({ preventScroll: true })
    type(key)
  }
  function insert(e: ClipboardEvent) {
    const text = pastedText(e)
    e.preventDefault()
    if (!text) return
    entry.flush()
    if (!paste?.(text)) type(text)
  }
  // The modal covers its own margins and the screen as well as the field.
  station.onkeydown = e => { if (!modal.open) press(e) }
  modal.onkeydown = press
  station.onpaste = e => { if (!modal.open) insert(e) }
  modal.onpaste = insert
  let active: boolean | undefined, lit: boolean | undefined
  function sync() {
    if (active !== display.connected) {
      active = display.connected
      printer.setAttribute('aria-pressed', String(!active))
      monitor.setAttribute('aria-pressed', String(active))
      station.hidden = !active
      host.classList.toggle('using-crt', active)
      // Connecting the terminal switches it on. The first sync only records
      // the starting position, before the exhibit opens.
      if (active && lit !== undefined) display.power = true
      light(active && display.power && lit !== undefined)
    }
    if (lit !== display.power) {
      lit = display.power
      power.setAttribute('aria-pressed', String(lit))
      clear.disabled = field.disabled = !lit
      field.placeholder = lit ? 'Type to the ADM-3A' : 'Terminal is off'
      output.textContent = lit ? display.text : 'Terminal power off'
    }
    if (!video.paint()) return
    if (!lit) return
    crt.paint()
    output.textContent = display.text
    if (glass.hidden) output.scrollTop = output.scrollHeight
    follow()
    field.placeholder = display.locked ? 'Keyboard locked by host' : 'Type to the ADM-3A'
    repaint(crt.level)
  }
  crt.power(false, false)
  glass.classList.add('dark')
  sync()
  return {
    canvas, field, sync,
    /** Warm the tube the first time a visitor sees a terminal already in use. */
    open() { if (display.connected && display.power) light(true) },
    settle() {
      crt.settle()
      glass.classList.toggle('dark', !crt.on)
    },
  }
}
