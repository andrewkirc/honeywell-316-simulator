import './style.css'
import { Mechanics } from './mechanics'
import { setupTape } from './tape-controls'
import { setupTranscript } from './printout'
import kitchenPoster from './kitchen.png'
import harvestPoster from './kitchen-harvest.png'
import { covers, type CoverId } from './cookbook'
import standardPoster from './standard.png'
import {
  createElement,
  type IconNode,
  AudioLines,
  BookOpen,
  Box,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CodeXml,
  CookingPot,
  Cpu,
  Dices,
  Download,
  Focus,
  Github,
  ListOrdered,
  Maximize,
  MemoryStick,
  Minimize,
  Minus,
  PanelTop,
  Pause,
  Cable,
  Printer,
  ScrollText,
  Play,
  Plus,
  Power,
  RotateCcw,
  Scan,
  SlidersHorizontal,
  Film,
  Square,
  Mouse,
  SquareTerminal,
  StepForward,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide'
import { Machine, library, modes, registers, type Job } from './machine'
import { disassemble, oct } from './cpu'
import { menus } from './programs'
import { createViewer, type View } from './scene'

const icons: Record<string, IconNode> = {
  book: BookOpen,
  github: Github,
  printer: Printer,
  cable: Cable,
  paper: ScrollText,
  tape: Film,
  stop: Square,
  audio: Volume2,
  mute: VolumeX,
  maximize: Maximize,
  minimize: Minimize,
  cpu: Cpu,
  kitchen: CookingPot,
  box: Box,
  panel: PanelTop,
  minus: Minus,
  plus: Plus,
  focus: Focus,
  mouse: Mouse,
  console: SlidersHorizontal,
  memory: MemoryStick,
  code: CodeXml,
  down: ChevronDown,
  play: Play,
  step: StepForward,
  reset: RotateCcw,
  scan: Scan,
  left: ChevronLeft,
  right: ChevronRight,
  load: Upload,
  save: Download,
  power: Power,
  x: X,
  chase: AudioLines,
  game: Dices,
  fibonacci: ListOrdered,
  tty: SquareTerminal,
  echo: SquareTerminal,
  custom: CodeXml,
  pause: Pause,
  check: Check,
}
const icon = (name: string) => createElement(icons[name], { 'aria-hidden': 'true' })
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const all = (query: string) => Array.from(document.querySelectorAll<HTMLElement>(query))
const button = (id: string) => $<HTMLButtonElement>(id)
const field = (id: string) => $<HTMLInputElement>(id)
const pressed = (el: HTMLElement, active: boolean) => el.setAttribute('aria-pressed', String(active))
const listen = (id: string, fn: () => void) => button(id).addEventListener('click', fn)
const keyName = (id: string, label: string) => {
  const el = $(id)
  el.title = label
  el.setAttribute('aria-label', label)
}
const setText = (id: string, label: string) => {
  if ($(id).textContent !== label) $(id).textContent = label
}
all('[data-i]').forEach((el) => el.replaceWith(icon(el.dataset.i!)))
let toastTimer = 0
function notify(message: string) {
  if (!message) return
  $('toast').hidden = false
  setText('toast', message)
  clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => ($('toast').hidden = true), 2400)
}
const m = new Machine()
const cpu = m.cpu
m.timedTeletype = true
let tab = 'console',
  decimal = false,
  sound = true,
  camera: View = 'overview',
  lastStandard: Job = 'chase'
let viewer: ReturnType<typeof createViewer> | undefined
const mechanics = new Mechanics()
let threaded = false
// Only sound-producing actions open audio, on click, 3D pointerup or a keypress.
// Opening the guide or moving the camera shouldn't interrupt other media.
document.addEventListener('visibilitychange', () => mechanics.visibility(!document.hidden))
window.addEventListener('pagehide', () => mechanics.visibility(false))
window.addEventListener('pageshow', () => mechanics.visibility(true))
let currentRun = '',
  lastResult = '',
  lastSource = '',
  lastPage = 0,
  cursor = 0,
  lastProgram = ''
const rates = [1, 2, 6, 12, 24, 48, 96, 480]
const speed = () => rates[Number(field('speed').value)]
const example = `        ORG 100
START:  LDA FIRST
        ADD SECOND
        HLT
        JMP START
FIRST:  DEC 30
SECOND: DEC 12
        END START`
