import { download } from './bench-library'
import type { BenchUI } from './workbench'
import type { Session } from './session'
import type { Program } from './computer'
import type { Exhibit } from './exhibits-registry'
import type { Mechanics } from './mechanics'
import { downloadTapeSvg, printTape } from './tape-print'

export function tapeDeck(ui: BenchUI, s: Session, { name, id }: Exhibit, draft: () => Program, mechanics: Mechanics) {
  const { el, cmd, on, notice } = ui
  const reel = el<HTMLSelectElement>('reel')
  const file = el<HTMLInputElement>('tapeFile')
  const strip = el<HTMLCanvasElement>('strip').getContext('2d')!
  const format = s.cpu.tapeFormat
  function refresh() {
    reel.replaceChildren(...s.reels.map((r, i) => new Option(r.name, String(i))))
    reel.selectedIndex = s.reel
  }
  refresh()
  let previous: ArrayLike<number> | undefined, previousCursor = -1
  function draw() {
    const at = s.cursor
    const bytes = s.frames
    if (previous === bytes && previousCursor === at) return
    previous = bytes
    previousCursor = at
    strip.clearRect(0, 0, 720, 160)
    strip.fillStyle = '#302b24'
    for (let x = 8, i = at - 22; x < 720; x += 16, i++) {
      if (i < 0 || i >= bytes.length) continue
      for (let y = 0; y < 9; y++) {
        if (y !== 5 && !(bytes[i] & (1 << (y < 5 ? 7 - y : 8 - y)))) continue
        strip.beginPath()
        strip.arc(x, 16 + y * 16, y === 5 ? 3.4 : 5.7, 0, Math.PI * 2)
        strip.fill()
      }
    }
    strip.fillStyle = '#b54629aa'
    strip.fillRect(350, 0, 3, 160)
    strip.fillRect(367, 0, 3, 160)
  }
  // Object tapes on the 8080 machines are readable text that starts with a colon.
  let checked: Uint8Array | undefined, listing = false
  function textTape() {
    if (checked !== s.tape.bytes) {
      checked = s.tape.bytes
      const first = checked.find(b => b > 32 && b !== 127)
      listing = format === 'Intel HEX' && first !== 58
    }
    return listing
  }
  const readback = s.cpu.programs.find(p => p.name === 'Readback')
  const advice = readback ? 'Load Readback, then press Run.' : 'Choose Print listing to read it.'
  function render() {
    if (reel.length !== s.reels.length) refresh()
    reel.selectedIndex = s.reel
    const busy = !!s.activity || !!s.recording
    reel.disabled = busy
    const text = textTape()
    el('format').textContent = (text ? 'Text' : format) + ' · paper tape'
    el('tapeNotes').textContent = s.tape.description +
      (!text || s.recording || /^Text/.test(s.tape.description) ? '' : ' · Text tape. ' + advice)
    el('activity').textContent = s.paused ? 'Paused' : s.recording ? 'Recording ' + s.recording :
      s.activity ? ({ input: 'Feeding', punch: 'Punching', print: 'Printing', load: 'Loading' })[s.activity] : 'Mounted'
    el('counter').textContent = s.cursor + (s.recording ? '' : ' / ' + s.tape.bytes.length)
    for (const key of ['read', 'feed', 'printReel', 'punch', 'asr', 'device', 'mount', 'export', 'svg', 'printStrips', 'rewind'])
      cmd(key).disabled = busy
    cmd('read').disabled = busy || text
    cmd('read').title = text ? 'Text tape. ' + advice : ''
    cmd('stopTape').disabled = !busy
    cmd('reader-toggle').textContent = s.readerEnabled ? 'Reader on' : 'Reader off'
    cmd('reader-toggle').setAttribute('aria-pressed', String(s.readerEnabled))
    cmd('reader-feed').disabled = !!s.activity || s.cpu.running || s.position >= s.tape.bytes.length
    cmd('punch-feed').disabled = s.recording !== 'device'
    cmd('pauseTape').disabled = !s.activity
    cmd('pauseTape').textContent = s.paused ? 'Resume' : 'Pause'
    draw()
  }
  const deviceControl = id === 'altair-8800' ? 'button' : 'switch'
  function control(key: string, effect: 'switch' | 'button', action: () => void) {
    on(key, () => {
      action()
      mechanics.effect(effect)
    })
  }
  reel.onchange = () => { s.mount(Number(reel.value)); mechanics.effect('switch'); ui.sync() }
  control('rewind', 'switch', () => s.mount(s.reel))
  control('read', deviceControl, () => { s.start('load'); ui.focusTape(false) })
  control('printReel', 'switch', () => { s.start('print'); ui.focusTape(true) })
  control('feed', 'switch', () => { s.start('input'); ui.focusTape(true) })
  control('pauseTape', 'switch', () => { s.paused = !s.paused })
  control('stopTape', 'switch', () => s.stopTransfer())
  control('punch', deviceControl, () => { s.start('punch', draft()); ui.focusTape(false) })
  control('encode', deviceControl, () => { s.start('punch', draft()); ui.showPage('tapes') })
  control('asr', 'button', () => { s.record('asr'); ui.focusTape(true) })
  control('device', deviceControl, () => { s.record('device'); ui.focusTape(false) })
  on('mount', () => file.click())
  on('export', () => download(s.tape.name + '.tap', s.tape.bytes.slice()))
  on('svg', () => downloadTapeSvg(s.tape.bytes, s.tape.name, name))
  on('printStrips', () => printTape(s.tape.bytes, s.tape.name, name))
  file.onchange = async () => {
    const f = file.files?.[0]
    file.value = ''
    if (!f) return
    try {
      if (f.size > 128 * 1024) throw Error('Choose a tape up to 128 KiB.')
      const bytes = new Uint8Array(await f.arrayBuffer())
      if (s.activity || s.recording) throw Error('Stop tape before mounting a file.')
      s.addReel({ name: f.name, description: 'Imported bytes · Check the format before loading.', bytes })
      if (file.closest('dialog[open]')) mechanics.effect('switch')
      ui.sync()
    } catch (e) { notice((e as Error).message) }
  }
  return render
}
