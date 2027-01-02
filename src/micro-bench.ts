import type { BenchUI, Museum, Page } from './workbench'
import type { Exhibit, HistoryView, MachineTool } from './exhibits-registry'
import type { MicroState } from './micro'
import type { MicroDefinition } from './micros'
import { Execution } from './session'
import { mediaFor } from './micro-drive'
import { microView } from './micro-view'
import { controls, equipmentPanel } from './micro-controls'
import { setPoster } from './placeholder'
import { renderHistory } from './history'
import { setupWorkTools } from './work-tools'
import { programArt, runTools } from './exhibit-ui'
import { benchLibrary } from './bench-library'
import { debuggerUI } from './bench-debug'
import './micro.css'
import { addressTab } from './address'
import { BasicWorkspace } from './basic/workspace'
import { driveSound, mediaGesture } from './media-sound'
import { soundGuide } from './sound-guide'
import { tube } from './tube'
import { typedInput } from './typing'

function keyName(code: number) {
  const keys: Record<number,string> = { 8: 'Delete', 13: 'Return', 27: 'Escape', 28: 'Left', 29: 'Right', 30: 'Up', 31: 'Down', 32: 'Space' }
  return keys[code] ?? (code >= 32 && code <= 126 ? String.fromCharCode(code) : 'Key ' + code)
}