const source = $<HTMLTextAreaElement>('source')
const isKitchen = () => m.program === 'kitchen'
const preference = 'h316.bookCover'
let coverId: CoverId = 'supper'
try {
  if (localStorage.getItem(preference) === 'harvest') coverId = 'harvest'
} catch {
  /* Storage is optional for local files. */
}
function updateCoverControls() {
  const design = covers[coverId]
  $<HTMLImageElement>('cover-thumb').src = design.artwork
  $('covers').title = 'Choose book cover · ' + design.title
  all('[data-cover]').forEach((option) => pressed(option, option.dataset.cover === coverId))
  if (!$('fallback').hidden) {
    $<HTMLImageElement>('poster').src = !isKitchen()
      ? standardPoster
      : coverId === 'supper'
        ? kitchenPoster
        : harvestPoster
  }
}
async function chooseCover(id: CoverId, focusBook: boolean) {
  coverId = id
  try {
    await viewer?.setCover(id)
  } catch {
    notify('Could not load the cookbook cover.')
    return
  }
  if (id !== coverId) return
  updateCoverControls()
  if (focusBook) {
    try {
      localStorage.setItem(preference, id)
    } catch {
      /* Keep the session choice. */
    }
    if (viewer && isKitchen()) look('book')
  }
}
const coverDialog = $<HTMLDialogElement>('cover-dialog')
listen('covers', () => coverDialog.showModal())
all('[data-cover]').forEach((option) => {
  const id = option.dataset.cover as CoverId
  option.querySelector('img')!.src = covers[id].artwork
  option.onclick = () => {
    coverDialog.close()
    void chooseCover(id, true)
  }
})
updateCoverControls()
const title = (id: Job) => (id === 'custom' ? 'Custom program' : library[id].title)
const regNames = ['A', 'B', 'P', 'X']
const values = () => [cpu.a, cpu.b, cpu.pc, cpu.x]
const valueText = (n: number) => (decimal ? String(n) : oct(n))
const memoryValue = (addr: number) => oct(cpu.memory[addr])
function clickSound() {
  mechanics.click()
}
listen('audio', () => {
  sound = !sound
  mechanics.enable(sound)
  refreshPrinter()
  $('audio').replaceChildren(icon(sound ? 'audio' : 'mute'))
  keyName('audio', sound ? 'Turn sound off' : 'Turn sound on')
  if (sound) clickSound()
})
listen('fullscreen', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    notify('Full screen is unavailable in this window')
  }
})
if (!document.fullscreenEnabled) $('fullscreen').hidden = true
document.addEventListener('fullscreenchange', () => {
  const active = Boolean(document.fullscreenElement)
  $('fullscreen').replaceChildren(icon(active ? 'minimize' : 'maximize'))
  keyName('fullscreen', active ? 'Exit full screen' : 'Full screen')
})

function showTab(name: string) {
  tab = name
  closeList()
  all('.page').forEach((el) => (el.hidden = el.id !== name))
  all('[data-tab]').forEach((el) => pressed(el, el.dataset.tab === name))
  $('content').scrollTop = 0
  if (name === 'memory') selectAddress(cpu.pc)
  if (name === 'tape') {
    threaded = true
    look('tape')
  }
  if (name === 'editor' && lastSource !== m.source) {
    source.value = lastSource = m.source
    setText('report', '')
  }
  render()
}
all('[data-tab]').forEach((el) => (el.onclick = () => showTab(el.dataset.tab!)))

