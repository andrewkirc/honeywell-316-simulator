import { drivePosition } from './drive-model'
import type { PanelView as HistoryView } from './exhibits-registry'
import type { RemovableDrive } from './storage'
import { peripheralArt } from './peripheral-art'
import { thumbnail } from './packaging'
import './exhibit-ui.css'

type Icon = (name: string) => SVGElement
type Peripheral = { view: HistoryView; title: string; caption: string; symbol: string }
type Configuration = {
  id: string
  terminal?: { connected: boolean; use(crt: boolean): void }
  reader?: string
  drive?: RemovableDrive
  driveModel?: string
  cable?: string
  camera: HTMLElement
  tape: HTMLElement
  panel: HTMLElement
  media: () => void
  select: (view?: HistoryView) => void
  inspect: (view: HistoryView) => void
  controls: Partial<Record<HistoryView, HTMLButtonElement>>
}

// The same reviewed hardware description supplies both the camera and the sidebar.
// A new installation can omit the dedicated reader, cables, or removable drive.
function equipment({ terminal, reader, drive, driveModel, cable }: Configuration) {
  const items: Peripheral[] = [
    { view: 'printer', title: 'ASR-33 Teletype', caption: 'Keyboard and printer', symbol: 'printer' },
    { view: 'tape', title: 'Paper tape', caption: (reader || 'ASR-33') + ' reader and punch', symbol: 'tape' },
  ]
  if (terminal) items.splice(1, 0, {
    view: 'crt', title: 'ADM-3A CRT terminal', caption: 'Lear Siegler · 80 columns × 24 lines', symbol: 'crt',
  })
  if (drive) {
    const title = { cartridge: 'Cartridge disk drive', cassette: 'Cassette recorder', reel: 'Magnetic tape drive', dectape: 'DECtape drive', floppy: 'Floppy disk drive' }[drive.kind]
    const format = { cartridge: 'Removable disk pack', cassette: 'Data cassette', reel: 'Reel-to-reel', dectape: 'Block-addressed tape', floppy: '8-inch disks' }[drive.kind]
    items.push({ view: 'transport', title, caption: [driveModel, format].filter(Boolean).join(' · '), symbol: 'drive' })
  }
  if (cable) items.push({ view: 'cable', title: 'Cables and connectors', caption: cable, symbol: 'cable' })
  return items
}

function node<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, label = '') {
  const el = document.createElement(tag)
  el.className = cls
  if (label) el.textContent = label
  return el
}

export function peripheralMenu(icon: Icon, id: string, camera: HTMLElement) {
  const toggle = node('button', 'peripheral-toggle')
  toggle.append(icon('cpu'), 'Peripherals', icon('down'))
  const menu = node('div', 'peripheral-menu')
  const group = node('div', 'peripheral-views')
  menu.id = id + '-cameras'
  toggle.setAttribute('aria-controls', menu.id)
  group.append(toggle, menu)
  camera.append(group)
  function expand(open: boolean) {
    menu.hidden = !open
    toggle.setAttribute('aria-expanded', String(open))
  }
  expand(false)
  toggle.onclick = () => expand(menu.hidden)
  group.onkeydown = e => {
    if (e.key === 'Escape' && !menu.hidden) {
      e.stopPropagation()
      e.preventDefault()
      expand(false)
      toggle.focus()
    }
  }
  group.addEventListener('focusout', e => { if (e.relatedTarget && !group.contains(e.relatedTarget as Node)) expand(false) })
  document.addEventListener('pointerdown', e => { if (!menu.hidden && !group.contains(e.target as Node)) expand(false) })

  return { menu, toggle, expand }
}

