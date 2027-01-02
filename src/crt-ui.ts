import type { ADM3A } from './adm'
import { raster } from './phosphor'
import './crt.css'

type Icon = (name: string) => SVGElement

export function keyLabel(action: string) {
  const id = action.slice('crt-key-'.length)
  const code = Number(id)
  if (!Number.isFinite(code)) return id.replace('-right', '').toUpperCase()
  return ({ 8: 'Backspace', 10: 'Line feed', 13: 'Return', 27: 'Escape', 32: 'Space', 127: 'Rub out' } as Record<number, string>)[code] || String.fromCharCode(code)
}

/** Keep a single raster for the glass, the accessible sidebar and the magnifier.
 * Enlarging the screen must not change focus to a second simulated keyboard. */
export function terminalUI(
  icon: Icon, display: ADM3A, host: HTMLElement, send: (key: string) => void,
  select: (crt: boolean) => void, repaint: () => void, lowerCase = false,
) {
  const { canvas, paint } = raster(display)
  const bar = document.createElement('div')
  bar.className = 'terminal-select'
  bar.setAttribute('role', 'group')
  bar.setAttribute('aria-label', 'Console terminal')
  const station = document.createElement('div')
  station.className = 'crt-station'
  station.innerHTML = `
    <div class="crt-head"><b>ADM-3A</b><span>80 × 24</span>
      <button class="crt-clear">Clear</button>
      <button class="crt-expand" title="Enlarge screen">Enlarge</button>
    </div>
    <div class="crt-glass"></div>
    <pre class="crt-text" aria-label="CRT output"></pre>
    <form class="crt-input">
      <input aria-label="CRT keyboard" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false" placeholder="Type to the ADM-3A">
      <button class="outline">Return</button>
    </form>`
  const modal = document.createElement('dialog')
  modal.className = 'crt-pop'
  modal.setAttribute('aria-label', 'Enlarged ADM-3A screen')
  const slot = document.createElement('div')
  host.append(bar, slot)
  slot.append(station)
  const parent = host.closest('dialog') ?? document.body
  parent.append(modal)
  const form = station.querySelector('form')!
  const field = station.querySelector('input')!
  if (lowerCase) field.setAttribute('autocapitalize', 'off')
  const output = station.querySelector('pre')!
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
  function toggle() {
    if (modal.open) { modal.close(); return }
    modal.append(station)
    expand.replaceChildren(icon('x'), 'Close')
    expand.title = 'Close enlarged screen'
    modal.showModal()
    expand.focus()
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
  glass.onclick = () => { if (!modal.open) toggle() }
  modal.onclose = () => {
    slot.append(station)
    expand.replaceChildren(icon('maximize'), 'Enlarge')
    expand.title = 'Enlarge screen'
    if (expand.offsetWidth) expand.focus({ preventScroll: true })
  }
  modal.addEventListener('click', e => { if (e.target === modal) modal.close() })
  clear.onclick = () => { display.clear(); sync() }
  form.onsubmit = e => { e.preventDefault(); send('\r') }
  field.oninput = e => {
    if ((e as InputEvent).isComposing) return
    const keys = field.value
    field.value = ''
    for (const key of lowerCase ? keys : keys.toUpperCase()) if (key.charCodeAt(0) <= 127) send(key)
  }
  station.onkeydown = e => {
    if (e.metaKey || e.altKey || e.key === 'Escape') return
    const special: Record<string, string> = {
      ArrowLeft: '\b', ArrowDown: '\n', ArrowUp: '\v', ArrowRight: '\f',
      Backspace: '\b', Delete: '\x7f', Home: '\x1e', Enter: '\r',
    }
    let key = special[e.key]
    if (e.ctrlKey && e.target === field && /^[a-z]$/i.test(e.key)) key = String.fromCharCode(e.key.toUpperCase().charCodeAt(0) & 31)
    else if (e.key === 'Enter' && e.target !== field) return
    else if (!key && modal.open && e.target !== field && e.key.length === 1 && e.key !== ' ') key = lowerCase ? e.key : e.key.toUpperCase()
    if (!key) return
    e.preventDefault()
    e.stopPropagation()
    send(key)
  }
  let active: boolean | undefined
  function sync() {
    if (active !== display.connected) {
      active = display.connected
      printer.setAttribute('aria-pressed', String(!active))
      monitor.setAttribute('aria-pressed', String(active))
      station.hidden = !active
      host.classList.toggle('using-crt', active)
    }
    if (!paint()) return
    output.textContent = display.text
    if (glass.hidden) output.scrollTop = output.scrollHeight
    field.placeholder = display.locked ? 'Keyboard locked by host' : 'Type to the ADM-3A'
    repaint()
  }
  sync()
  return { canvas, sync }
}
