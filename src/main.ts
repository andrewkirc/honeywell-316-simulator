import './style.css'
import { setupWorkTools } from './work-tools'
import { setupPeripherals, runTools, programArt } from './exhibit-ui'
import { panelView, type PanelView as HistoryView } from './exhibits-registry'
import { setupGallery, startsInGallery } from './gallery'
import { renderHistory } from './history'
import { setupUpdates } from './updates'
import { Mechanics } from './mechanics'
import { addressTab } from './address'
import { soundGuide } from './sound-guide'
import { driveSound } from './media-sound'
import { catalog, personal, readLink, type Entry, type LibraryEntry } from './catalog'
import { sourceFrames } from '../machines/h316/tapes'
import { setupLibrary, quickPicker, type Library } from './library-ui'
import { terminalUI, keyLabel } from './crt-ui'
import { controlCode, keepKeyboard, pastedText, typedInput } from './typing'
import { ttyLabel, unfitted } from './tty-keys'
import { setupTape } from './tape-controls'
import { setupTranscript } from './printout'
import kitchenPoster from './kitchen.png'
import harvestPoster from './kitchen-harvest.png'
import { covers, type CoverId } from './cookbook'
import standardPoster from './standard.png'
import './touch.css' // last, so it can adjust every exhibit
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
  HardDrive,
  History,
  Keyboard,
  Joystick,
  CassetteTape,
  Monitor,
  Orbit,
  ArrowUpFromLine,
  Vault,
  Timer,
  Star,
  Ship,
  ListOrdered,
  LibraryBig,
  LayoutGrid,
  List,
  ArrowUpRight,
  CircleQuestionMark,
  Bookmark,
  Copy,
  Rocket,
  Radar,
  RadioTower,
  Search,
  Share2,
  Sigma,
  Trash2,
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
import { Machine, library, modes, registers, teletypeProgram, type Job } from './machine'
import { disassemble, oct } from './cpu'
import { menus } from '../machines/h316/programs/lessons'
import { cablePicker } from './wiring'
import { honeywellWiring } from './connection'
import { createViewer, type View } from './scene'
import { driveControl, driveLabels } from './drive-model'

const icons: Record<string, IconNode> = {
  book: BookOpen,
  history: History,
  library: LibraryBig,
  drive: HardDrive,
  eject: ArrowUpFromLine,
  gallery: LayoutGrid,
  rows: List,
  launch: ArrowUpRight,
  help: CircleQuestionMark,
  share: Share2,
  search: Search,
  copy: Copy,
  bookmark: Bookmark,
  trash: Trash2,
  lunar: Rocket,
  sonar: Radar,
  lab: RadioTower,
  primes: Sigma,
  github: Github,
  printer: Printer,
  keyboard: Keyboard,
  controller: Joystick,
  cassette: CassetteTape,
  crt: Monitor,
  orbit: Orbit,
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
  vault: Vault,
  dock: Ship,
  hello: SquareTerminal,
  switches: SlidersHorizontal,
  stars: Star,
  interrupt: Timer,
  add: Sigma,
  fibonacci: ListOrdered,
  tty: SquareTerminal,
  echo: SquareTerminal,
  custom: CodeXml,
  pause: Pause,
  check: Check,
}
const icon = (name: string) => createElement(icons[name] ?? icons.custom, { 'aria-hidden': 'true' })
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
soundGuide($('guide-dialog'), 'h316', mechanics, () => sound)
const sampleDrive = driveSound(cpu.drive, mechanics)
if (!startsInGallery) mechanics.select('h316')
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
  cursor = 0
const rates = [1, 2, 6, 12, 24, 48, 96, 480, 4800]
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
let customEntry: Entry | undefined
let editorEntry: Entry | undefined
let previousDraft: Entry | undefined
// An assembled draft still exists only on this page. A download keeps a copy.
let assembled: Entry | undefined, downloaded = ''
const unsavedDraft = () => !!editorEntry && source.value !== downloaded &&
  (editorEntry === assembled || source.value !== editorEntry.source)