function changeView(view: View) {
  camera = view
  const close = view === 'printer' || view === 'cable' || view === 'tape'
  for (const id of ['overview', 'panel', 'book', 'printer'])
    pressed($(id), id === view || (id === 'printer' && close))
  pressed($('tape-view'), view === 'tape')
  $('tty-tools').hidden = !close
  document.querySelector('.stage')!.classList.toggle('tty', close)
  pressed($('line-view'), view === 'cable')
  $('line-view').querySelector('span')!.textContent = view === 'cable' ? 'Keys' : 'Cable'
  keyName('line-view', view === 'cable' ? 'Return to the teletype' : 'Inspect rear cable')
  $('line-info').hidden = view !== 'cable'
  updatePrinterStatus()
  $('mechanics').hidden = view !== 'panel'
  $('expand-panel').replaceChildren(
    icon(view === 'panel' ? 'box' : 'scan'),
    view === 'panel' ? 'Overview' : 'Inspect',
  )
  keyName('expand-panel', view === 'panel' ? 'Return to overview' : 'Inspect front panel')
  hideTip()
}
function look(view: View) {
  if (viewer) viewer.lookAt(view)
  else changeView(view)
}
for (const name of ['overview', 'panel', 'book', 'printer'] as View[]) listen(name, () => look(name))
listen('expand-panel', () => {
  look(camera === 'panel' ? 'overview' : 'panel')
  if (matchMedia('(max-width:800px)').matches) window.scrollTo({ top: 0, behavior: 'smooth' })
})
listen('in', () => viewer?.zoom(0.82))
listen('out', () => viewer?.zoom(1 / 0.82))
listen('home', () => viewer?.reset())
const actionNames: Record<string, string> = {
  power: 'Power',
  printer: 'Inspect ASR-33',
  cable: 'Inspect rear cable',
  line: 'Line / Off / Local',
  paper: 'Read paper',
  tape: 'Inspect paper tape',
  'tape-start': 'Start reader',
  'tape-stop': 'Stop reader',
  'tape-free': 'Free tape · rewind',
  'tape-on': 'Punch on · record printout',
  'tape-off': 'Punch off · keep tape',
  start: 'Start / pause',
  panel: 'Inspect panel',
  cookbook: 'Menu card',
  cover: 'Choose book cover',
  mode: 'Change mode',
  master: 'Master clear · keep core',
  clear: 'Clear displayed register',
  fetch: 'Fetch from core',
  store: 'Store to core',
  increment: 'Select P or P + 1',
}
for (let i = 0; i < 16; i++) {
  actionNames['bit' + i] = 'Bit ' + (i + 1) + ' · ' + (1 << (15 - i))
  const b = document.createElement('button')
  b.dataset.action = 'bit' + i
  b.title = actionNames['bit' + i]
  b.setAttribute('aria-label', 'Toggle bit ' + (i + 1))
  b.innerHTML = '<span class="bulb"></span>' + (i + 1) + '<span class="key"></span>'
  $('lamps').append(b)
}
for (let i = 0; i < 4; i++) {
  const name = 'sense' + i
  actionNames[name] = 'Sense switch ' + (i + 1)
  const b = document.createElement('button')
  b.dataset.action = name
  b.textContent = String(i + 1)
  b.title = actionNames[name]
  b.setAttribute('aria-label', actionNames[name])
  $('switches').append(b)
  const r = document.createElement('button')
  const reg = [0, 1, 3, 4][i]
  r.title = ['Accumulator', 'B register', 'Program counter', 'Index register · core address 0000'][i]
  r.innerHTML = '<span>' + regNames[i] + '</span><output id="r' + i + '"></output>'
  r.onclick = () => (i === 3 ? (showTab('memory'), selectAddress(0)) : physical('reg' + reg))
  $('registers').append(r)
}
registers.forEach((name, i) => {
  actionNames['reg' + i] = 'Display ' + name
  const b = document.createElement('button')
  b.dataset.action = 'reg' + i
  b.textContent = name
  b.className = 'outline'
  $('rselect').append(b)
})
const lamps = all('#lamps button'),
  senses = all('#switches button'),
  sels = all('#rselect button')
function hideTip() {
  $('tip').hidden = true
}
function tip(action: string, x: number, y: number) {
  if (!action) {
    hideTip()
    return
  }
  const t = $('tip')
  const char = action.slice(7)
  const special: Record<string, string> = {
    '\r': 'Return',
    '\n': 'Line feed',
    ' ': 'Space',
    '\x7f': 'Rub out',
    '\x1b': 'Escape',
  }
  t.textContent = action.startsWith('ttykey:')
    ? special[char] || char
    : action === 'mode'
      ? modes[m.mode] + ' · change mode'
      : actionNames[action]
  t.hidden = false
  t.style.left = Math.min(x + 13, innerWidth - t.offsetWidth - 8) + 'px'
  t.style.top = Math.max(8, y - 41) + 'px'
}
let release = 0
function animatePress(name: string) {
  m.pressed = name
  clearTimeout(release)
  release = window.setTimeout(() => {
    m.pressed = ''
    sync3d()
  }, 155)
}
function physical(name: string) {
  if (name === 'paper') return transcript.open()
  if (name === 'tape') return showTab('tape')
  if (name.startsWith('tape-')) {
    if (tab !== 'tape') showTab('tape')
    return tapeUI.physical(name)
  }
  if (name === 'printer' || name === 'cable') return look(name)
  if (name === 'line') return setMode(m.ttyMode === 'line' ? 'off' : m.ttyMode === 'off' ? 'local' : 'line')
  if (name.startsWith('ttykey:')) return typeKey(name.slice(7))
  if (name === 'cover') {
    if (camera === 'book') coverDialog.showModal()
    else look('book')
    return
  }
  if (name === 'cookbook') {
    if (camera !== 'book') look('book')
    else if (m.menu) recipe()
    else notify('Select an entrée and run the menu index')
    return
  }
  clickSound()
  animatePress(name)
  if (name === 'start' && m.won && m.power) m.reset()
  else notify(m.action(name))
  if ((name === 'mode' || name === 'fetch' || name === 'store' || name === 'increment') && camera !== 'panel')
    look('panel')
  render()
}
all('[data-action]').forEach((el) => (el.onclick = () => physical(el.dataset.action!)))
listen('power', () => physical('power'))
listen('lampSelect', () => physical('reg' + ((m.register + 1) % 5)))
for (const id of ['oct', 'dec'])
  listen(id, () => {
    decimal = id === 'dec'
    render()
  })
