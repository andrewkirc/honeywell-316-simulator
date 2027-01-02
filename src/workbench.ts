import './workbench.css'
import { addressTab } from './address'
import { microBench } from './micro-bench'
import type { MicroDefinition } from './micros'
import { terminalUI, keyLabel } from './crt-ui'
import { controlCode, keepKeyboard, pastedText, typedInput } from './typing'
import { ttyLabel, unfitted } from './tty-keys'
import type { MonitorPosition } from './crt-view'
import { setupWorkTools } from './work-tools'
import { setupPeripherals, runTools, programArt } from './exhibit-ui'
import { cablePicker, type Wiring } from './wiring'
import { setPoster } from './placeholder'
import { renderHistory } from './history'
import template from './workbench.html?raw'
import { panelView, type Exhibit, type PanelView as HistoryView, type MachineTool } from './exhibits-registry'
import type { Mechanics } from './mechanics'
import { driveSound } from './media-sound'
import { soundGuide } from './sound-guide'
import type { setupTranscript } from './printout'
import type { Computer } from './computer'
import { workbenchView, type Cabinet, type Camera } from './workbench-view'
import { Session } from './session'
import { debuggerUI } from './bench-debug'
import { benchLibrary } from './bench-library'
import type { setupLibrary } from './library-ui'
import { tapeDeck } from './bench-tape'
import { driveControl, driveLabels, type DriveInstallation, type DrivePreview } from './drive-model'
import type { TapeReader } from './workbench-view'

export type Page = 'console' | 'tapes' | 'debug' | 'editor' | 'history' | 'peripherals' | 'debugger'
export interface BenchUI {
  el<T extends HTMLElement = HTMLElement>(key: string): T
  cmd(key: string): HTMLButtonElement
  on(key: string, action: () => void): void
  notice(message: string): void
  showPage(page: Page): void
  sync(): void
  preview(): DrivePreview | undefined
  unit?(): number
  /** Pause for the drive window, and continue after it when possible. */
  suspend?(): void
  focusTape(asr: boolean): void
}
export interface Museum {
  icon: (key: string) => SVGElement
  programsUI: ReturnType<typeof setupLibrary>
  transcript: ReturnType<typeof setupTranscript>
  mechanics: Mechanics
  sound(): boolean
  toggleSound(): void
}
/** Prompts for one program on the console, such as the UNIX shell. */
export interface ConsoleGuide {
  bar: HTMLElement
  sync(): void
  /** The processor restarted without the software that was running. */
  reset(): void
  /** What the host Backspace key sends. */
  erase(): string
  /** Take over a paste, or return false to send it all at once. */
  paste(text: string): boolean
  /** Advice after moving the console to the other terminal. */
  switched(): string | undefined
}
export interface Definition {
  createMachine(): Computer
  rate?: number
  consoleGuide?(host: HTMLElement, session: Session, send: (text: string) => void): ConsoleGuide
  makeModel?(): Cabinet
  wiring?: Wiring
  monitor?: MonitorPosition
  tapeChannel?: boolean
  terminalOutlet?: [number, number, number]
  driveInstallation?: DriveInstallation
  reader?: {
    make(): TapeReader
    name: string
    x: number; y: number; z: number
    focus: DriveInstallation['focus']
    extension?: number
    cable?: number[][]
  }
  panelY: number
  widthInches: number
  depthInches: number
  switchName(bit: number): string
  dialect: string
  reset: string
  syntax: string
  devices: string
}

export function workbench(app: Museum, entry: Exhibit, def: Definition | MicroDefinition, back: () => void, home: HTMLAnchorElement) {
  if ('equipment' in def) return microBench(app, entry, def, back, home, template)
  return panelBench(app, entry, def, back, home)
}