function loadedEntry() {
  return m.program === 'custom'
    ? (customEntry ??
        personal({ title: 'Custom program', source: m.custom, author: '', instructions: '' }, 'Saved'))
    : catalog.find((item) => item.id === m.program)!
}
function draftEntry() {
  const entry = editorEntry ?? loadedEntry()
  if (source.value === entry.source) return entry
  return personal(
    {
      title: entry.id ? entry.title + ' copy' : entry.title,
      author: entry.id ? '' : entry.author,
      instructions: entry.id ? '' : entry.instructions,
      source: source.value,
    },
    'Saved',
  )
}
function edit(entry: Entry) {
  // Keep the most recent unsaved edit in memory if a different listing
  // replaces it. Do not persist or publish a draft without a save action.
  if (
    editorEntry &&
    source.value.trim() &&
    source.value !== editorEntry.source &&
    source.value !== entry.source
  )
    previousDraft = draftEntry()
  $('recover').hidden = !previousDraft
  editorEntry = entry
  lastSource = m.source
  if (source.value !== entry.source) source.value = entry.source
  setText('draft-title', entry.title)
  setText('report', '')
}
listen('recover', () => {
  if (!previousDraft) return
  const restored = previousDraft
  previousDraft = undefined
  edit(restored)
  source.focus()
})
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
const title = (id: Job) => (id === 'custom' ? (customEntry?.title ?? 'Custom program') : library[id].title)
const regNames = ['A', 'B', 'P', 'X']
const values = () => [cpu.a, cpu.b, cpu.pc, cpu.x]
const valueText = (n: number) => (decimal ? String(n) : oct(n))
const memoryValue = (addr: number) => oct(cpu.memory[addr])
listen('audio', () => {
  sound = !sound
  mechanics.enable(sound)
  refreshPrinter()
  $('audio').replaceChildren(icon(sound ? 'audio' : 'mute'))
  keyName('audio', sound ? 'Turn sound off' : 'Turn sound on')
  if (sound) mechanics.effect('button')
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

const workTools = setupWorkTools(document.body, showTab, m)
const execution = runTools(document.querySelector('aside')!, icon, button('run'), () => {
  pressStart()
  m.pause()
  render()
})
m.crt.bell = () => mechanics.effect('crt-bell')
const screen = terminalUI(icon, m.crt, $('h-terminal'), typeText, useTerminal,
  glow => viewer?.display.refresh(glow), on => mechanics.effect(on ? 'crt-on' : 'crt-off'))
listen('crt-greeting', () => loadProgram('tty'))
function useTerminal(crt: boolean) {
  m.crt.connected = crt
  if (tab !== 'console') showTab('console')
  look(crt ? 'crt' : 'printer')
  render()
}
const peripherals = setupPeripherals(icon, {
  terminal: { get connected() { return m.crt.connected }, use: useTerminal },
  id: 'h316', drive: cpu.drive, cable: honeywellWiring.views.find(v => v.sample)?.label,
  camera: document.querySelector('.camera .switchbar')!, panel: $('peripherals'), tape: $('tape'),
  media: () => button('open-drive').click(),
  controls: { printer: button('printer'), transport: button('transport') },
  select: view => showTab(view === 'tape' ? 'tape' : 'peripherals', view),
  inspect: () => {
    cableMenu.selectSample()
    viewer?.lookAt('cable', cableMenu.selectedIndex)
    window.scrollTo(0, 0)
  },
})
function showTab(name: string, device?: HistoryView) {
  tab = name
  closeList()
  all('.page').forEach((el) => (el.hidden = el.id !== name))
  const primary = name === 'tape' ? 'peripherals' :
    ['memory', 'editor', 'debugger'].includes(name) ? 'workbench' : name
  all('[data-tab]').forEach((el) => pressed(el, el.dataset.tab === primary))
  execution.show(name)
  if (name === 'peripherals') {
    peripherals.show(device)
    look(device ?? 'overview')
  }
  if (primary !== 'workbench' && matchMedia('(max-width: 800px)').matches) window.scrollTo(0, 0)
  $('content').scrollTop = 0
  if (name === 'history' && !$('history').childElementCount) {
    renderHistory($('history'), honeywell, icon, viewer && (view => {
      if (view === 'cable') {
        cableMenu.selectSample()
        viewer?.lookAt('cable', cableMenu.selectedIndex)
      } else if (panelView(view)) look(view)
    }), () => visitTab('console'))
  }
  if (name === 'memory') selectAddress(cpu.pc)
  if (name === 'tape') {
    threaded = true
    look('tape')
  }
  if (name === 'console' && m.crt.connected) look('crt')
  else if (name === 'console' && ['tape', 'cable', 'transport'].includes(camera)) look('overview')
  if (name === 'editor' && lastSource !== m.source) edit(loadedEntry())
  render()
}
function visitTab(name: string) {
  showTab(name)
  addressTab('h316', name)
}
all('[data-tab]').forEach((el) => (el.onclick = () => visitTab(el.dataset.tab === 'workbench' ? 'editor' : el.dataset.tab!)))

const cableMenu = cablePicker($('line-info'), honeywellWiring.views, icon, i => viewer?.lookAt('cable', i))
function changeView(view: View) {
  camera = view
  const close = view === 'printer' || view === 'cable' || view === 'tape'
  $('reel-tools').hidden = view !== 'transport' || !viewer
  for (const id of ['overview', 'pedestal', 'panel', 'book', 'printer', 'transport'])
    pressed($(id), id === view || (id === 'printer' && close))
  peripherals.cameraChanged(view)
  pressed($('tape-view'), view === 'tape')
  $('tty-tools').hidden = !close || !viewer
  document.querySelector('.stage')!.classList.toggle('tty', close)
  pressed($('line-view'), view === 'cable')
  $('line-view').querySelector('span')!.textContent = view === 'cable' ? 'Keys' : 'Cable'
  keyName('line-view', view === 'cable' ? 'Return to the teletype' : 'Inspect rear cable')
  $('line-info').hidden = view !== 'cable'
  if (view !== 'cable') cableMenu.reset()
  updatePrinterStatus()
  $('mechanics').hidden = !!viewer && view !== 'panel'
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
for (const name of ['overview', 'pedestal', 'panel', 'book'] as View[]) listen(name, () => look(name))
listen('reel-tools', () => button('open-drive').click())
listen('expand-panel', () => {
  look(camera === 'panel' ? 'overview' : 'panel')
  if (matchMedia('(max-width:800px)').matches) window.scrollTo({ top: 0, behavior: 'smooth' })
})
listen('in', () => viewer?.zoom(0.82))
listen('out', () => viewer?.zoom(1 / 0.82))
listen('home', () => viewer?.reset())
const actionNames: Record<string, string> = {
  power: 'Power',
  ...driveLabels,
  printer: 'Inspect ASR-33',
  crt: 'Inspect ADM-3A',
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
  pedestal: 'Inspect the Honeywell 316',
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
  t.textContent = action.startsWith('crt-key-') ? keyLabel(action) : action.startsWith('ttykey:')
    ? ttyLabel(action)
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
function pressStart() {
  mechanics.effect('button')
  animatePress('start')
}
function physical(name: string) {
  if (name === 'crt') return showTab('peripherals', 'crt')
  if (name.startsWith('crt-key-')) {
    if (!m.crt.connected) return notify('Choose Use CRT in Try it to connect the keyboard.')
    const code = viewer?.display.key(name)
    if (code !== undefined) typeKey(String.fromCharCode(code))
    else if (!m.crt.locked) mechanics.effect('crt-key') // A modifier moves without sending a byte.
    return
  }
  if (name === 'pedestal') return look(name)
  if (name === 'transport') return showTab('peripherals', name)
  if (name.startsWith('drive-')) {
    if (!driveControl(cpu.drive, name, () => hostLibrary.storage!.pause())) return button('open-drive').click()
    render()
    return
  }
  if (name === 'paper') return transcript.open()
  if (name === 'tape') return showTab('tape')
  if (name.startsWith('tape-')) {
    if (tab !== 'tape') showTab('tape')
    return tapeUI.physical(name)
  }
  if (name === 'printer' || name === 'cable') return showTab('peripherals', name)
  if (name === 'line') return setMode(m.ttyMode === 'line' ? 'off' : m.ttyMode === 'off' ? 'local' : 'line')
  if (name.startsWith('ttykey:')) {
    if (m.crt.connected) return notify('Choose ASR-33 in Try it to use its keyboard.')
    const key = viewer?.key(name)
    if (key !== undefined) return typeKey(key)
    const label = ttyLabel(name)
    if (unfitted.includes(label)) return notify(label + ' has no function in this exhibit.')
    return mechanics.effect('tty-key') // SHIFT and CTRL wait for the next key.
  }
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
  animatePress(name)
  if (name === 'start' && m.won && m.power) m.reset()
  else notify(m.action(name))
  if (name !== 'power') mechanics.effect(name === 'start' || name.startsWith('reg') ? 'button' : 'switch')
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
const closeList = quickPicker(button('pick'), $('list'), icon, () => {
  const jobs = Object.keys(library) as Job[]
  if (m.custom) jobs.push('custom')
  return jobs.map(item => ({ item, title: title(item), glyph: item, current: m.program === item }))
}, item => loadProgram(item))
function programUI() {
  const job = m.program
  lastResult = ''
  $('title').textContent = title(job)
  programArt($('glyph'), 'H316', loadedEntry())
  $('echo-keys').hidden = job !== 'echo' && job !== 'custom'
  $('desc').textContent =
    job === 'custom'
      ? customEntry?.instructions ||
        'Run your assembled program. Inspect the instructions in Memory or return to the editor to make changes.'
      : library[job].description
  $('book').hidden = !isKitchen()
  $('covers').hidden = !isKitchen()
  updateCoverControls()
  pressed($('kitchen'), isKitchen())
  pressed($('standard'), !isKitchen())
  const extra = $('extra')
  extra.replaceChildren()
  const prompt = $('try-prompt')
  prompt.replaceChildren()
  if (job === 'game') {
    prompt.innerHTML =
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
    prompt.innerHTML =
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
  const program = teletypeProgram(job)
  extra.classList.toggle('listing', !!program)
  if (program) {
    const keys = document.createElement('div')
    keys.className = 'choice-keys'
    const line = document.createElement('div')
    line.className = 'row game-prompt'
    const hint = document.createElement('span')
    hint.id = 'prompt'
    const help = document.createElement('button')
    help.className = 'plain'
    help.append(icon('book'), program.choices.length ? 'How to play' : 'Instructions')
    help.onclick = () => openDetails()
    line.append(hint, help)
    for (const key of program.choices) {
      const b = document.createElement('button')
      b.className = 'outline'
      b.textContent = key
      b.onclick = () => typeKey(key)
      keys.append(b)
    }
    extra.append(line, keys)
  }
}
let normalSpeed: { value: string; fast: boolean; forced: boolean } | undefined
function loadProgram(id: Job, custom?: string, boot = false, metadata?: Entry) {
  const kitchenChange = (id === 'kitchen') !== isKitchen()
  m.load(id, custom)
  if (id === 'custom' && custom !== undefined) customEntry = metadata
  const featured = teletypeProgram(id)
  const printerListing = id === 'custom' && !boot && [...m.image.words.values()].includes(0o170004)
  // The processor outruns the printer so the printer sets the pace. Only the
  // long featured listings also switch it to 8×.
  if (featured || printerListing || id === 'tty' || id === 'echo') {
    normalSpeed ??= { value: field('speed').value, fast, forced: false }
    field('speed').value = String(rates.length - 1)
    if (featured) setFast(true)
    else if (normalSpeed.forced) setFast(normalSpeed.fast)
    normalSpeed.forced = !!featured
  } else if (normalSpeed) {
    field('speed').value = normalSpeed.value
    if (normalSpeed.forced) setFast(normalSpeed.fast)
    normalSpeed = undefined
  }
  field('speed').dispatchEvent(new Event('input'))
  // Keep completed pages. Finish any old job before acquiring the line.
  if (m.paper.pending && m.ttyMode !== 'off') m.paper.advance(m.paper.pending)
  if (!isKitchen()) lastStandard = id
  if (!boot) {
    if (featured || printerListing || id === 'tty' || id === 'echo') look(m.crt.connected ? 'crt' : 'printer')
    else if (kitchenChange || camera === 'tape') look('overview')
  }
  lastSource = ''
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
all('dialog:not(#gallery, .crt-pop)').forEach((el) => {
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
  printTime = 0,
  lastFeed = -Infinity

const tapeUI = setupTape(m, {
  load: loadProgram,
  render,
  showConsole: () => showTab('console'),
  run,
  draft: () => (lastSource === m.source ? source.value : m.source),
  mechanics,
  fast: () => fast,
  mode: setMode,
  notice: notify,
})
listen('tape-status', () => showTab('tape'))
listen('tape-focus', () => look('tape'))
listen('tape-view', () => showTab('tape'))
listen('tape-speed', () => button('fast').click())

function typeKey(key: string) {
  if (m.crt.connected && !m.crt.power) return notify('Turn on the terminal first.')
  if (m.crt.connected && m.crt.locked) return notify('The program locked the terminal keyboard.')
  if (!m.crt.connected && m.ttyMode === 'off') return notify('Set the teletype to Line or Local')
  if (
    teletypeProgram(m.program)?.choices.length &&
    (m.crt.connected || m.ttyMode === 'line') &&
    (!m.running || !cpu.receiving || cpu.input)
  )
    return
  if (key === '\b' && !m.crt.connected && !m.receives)
    return notify('The Teletype cannot backspace. Printed characters stay on the paper.')
  if (!(document.activeElement instanceof HTMLInputElement)) $('model').focus({ preventScroll: true })
  if (m.crt.connected) viewer?.display.press(key.charCodeAt(0))
  else viewer?.press(key)
  m.ttyKey(key)
  mechanics.effect(m.crt.connected ? 'crt-key' : 'tty-key', key.charCodeAt(0))
  render()
}
function typeText(text: string) {
  for (const key of text) typeKey(key)
}
function setMode(mode: Machine['ttyMode']) {
  const previous = m.ttyMode
  m.ttyMode = mode
  modeSelect.value = mode
  viewer?.selector(mode)
  if (mode === previous) return
  if (mode === 'off' || previous === 'off') {
    mechanics.unlock()
    void mechanics.play(mode === 'off' ? 'off' : 'on')
  } else mechanics.effect('switch')
  render()
  notify(
    mode === 'line'
      ? 'Line · connected to device 04'
      : mode === 'local'
        ? 'Local · keyboard to paper'
        : 'Teletype off',
  )
}
modeSelect.onchange = () => setMode(modeSelect.value as Machine['ttyMode'])
listen('line-view', () => {
  const view = camera === 'cable' ? 'printer' : 'cable'
  if (tab === 'peripherals') showTab('peripherals', view)
  else look(view)
})
function setFast(value: boolean) {
  fast = value
  printTime = performance.now()
  tapeUI.update()
  pressed($('fast'), fast)
  setText('fast', fast ? '8×' : '1×')
}
listen('fast', () => {
  setFast(!fast)
  refreshPrinter()
  notify(fast ? 'Fast · 80 characters per second' : 'Normal · 10 characters per second')
})
listen('read-paper', transcript.open)
// Keep the physical and on-screen ASR-33 controls on one line, including without WebGL.
peripherals.tty.innerHTML = `<div class="row wb-device">
  <button id="read-asr">Read paper</button>
  <select id="asr-mode" aria-label="ASR-33 mode"><option value="line">Line</option><option value="local">Local</option><option value="off">Off</option></select>
  <button id="asr-speed"></button></div>
  <pre class="paper-roll" id="asr-roll" aria-label="Teletype paper" tabindex="0"></pre>`
$('read-asr').prepend(icon('paper'))
listen('read-asr', transcript.open)
listen('asr-speed', () => button('fast').click())
const asrMode = $<HTMLSelectElement>('asr-mode')
asrMode.onchange = () => setMode(asrMode.value as Machine['ttyMode'])
for (const parent of [peripherals.tty, $('echo-keys')]) {
  const form = document.createElement('form')
  form.className = 'row asr-input'
  form.innerHTML = '<input aria-label="ASR-33 keyboard" autocomplete="off" autocorrect="off" placeholder="Type to the ASR-33"><button class="outline">Return</button>'
  const input = form.querySelector('input')!
  const typed = typedInput(input, value => {
    input.value = ''
    typeText(value.toUpperCase())
    input.focus({ preventScroll: true })
  }, { erase: () => typeKey('\b') })
  keepKeyboard(form)
  input.onkeydown = e => {
    if (e.keyCode === 229) return
    const key = controlCode(e) ?? (e.key === 'Backspace' && !input.value ? '\b' : undefined)
    if (!key) return
    e.preventDefault()
    typed.flush()
    typeKey(key)
  }
  input.onpaste = e => {
    const text = pastedText(e)
    e.preventDefault()
    typed.flush()
    typeText(text.toUpperCase())
  }
  form.onsubmit = event => {
    event.preventDefault()
    typed.flush()
    typeKey('\r')
    input.focus({ preventScroll: true })
  }
  parent.append(form)
}
let paperRevision = -1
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
// At 4,800 IPS the 8× teleprinter gets a strike every 60 instructions.
// Interleave those strikes with the CPU so output isn't capped at one byte
// per animation frame. A tape feeding the reader keeps its own clock.
function interleaved() {
  return (
    m.running &&
    fast &&
    speed() === 4800 &&
    m.ttyMode === 'line' &&
    (!m.tape.active || m.tape.activity === 'record')
  )
}
function refreshPrinter() {
  if (tab === 'peripherals') {
    peripherals.refresh(m.ttyMode === 'line' ? 'Online' : m.ttyMode, m.tape.reel.name, !!viewer)
    peripherals.tty.querySelector('form')!.hidden = m.crt.connected
    asrMode.value = m.ttyMode
    setText('asr-speed', fast ? 'Fast' : '10 cps')
    if (paperRevision !== m.paper.revision) {
      paperRevision = m.paper.revision
      setText('asr-roll', m.paper.text)
      $('asr-roll').scrollTop = $('asr-roll').scrollHeight
    }
  }
  viewer?.paper(m.paper)
  transcript.update()
  updatePrinterStatus()
  const tape = m.tape
  tapeUI.update()
  if ($<HTMLDialogElement>('gallery').open) {
    // Freeze pending impressions too, so a live punch never loses a frame.
    if (printerFrame) cancelAnimationFrame(printerFrame)
    printerFrame = 0
    return
  }
  if (threaded)
    viewer?.tape({ bytes: tape.bytes, position: tape.position, mode: tape.mode, running: tape.engaged(m) })
  const feeding = tape.running && tape.activity !== 'record' && !tape.waiting(m)
  const active = m.ttyMode !== 'off' && (m.paper.pending > 0 || feeding)
  // Bridge a normal gap between input requests, but don't hum indefinitely
  // if the program stops consuming the byte in the input register.
  if (feeding) lastFeed = performance.now()
  mechanics.spin(active || (tape.streaming && tape.engaged(m) && m.cpu.receiving && performance.now() - lastFeed < 150))
  if (active && !interleaved()) {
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
  const complete = tapeUI.advance(count)
  m.paper.advance(count)
  if (complete) tapeUI.complete()
  refreshPrinter()
}

m.onImpression = (frame, punched) => {
  mechanics.frame(frame, m.paper.column)
  if (punched) mechanics.effect('paper-punch')
}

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
  } else if (job === 'tty' || job === 'echo' || job === 'custom' || teletypeProgram(job)) {
    const program = teletypeProgram(job)
    if (program) {
      const connected = m.crt.connected || m.ttyMode === 'line'
      const ready = m.running && connected && cpu.receiving && !cpu.input
      const message =
        !connected
          ? 'Set teletype to Line'
          : !m.power
            ? 'Power off'
            : m.phase === 'halted'
              ? 'Program ended'
              : !m.running
                ? 'Press Run'
                : ready
                  ? 'Your turn'
                  : 'Printing…'
      if ($('prompt').textContent !== message) {
        setText('prompt', message)
        all('.choice-keys button').forEach((b) => ((b as HTMLButtonElement).disabled = !ready))
      }
    }
    if (!result.querySelector('pre')) {
      const page = document.createElement('pre')
      page.setAttribute('aria-label', 'Teletype transcript')
      page.tabIndex = 0
      result.replaceChildren(page)
    }
    const paper = result.firstElementChild as HTMLElement
    // The paper prints nothing for control codes such as backspace, so neither does this.
    const value = cpu.output.replace(/[\x00-\x08\x0b-\x1f\x7f]/g, '') || program?.goal || 'Waiting for output'
    if (paper.textContent !== value) {
      paper.textContent = value
      paper.scrollTop = paper.scrollHeight
    }
    return
  }
  if (m.stoppedOutside && (isKitchen() || job === 'game' || job === 'fibonacci'))
    html = 'Halted outside the program. Press Restart.'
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
  if (m.phase === 'halted' && teletypeProgram(m.program)) {
    const senses = cpu.senses
    m.reset()
    cpu.senses = senses
  }
  if (m.program === 'game' && !m.running && (!field('guess').checkValidity() || !field('guess').value)) {
    notify('Enter a whole number from 1 to 63')
    field('guess').focus()
    return
  }
  pressStart()
  if (m.running) m.pause()
  else {
    m.run()
    if (camera === 'printer' && m.program === 'echo') $('model').focus({ preventScroll: true })
  }
  render()
}
function step() {
  if (!m.power || m.running || m.won) return
  pressStart()
  m.step()
  render()
}
function reset() {
  mechanics.effect('button')
  m.reset()
  programUI()
  render()
}
listen('run', run)
listen('step', step)
listen('reset', reset)
field('speed').oninput = () => {
  setText('rate', speed() + ' IPS')
  field('speed').style.setProperty(
    '--progress',
    (Number(field('speed').value) * 100) / (rates.length - 1) + '%',
  )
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
    if (interleaved()) {
      let remaining = whole
      while (remaining && m.running) {
        const batch = Math.min(remaining, 60 - (cpu.steps % 60))
        m.tick(batch)
        remaining -= batch
        if (!m.atBreakpoint && cpu.steps % 60 === 0) m.paper.advance(1)
      }
    } else m.tick(whole)
    render()
  }
  if (m.running && !raf) raf = requestAnimationFrame(play)
}
function sync3d() {
  screen.sync()
  $('crt-suggestion').hidden = !m.crt.connected || m.program !== 'chase'
  viewer?.update(m.panel, isKitchen(), m.menu, m.crt.connected)
}
let powered = m.power
function render() {
  sampleDrive()
  const status = !m.power ? 'off' : cpu.error ? 'error' : m.running ? 'running' : m.atBreakpoint ? 'breakpoint' : m.phase
  workTools(tab)
  execution.update(tab, m.running, status === 'halted' ? 'Finished' : status[0].toUpperCase() + status.slice(1))
  $('status').dataset.status = status
  setText('status', status)
  const text = m.running
    ? 'Pause'
    : m.won
      ? 'New game'
      : m.program === 'game'
        ? 'Guess'
        : m.phase === 'halted' && teletypeProgram(m.program)
          ? 'Replay'
          : tab === 'console' && status === 'ready' ? 'Run program'
          : status === 'paused' || status === 'breakpoint' ? 'Resume' : 'Run'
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
  // One button for both halves of the FETCH/STORE lever, labeled with its position.
  button('fetch-store').dataset.action = m.store ? 'fetch' : 'store'
  setText('fetch-store', m.store ? 'Store' : 'Fetch')
  pressed(button('p-step'), m.increment)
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
  if (powered !== m.power) {
    // Loading a program also switches the computer on.
    powered = m.power
    if (!powered) mechanics.silence()
    mechanics.effect(powered ? 'power-on' : 'power-off')
  }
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
      (m.running ? 'Pause to edit.' : cpu.memory[cursor] + ' decimal'),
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
    edit(
      personal(
        {
          title: file.name.replace(/\.[^.]+$/, '').slice(0, 64) || 'Custom program',
          source: await file.text(),
          author: '',
          instructions: '',
        },
        'Saved',
      ),
    )
    source.focus()
  } catch {
    setText('report', 'The file could not be read.')
  }
}
listen('example', () => {
  edit(personal({ title: 'Simple addition', source: example, author: '', instructions: '' }, 'Saved'))
})
listen('assemble', () => {
  try {
    const draft = draftEntry(), changed = unsavedDraft()
    loadProgram(draft.id ?? 'custom', source.value, false, draft.id ? undefined : draft)
    edit(draft)
    if (changed) assembled = draft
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
  downloaded = source.value
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
})
$('send').onsubmit = (e) => {
  e.preventDefault()
  cpu.input += field('keyboard').value + '\n'
  if (m.crt.connected || m.ttyMode === 'line') mechanics.effect(m.crt.connected ? 'crt-key' : 'tty-key', 13)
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
    tab === 'history' ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey ||
    (e.target as HTMLElement).closest('a,input,textarea,select,summary') ||
    e.repeat
  )
    return
  if (e.code === 'Space' && (e.target as Element).closest('button')) return
  if ((camera === 'crt' && !m.crt.connected) || (camera === 'printer' && m.crt.connected)) return
  if (
    (camera === 'printer' || camera === 'crt' ||
      camera === 'tape' ||
      (tab === 'console' && teletypeProgram(m.program)?.choices.length)) &&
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
  if (e.key === '4' && viewer) look('pedestal')
})
loadProgram('chase')
function ensureViewer() {
  if (viewer || !$('fallback').hidden) return
  try {
    viewer = createViewer($<HTMLCanvasElement>('model'), physical, tip, changeView, cpu.drive, screen.canvas)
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
}
if (!startsInGallery) ensureViewer()
const programs = setupLibrary()
const honeywell = setupGallery({
  icon,
  programsUI: programs,
  transcript,
  mechanics,
  sound: () => sound,
  toggleSound: () => button('audio').click(),
  pause() {
    m.pause()
    // A source reel can finish and replace core even with the CPU halted.
    if (m.tape.running && m.tape.activity !== 'record') m.tape.paused = true
    closeList()
    render()
  },
  returnToHost() {
    mechanics.select('h316')
    ensureViewer()
    refreshPrinter()
  },
  console: () => showTab('console'),
  history: () => {
    showTab('history')
    window.scrollTo(0, 0)
  },
  programs: () => button('browse').click(),
  tapes: () => showTab('peripherals'),
  unsaved: () => !!previousDraft || unsavedDraft() || programs.unsaved(cpu.drive),
})
document.querySelector<HTMLButtonElement>('[data-tab="history"]')!.hidden = !honeywell.history
// The legacy Honeywell console uses its own Job union and unprefixed links.
function hostEntry(entry: LibraryEntry): Entry {
  return entry.id ? catalog.find(p => p.id === entry.id)! :
    personal(entry, entry.category === 'Shared' ? 'Shared' : 'Saved')
}
const hostLibrary: Library = {
  id: 'h316',
  name: 'H316',
  catalog,
  storage: {
    drive: cpu.drive,
    preview: () => viewer?.preview,
    button: button('open-drive'),
    draft: () => lastSource === m.source ? draftEntry() : loadedEntry(),
    pause() {
      m.pause()
      if (m.tape.running && m.tape.activity !== 'record') m.tape.paused = true
      render()
    },
  },
  tape: source => new Uint8Array(sourceFrames(source)),
  load(item) {
    const entry = hostEntry(item)
    if (entry.id) loadProgram(entry.id)
    else loadProgram('custom', entry.source, false, entry)
    if (matchMedia('(max-width:800px)').matches) $('console').scrollIntoView({ block: 'nearest' })
  },
  inspect(item) {
    edit(hostEntry(item))
    showTab('editor')
  },
  saved(item) {
    const entry = hostEntry(item)
    editorEntry = entry
    setText('draft-title', entry.title)
    if (m.program === 'custom' && m.source === entry.source) {
      customEntry = entry
      setText('title', entry.title)
      if (entry.instructions) setText('desc', entry.instructions)
    }
  },
  notice: notify,
}
function openDetails() {
  programs.open(hostLibrary, 'All', loadedEntry(), true)
}
listen('browse', () => programs.open(hostLibrary))
listen('open-drive', () => programs.drive(hostLibrary))
$('drive-dialog').addEventListener('close', () => { if (tab === 'peripherals') refreshPrinter() })
listen('tape-drive', () => programs.drive(hostLibrary))
listen('browse-saved', () => programs.open(hostLibrary, 'Saved'))
listen('keep', () => programs.keep(hostLibrary, draftEntry()))
listen('share', () => programs.share(hostLibrary, loadedEntry()))
listen('share-editor', () => programs.share(hostLibrary, draftEntry()))
function visitHost(firstVisit: boolean) {
  try {
    if (location.hash === '#h316/history' && honeywell.history) return showTab('history')
    if (location.hash === '#drive') return programs.drive(hostLibrary)
    if (location.hash === '#library' || location.hash === '#games')
      return programs.open(hostLibrary, location.hash === '#games' ? 'Games' : 'All')
    const entry = readLink(location.hash)
    if (!entry) return
    if (entry.id && firstVisit) hostLibrary.load(entry)
    else programs.open(hostLibrary, 'All', entry)
  } catch (error) {
    notify((error as Error).message)
  }
}
visitHost(true)
window.addEventListener('hashchange', () => visitHost(false))
if (import.meta.env.MODE === 'gallery') setupUpdates(icon)