function closeList() {
  $('list').hidden = true
  $('pick').setAttribute('aria-expanded', 'false')
}
function libraryList() {
  const list = $('list')
  list.replaceChildren()
  const jobs = Object.keys(library) as Job[]
  if (m.custom) jobs.push('custom')
  for (const key of jobs) {
    const b = document.createElement('button')
    const glyph = document.createElement('span')
    glyph.className = 'glyph'
    glyph.append(icon(key))
    b.append(glyph, title(key))
    pressed(b, m.program === key)
    if (m.program === key) b.append(icon('check'))
    b.onclick = () => {
      if (m.program !== key) loadProgram(key)
      closeList()
      button('pick').focus()
    }
    list.append(b)
  }
}
listen('pick', () => {
  if (!$('list').hidden) {
    closeList()
    return
  }
  libraryList()
  $('list').hidden = false
  button('pick').setAttribute('aria-expanded', 'true')
  $('list').scrollIntoView({ block: 'nearest' })
})
document.addEventListener('click', (e) => {
  if (!(e.target as Element).closest('.picker')) closeList()
})
document.addEventListener('focusin', (e) => {
  if (!(e.target as Element).closest('.picker')) closeList()
})
function programUI() {
  const job = m.program
  lastResult = ''
  $('title').textContent = title(job)
  $('glyph').replaceChildren(icon(job))
  $('desc').textContent =
    job === 'custom'
      ? 'Run your assembled program. Inspect the instructions in Memory or return to the editor to make changes.'
      : library[job].description
  $('book').hidden = !isKitchen()
  $('covers').hidden = !isKitchen()
  updateCoverControls()
  pressed($('kitchen'), isKitchen())
  pressed($('standard'), !isKitchen())
  const extra = $('extra')
  extra.replaceChildren()
  if (job === 'game') {
    extra.innerHTML =
      '<div class="row"><label for="guess">Your guess</label><input type="number" inputmode="numeric" id="guess" min="1" max="63"></div>'
    field('guess').value = String(m.input)
    field('guess').oninput = () => {
      const n = Number(field('guess').value)
      if (Number.isInteger(n) && n >= 0 && n < 65536) {
        m.inputWord(n)
        render()
      }
    }
    field('guess').onkeydown = (e) => {
      if (e.key === 'Enter') run()
    }
  }
  if (isKitchen()) {
    extra.innerHTML =
      '<select id="meal" aria-label="Entrée">' +
      menus
        .map(
          (meal) =>
            '<option value="' +
            meal.id +
            '">' +
            String(meal.id).padStart(2, '0') +
            ' · ' +
            meal.main +
            '</option>',
        )
        .join('') +
      '</select>'
    $('meal').onchange = () => {
      m.inputWord(Number($<HTMLSelectElement>('meal').value))
      render()
    }
  }
  if (job !== 'chase') {
    const result = document.createElement('div')
    result.id = 'result'
    extra.append(result)
  }
}
function loadProgram(id: Job, custom?: string, boot = false) {
  const kitchenChange = (id === 'kitchen') !== isKitchen()
  m.load(id, custom)
  // Keep completed pages. Finish any old job before acquiring the line.
  if (m.paper.pending && m.ttyMode !== 'off') m.paper.advance(m.paper.pending)
  if (!isKitchen()) lastStandard = id
  if (!boot) {
    if ((id === 'tty' || id === 'echo') && viewer) look('printer')
    else if (kitchenChange || camera === 'tape') look('overview')
  }
  if (id !== lastProgram) lastSource = ''
  lastProgram = id
  programUI()
  if (!boot) showTab('console')
}
listen('kitchen', () => {
  if (!isKitchen()) loadProgram('kitchen')
  else showTab('console')
})
listen('standard', () => {
  if (isKitchen()) loadProgram(lastStandard)
  else showTab('console')
})

