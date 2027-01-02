import type { Micro, MicroState } from './micro'
import type { MicroDefinition } from './micros'
import type { HistoryView } from './exhibits-registry'
import { peripheralMenu } from './exhibit-ui'
import { peripheralArt } from './peripheral-art'
import { drivePosition } from './drive-model'
import type { MicroDrive } from './micro-drive'

const symbols: Record<string,string> = {
  crt: 'crt', keyboard: 'keyboard', transport: 'drive', media1: 'drive', controller: 'controller',
  cable: 'cable', inside: 'cpu', packed: 'box',
}

function button(label: string, fn: () => void, cls = 'outline') {
  const b = document.createElement('button')
  b.className = cls
  b.textContent = label
  b.onclick = fn
  return b
}
export function equipmentPanel(root: HTMLElement, id: string, def: MicroDefinition, drives: MicroDrive[],
  icon: (s: string) => SVGElement, select: (view?: HistoryView) => void, act: (key: string) => void) {
  const host = root.querySelector<HTMLElement>('[data-page=peripherals]')!
  const { menu, toggle, expand } = peripheralMenu(icon, id, root.querySelector('.wb-views')!)
  const list = document.createElement('div'), detail = document.createElement('div')
  list.className = 'equipment-list'
  detail.className = 'equipment-detail'
  host.append(list, detail)
  const items = def.equipment.map(({ view, title, caption, detail }) => {
    const symbol = view === 'transport' && def.cassette ? 'cassette' : symbols[view]
    const item = button(title, () => { expand(false); select(view) }, '')
    item.prepend(icon(symbol))
    item.dataset.cmd = view
    menu.append(item)
    const row = button('', () => select(view), 'equipment-row')
    row.dataset.peripheral = view
    const img = new Image()
    img.src = peripheralArt(id, view)
    img.alt = ''
    const text = document.createElement('span')
    const label = document.createElement('strong'), note = document.createElement('span')
    const status = document.createElement('span')
    label.textContent = title
    note.className = 'equipment-caption'
    note.textContent = caption
    status.className = 'equipment-state'
    text.append(label, note, status)
    row.append(img, text, icon('right'))
    list.append(row)
    return { img, view, title, caption, detail, item, status }
  })
  let selected: HistoryView | undefined
  const line = document.createElement('div')
  line.className = 'equipment-state'
  function mark(view: string) {
    toggle.setAttribute('aria-pressed', String(items.some(i => i.view === view && !['crt','keyboard'].includes(view))))
    for (const i of items) i.item.setAttribute('aria-pressed', String(i.view === view))
  }
  function show(view?: HistoryView) {
    selected = view
    const found = items.find(i => i.view === view)
    list.hidden = !!found
    detail.hidden = !found
    if (!found) return
    const back = button('All peripherals', () => select(), 'equipment-back')
    back.prepend(icon('left'))
    const title = document.createElement('h3'), caption = document.createElement('p')
    title.textContent = found.title
    caption.textContent = found.caption
    detail.replaceChildren(back, found.img.cloneNode(), title, caption, line)
    if (view === 'transport' || view === 'media1') {
      const unit = view === 'media1' ? 1 : 0
      const label = def.cassette ? 'Manage cassettes' : 'Manage disks'
      detail.append(button(label, () => act('media-' + unit), 'primary'))
      const controls = document.createElement('div')
      controls.className = 'wb-buttons micro-transfer'
      if (def.cassette) controls.append(button('Record editor', () => act('record-0')),
        button('Rewind', () => act('rewind-0')), button('Next', () => act('forward-0')))
      controls.append(button('Load program', () => act('play-' + unit)), button('Eject', () => act('eject-' + unit)))
      detail.append(controls)
    } else if (view === 'inside' || view === 'packed') {
      detail.append(button(view === 'inside' ? 'Close hood' : 'Unpack computer', () => select(), 'primary'))
    } else if (view === 'cable') {
      caption.textContent = found.detail ?? 'Drag to orbit the rear of the machine. Scroll or pinch to inspect the connectors.'
      detail.append(button('Read the history', () => act('history'), 'primary'))
    } else {
      detail.append(button(view === 'crt' ? 'Enlarge display' : 'Open in Try it', () => act(view === 'crt' ? 'enlarge' : 'try'), 'primary'))
    }
  }
  function refresh(available: boolean) {
    for (const { status, view } of items) {
      const drive = drives[view === 'media1' ? 1 : 0]
      const note = view === 'transport' || view === 'media1'
        ? (drive.mounted ? drive.volume.name + ' · ' : '') + drivePosition(drive)
        : view === 'crt' || view === 'keyboard' || view === 'controller' ? 'Connected' : available ? 'Inspect in 3D' : '3D unavailable'
      if (note !== status.textContent) status.textContent = note
      if (view === selected && note !== line.textContent) line.textContent = note
    }
  }
  return { show, refresh, mark, collapse: () => expand(false) }
}