export function setupPeripherals(icon: Icon, config: Configuration) {
  const { camera, panel, tape, select, inspect, id, drive } = config
  const items = equipment(config)
  const { menu, toggle, expand } = peripheralMenu(icon, id, camera)
  const list = node('div', 'equipment-list')
  const detail = node('div', 'equipment-detail')
  const tty = node('div', 'equipment-tty')
  const title = node('h3', '')
  const description = node('p', 'support')
  const action = node('button', 'primary')
  const route = node('button', 'outline terminal-route')
  const status = node('div', 'equipment-state')
  const back = () => {
    const button = node('button', 'equipment-back')
    button.append(icon('left'), 'All peripherals')
    button.onclick = () => select()
    return button
  }
  const art = new Image()
  art.alt = ''
  detail.append(back(), art, title, description, status, action, route, tty)
  panel.append(list, detail)
  tape.prepend(back())
  const rows = items.map(item => {
    const { view, title, caption, symbol } = item
    const choose = node('button', 'equipment-row')
    choose.dataset.peripheral = view
    const image = new Image()
    image.src = peripheralArt(id, view)
    image.alt = ''
    const text = node('span', '')
    const state = node('span', 'equipment-state')
    text.append(node('strong', '', title), node('span', 'equipment-caption', caption), state)
    choose.append(image, text, icon('right'))
    choose.onclick = () => select(view)
    list.append(choose)
    const button = config.controls[view] ?? node('button', '')
    button.replaceChildren(icon(symbol), title)
    button.onclick = () => {
      if (!menu.hidden) toggle.focus({ preventScroll: true })
      expand(false)
      select(view)
    }
    if (view === 'crt') button.dataset.cmd = view
    menu.append(button)
    return { item, state, button, image }
  })
  function cameraChanged(name: string) {
    const view = name === 'asrTape' ? 'tape' : name
    toggle.setAttribute('aria-pressed', String(items.some(p => p.view === view)))
    for (const row of rows) row.button.setAttribute('aria-pressed', String(row.item.view === view))
  }
  function show(view?: HistoryView) {
    expand(false)
    const row = rows.find(r => r.item.view === view)
    list.hidden = !!row
    detail.hidden = !row
    if (!row || !view) return
    title.textContent = row.item.title
    art.src = row.image.src
    description.textContent = row.item.caption
    tty.hidden = view !== 'printer'
    route.hidden = !config.terminal || (view !== 'crt' && view !== 'printer')
    if (!route.hidden && config.terminal) {
      const crt = view === 'crt'
      const active = config.terminal.connected === crt
      route.replaceChildren(icon(active ? 'play' : row.item.symbol),
        active ? 'Open in Try it' : crt ? 'Use CRT in Try it' : 'Use ASR-33 in Try it')
      route.onclick = () => config.terminal!.use(crt)
      if (crt) description.textContent += '. Programs can place text anywhere on the screen. Choose Enlarge in Try it to read the display.'
      else if (!active) description.textContent += '. The CRT has the console line. Switch back to print program output.'
    }
    status.hidden = view !== 'transport'
    action.hidden = view !== 'transport' && view !== 'cable'
    if (view === 'transport') {
      action.replaceChildren(icon('drive'), drive?.kind === 'floppy' || drive?.kind === 'cartridge' ? 'Manage disks' : 'Manage reels')
      action.onclick = config.media
    } else if (view === 'cable') {
      description.textContent += '. Use the arrows beside the model to follow the connections.'
      action.replaceChildren(icon('scan'), 'Inspect connector')
      action.onclick = () => inspect('cable')
    }
  }
  function refresh(mode: string, paper: string, viewer: boolean) {
    for (const { state, item } of rows) {
      const value = item.view === 'crt' ? (config.terminal?.connected ? 'Console connected' : 'Available') :
        item.view === 'printer' && config.terminal?.connected && mode === 'Online' ? 'Standby' :
        item.view === 'transport' && drive ? drivePosition(drive) :
        item.view === 'tape' ? paper : item.view === 'printer' ? mode : viewer ? 'Inspect in 3D' : '3D unavailable'
      if (state.textContent !== value) state.textContent = value
      if (item.view === 'transport' && status.textContent !== value) status.textContent = value
    }
    if (!detail.hidden && !action.hidden && status.hidden) {
      action.disabled = !viewer
      if (!viewer) description.textContent = 'Enable WebGL to inspect the connectors in 3D.'
    }
  }
  show()
  return { show, refresh, cameraChanged, tty }
}

// Preserve the emulator's own Run and Restart handlers when moving the buttons.
// CPU stepping, rate and machine-specific addresses only appear in Debugger.
export function runTools(root: HTMLElement, icon: Icon, run: HTMLButtonElement, pause: () => void) {
  const get = (query: string) => root.querySelector<HTMLElement>(query)!
  const group = get('.try-controls')
  const home = get('.try-run')
  const work = get('.debug-run')
  const quick = node('button', 'quick-pause')
  quick.append(icon('pause'), 'Running · Pause')
  quick.onclick = pause
  quick.hidden = true
  get('.primary-tabs').after(quick)
  const indicator = get('.try-state')
  function show(page: string) {
    const dest = page === 'debugger' ? work : home
    if (group.parentElement !== dest) dest.append(group)
  }
  function update(page: string, running: boolean, state: string) {
    quick.hidden = !running || page === 'console' || page === 'debugger'
    indicator.classList.toggle('active', running)
    if (indicator.textContent !== state) indicator.textContent = state
    run.classList.toggle('playing', running)
  }
  return { show, update }
}

export function programArt(host: HTMLElement, computer: string, program: { id?: string; art?: string }) {
  const cover = thumbnail(program)
  if (program.id) cover.append(node('span', 'sleeve-code', computer))
  host.replaceChildren(cover)
}