function panelBench(app: Museum, entry: Exhibit, def: Definition, back: () => void, home: HTMLAnchorElement) {
  const { icon, transcript, mechanics } = app
  const cpu = def.createMachine()
  const s = new Session(cpu)
  const sampleDrive = cpu.drive && driveSound(cpu.drive, mechanics)
  const root = document.createElement('dialog')
  root.className = 'workbench'
  root.tabIndex = -1
  root.dataset.computer = entry.id
  root.setAttribute('aria-label', entry.name)
  root.innerHTML = template
  document.body.append(root)
  const get = <T extends HTMLElement = HTMLElement>(q: string) => root.querySelector<T>(q)!
  home.dataset.cmd = 'gallery'
  get('.wb-top h1').append(home)
  const el = <T extends HTMLElement = HTMLElement>(key: string) => get<T>('[data-el="' + key + '"]')
  const cmd = (key: string) => get<HTMLButtonElement>('[data-cmd="' + key + '"]')
  const canvas = el<HTMLCanvasElement>('canvas')
  const keys = el<HTMLInputElement>('key')
  const mode = el<HTMLSelectElement>('line')
  const guide = el<HTMLDialogElement>('guide')
  soundGuide(guide, entry.id, mechanics, app.sound)
  const roll = el('roll')
  let viewer: ReturnType<typeof workbenchView> | undefined
  let page: Page = 'console', view: Camera = 'cabinet'
  let raf = 0, last = 0, revision = -1, release = 0, toast = 0, held = ''
  function notice(message: string) {
    const text = el('notice')
    text.hidden = false
    text.textContent = message
    clearTimeout(toast)
    toast = window.setTimeout(() => { text.hidden = true }, 4200)
  }
  function attempt(fn: () => void) {
    try { fn() } catch (e) { notice((e as Error).message) }
    sync()
  }
  function on(key: string, fn: () => void) {
    cmd(key).onclick = () => attempt(fn)
  }
  function focusTape(asr: boolean) {
    if (viewer && def.reader && view !== 'desk') look(asr ? 'asrTape' : 'tape')
  }
  const ui = { el, on, cmd, notice, showPage, sync, focusTape, suspend, preview: () => viewer?.preview }
  const debug = debuggerUI(ui, s)
  const library = benchLibrary(ui, s, entry, app)
  const tape = tapeDeck(ui, s, entry, library.draft, mechanics)
  const workTools = setupWorkTools(root, tab => showPage(tab === 'memory' ? 'debug' : tab))
  const execution = runTools(root, icon, cmd('go'), () => physical('stop'))
  s.crt.connected = !!def.monitor?.primary
  s.crt.bell = () => mechanics.effect('crt-bell')
  let prompts: ConsoleGuide | undefined
  const pad = el('choices')
  const screen = def.monitor && terminalUI(icon, s.crt, get('.try-printer'), text => attempt(() => type(text)),
    useTerminal, glow => viewer?.display?.refresh(glow),
    on => mechanics.effect(on ? 'crt-on' : 'crt-off'), def.monitor.lowerCase, {
      erase: () => prompts?.erase() ?? '\b', paste: text => !!prompts?.paste(text),
      beside: () => prompts ? [prompts.bar, pad] : [pad],
    })
  const keyboard = () => s.crt.connected && screen ? screen.field : keys
  function useTerminal(crt: boolean) {
    s.crt.connected = crt
    if (page !== 'console') showPage('console')
    look(crt ? 'crt' : 'printer')
    const advice = prompts?.switched()
    if (advice) notice(advice)
    sync()
  }
  const station = get('.tty-station')
  get('.try-printer').append(station)
  cmd('transport').hidden = !cpu.drive
  const po = document.createElement('div')
  if ('PO' in cpu.panel().lights) {
    po.className = 'wb-po'
    po.append('Programmed output', ...Array.from({ length: 8 }, () => document.createElement('i')))
    get('.wb-panel').append(po)
  }
  // On the 8080 panels the lamps over the switches show the address. Data and status get their own rows.
  const s100 = entry.id === 'altair-8800' || entry.id === 'imsai-8080'
  const data = document.createElement('div'), lamps = document.createElement('div')
  if (s100) {
    data.className = 'wb-data'
    data.append('Data D7–D0', ...Array.from({ length: 8 }, () => document.createElement('i')))
    lamps.dataset.el = 'lamps'
    el('values').before(data)
    el('values').after(lamps)
  }
  prompts = def.consoleGuide?.(get('.try-printer'), s, text => attempt(() => type(text)))
  for (const area of [pad, el('keys'), prompts?.bar]) if (area) keepKeyboard(area)
  // A prompt button can disappear when pressed. Carry on typing in the field.
  prompts?.bar.addEventListener('click', e => {
    if ((e.target as HTMLElement).closest('button') && matchMedia('(pointer: fine)').matches) keyboard().focus({ preventScroll: true })
  })
  const disk = cpu.drive
  let mounts = disk?.mounts
  let resume: (() => void) | undefined
  // Opening the drive window pauses the computer. Closing it continues,
  // provided the medium is still the one the program was using.
  function suspend() {
    const wasRunning = cpu.running, feeding = s.busy, { program } = s
    const medium = () => [disk?.mounts, disk?.revision, disk?.system ? disk.system.ready() && !disk.protected : disk?.position].join()
    const before = medium()
    s.pause()
    resume = !wasRunning && !feeding ? undefined : () => {
      if (medium() !== before || s.program !== program || !cpu.power) return
      if (feeding && s.activity) s.paused = false
      if (wasRunning && s.status === 'Stopped') s.action('run')
    }
  }
  document.getElementById('drive-dialog')!.addEventListener('close', () => {
    const proceed = resume
    resume = undefined
    if (!root.open) return
    if (disk?.system && mounts !== disk.mounts) {
      mounts = disk.mounts
      // A suspended kernel has cached data for the previous cartridge.
      if (s.program.id === disk.system.program) s.restart()
    } else proceed?.()
    sync()
  })
  const peripherals = setupPeripherals(icon, {
    terminal: def.monitor && { get connected() { return s.crt.connected }, use: useTerminal },
    id: entry.id, reader: def.reader?.name, drive: cpu.drive, driveModel: def.driveInstallation?.name,
    cable: def.wiring?.views.find(v => v.sample)?.label,
    camera: get('.wb-views'), panel: get('[data-page=peripherals]'), tape: get('[data-page=tapes]'),
    media: () => cmd('drive').click(),
    controls: { printer: cmd('printer'), tape: cmd('tape'), transport: cmd('transport') },
    select: view => showPage(view === 'tape' ? 'tapes' : 'peripherals', view),
    inspect: view => {
      if (view === 'cable') cableMenu?.selectSample()
      look(view)
      root.scrollTop = 0
    },
  })
  const historyPage = get('[data-page="history"]')
  cmd('history').hidden = !entry.history
  const cableMenu = def.wiring && cablePicker(el('cables'), def.wiring.views, icon,
    i => viewer?.look('cable', i))
  if (def.wiring) el('cableGuide').textContent = 'Choose Cables and use the arrows to inspect each connection. Drag to rotate the loose plug. ' + def.wiring.guide
  const cameras: Camera[] = ['cable', 'cabinet', 'panel', 'desk', 'printer', 'tape', 'transport', 'asrTape']
  if (def.monitor) cameras.push('crt')
  cmd('asrTape').hidden = !def.reader
  el('readerTools').hidden = !def.reader && !def.tapeChannel
  if (def.reader) cmd('tape').title = def.reader.name + ' · Paper tape reader and punch'
  el('driveName').textContent = def.driveInstallation?.name ?? ''
  on('media', () => cmd('drive').click())
  function mark(key: string, value: boolean) {
    cmd(key).setAttribute('aria-pressed', String(value))
  }
  function look(camera: Camera) {
    view = camera
    if (view !== 'cable' && cableMenu) cableMenu.reset()
    viewer?.look(view, cableMenu?.selectedIndex)
    for (const key of cameras) mark(key, key === view)
    peripherals.cameraChanged(view)
    cmd('media').hidden = view !== 'transport'
    cmd('cable').hidden = !viewer || !cableMenu || view === 'transport' || view === 'cable'
    el('cables').hidden = view !== 'cable'
    el('hint').hidden = view === 'transport' || view === 'cable'
    el('tip').hidden = true
    if (viewer) el('hint').textContent = view === 'desk' ?
      entry.name + ' ' + Number(def.widthInches.toFixed(1)) + '″ wide · ' +
        (s.crt.connected ? 'ADM-3A 15.6″ wide' : 'ASR-33 22″ wide') :
      view === 'panel' ? 'Select a switch to operate it' :
      view === 'crt' && !s.crt.connected ? 'Connect the CRT in Try it' :
      view === 'printer' && s.crt.connected ? 'Select ASR-33 in Try it to type' :
      view === 'printer' || view === 'crt' ? 'Tap a key or type on your keyboard' :
      view === 'tape' && def.reader ? def.reader.name + ' · Select a switch to operate it' : 'Drag to rotate · Scroll or pinch to zoom'
  }
  function showPage(next: Page, device?: HistoryView) {
    library.closeList()
    page = next
    const primary = next === 'tapes' ? 'peripherals' :
      ['debug', 'editor', 'debugger'].includes(next) ? 'workbench' : next
    for (const tab of ['history', 'console', 'peripherals', 'workbench']) mark(tab, tab === primary)
    for (const pane of root.querySelectorAll<HTMLElement>('[data-page]')) {
      pane.hidden = pane.dataset.page !== (next === 'debugger' ? 'debug' : next)
      if (!pane.hidden) pane.scrollTop = 0
    }
    workTools(page)
    execution.show(page)
    get('.debug-run').hidden = page !== 'debugger'
    const dest = device === 'printer' ? peripherals.tty : get('.try-printer')
    if (station.parentElement !== dest) dest.append(station)
    if (next === 'history') {
      if (!historyPage.childElementCount) renderHistory(historyPage, entry, icon, viewer && (view => {
        if (view === 'cable') cableMenu?.selectSample()
        if (panelView(view)) look(view)
      }), () => visitTab('console'))
    } else if (next === 'tapes') look('tape')
    else if (next === 'peripherals') {
      peripherals.show(device)
      look(device ?? 'desk')
    } else if (next === 'console' && s.crt.connected) look('crt')
    else if (['tape', 'asrTape', 'cable', 'transport'].includes(view)) look('cabinet')
    get('.wb-controls').scrollTop = 0
    if (primary !== 'workbench' && matchMedia('(max-width: 800px)').matches) root.scrollTop = 0
    sync()
  }
  function visitTab(tab: 'history' | 'console' | 'peripherals' | 'editor') {
    showPage(tab)
    addressTab(entry.id, tab)
  }
  for (const tab of ['history', 'console', 'peripherals'] as const) on(tab, () => visitTab(tab))
  on('workbench', () => visitTab('editor'))
  for (const name of ['cabinet','desk','panel','cable','asrTape'] as const) on(name, () => {
    if (name === 'cable') return showPage('peripherals', 'cable')
    if (name === 'asrTape' && page !== 'tapes') showPage('tapes')
    if (name === 'panel' && page !== 'history') {
      showPage('console')
      get<HTMLDetailsElement>('.panel-more').open = true
    }
    look(name)
  })
  on('in', () => viewer?.zoom(.82))
  on('out', () => viewer?.zoom(1 / .82))
  on('home', () => look(view))
  on('fullscreen', () => {
    const request = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
    request.catch(() => notice('Full screen is unavailable.'))
  })
  on('guide', () => guide.showModal())
  on('closeGuide', () => guide.close())
  on('audio', () => { app.toggleSound(); audio() })
  function audio() {
    const enabled = app.sound()
    cmd('audio').replaceChildren(icon(enabled ? 'audio' : 'mute'))
    cmd('audio').title = enabled ? 'Mute sound' : 'Turn on sound'
    cmd('audio').setAttribute('aria-label', cmd('audio').title)
  }
  root.oncancel = event => { event.preventDefault(); back() }
  for (const modal of root.querySelectorAll('dialog')) {
    modal.onclick = event => { if (event.target === modal) modal.close() }
  }

  el('intro').textContent = entry.summary
  el('syntax').textContent = def.syntax
  el('devices').textContent = def.devices
  el('dialect').textContent = def.dialect
  el<HTMLAnchorElement>('reference').href = entry.source!
  el('numbering').textContent = 'Switches · ' + (cpu.radix === 8 ? 'Octal' : 'Hex') + (s100 ? ' · Address lamps' : '')
  const resetHelp = 'Reset the processor without reloading memory.' +
    (entry.id === 'altair-8800' ? ' A running program starts again at 0000.' : '')
  const actions = [...cpu.controls, { id: 'reset', label: def.reset, help: resetHelp }]
  const labels: Record<string, string> = {
    ...driveLabels, cable: 'Inspect cables and plugs', 'tape-free': 'Rewind paper tape', asrTape: 'ASR-33 paper tape',
    'reader-toggle': 'Reader on / off', 'reader-feed': 'Feed one row',
    'punch-toggle': 'Start / stop device recording', 'punch-feed': 'Punch blank leader',
    power: 'Power', printer: 'Inspect ASR-33', paper: 'Read paper', tape: 'Inspect tape',
    panel: 'Front panel', line: 'Line / Local / Off', 'tape-start': 'Feed tape', 'tape-stop': 'Stop tape',
    'tape-on': 'Record ASR', 'tape-off': 'Stop punch', run: 'Run', stop: 'Stop', step: 'Single step',
    programs: 'Programs', tapes: 'Paper tape', debug: 'Memory', guide: 'Operator guide',
  }
  for (const { id, label, help } of actions) {
    const b = document.createElement('button')
    b.textContent = labels[id] = label
    b.title = help
    b.dataset.control = id
    b.className = 'outline'
    b.onclick = () => physical(id)
    el('actions').append(b)
    const line = document.createElement('p'), strong = document.createElement('strong')
    strong.textContent = label + ' '
    line.append(strong, help)
    el('legend').append(line)
  }
  if (entry.id === 'altair-8800') {
    const line = document.createElement('p'), strong = document.createElement('strong')
    strong.textContent = 'Single step '
    line.append(strong, 'Runs one whole instruction. The original advanced one machine cycle.')
    el('legend').append(line)
  }
  const bits = Array.from({ length: cpu.addressBits }, (_, index) => {
    const bit = cpu.addressBits - 1 - index
    const b = document.createElement('button')
    b.title = labels['bit' + bit] = 'Switch ' + def.switchName(bit)
    b.setAttribute('aria-label', b.title)
    b.dataset.bit = String(bit)
    b.textContent = def.switchName(bit).replace(/^A/, '')
    b.onclick = () => physical('bit' + bit)
    el('bits').append(b)
    return b
  })
  for (const placeholder of root.querySelectorAll<HTMLElement>('[data-icon]'))
    placeholder.replaceWith(icon(placeholder.dataset.icon!))
  for (const b of root.querySelectorAll<HTMLButtonElement>('button[title]'))
    if (!b.textContent?.trim()) b.setAttribute('aria-label', b.title)

  function hover(name: string, x: number, y: number) {
    const tip = el('tip')
    tip.hidden = !name
    if (!name) return
    tip.textContent = name.startsWith('crt-key-') ? keyLabel(name) : name.startsWith('ttykey:') ? ttyLabel(name) : labels[name] || name
    tip.style.left = Math.min(x + 12, innerWidth - tip.offsetWidth - 12) + 'px'
    tip.style.top = Math.max(8, y - 40) + 'px'
  }
  function type(str: string) {
    if (s.crt.connected && !s.crt.power) throw Error('Turn on the terminal first.')
    if (s.crt.connected && s.crt.locked) throw Error('The program locked the terminal keyboard.')
    let sent = 0
    for (const key of def.monitor?.lowerCase && s.crt.connected ? str : str.toUpperCase()) {
      const code = key.charCodeAt(0)
      if (code > 127) continue
      if (!s.key(code)) throw Error(sent ? 'The keyboard buffer is full. The rest of the text was not sent.' :
        'The keyboard buffer is full or the computer is off.')
      // A long paste needs only its first few key strokes.
      if (++sent > 24) continue
      if (s.crt.connected) viewer?.display?.press(code)
      else viewer?.press(key)
      mechanics.effect(s.crt.connected ? 'crt-key' : 'tty-key', code)
    }
  }
  // A bare carriage return in Local would print the next line over this one.
  const enter = () => type(!s.crt.connected && s.mode === 'local' ? '\r\n' : '\r')
  function backspace() {
    if (!s.crt.connected && s.mode === 'local') return notice('The Teletype cannot backspace. Printed characters stay on the paper.')
    type(prompts?.erase() ?? '\b')
  }
  function changeLine() {
    const previous = s.mode
    s.mode = mode.value as Session['mode']
    if (previous === s.mode) return
    if (s.mode === 'off' || previous === 'off') {
      mechanics.unlock()
      void mechanics.play(s.mode === 'off' ? 'off' : 'on')
    } else mechanics.effect('switch')
  }
  mode.onchange = () => attempt(changeLine)
  const typed = typedInput(keys, value => { keys.value = ''; attempt(() => type(value)) }, { erase: () => attempt(backspace) })
  keys.onkeydown = e => {
    if (e.keyCode === 229) return
    const control = controlCode(e)
    if (!control && (e.key !== 'Backspace' || keys.value)) return
    e.preventDefault()
    typed.flush()
    attempt(() => control ? type(control) : backspace())
  }
  keys.onpaste = e => {
    const text = pastedText(e)
    e.preventDefault()
    typed.flush()
    attempt(() => {
      if (s.mode === 'local') type(text.replaceAll('\r', '\r\n'))
      else if (!prompts?.paste(text)) type(text)
    })
  }
  el('keys').onsubmit = e => { e.preventDefault(); typed.flush(); attempt(enter) }
  on('paper', () => transcript.show(s.paper, entry.id, sync))
  function fast() {
    s.fast = !s.fast
    for (const key of ['fast', 'speed']) cmd(key).textContent = s.fast ? 'Fast' : '10 cps'
  }
  s.fast = false
  fast()
  on('speed', fast)
  on('fast', fast)
  const rate = el<HTMLSelectElement>('rate')
  if (def.rate) {
    s.rate = def.rate
    rate.value = String(s.rate)
  }
  rate.onchange = () => { s.rate = Number(rate.value) }

  function physical(name: string) {
    attempt(() => {
      if (name === 'crt') return cmd('crt').click()
      if (name.startsWith('crt-key-')) {
        if (!s.crt.connected) return notice('Choose Use CRT in Try it to connect the keyboard.')
        const code = viewer?.display?.key(name)
        if (code !== undefined) type(String.fromCharCode(code))
        else if (!s.crt.locked) mechanics.effect('crt-key')
        return
      }
      // On the Altair these shortcuts are the four positions of the AUX switches.
      if (entry.id === 'altair-8800' && ['debug', 'tapes', 'programs', 'guide'].includes(name))
        mechanics.effect('switch')
      if (name === 'debug') return showPage('debug')
      if (name === 'tapes') return showPage('tapes')
      if (name === 'transport' || name === 'asrTape' || name === 'cable') return cmd(name).click()
      if (name.startsWith('drive-') && cpu.drive) {
        if (driveControl(cpu.drive, name, () => s.pause())) return
        return cmd('drive').click()
      }
      if (name.startsWith('ttykey:')) {
        if (s.crt.connected) return notice('Choose ASR-33 in Try it to use its keyboard.')
        const key = viewer?.key(name)
        if (key !== undefined) return type(key)
        const label = ttyLabel(name)
        if (unfitted.includes(label)) return notice(label + ' has no function in this exhibit.')
        return mechanics.effect('tty-key') // SHIFT and CTRL wait for the next key.
      }
      if (['panel', 'printer', 'tape', 'paper', 'programs', 'guide'].includes(name))
        return cmd(name).click()
      if (name === 'line') {
        mode.selectedIndex = (mode.selectedIndex + 1) % mode.length
        return changeLine()
      }
      held = name
      clearTimeout(release)
      release = window.setTimeout(() => { held = ''; sync() }, 130)
      if (name === 'tape-free') return cmd('rewind').click()
      if (name === 'power') {
        s.action(name)
        prompts?.reset()
        return
      }
      const readerButton = entry.id === 'altair-8800' && (name.startsWith('reader-') || name.startsWith('punch-'))
      if (name.startsWith('bit')) {
        const wasSet = cpu.switches & (1 << Number(name.slice(3)))
        mechanics.effect('switch', wasSet ? -1 : 1)
      } else if (readerButton || name === 'tape-on' || name === 'tape-off') mechanics.effect('button')
      else mechanics.effect(['run','step','examine','next','deposit','depositNext','load','exam','dep','clear','ext','start','cont'].includes(name) ||
        entry.id === 'altair-8800' && ['stop','protect','unprotect'].includes(name)
        ? 'spring' : 'switch')
      if (name === 'reader-toggle') {
        s.readerEnabled = !s.readerEnabled
        notice(s.readerEnabled ? 'Device reader on' : 'Device reader off')
        return
      }
      if (name === 'reader-feed') return s.feedReader()
      if (name === 'punch-toggle') return s.recording === 'device' ? s.stopTransfer() : s.record('device')
      if (name === 'punch-feed') return s.punchLeader()
      if (name === 'tape-start') return s.start('input')
      if (name === 'tape-stop' || name === 'tape-off') return s.stopTransfer()
      if (name === 'tape-on') return s.record('asr')
      if (name === 'run' && s100) {
        // A fresh run starts an exhausted reel again. A resumed one keeps its place.
        if (s.status === 'Ready' || s.status === 'Halted') s.rewindEnded()
        else if (s.program.id === 'reader' && s.position >= s.tape.bytes.length)
          notice('End of tape. Rewind in Peripherals > Paper tape.')
      }
      s.action(name)
      if ((name === 'deposit' || name === 'depositNext') && cpu.power && !cpu.running && cpu.panel().lights.PROT)
        notice('Memory is protected. Press Unprotect to deposit.')
      if (name === 'reset' || name === 'start') prompts?.reset()
      if (name === 'ext') notice('This machine has one memory field.')
    })
  }
  on('power', () => physical('power'))
  for (const key of ['reader-toggle','reader-feed','punch-feed']) on(key, () => {
    if (view !== 'tape') focusTape(false)
    physical(key)
  })
  // Keep the answer to a key in view. On phones it prints below the key pad.
  const showOutput = () => (s.crt.connected && screen ? screen.canvas : roll).scrollIntoView({ block: 'nearest' })
  on('go', () => {
    physical(cpu.running ? 'stop' : 'run')
    if (!cpu.running || page !== 'console') return
    if (s.program.keys) showOutput()
    else if (prompts && !prompts.bar.hidden) keyboard().scrollIntoView({ block: 'nearest' })
  })
  on('step', () => physical('step'))
  on('restart', () => {
    mechanics.effect('switch')
    s.restart()
    if (s100) s.rewindEnded()
  })
  root.onkeydown = event => {
    if (event.ctrlKey || event.altKey || event.metaKey || root.querySelector('dialog[open]')) return
    const target = event.target as HTMLElement
    if (event.key === 'Escape') {
      // Both terminals have an ESC key. Anywhere else, leave the field first.
      // An idle exhibit lets the gallery handle the key.
      const field = target.closest('textarea, input, select')
      if (target === keys || (!field && cpu.running && page !== 'history')) {
        event.preventDefault()
        attempt(() => type('\x1b'))
      } else if (field) {
        event.preventDefault()
        root.focus({ preventScroll: true })
      }
      return
    }
    if (page === 'history' || target.closest('textarea, input, select, a, summary')) return
    if (event.code === 'Space' && target.closest('button')) return
    if (event.key === 'Enter' && target.closest('button') && !(target === cmd('go') && cpu.running)) return
    if ((view === 'printer' && s.crt.connected) || (view === 'crt' && !s.crt.connected)) return
    if ((view === 'printer' || view === 'crt' || cpu.running || (page === 'console' && s.mode === 'local')) &&
        (event.key.length === 1 || event.key === 'Enter' || event.key === 'Backspace')) {
      event.preventDefault()
      if (target.closest('button')) (canvas.hidden ? roll : canvas).focus({ preventScroll: true })
      attempt(() => event.key === 'Enter' ? enter() : event.key === 'Backspace' ? backspace() : type(event.key))
    } else if (event.code === 'Space' && !target.closest('button')) {
      event.preventDefault()
      if (!event.repeat) cmd('go').click()
    }
  }

  s.onNotice = notice
  s.onLoad = () => { debug.reset(); prompts?.reset(); revision = -1 }
  // The PC04 and Roytron have their own transports. Only the IMSAI uses
  // the ASR-33 for both the device channel and the console tape controls.
  const asrTape = () => !def.reader || s.activity === 'input' || s.activity === 'print'
  let lastFeed = -Infinity
  s.onFrame = effect => {
    if (asrTape() || (effect === 'punch' && s.recording === 'asr')) {
      if (s.mode === 'off') return
      lastFeed = performance.now()
      void mechanics.play(effect, 'asr-' + effect, .045)
    } else mechanics.effect(effect === 'read' ? 'paper-read' : 'paper-punch')
  }
  s.onStrike = byte => {
    if (s.mode !== 'off') mechanics.frame(byte, s.paper.column)
  }
  function frame(time: number) {
    raf = 0
    if (!root.open) return
    try {
      s.advance((time - last) / 1000)
    } catch (e) {
      s.pause()
      notice((e as Error).message)
    }
    last = time
    sync()
  }
  let runLabel = '', powered = cpu.power
  let shownProgram: typeof s.program | undefined
  function sync() {
    if (!root.open) return
    // Loading a program also switches the computer on.
    if (powered !== cpu.power) {
      powered = cpu.power
      if (!powered) mechanics.silence()
      mechanics.effect(powered ? 'power-on' : 'power-off')
    }
    sampleDrive?.()
    screen?.sync()
    el('keys').hidden = s.crt.connected
    const noRun = !cpu.power || s.activity === 'load' ||
      (disk?.system && s.program.id === disk.system.program && !disk.system.ready())
    cmd('go').disabled = !!noRun
    cmd('step').disabled = !!noRun || cpu.running
    cmd('restart').disabled = !!s.activity || !!s.recording
    const label = cpu.running ? 'Pause' : page !== 'console' ? 'Run' :
      s.status === 'Ready' ? 'Run program' : s.status === 'Halted' ? (s.program.id ? 'Run again' : 'Continue') : 'Resume'
    execution.update(page, cpu.running, s.status === 'Halted' ? 'Finished' : s.status)
    if (page === 'peripherals') peripherals.refresh(s.mode === 'line' ? 'Online' : s.mode, s.tape.name, !!viewer)
    if (runLabel !== label) {
      cmd('go').replaceChildren(icon(cpu.running ? 'pause' : 'play'), label)
      runLabel = label
    }
    const state = el('status')
    const status = s.status + ' · ' + s.address(cpu.pc)
    state.classList.toggle('running', cpu.running)
    if (state.textContent !== status) state.textContent = status
    prompts?.sync()
    if (page === 'console') {
      pad.hidden = !cpu.running || !s.program.keys
      const panel = cpu.panel()
      for (let i = 0; i < po.children.length; i++)
        po.children[i].classList.toggle('lit', panel.power && !!(panel.lights.PO & (128 >> i)))
      if (shownProgram !== s.program) {
        shownProgram = s.program
        programArt(el('glyph'), entry.name.split(' ').at(-1)!, s.program)
        el('title').textContent = s.program.name
        pad.replaceChildren(...Array.from(s.program.keys ?? '', key => {
          const button = document.createElement('button')
          button.className = 'outline'
          button.textContent = key
          button.onclick = () => { attempt(() => type(key)); showOutput() }
          return button
        }))
        cmd('shareLoaded').hidden = !s.program.source
        el('instructions').textContent = s.program.brief ?? (s.program.instructions || 'Run the program or step through it in Workbench.')
      }
      mark('power', cpu.power)
      for (const bit of bits) {
        const mask = 1 << Number(bit.dataset.bit)
        const pressed = String(!!(panel.switches & mask))
        if (bit.getAttribute('aria-pressed') !== pressed) bit.setAttribute('aria-pressed', pressed)
        bit.classList.toggle('lit', panel.power && !!((s100 ? panel.address : panel.data) & mask))
      }
      if (s100) {
        data.querySelectorAll('i').forEach((lamp, i) =>
          lamp.classList.toggle('lit', panel.power && !!(panel.data & (128 >> i))))
        const lit = Object.keys(panel.lights).filter(name => name !== 'PO' && panel.lights[name])
        const text = 'Status ' + (panel.power && lit.join(' ') || 'off')
        if (lamps.textContent !== text) lamps.textContent = text
      }
      const values = 'ADDR ' + s.address(panel.address) + '   ' + (panel.display ?? 'DATA') + ' ' + s.format(panel.data) +
        '   SW ' + s.address(cpu.switches)
      if (el('values').textContent !== values) el('values').textContent = values
    } else if (page === 'debug' || page === 'debugger') debug.render()
    else if (page === 'tapes') tape()
    if (page === 'console' || page === 'peripherals') {
      if (revision !== s.paper.revision) {
        revision = s.paper.revision
        roll.textContent = s.paper.text
        // A wide printout gets smaller type. Few steps keep the size steady while printing.
        const widest = Math.max(...s.paper.lines.map(line => line.length))
        roll.style.setProperty('--cols', String([30, 48].find(n => n >= widest) ?? 72))
        roll.scrollTop = roll.scrollHeight
      }
    }
    viewer?.update(s, held)
    transcript.update()
    // A full input buffer can leave a transfer waiting indefinitely.
    const feeding = s.busy && asrTape() && performance.now() - lastFeed < 150
    mechanics.spin(s.mode !== 'off' && (s.paper.pending > 0 || feeding))
    if (s.awake && !raf) {
      if (!last) last = performance.now()
      raf = requestAnimationFrame(frame)
    } else if (!s.awake) last = 0
  }

  function open(tool?: MachineTool, link?: string) {
    mechanics.select(entry.id)
    if (!root.open) {
      root.showModal()
      // Otherwise the title link takes the focus, and Enter leaves the exhibit.
      root.focus({ preventScroll: true })
    }
    audio()
    if (!viewer && !canvas.hidden) {
      try {
        if (def.makeModel) viewer = workbenchView(canvas, def.makeModel(), def, physical, hover, cpu.drive, look, screen?.canvas)
      } catch (error) {
        console.warn('3D viewer unavailable', error)
      }
      if (!viewer) {
        canvas.hidden = true
        cmd('asrTape').hidden = true
        get('.wb-views').hidden = get('.wb-zoom').hidden = true
        const poster = el<HTMLImageElement>('poster')
        setPoster(poster, entry)
        poster.hidden = false
        el('hint').textContent = def.makeModel ? 'WebGL unavailable · Use the Try it controls' : 'Use the Try it controls'
      }
    }
    if (!cmd('cabinet').hasAttribute('aria-pressed') || link === 'history') look('cabinet')
    showPage(link === 'history' && entry.history ? 'history' : tool === 'tapes' ? 'peripherals' : 'console')
    if (tool === 'programs') library.open()
    if (link && link !== 'history') attempt(() => library.visit(link))
    screen?.open()
  }
  function close() {
    if (!root.open) return
    screen?.settle()
    s.pause()
    cancelAnimationFrame(raf)
    raf = last = 0
    mechanics.silence()
    library.closeList()
    app.programsUI.close()
    transcript.close()
    for (const dialog of root.querySelectorAll('dialog[open]')) (dialog as HTMLDialogElement).close()
    root.close()
  }
  return { open, close, unsaved: library.unsaved }
}