function recipe() {
  const meal = m.menu
  if (!meal) return
  const groups = meal.code.toString(2).padStart(16, '0').match(/.{4}/g)!
  $('recipe').innerHTML =
    '<h2>Recipe ' +
    String(meal.id).padStart(2, '0') +
    ' · serves four</h2><h4>' +
    meal.main +
    '</h4>' +
    '<div class="output-key">Register A · Read the 16 lamps from left to right</div>' +
    ['Starter', 'Entrée', 'Side', 'Dessert']
      .map(
        (label, i) =>
          '<div class="row"><span class="course"><span class="course-bits" aria-label="Binary ' +
          groups[i] +
          '">' +
          [...groups[i]]
            .map((bit) => '<span class="course-bit" data-bit="' + bit + '">' + bit + '</span>')
            .join('') +
          '</span>' +
          label +
          '</span><b>' +
          [meal.starter, meal.main, meal.side, meal.dessert][i] +
          '</b></div>',
      )
      .join('') +
    '<p>' +
    meal.recipe +
    '</p><p class="output-note">Each group of four lamps gives a cookbook number. The simulator looks up the dish names and recipe for you.</p>'
  $<HTMLDialogElement>('recipe-dialog').showModal()
}
listen('guide', () => $<HTMLDialogElement>('guide-dialog').showModal())
all('dialog').forEach((el) => {
  const d = el as HTMLDialogElement
  d.querySelector<HTMLButtonElement>('.close')!.onclick = () => d.close()
  d.onclick = (e) => {
    if (e.target === d) d.close()
  }
})
const transcript = setupTranscript(m, refreshPrinter)
const modeSelect = $<HTMLSelectElement>('tty-mode')
let fast = false,
  printerFrame = 0,
  printTime = 0

const tapeUI = setupTape(m, {
  load: loadProgram,
  render,
  showConsole: () => showTab('console'),
  run,
  draft: () => (lastSource === m.source ? source.value : m.source),
  click: clickSound,
  fast: () => fast,
  mode: setMode,
  notice: notify,
})
listen('tape-status', () => showTab('tape'))
listen('tape-focus', () => look('tape'))
listen('tape-view', () => showTab('tape'))
listen('tape-speed', () => button('fast').click())

function typeKey(key: string) {
  if (m.ttyMode === 'off') return notify('Set the teletype to Line or Local')
  $('model').focus({ preventScroll: true })
  viewer?.press(key)
  m.ttyKey(key)
  clickSound()
  render()
}
function setMode(mode: Machine['ttyMode']) {
  const previous = m.ttyMode
  m.ttyMode = mode
  modeSelect.value = mode
  viewer?.selector(mode)
  mechanics.unlock()
  if (mode === 'off') void mechanics.play('off')
  else if (previous === 'off') void mechanics.play('on')
  else clickSound()
  refreshPrinter()
  notify(
    mode === 'line'
      ? 'Line · connected to device 04'
      : mode === 'local'
        ? 'Local · keyboard to paper'
        : 'Teletype off',
  )
}
modeSelect.onchange = () => setMode(modeSelect.value as Machine['ttyMode'])
listen('line-view', () => look(camera === 'cable' ? 'printer' : 'cable'))
listen('fast', () => {
  fast = !fast
  printTime = performance.now()
  tapeUI.update()
  pressed($('fast'), fast)
  setText('fast', fast ? '8×' : '1×')
  notify(fast ? 'Fast · 80 characters per second' : 'Normal · 10 characters per second')
})
listen('read-paper', transcript.open)
listen('print-status', () => {
  if (!viewer || camera === 'printer' || camera === 'tape' || camera === 'cable') transcript.open()
  else look('printer')
})
function updatePrinterStatus() {
  const pending = m.paper.pending
  const standby = m.ttyMode !== 'line'
  const printing = Boolean(pending && m.ttyMode !== 'off')
  const status = $('print-status')
  status.hidden =
    !!viewer &&
    !standby &&
    !pending &&
    !m.paper.lines[0] &&
    m.paper.lines.length === 1 &&
    camera !== 'printer' &&
    camera !== 'tape' &&
    camera !== 'cable' &&
    m.program !== 'tty'
  const head =
    m.ttyMode === 'off'
      ? 'Teletype off'
      : m.ttyMode === 'local'
        ? 'Local'
        : cpu.receiving
          ? 'Receiving'
          : 'Teletype'
  const text = printing
    ? 'Printing · ' + pending + ' queued'
    : standby
      ? head + ' · computer offline'
      : head +
        ' · ' +
        (camera === 'printer' || camera === 'tape' || camera === 'cable' || !viewer
          ? 'Read paper'
          : 'View output')
  const caption = status.querySelector('span')!
  if (caption.textContent !== text) caption.textContent = text
  $('printer').classList.toggle('busy', printing)
}
function refreshPrinter() {
  viewer?.paper(m.paper)
  transcript.update()
  updatePrinterStatus()
  const tape = m.tape
  tapeUI.update()
  if (threaded)
    viewer?.tape({ bytes: tape.bytes, position: tape.position, mode: tape.mode, running: tape.engaged(m) })
  const feeding = tape.running && tape.activity !== 'record' && !tape.waiting(m)
  const active = m.ttyMode !== 'off' && (m.paper.pending > 0 || feeding)
  mechanics.spin(active || (tape.streaming && tape.engaged(m) && m.cpu.receiving))
  if (active) {
    if (!printerFrame) {
      printTime = performance.now()
      printerFrame = requestAnimationFrame(advancePrinter)
    }
  } else if (printerFrame) {
    cancelAnimationFrame(printerFrame)
    printerFrame = 0
  }
}
function advancePrinter(time: number) {
  const spacing = fast ? 12.5 : 100
  const count = Math.floor((time - printTime) / spacing)
  printerFrame = requestAnimationFrame(advancePrinter)
  if (count < 1) return
  printTime += count * spacing
  const tape = m.tape
  const before = tape.position
  const complete = tape.advance(m, count)
  m.paper.advance(count)
  if (tape.position > before) void mechanics.play(tape.mode === 'read' ? 'read' : 'punch', 'tape', 0.045)
  if (complete) tapeUI.complete()
  refreshPrinter()
}

