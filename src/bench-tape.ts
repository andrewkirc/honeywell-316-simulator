import { download } from './bench-library'
import type { BenchUI } from './workbench'
import type { Session } from './session'
import type { Program } from './computer'
import { downloadTapeSvg, printTape } from './tape-print'

export function tapeDeck(ui: BenchUI, s: Session, name: string, draft: () => Program) {
  const { el, cmd, on, notice } = ui
  const reel = el<HTMLSelectElement>('reel')
  const file = el<HTMLInputElement>('tapeFile')
  const strip = el<HTMLCanvasElement>('strip').getContext('2d')!
  const format = s.cpu.tapeFormat
  el('format').textContent = format + ' · paper tape'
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
  function render() {
    if (reel.length !== s.reels.length) refresh()
    reel.selectedIndex = s.reel
    const busy = !!s.activity || !!s.recording
    reel.disabled = busy
    el('tapeNotes').textContent = s.tape.description
    el('activity').textContent = s.paused ? 'Paused' : s.recording ? 'Recording ' + s.recording :
      s.activity ? ({ input: 'Feeding', punch: 'Punching', print: 'Printing', load: 'Loading' })[s.activity] : 'Mounted'
    el('counter').textContent = s.cursor + (s.recording ? '' : ' / ' + s.tape.bytes.length)
    for (const key of ['read', 'feed', 'printReel', 'punch', 'asr', 'device', 'mount', 'export', 'svg', 'printStrips', 'rewind'])
      cmd(key).disabled = busy
    cmd('stopTape').disabled = !busy
    cmd('reader-toggle').textContent = s.readerEnabled ? 'Reader on' : 'Reader off'
    cmd('reader-toggle').setAttribute('aria-pressed', String(s.readerEnabled))
    cmd('reader-feed').disabled = !!s.activity || s.cpu.running || s.position >= s.tape.bytes.length
    cmd('punch-feed').disabled = s.recording !== 'device'
    cmd('pauseTape').disabled = !s.activity
    cmd('pauseTape').textContent = s.paused ? 'Resume' : 'Pause'
    draw()
  }
  reel.onchange = () => { s.mount(Number(reel.value)); ui.sync() }
  on('rewind', () => s.mount(s.reel))
  on('read', () => { s.start('load'); ui.focusTape(false) })
  on('printReel', () => { s.start('print'); ui.focusTape(true) })
  on('feed', () => { s.start('input'); ui.focusTape(true) })
  on('pauseTape', () => { s.paused = !s.paused })
  on('stopTape', () => s.stopTransfer())
  on('punch', () => { s.start('punch', draft()); ui.focusTape(false) })
  on('encode', () => { s.start('punch', draft()); ui.showPage('tapes') })
  on('asr', () => { s.record('asr'); ui.focusTape(true) })
  on('device', () => { s.record('device'); ui.focusTape(false) })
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
      ui.sync()
    } catch (e) { notice((e as Error).message) }
  }
  return render
}