export function microBench(app: Museum, entry: Exhibit, def: MicroDefinition, back: () => void,
  home: HTMLAnchorElement, template: string) {
  const { icon, mechanics } = app
  const machine = def.createMachine()
  const drives = mediaFor(entry.id, def, machine)
  const sample = drives.map((drive, unit) => driveSound(drive, mechanics, unit))
  // Keep assembly RAM and the debugger intact while typing BASIC. Only
  // the selected processor drives the shared control surface and screen.
  const interpreter = def.createMachine()
  interpreter.readBlock = machine.readBlock
  interpreter.writeBlock = machine.writeBlock
  let unit = 0
  let basic: BasicWorkspace
  const computer = () => basic?.active ? interpreter : machine
  const state: MicroState = {
    power: true, running: false, paddle: 128, joystick: 0, open: false,
    media: drives.map(d => ({ mounted: d.mounted, active: false, position: 0, writing: false })),
  }
  machine.tone = (f,t,w,sid) => mechanics.tone(f,t,w,sid)
  interpreter.tone = machine.tone
  const s = new Execution({
    radix: 16, wordBits: 8, addressBits: 16, get memory() { return computer().memory }, programs: machine.programs,
    get drive() { return drives[unit] }, get power() { return state.power },
    get pc() { return machine.pc }, set pc(value: number) { machine.pc = value },
    get running() { return basic?.active ? basic.terminal.busy : machine.running }, set running(value: boolean) { machine.running = value },
    registers: () => machine.registers(), load: image => machine.load(image),
    assemble: text => machine.assemble(text), disassemble: at => computer().disassemble(at),
    deposit(at, value) {
      if (basic.active) { basic.terminal.io.poke(at, value); return true }
      if (machine.deposit) return machine.deposit(at, value)
      machine.memory[at] = value
      return true
    },
    step: () => machine.step(),
    action(name) {
      if (name === 'stop') machine.running = false
      else if (state.power && name === 'run') machine.running = true
      else if (state.power && name === 'step') machine.step()
    },
  })
  const root = document.createElement('dialog')
  root.className = 'workbench micro'
  root.tabIndex = -1
  root.dataset.computer = entry.id
  root.setAttribute('aria-label', entry.name)
  root.innerHTML = template
  document.body.append(root)
  const get = <T extends HTMLElement = HTMLElement>(q: string) => root.querySelector<T>(q)!
  const el = <T extends HTMLElement = HTMLElement>(key: string) => get<T>('[data-el="' + key + '"]')
  const cmd = (key: string) => get<HTMLButtonElement>('[data-cmd="' + key + '"]')
  const mark = (key: string, on: boolean) => cmd(key).setAttribute('aria-pressed', String(on))
  home.dataset.cmd = 'gallery'
  get('.wb-top h1').append(home)
  const canvas = el<HTMLCanvasElement>('canvas')
  const bar = get('.wb-views')
  bar.innerHTML = `
    <button data-cmd="cabinet"><i data-icon="box"></i>Computer</button>
    <button data-cmd="screen"><i data-icon="crt"></i>Screen</button>
    <button data-cmd="keys"><i data-icon="keyboard"></i>Keyboard</button>`
  get('.wb-panel').remove()
  get('.panel-more').remove()
  cmd('restart').title = 'Reload this program and reset the processor'
  cmd('encode').textContent = def.cassette ? 'Cassette' : 'Disk'
  cmd('drive').replaceChildren(icon(def.cassette ? 'cassette' : 'drive'), def.cassette ? 'Cassette' : 'Disk')
  const panel = get('.try-printer')
  panel.innerHTML = `
    <div class="micro-bar"><button class="plain" data-cmd="power"><i data-icon="power"></i>Power</button>
    <button class="plain" data-cmd="enlarge"><i data-icon="maximize"></i>Enlarge</button></div>
    <div class="micro-station">
      <div class="micro-glass"><canvas role="img" tabindex="0" data-el="video"></canvas></div>
      <div class="micro-controls"></div>
      <form class="wb-row" data-el="keys">
        <input data-el="key" aria-label="Computer keyboard" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false">
        <button class="outline">Return</button>
      </form>
      <details class="micro-transcript"><summary>Read screen text</summary><pre></pre></details>
    </div>`
  const input = el<HTMLInputElement>('key')
  input.placeholder = 'Type on the ' + entry.name
  const video = el<HTMLCanvasElement>('video')
  const signal = document.createElement('canvas')
  signal.width = machine.width
  signal.height = machine.height
  const g = signal.getContext('2d', { alpha: false })!
  const crt = tube(signal, video, def.glass, () => {
    state.glow = crt.level
    viewer?.refresh()
  })
  // Below about 1.5 device pixels per dot, hard-edged scaling makes uneven letters.
  new ResizeObserver(() => video.classList.toggle('smooth', video.clientWidth * devicePixelRatio < video.width * 1.5)).observe(video)
  const station = get('.micro-station')
  const expanded = document.createElement('dialog')
  expanded.className = 'micro-expanded'
  expanded.innerHTML = '<div class="row modal-title"><h3></h3><button data-cmd="toggleRun" class="plain"></button><button data-cmd="shrink" aria-label="Close display"><i data-icon="x"></i></button></div>'
  expanded.querySelector('h3')!.textContent = entry.name
  root.append(expanded)
  const guide = el<HTMLDialogElement>('guide')
  get('.wb-modal .body').innerHTML = `
    <p data-el="intro"></p><h4>Start here</h4>
    <p>Choose Try it and Run program. Tap the program title to switch activities, or Browse programs to see the packages and instructions. Select Enlarge for a larger display. Use your keyboard, tap the keys on the 3D model or type in the field below the screen.</p>
    <p data-el="extra"></p>
    <h4>BASIC</h4>
    <p>Choose Try it → BASIC, type PRINT 2+2, then press Return. Enter numbered lines to store a program. Type RUN, LIST, STOP or CONT. Use Edit for a full listing, Save to library, Share and .bas files. You can paste multiple lines into the editor. Workbench → Memory follows the active machine. Debugger returns to assembly.</p>
    <p>Use SAVE "DEMO", DIR and LOAD "DEMO" on the mounted medium. A saved name adds a fresh copy. The museum interpreter supports a common set of vintage commands with machine-specific display and input features. Some original dialect commands and ROM calls are unavailable.</p>
    <h4>Assembly</h4><p data-el="syntax"></p>
    <p>Workbench opens the listing. Assemble &amp; load resets the processor. Use Memory to inspect and deposit bytes in hexadecimal. In Debugger, set a breakpoint before an instruction, step through the code or trace the last 24 instructions.</p>
    <h4>Display and input</h4><p data-el="devices"></p>
    <h4>Storage</h4><p data-el="drive-help">Peripherals opens the media controls. The first drive contains the museum programs. Mount a blank medium and write the editor listing, or mount a copy from the library. Choose Save image to keep your work. The museum uses .mcm images with 256-byte blocks. These hold original listings and data. The simulator does not boot commercial disks or run a system ROM.</p>
    <a data-el="reference" target="_blank" rel="noopener noreferrer">Historical reference</a>`
  el('intro').textContent = entry.summary
  soundGuide(guide, entry.id, mechanics, app.sound)
  el('extra').textContent = def.controller === 'joystick' ? 'Use the arrow keys and Space, or hold a direction and Fire below the display.' :
    def.controller === 'paddle' ? 'Use the slider or left and right arrows to turn the paddle. Press Space or Fire for the button.' :
    def.case === 'pack' ? 'Pack the computer with the Case button. Select either drive in Peripherals to change disks. The selected drive remains active for library and editor controls.' :
    'Choose Inside the PET in Peripherals to lift the hood. Use the recorder controls to return to the first listing.'
  el('syntax').textContent = machine.syntax
  el('devices').textContent = machine.devices
  el('dialect').textContent = def.dialect + ' · Hex'
  el<HTMLAnchorElement>('reference').href = entry.source ?? entry.history![0].sources[0].url
  const caseButton = cmd('cable')
  caseButton.dataset.cmd = 'case'
  caseButton.hidden = !def.case
  caseButton.title = def.case === 'pack' ? 'Pack or unpack the computer' : 'Lift or close the hood'
  const cameraKeys = ['cabinet','screen','keys']
  const choices = el('choices')
  const shell = get('.wb-controls')
  let page: Page = 'history', view = 'cabinet'
  let viewer: ReturnType<typeof microView> | undefined
  let raf = 0, last = 0, toast = 0, release = 0, shift = false, ctrl = false, alpha = false
  let lastKey: number | undefined
  function notice(msg: string) {
    const target = el('notice')
    target.textContent = msg
    target.hidden = false
    clearTimeout(toast)
    toast = window.setTimeout(() => { target.hidden = true }, 3700)
  }
  function attempt(fn: () => void) {
    try { fn() } catch (e) { notice((e as Error).message) }
    sync()
  }
  const on = (key: string, fn: () => void) => { cmd(key).onclick = () => attempt(fn) }
  const ui: BenchUI = {
    el, cmd, on, notice, showPage, sync, unit: () => unit, focusTape() {},
    preview: () => viewer?.preview(unit, () => look(unit ? 'media1' : 'transport')),
  }
  const debug = debuggerUI(ui, s)
  basic = new BasicWorkspace(root, entry.id, interpreter, drives, ui, app, () => library, () => {
    if (machine.running) s.action('stop')
    mechanics.silence('tube')
    revision = lastKey = undefined
    last = 0
    ctrl = shift = false
    controller.reset()
    debug.reset()
    el('radix').textContent = basic.active ? 'BASIC RAM · Hexadecimal' : 'Hexadecimal registers'
    sync()
  }, () => {
    if (!state.power) basic.terminal.reset()
    state.power = true
  })
  const library: ReturnType<typeof benchLibrary> = benchLibrary(ui, s, entry, app, basic)
  get('[data-page=tapes]').remove()
  const tools = setupWorkTools(root, mode => {
    if (mode !== 'memory') basic.select(false)
    showPage(mode === 'memory' ? 'debug' : mode)
  }, undefined, () => {
    basic.select(true)
    showPage('editor')
  })
  const pause = () => basic.active ? basic.pause() : s.pause()
  const execution = runTools(root, icon, cmd('go'), () => attempt(pause))
  const devices = equipmentPanel(root, entry.id, def, drives, icon,
    device => attempt(() => showPage('peripherals', device)), key => attempt(() => physical(key)))
  const controller = controls(root, def, computer, state, type, () => viewer?.invalidate(),
    (action, value) => mechanics.effect(action, value),
    { editing, repeats, cursor: () => !basic.active && !!s.program.cursor })
  for (const target of root.querySelectorAll<HTMLElement>('[data-icon]')) target.replaceWith(icon(target.dataset.icon!))
  for (const b of root.querySelectorAll('button[title]')) if (!b.textContent?.trim()) b.setAttribute('aria-label', b.getAttribute('title')!)
  function look(next: string) {
    view = next
    const opened = next === 'inside' || next === 'packed'
    if (state.open !== opened && def.case) {
      // The portable packs shut when the PET would be lifting its hood.
      const opening = def.case === 'pack' ? !opened : opened
      mechanics.effect(opening ? 'case-open' : 'case-close')
    }
    state.open = opened
    if (next === 'transport' || next === 'media1') unit = next === 'media1' ? 1 : 0
    viewer?.look(next)
    devices.mark(next)
    for (const key of cameraKeys) mark(key, ({ screen: 'crt', keys: 'keyboard', cabinet: 'cabinet' })[key] === next)
    if (def.case) caseButton.replaceChildren(icon(def.case === 'pack' ? 'box' : 'cpu'),
      def.case === 'pack' ? state.open ? 'Unpack' : 'Pack case' : state.open ? 'Close hood' : 'Lift hood')
    const media = next === 'transport' || next === 'media1'
    cmd('media').hidden = !media
    el('driveName').textContent = drives[unit].format.label
    el('hint').hidden = media || (state.open && innerWidth < 540)
    if (viewer) el('hint').textContent = next === 'keyboard' ? 'Tap any key or type on your keyboard' : 'Drag to rotate · Scroll or pinch to zoom'
    el('tip').hidden = true
  }
  function showPage(next: Page, device?: HistoryView) {
    page = next
    devices.collapse()
    library.closeList()
    const primary = ['editor','debug','debugger'].includes(next) ? 'workbench' : next
    for (const key of ['history','console','peripherals','workbench']) mark(key, primary === key)
    const visible = next === 'debugger' ? 'debug' : next === 'editor' && basic.active ? 'basic' : next
    for (const pane of root.querySelectorAll<HTMLElement>('[data-page]')) {
      pane.hidden = pane.dataset.page !== visible
      if (!pane.hidden) pane.scrollTop = 0
    }
    tools(visible === 'basic' ? 'basic' : next)
    execution.show(next)
    get('.debug-run').hidden = next !== 'debugger'
    if (next === 'history') {
      const article = get('.machine-history')
      if (!article.childElementCount) renderHistory(article, entry, icon, viewer && look, () => visitTab('console'))
      look('cabinet')
    } else if (next === 'peripherals') {
      devices.show(device)
      look(device ?? 'cabinet')
    } else if (next === 'console' || state.open) look('cabinet')
    shell.scrollTop = 0
    if (innerWidth <= 800 && primary !== 'workbench') root.scrollTop = 0
    sync()
  }
  function audio() {
    cmd('audio').replaceChildren(icon(app.sound() ? 'audio' : 'mute'))
    cmd('audio').title = app.sound() ? 'Mute sound' : 'Turn on sound'
    cmd('audio').setAttribute('aria-label', cmd('audio').title)
  }
  function hold(name: string) {
    state.pressed = name
    viewer?.invalidate()
    clearTimeout(release)
    release = window.setTimeout(() => { state.pressed = ''; viewer?.invalidate() }, 145)
  }
  function editing() { return basic.active && !basic.terminal.running }
  // Reading one key per frame, a program would fall seconds behind a held key.
  function repeats() { return editing() || !!computer().repeats?.() }
  // A clicked button keeps the focus and would swallow Space and Return.
  function typeNext(e: MouseEvent) {
    if (!e.detail || document.activeElement === input) return
    const target = basic.active && matchMedia('(pointer:fine)').matches ? input : video
    for (const el of [target, canvas]) {
      if (el.getClientRects().length) return el.focus({ preventScroll: true })
    }
  }
  function type(byte: number) {
    if (!state.power) return notice('Turn on the power first.')
    const latched = computer().latched
    if (basic.active) basic.key(byte)
    else if (!machine.input(byte)) return notice('The keyboard buffer is full.')
    mechanics.effect('key', byte)
    lastKey = byte
    hold('key-' + byte)
    const waiting = computer().latched
    if (waiting) notice(waiting + ' · next key')
    else if (latched && byte === 18) notice(latched + ' off')
    if (basic.active) sync()
  }
  // CTRL chords that move the display window never reach the keyboard queue.
  function pan(code: number) {
    if (!state.power || !computer().pan?.(code)) return false
    mechanics.effect('key', code)
    viewer?.invalidate()
    return true
  }
  function physical(name: string) {
    if (name.startsWith('key-')) {
      let code = Number(name.slice(4))
      if (ctrl && pan(code)) {
        ctrl = shift = false
        return hold(name)
      }
      if (ctrl) code = computer().controlled?.(code) ?? (code & 31)
      else if (shift && machine.shifted) code = machine.shifted(code)
      else if (shift && code >= 48 && code <= 57) code = ')!@#$%^&*('.charCodeAt(code - 48)
      ctrl = shift = false
      type(code)
      return hold(name)
    }
    hold(name)
    if (name === 'shift' || name === 'ctrl' || name === 'control' || name === 'alpha') mechanics.effect('key')
    else if (name === 'reset') mechanics.effect('button')
    else if (name === 'stop') mechanics.effect('stop')
    else if (/^(media|play|eject|record|forward|rewind)-/.test(name)) mechanics.unlock()
    if (name === 'shift' || name === 'ctrl' || name === 'control') {
      if (name === 'shift') shift = !shift
      else ctrl = !ctrl
      return notice((name === 'shift' ? 'Shift' : 'Control') + ((name === 'shift' ? shift : ctrl) ? ' · next key' : ' off'))
    }
    if (name === 'alpha') {
      alpha = !alpha
      return notice('Alpha lock ' + (alpha ? 'on' : 'off') + ' · this exhibit types capitals')
    }
    if (name === 'repeat') {
      if (lastKey === undefined) return notice('Type a character first.')
      type(lastKey)
      return hold(name)
    }
    if (name === 'try' || name === 'history') return showPage(name === 'try' ? 'console' : 'history')
    if (name === 'enlarge') return cmd('enlarge').click()
    if (name === 'screen') return look('crt')
    if (name === 'open') return look(state.open ? 'cabinet' : def.case === 'pack' ? 'packed' : 'inside')
    if (name === 'fire' || name === 'fire2' || name.startsWith('joy-')) return controller.pulse(name.replace('joy-',''))
    if (name === 'paddle2') return controller.paddle(((state.paddle2 ?? 128) + 32) % 256, true)
    if (name === 'paddle') return controller.paddle((state.paddle + 32) % 256)
    if (name === 'power') {
      pause()
      state.power = !state.power
      if (state.power) { if (basic.active) basic.terminal.reset(); else s.restart() }
      else s.status = 'Off'
      return
    }
    if (name === 'reset') {
      if (state.power) computer().resetSound?.()
      return basic.active ? basic.terminal.reset() : s.restart()
    }
    if (name === 'stop') return pause()
    const match = /^(media|play|eject|rewind|record|forward)-(0|1)$/.exec(name)
    if (!match || !drives[+match[2]]) return
    unit = +match[2]
    const d = drives[unit]
    pause()
    if (match[1] === 'media' || !d.mounted) return cmd('drive').click()
    if (match[1] === 'rewind') { d.seek(0); d.transfers++; mediaGesture(d, 'rewind'); return notice('Rewound to the first program.') }
    if (match[1] === 'eject') {
      if (!d.volume.dirty || confirm('Eject and discard the unsaved changes?')) d.eject()
      return
    }
    if (match[1] === 'record') {
      const p = basic.active ? basic.draft() : library.draft()
      d.volume.write({ language: p.language, title: p.name, source: p.source, author: p.author ?? '', instructions: p.instructions })
      return notice('Recorded ' + p.name + '. Rewind to play from the beginning.')
    }
    const catalog = d.volume.catalog()
    if (match[1] === 'forward') {
      const next = catalog.files.find(f => f.start > d.position)
      if (!next) return notice('Last program. Choose Rewind to return to the start.')
      d.seek(next.start)
      d.transfers++
      mediaGesture(d, 'seek')
      return notice('Next program · ' + next.title)
    }
    const file = catalog.files.find(f => f.start >= (def.cassette ? d.position : 0))
    if (!file) return notice(catalog.error || (catalog.files.length ? 'End of cassette. Choose Rewind.' : 'No programs on this medium.'))
    const program = (file.language ? basic.programs : machine.programs)
      .find(p => p.source === file.source && p.name === file.title) ??
      { ...file, name: file.title, id: '', description: 'From ' + d.volume.name }
    if (library.replace(program, true)) {
      d.seek(Math.min(d.capacity - 1, file.start + file.blocks))
      d.transfers++
      notice('Loaded ' + file.title + '. Press Run to start.')
    }
  }
  // Dragging right or up turns a paddle dial toward its upper stop.
  function turnDial(name: string) {
    if (name !== 'paddle' && name !== 'paddle2') return
    const second = name === 'paddle2'
    let value = second ? state.paddle2 ?? 128 : state.paddle
    return (dx: number, dy: number) => {
      value = Math.min(255, Math.max(0, value + (dx - dy) * 1.5))
      controller.paddle(value, second)
    }
  }
  function hover(name: string, x: number, y: number) {
    const tip = el('tip')
    tip.hidden = !name
    if (!name) return
    const labels: Record<string,string> = { 'media-0': drives[0].format.label, 'media-1': 'Drive B',
      'play-0': 'Load program', 'play-1': 'Load program', 'rewind-0': 'Rewind', 'eject-0': 'Eject', 'eject-1': 'Eject',
      'forward-0': 'Next program', 'record-0': 'Record editor to cassette', stop: 'Stop',
      open: caseButton.title, screen: 'Inspect display', alpha: 'Alpha lock' }
    tip.textContent = name.startsWith('key-') ? machine.keyNames?.[Number(name.slice(4))] ?? keyName(Number(name.slice(4))) : labels[name] ?? name.replaceAll('-', ' ')
    tip.style.left = Math.min(x + 12, innerWidth - tip.offsetWidth - 12) + 'px'
    tip.style.top = Math.max(8, y - 40) + 'px'
  }
  function visitTab(tab: 'history' | 'console' | 'peripherals' | 'editor') {
    showPage(tab)
    addressTab(entry.id, tab)
  }
  for (const key of ['history','console','peripherals'] as const) on(key, () => visitTab(key))
  on('workbench', () => visitTab('editor'))
  on('guide', () => guide.showModal())
  on('closeGuide', () => guide.close())
  on('audio', () => { app.toggleSound(); audio() })
  on('fullscreen', () => {
    const request = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
    request.catch(() => notice('Full screen is unavailable.'))
  })
  on('cabinet', () => look('cabinet'))
  on('screen', () => look('crt'))
  on('keys', () => look('keyboard'))
  for (const key of ['cabinet','screen','keys','in','out','home']) cmd(key).addEventListener('click', typeNext)
  get('.micro-controls').addEventListener('click', e => { if ((e.target as HTMLElement).closest('button')) typeNext(e) })
  on('in', () => viewer?.zoom(.82))
  on('out', () => viewer?.zoom(1 / .82))
  on('home', () => look(view))
  on('power', () => physical('power'))
  on('case', () => physical('open'))
  on('media', () => cmd('drive').click())
  on('encode', () => cmd('drive').click())
  function run() {
    mechanics.effect('button')
    if (basic.active) {
      if (basic.terminal.busy) basic.terminal.stop()
      else basic.command('RUN')
      return
    }
    if (s.status === 'Halted') s.restart()
    if (state.open) look('cabinet')
    s.action(machine.running ? 'stop' : 'run')
    if (machine.running && page === 'console') video.focus({ preventScroll: true })
  }
  on('go', run)
  on('toggleRun', run)
  on('step', () => { mechanics.click(); s.action('step') })
  on('restart', () => { mechanics.silence('tube'); mechanics.effect('button'); s.restart() })
  const rate = el<HTMLSelectElement>('rate')
  rate.onchange = () => { s.rate = Number(rate.value) }
  on('enlarge', () => { expanded.append(station); expanded.showModal(); video.focus() })
  on('shrink', () => expanded.close())
  expanded.onclose = () => { panel.querySelector('.micro-bar')!.after(station); controller.reset() }
  for (const modal of [guide, expanded]) modal.onclick = e => { if (e.target === modal) modal.close() }
  const typed = typedInput(input, () => {
    if (basic.active) {
      if (state.power) {
        const code = input.value.slice(-1).toUpperCase().charCodeAt(0) || 8
        mechanics.effect('key', code)
        hold('key-' + code)
        basic.input(input.value)
      }
      return sync()
    }
    for (const c of input.value.toUpperCase()) if (c.charCodeAt(0) <= 127) type(c.charCodeAt(0))
    input.value = ''
  }, {
    erase: () => { if (!basic.active || basic.terminal.running) type(8) },
    // A BASIC command line is edited in place, so show a word as it is composed.
    preview: value => { if (basic.active && state.power && !basic.terminal.running) { basic.input(value); sync() } },
  })
  input.onkeydown = e => {
    if (e.ctrlKey && e.key.startsWith('Arrow')) return // a window chord, handled by the dialog
    if (basic.active && e.key === 'ArrowUp' && !basic.terminal.busy) { e.preventDefault(); type(30) }
    else if (basic.active && basic.terminal.running && e.key.startsWith('Arrow')) controller.down(e)
    else if (!basic.active || basic.terminal.running) {
      if (e.keyCode === 229 || input.value && !basic.active) return // a word still being composed
      // This field empties as it sends, so its cursor has nowhere to go.
      const code = ({ Backspace: 8, ArrowLeft: 28, ArrowRight: 29, ArrowUp: 30, ArrowDown: 31 } as Record<string, number>)[e.key]
      if (e.repeat && !repeats()) e.preventDefault()
      else if (code) { e.preventDefault(); type(code) }
    }
  }
  el('keys').onsubmit = e => { e.preventDefault(); typed.flush(); type(13); input.focus({ preventScroll: true }) }
  root.onkeydown = e => {
    if (basic.active && basic.terminal.busy && e.ctrlKey && e.key.toLowerCase() === 'c' &&
        !(e.target as HTMLElement).closest('textarea')) {
      e.preventDefault()
      basic.terminal.stop()
      sync()
      return
    }
    const target = e.target as HTMLElement
    if (e.ctrlKey && !e.metaKey && !e.altKey && !guide.open && !target.closest('textarea, select') &&
        !(target === input && input.value) && (['console', 'history'].includes(page) || expanded.open || view === 'keyboard' || view === 'crt')) {
      const code = ({ ArrowLeft: 28, ArrowRight: 29, ArrowUp: 30, ArrowDown: 31, ']': 93 } as Record<string,number>)[e.key]
      if (code && pan(code)) {
        e.preventDefault()
        sync()
        return
      }
    }
    if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented || guide.open) return
    if (e.key === 'Escape') {
      if (!expanded.open) escape(e)
      return
    }
    if (target.closest('input, textarea, select, summary, a')) return
    if (target.closest('button') && ['Enter',' '].includes(e.key)) return
    if (page === 'console' || expanded.open || view === 'keyboard' || (s.cpu.running && page !== 'history')) controller.down(e)
  }
  /** The machine gets the key first, then a field gives up the focus. An idle
   * exhibit lets the gallery handle it. Nested displays close as usual. */
  function escape(e: KeyboardEvent) {
    const target = e.target as HTMLElement
    const field = target.closest('textarea, input, select')
    const running = page !== 'history' && (machine.running || basic.terminal.busy)
    const typing = target === input || target === video
    if (!typing && !field && !running) return
    e.preventDefault()
    if (def.escape && (typing || !field)) type(27)
    else if (!running || field) root.focus({ preventScroll: true })
  }
  root.oncancel = e => { e.preventDefault(); back() }
  let revision: number | undefined, power: boolean | undefined, program: typeof s.program | undefined
  s.onLoad = () => {
    basic.select(false)
    debug.reset()
    revision = lastKey = undefined
    shift = ctrl = false
    state.power = true
    controller.reset()
  }
  function frame(time: number) {
    raf = 0
    if (!root.open) return
    try {
      if (basic.active) basic.terminal.advance((time - last) / 1000)
      else s.advance((time - last) / 1000)
    } catch (e) { pause(); notice((e as Error).message) }
    last = time
    sync()
  }
  const transcript = get('.micro-transcript pre')
  const position = get('[data-drive-status]')
  const status = el('status')
  function sync() {
    if (!root.open) return
    for (const update of sample) update()
    basic.update(state.power)
    const running = state.power && (basic.active ? basic.terminal.running : machine.running)
    const busy = basic.active ? basic.terminal.busy : running
    const label = basic.active ? busy ? 'Break' : 'Run BASIC' : running ? 'Pause' : s.status === 'Ready' ? 'Run program' : s.status === 'Halted' ? 'Run again' : 'Resume'
    if (cmd('go').textContent !== label) {
      for (const key of ['go','toggleRun']) cmd(key).replaceChildren(icon(busy ? 'pause' : 'play'), label)
    }
    cmd('go').disabled = cmd('toggleRun').disabled = !state.power
    cmd('step').disabled = running || !state.power
    mark('power', state.power)
    const statusText = !state.power ? 'Off' : basic.active ?
      (basic.terminal.waiting ? 'Input' : running ? 'Running' : basic.terminal.engine.state === 'stopped' ? 'Break' : 'Ready') :
      s.status === 'Halted' ? 'Finished' : s.status
    execution.update(page, running, statusText)
    if (page === 'peripherals') devices.refresh(!!viewer)
    if (page === 'debug' || page === 'debugger') {
      status.textContent = s.status + ' · ' + s.address(machine.pc)
      status.classList.toggle('running', running)
      debug.render()
    }
    const selected = basic.active ? basic.terminal.current : s.program
    if (program !== selected) {
      program = selected
      programArt(el('glyph'), entry.name.split(' ').at(-1)!, program)
      el('title').textContent = program.name
      el('instructions').textContent = program.brief ?? program.instructions
      choices.replaceChildren(...Array.from(program.keys ?? '', key => {
        const b = document.createElement('button')
        b.className = 'outline'
        // Program instructions call code 8 Backspace. The hover tip keeps the cap's name.
        b.textContent = key === '\b' ? 'Backspace' : keyName(key.charCodeAt(0))
        b.onclick = () => type(key.charCodeAt(0))
        return b
      }))
    }
    choices.hidden = !running || !selected.keys
    if (state.running !== running) { state.running = running; viewer?.invalidate() }
    const screen = computer()
    if (!running || revision === undefined || revision !== screen.revision || power !== state.power) {
      revision = screen.revision
      if (power !== undefined && power !== state.power) {
        // Loading a program also switches the computer on.
        if (!state.power) mechanics.silence()
        mechanics.effect(state.power ? 'power-on' : 'power-off')
        if (state.power) screen.resetSound?.()
      }
      power = state.power
      // The last picture collapses on the glass after the power goes off.
      if (power) screen.draw(g)
      if (crt.on !== power) {
        const sound = power ? 'crt-on' : 'crt-off'
        crt.power(power, true, () => mechanics.effect(sound))
      } else crt.paint()
      const content = power ? screen.text() : 'Power off'
      if (transcript.textContent !== content) {
        transcript.textContent = content
        video.setAttribute('aria-label', content || 'Computer display')
      }
      viewer?.refresh()
    }
    if (!cmd('media').hidden) {
      const d = drives[unit]
      position.textContent = d.mounted ? d.format.unit + ' ' + d.position : 'Empty'
    }
    if (drives.length > 1) {
      const title = unit === 0 ? 'Drive A' : 'Drive B'
      if (cmd('drive').textContent !== title) cmd('drive').replaceChildren(icon('drive'), title)
    }
    cmd('drive').classList.toggle('has-medium', drives[unit].mounted)
    if (running && !raf) {
      if (!last) last = performance.now()
      raf = requestAnimationFrame(frame)
    } else if (!running) last = 0
  }
  document.getElementById('drive-dialog')!.addEventListener('close', sync)
  let visited = false
  function open(tool?: MachineTool, link?: string) {
    if (!root.open) {
      root.showModal()
      // Otherwise the title link takes the focus, and Enter leaves the exhibit.
      root.focus({ preventScroll: true })
    }
    mechanics.select(entry.id)
    audio()
    // A first visit finds the set cold, so the tube warms up in view.
    if (!visited) crt.power(false, false)
    visited = true
    if (!viewer && !canvas.hidden) {
      try {
        machine.draw(g)
        viewer = microView(canvas, def.makeModel(video), state, drives, key => attempt(() => physical(key)), hover, turnDial)
      } catch (e) {
        console.warn('3D viewer unavailable', e)
        canvas.hidden = bar.hidden = get('.wb-zoom').hidden = caseButton.hidden = true
        const poster = el<HTMLImageElement>('poster')
        setPoster(poster, entry)
        poster.hidden = false
        el('hint').textContent = 'WebGL unavailable · Use the Try it controls'
      }
    }
    showPage(link === 'history' ? 'history' : tool === 'tapes' ? 'peripherals' : 'console')
    if (tool === 'programs') library.open()
    if (link === 'basic') basic.select(true)
    else if (link && link !== 'history') attempt(() => library.visit(link))
  }
  function close() {
    if (!root.open) return
    pause()
    mechanics.silence()
    basic.update(false)
    crt.settle()
    controller.reset()
    cancelAnimationFrame(raf)
    raf = last = 0
    library.closeList()
    app.programsUI.close()
    guide.close()
    expanded.close()
    root.close()
  }
  return { open, close, unsaved: () => library.unsaved() || basic.unsaved() || drives.some(d => d.volume.dirty) }
}