m.onImpression = (frame) => mechanics.frame(frame, m.paper.column)

function showResults() {
  const job = m.program
  if (job === 'chase') return
  const result = $('result')
  let html = ''
  const locked = !m.power || m.running || m.submitted !== undefined
  if (isKitchen()) {
    const meal = m.menu,
      select = $<HTMLSelectElement>('meal')
    select.disabled = locked
    select.value = String(m.input)
    if (meal) {
      html =
        '<span class="support">' +
        meal.starter +
        ' · ' +
        meal.side +
        ' · ' +
        meal.dessert +
        '</span><button class="recipe-button" id="recipe-open">View menu &amp; recipe</button>'
    } else if (!m.input || m.input > 8) html = 'Enter a book number from 1 to 8.'
    else if (m.phase === 'halted') html = 'No matching menu in the book.'
  } else if (job === 'game') {
    const guess = field('guess')
    guess.disabled = locked || m.won
    if (document.activeElement !== guess) guess.value = String(m.input)
    const previous = m.attempts.at(-1)
    if (previous) {
      const hints = ['Use 1–63', 'Try higher', 'Try lower', 'Correct!']
      html =
        '<strong>' +
        previous.value +
        ' · ' +
        (hints[previous.result] ?? 'Unknown result') +
        '</strong> &nbsp; ' +
        m.attempts.length +
        ' ' +
        (m.attempts.length === 1 ? 'guess' : 'guesses')
      if (m.attempts.length > 1)
        html +=
          '<div class="support">Last guesses &nbsp; ' +
          m.attempts
            .slice(-6)
            .map((a) => String(a.value) + (['', ' ↑', ' ↓', ' ✓'][a.result] ?? ''))
            .join(' &nbsp; ') +
          '</div>'
    }
  } else if (job === 'fibonacci' && m.terms.length) {
    html = '<span class="support">Terms &nbsp; </span><strong>' + m.terms.join(' · ') + '</strong>'
  } else if (job === 'tty' || job === 'echo' || job === 'custom') {
    if (!result.querySelector('pre')) result.replaceChildren(document.createElement('pre'))
    const paper = result.firstElementChild as HTMLElement
    const value = cpu.output || 'Waiting for output'
    if (paper.textContent !== value) {
      paper.textContent = value
      paper.scrollTop = paper.scrollHeight
    }
    return
  }
  if (html !== lastResult) {
    lastResult = html
    result.innerHTML = html
    if ($('recipe-open')) {
      $('recipe-open').append(icon('right'))
      listen('recipe-open', recipe)
    }
  }
}
function run() {
  if (!m.power) {
    notify('Turn on the power first')
    return
  }
  if (m.won) {
    reset()
    return
  }
  if (m.program === 'game' && !m.running && (!field('guess').checkValidity() || !field('guess').value)) {
    notify('Enter a whole number from 1 to 63')
    field('guess').focus()
    return
  }
  clickSound()
  animatePress('start')
  if (m.running) m.pause()
  else {
    m.run()
    if (camera === 'printer' && m.program === 'echo') $('model').focus({ preventScroll: true })
  }
  render()
}
function step() {
  if (!m.power || m.running || m.won) return
  clickSound()
  animatePress('start')
  m.step()
  render()
}
function reset() {
  clickSound()
  m.reset()
  programUI()
  render()
}
listen('run', run)
listen('step', step)
listen('reset', reset)
field('speed').oninput = () => {
  setText('rate', speed() + ' IPS')
  field('speed').style.setProperty('--progress', (Number(field('speed').value) * 100) / 7 + '%')
  field('speed').setAttribute('aria-valuetext', speed() + ' instructions per second')
}
field('speed').dispatchEvent(new Event('input'))
let raf = 0,
  lastTick = 0,
  credit = 0