const dirs: Record<string, number> = { up: 1, down: 2, left: 4, right: 8, fire: 16, fire2: 32 }
const codes: Record<string, number> = { '£': 92, Enter: 13, Backspace: 8, ArrowLeft: 28, ArrowRight: 29, ArrowUp: 30, ArrowDown: 31 }
export function controls(root: HTMLDialogElement, def: MicroDefinition, machine: () => Micro, state: MicroState,
  type: (byte: number) => void, repaint: () => void,
  effect: (action: 'paddle' | 'joystick' | 'fire', value: number) => void,
  // Whether BASIC is taking a typed line, whether a held key may repeat now,
  // and whether the program expects cursor keys from the on-screen arrows.
  mode: { editing(): boolean, repeats(): boolean, cursor(): boolean }) {
  const host = root.querySelector<HTMLElement>('.micro-controls')!
  const range = document.createElement('input')
  range.type = 'range'
  range.min = '0'
  range.max = '255'
  range.value = '128'
  range.style.setProperty('--progress', '50%')
  range.setAttribute('aria-label', 'Paddle position')
  const other = range.cloneNode(true) as HTMLInputElement
  other.setAttribute('aria-label', 'Second paddle position')
  const held = new Map<string, number>()
  function send() {
    state.joystick = [...held.values()].reduce((a,b) => a | b, 0)
    machine().control?.('joystick', state.joystick)
    machine().control?.('fire', state.joystick & 16 ? 1 : 0)
    state.fire2 = !!(state.joystick & 32)
    machine().control?.('fire2', Number(state.fire2))
    for (const b of host.querySelectorAll<HTMLButtonElement>('[data-joy]'))
      b.setAttribute('aria-pressed', String(!!(state.joystick & dirs[b.dataset.joy!])))
    repaint()
  }
  function paddle(value: number, second = false) {
    const target = second ? other : range
    const key = second ? 'paddle2' : 'paddle'
    const previous = state[key] ?? 128
    target.value = String(value)
    state[key] = target.valueAsNumber
    if (state[key] !== previous) effect('paddle', state[key])
    target.style.setProperty('--progress', target.valueAsNumber / 255 * 100 + '%')
    machine().control?.(key, target.valueAsNumber)
    repaint()
  }
  function hold(key: string, name: string) {
    if (!(state.joystick & dirs[name])) effect(name.startsWith('fire') ? 'fire' : 'joystick', dirs[name])
    held.set(key, dirs[name])
    send()
  }
  function release(key: string) { if (held.delete(key)) send() }
  // The machine reads its switches once per frame. Hold them for at least that
  // frame, which can outlast the timer on a slow display.
  const pressed = new Map<string, Promise<unknown>>()
  function press(key: string, name: string, ms: number) {
    const ready = Promise.all([new Promise(done => requestAnimationFrame(done)), new Promise(done => setTimeout(done, ms))])
    pressed.set(key, ready)
    hold(key, name)
  }
  function lift(key: string) {
    const ready = pressed.get(key)
    ready?.then(() => { if (pressed.get(key) === ready && pressed.delete(key)) release(key) })
  }
  function pulse(name: string) {
    press('pulse-' + name, name, 175)
    lift('pulse-' + name)
  }
  function add(name: string, label: string) {
    const b = button(label, () => {})
    b.dataset.joy = name
    b.setAttribute('aria-label', name.startsWith('fire') ? label : name[0].toUpperCase() + name.slice(1))
    const arrow = codes['Arrow' + name[0].toUpperCase() + name.slice(1)]
    // Leave the typing field, and a phone's keyboard, as they were.
    b.onmousedown = e => e.preventDefault()
    b.onpointerdown = e => {
      b.setPointerCapture(e.pointerId)
      if (arrow && mode.cursor()) return type(arrow)
      // A quick touch closes the switch for a tenth of a second, short enough
      // for a single step.
      press(String(e.pointerId), name, 100)
    }
    b.onlostpointercapture = e => lift(String(e.pointerId))
    // Keyboard and assistive activation have no pointer to hold.
    b.onclick = e => { if (!e.detail) arrow && mode.cursor() ? type(arrow) : pulse(name) }
    host.append(b)
  }
  if (def.controller === 'paddle') {
    range.oninput = () => paddle(range.valueAsNumber)
    host.classList.add('paddles')
    host.append('Paddle 1', range)
    add('fire','Fire 1')
    other.oninput = () => paddle(other.valueAsNumber, true)
    host.append('Paddle 2', other)
    add('fire2','Fire 2')
  } else if (def.controller === 'joystick') {
    for (const [dir, label] of Object.entries({ left: '←', up: '↑', down: '↓', right: '→' })) add(dir, label)
    add('fire', 'Fire')
  } else host.hidden = true
  function down(e: KeyboardEvent) {
    const dir = e.code === 'Space' ? 'fire' : e.key.startsWith('Arrow') ? e.key.slice(5).toLowerCase() : ''
    const code = codes[e.key] ?? (e.key.length === 1 ? e.key.toUpperCase().charCodeAt(0) : undefined)
    if (code === undefined || code > 126) return
    e.preventDefault()
    if (dir && def.controller && !mode.editing()) {
      if (def.controller === 'paddle' && ['left','right'].includes(dir))
        paddle(state.paddle + (dir === 'left' ? -12 : 12))
      else hold(e.code, dir)
    }
    if (!e.repeat || mode.repeats()) type(code)
  }
  function reset() {
    held.clear()
    send()
    if (def.controller === 'paddle') {
      paddle(state.paddle)
      paddle(state.paddle2 ?? 128, true)
    }
  }
  root.addEventListener('keyup', e => release(e.code))
  window.addEventListener('blur', () => { if (root.open) reset() })
  return { down, reset, pulse, paddle }
}