function play(time: number) {
  raf = 0
  if (!m.running) return
  credit += (Math.max(0, Math.min(150, time - lastTick)) * speed()) / 1000
  lastTick = time
  const whole = Math.floor(credit)
  if (whole > 0) {
    credit -= whole
    m.tick(whole)
    render()
  }
  if (m.running && !raf) raf = requestAnimationFrame(play)
}
function sync3d() {
  viewer?.update(m.panel, isKitchen(), m.menu)
}
function render() {
  const status = !m.power ? 'off' : cpu.error ? 'error' : m.running ? 'running' : m.phase
  $('status').dataset.status = status
  setText('status', status)
  const text = m.running ? 'Pause' : m.won ? 'New game' : m.program === 'game' ? 'Guess' : 'Run'
  if (currentRun !== text) {
    currentRun = text
    button('run').replaceChildren(icon(m.running ? 'pause' : m.won ? 'reset' : 'play'), text)
  }
  button('run').disabled = !m.power
  button('step').disabled = m.running || !m.power || m.won
  setText('error', cpu.error ?? '')
  $('error').hidden = !cpu.error
  lamps.forEach((el, i) => {
    pressed(el, m.power && !!(m.word & (0x8000 >> i)))
    ;(el as HTMLButtonElement).disabled = !m.power || m.running || m.register === 2
  })
  senses.forEach((el, i) => pressed(el, !!(cpu.senses & (1 << i))))
  sels.forEach((el, i) => pressed(el, m.register === i))
  pressed($('oct'), !decimal)
  pressed($('dec'), decimal)
  setText('lampSelect', 'Register ' + registers[m.register])
  setText('lampValue', m.power ? valueText(m.word) : '------')
  setText(
    'mode',
    m.mode === 2
      ? 'MA · ' + (m.store ? 'Store' : 'Fetch') + (m.increment ? ' +1' : '')
      : m.mode === 1
        ? 'SI'
        : 'RUN',
  )
  values().forEach((v, i) => {
    setText('r' + i, m.power ? valueText(v) : '—')
    pressed($('r' + i).parentElement!, m.register === [0, 1, 3, -1][i])
  })
  pressed($('power'), m.power)
  $('power').lastElementChild!.textContent = m.power ? 'Power on' : 'Power off'
  setText('count', cpu.steps.toLocaleString('en-US') + (cpu.steps === 1 ? ' instruction' : ' instructions'))
  showResults()
  refreshPrinter()
  sync3d()
  if (tab === 'memory') memoryUI()
  if (tab === 'editor') {
    setText('terminal', cpu.output)
    setText('queue', cpu.input.length ? cpu.input.length + ' queued' : '')
    $('terminal').scrollTop = $('terminal').scrollHeight
  }
  if (m.running && !raf) {
    if (!lastTick) {
      lastTick = performance.now()
      credit = 0
    }
    raf = requestAnimationFrame(play)
  } else if (!m.running) {
    lastTick = credit = 0
    if (raf) cancelAnimationFrame(raf)
    raf = 0
  }
}

function selectAddress(value: number) {
  cursor = value & 4095
  lastPage = cursor & ~15
  field('address').value = oct(cursor, 4)
  field('word').value = memoryValue(cursor)
  memoryUI()
}
for (let i = 0; i < 16; i++) {
  const row = document.createElement('button')
  row.innerHTML = '<span></span><span></span><span></span>'
  row.onclick = () => selectAddress(lastPage + i)
  $('words').append(row)
}
const memRows = all('#words button')
function memoryUI() {
  memRows.forEach((el, i) => {
    const address = lastPage + i,
      word = cpu.memory[address]
    el.children[0].textContent = oct(address, 4)
    el.children[1].textContent = oct(word)
    el.children[2].textContent = disassemble(word, address)
    el.classList.toggle('selected', address === cursor)
    el.classList.toggle('current', address === cpu.pc)
  })
  setText('write-addr', oct(cursor, 4))
  const label = Object.entries(m.image.labels).find(([, n]) => n === cursor)?.[0]
  setText(
    'memory-info',
    (label ? label + ' · ' : '') +
      'P = ' +
      oct(cpu.pc, 4) +
      ' · ' +
      (m.running ? 'Pause in Console to edit.' : cpu.memory[cursor] + ' decimal'),
  )
  button('write').disabled = button('set-p').disabled = m.running || !m.power
}
function parseOctal(id: string, max: number) {
  const s = field(id).value.trim()
  if (/^[0-7]+$/.test(s) && parseInt(s, 8) <= max) return parseInt(s, 8)
  notify('Use octal digits from 0 to ' + max.toString(8))
  field(id).focus()
}
listen('seek', () => {
  const n = parseOctal('address', 4095)
  if (n !== undefined) selectAddress(n)
})
listen('prev', () => selectAddress(lastPage - 16))
listen('next', () => selectAddress(lastPage + 16))
listen('follow', () => selectAddress(cpu.pc))
listen('set-p', () => {
  cpu.pc = cursor
  m.buffer = cpu.memory[cursor]
  m.submitted = undefined
  render()
  notify('P set to ' + oct(cursor, 4))
})
listen('write', () => {
  const n = parseOctal('word', 65535)
  if (n === undefined) return
  if (!m.deposit(cursor, n)) {
    notify('Finish the current input before depositing a new one')
    return
  }
  selectAddress(cursor)
  render()
  notify('Stored at ' + oct(cursor, 4))
})
field('address').onkeydown = (e) => {
  if (e.key === 'Enter') button('seek').click()
}
field('word').onkeydown = (e) => {
  if (e.key === 'Enter') button('write').click()
}
listen('open', () => field('file').click())
field('file').onchange = async () => {
  const file = field('file').files?.[0]
  if (!file) return
  field('file').value = ''
  if (file.size > 1024 * 1024) {
    setText('report', 'Select a source file smaller than 1 MB.')
    return
  }
  try {
    source.value = await file.text()
    setText('report', '')
    source.focus()
  } catch {
    setText('report', 'The file could not be read.')
  }
}
listen('example', () => {
  source.value = example
  setText('report', '')
})
listen('assemble', () => {
  try {
    loadProgram('custom', source.value)
    lastSource = m.custom
    setText('report', '')
    notify('Loaded ' + m.image.words.size + ' words at ' + oct(cpu.pc, 4))
  } catch (e) {
    setText('report', e instanceof Error ? e.message : String(e))
  }
})
listen('save', () => {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([source.value], { type: 'text/plain;charset=utf-8' }))
  a.download = 'H316.asm'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
})
$('send').onsubmit = (e) => {
  e.preventDefault()
  cpu.input += field('keyboard').value + '\n'
  field('keyboard').value = ''
  render()
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    hideTip()
    closeList()
    return
  }
  if (
    document.querySelector('dialog[open]') ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey ||
    (e.target as HTMLElement).closest('a,input,textarea,select,summary') ||
    e.repeat
  )
    return
  if (e.code === 'Space' && (e.target as Element).closest('button')) return
  if (
    (camera === 'printer' || camera === 'tape') &&
    (e.key.length === 1 || e.key === 'Enter' || e.key === 'Backspace')
  ) {
    if (e.key === 'Enter' && (e.target as Element).closest('button')) return
    e.preventDefault()
    typeKey(e.key === 'Enter' ? '\r' : e.key === 'Backspace' ? '\b' : e.key.toUpperCase())
    return
  }
  if (e.code === 'Space') {
    e.preventDefault()
    run()
  }
  if (e.key.toLowerCase() === 's') step()
  if (e.key === '1') look('overview')
  if (e.key === '2') look('panel')
  if (e.key === '3' && viewer) look('printer')
})
loadProgram('chase')
try {
  viewer = createViewer($<HTMLCanvasElement>('model'), physical, tip, changeView)
  void chooseCover(coverId, false)
  refreshPrinter()
  sync3d()
} catch (error) {
  console.error(error)
  $('fallback').hidden = false
  $<HTMLImageElement>('poster').src = standardPoster
  $('model').hidden = true
  document.querySelector<HTMLElement>('.camera')!.hidden = true
  $('mouse-hint').hidden = true
  $('mechanics').hidden = false
  $('expand-panel').hidden = true
  $('tape-focus').hidden = true
  updatePrinterStatus()
}
