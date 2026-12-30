import './tape-controls.css'
import { oct } from './cpu'
import { library, type Job, type Machine } from './machine'
import {
  bootstrapDemo,
  checkBootstrap,
  keyInLoader,
  maxFrames,
  sourceFrames,
  tapeSource,
  type Destination,
  type Reel,
} from './paper-tape'
import { downloadTapeSvg, printTape, tapePageCount } from './tape-print'

const routes: Record<Destination, [string, string]> = {
  load: [
    'Load program',
    'Read the source, assemble it and replace the program in core. Press Run in Console to start.',
  ],
  list: ['Print listing', 'Copy the tape to the paper roll. Use Read paper to see the complete listing.'],
  input: [
    'Send to computer',
    'Feed seven-bit characters to the running program. Try Teletype echo with the Line test tape.',
  ],
  raw: [
    'Send raw bytes',
    'Feed all eight channels to device 04. Run a program that reads with INA 4 or INA 1004.',
  ],
  boot: [
    'Boot from tape',
    'Replace core with the key-in loader and run from 0001. The 316 demo leaves 316 in A (octal 000474).',
  ],
}

const symbols: Record<number, string> = {
  0: 'NUL',
  7: 'BEL',
  8: 'BS',
  9: 'TAB',
  10: 'LF',
  13: 'CR',
  17: 'XON',
  19: 'XOFF',
  32: 'SP',
  127: 'DEL',
}

// A magnified strip. Track 8 is uppermost, with the smaller drive holes
// between tracks 4 and 3. The red gate sits on the last completed frame.
function drawStrip(canvas: HTMLCanvasElement, bytes: number[], cursor: number) {
  const ctx = canvas.getContext('2d')!
  const { width: w, height: h } = canvas
  const pitch = h / 10
  ctx.clearRect(0, 0, w, h)
  const tint = ctx.createLinearGradient(0, 0, 0, h)
  for (const [y, color] of [
    [0, '#d7bd8f'],
    [0.04, '#f7e7c0'],
    [0.62, '#fff2d5'],
    [1, '#ecd4a3'],
  ] as const)
    tint.addColorStop(y, color)
  ctx.fillStyle = tint
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = '#ae34161c'
  ctx.fillRect(w / 2 - pitch / 2, 0, pitch, h)
  ctx.beginPath()
  for (let col = -21; col <= 21; col++) {
    const frame = bytes[cursor + col] ?? 0
    for (let row = 0; row < 9; row++) {
      if (row !== 5 && !(frame & (1 << (row < 5 ? 7 - row : 8 - row)))) continue
      const x = w / 2 + col * pitch
      const y = (row + 1.08) * pitch
      const r = (row === 5 ? 0.23 : 0.36) * pitch
      ctx.moveTo(x + r, y)
      ctx.arc(x, y, r, 0, Math.PI * 2)
    }
  }
  ctx.strokeStyle = '#b79763'
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.fillStyle = '#2d2924'
  ctx.fill()
  ctx.strokeStyle = '#ce402b'
  ctx.lineWidth = 3
  ctx.strokeRect(w / 2 - pitch / 2, 0, pitch, h)
}

export function setupTape(
  m: Machine,
  controls: {
    load: (job: Job, source?: string, boot?: boolean) => void
    render: () => void
    showConsole: () => void
    run: () => void
    draft: () => string
    click: () => void
    fast: () => boolean
    mode: (mode: 'line' | 'local') => void
    notice: (message: string) => void
  },
) {
  const tape = m.tape
  const el = <T extends HTMLElement = HTMLElement>(name: string) =>
    document.getElementById('tape-' + name) as T
  const button = (name: string) => el<HTMLButtonElement>(name)
  const text = (name: string, value: string) => {
    if (el(name).textContent !== value) el(name).textContent = value
  }
  const selector = el<HTMLSelectElement>('reel')
  const route = el<HTMLSelectElement>('route')
  const from = el<HTMLSelectElement>('from')
  const file = el<HTMLInputElement>('file')
  const shelf: Reel[] = [
    tape.reel,
    bootstrapDemo(),
    {
      name: 'Line test · HELLO 316',
      bytes: Array.from('HELLO 316\r', (c) => c.charCodeAt(0) | 128),
      destination: 'input',
    },
    ...Object.values(library).map(
      (job): Reel => ({ name: job.title, bytes: sourceFrames(job.source), destination: 'load' }),
    ),
  ]
  function showReel() {
    selector.replaceChildren(...shelf.map(({ name }, i) => new Option(name, String(i))))
    selector.value = String(shelf.indexOf(tape.reel))
    route.value = tape.reel.destination
    text('message', '')
  }
  showReel()

  function report(error: unknown) {
    const reason = error instanceof Error ? error.message : String(error)
    text('message', reason)
    if (document.getElementById('tape')!.hidden) controls.notice(reason)
  }
  function command(fn: () => void) {
    try {
      controls.click()
      text('message', '')
      fn()
    } catch (error) {
      report(error)
    }
    controls.render()
  }
  function listen(id: string, fn: () => void) {
    button(id).onclick = () => command(fn)
  }
  function startRead() {
    const destination = route.value as Destination
    if (m.ttyMode === 'off' || (destination !== 'list' && m.ttyMode !== 'line'))
      return report(
        destination === 'list' ? 'Select Line or Local first.' : 'Set the teletype to Line first.',
      )
    if ((destination === 'boot' || destination === 'load') && !m.power)
      return report('Turn the computer on first.')
    if (destination === 'boot') {
      checkBootstrap(tape.bytes)
      controls.load('custom', keyInLoader, true)
      m.run()
    }
    if (destination === 'load') m.pause()
    tape.read(destination)
  }
  let serial = 0
  function punch() {
    if (m.ttyMode === 'off') return report('Select Line or Local to punch a tape.')
    const editor = from.value === 'editor'
    const record = from.value === 'output'
    const name = editor
      ? 'Draft'
      : record
        ? 'Printout'
        : m.program === 'custom'
          ? 'Custom program'
          : library[m.program].title
    const bytes = record ? undefined : sourceFrames(editor ? controls.draft() : m.source)
    tape.punch(name + ' · ' + ++serial, bytes, record ? 'list' : 'load')
    shelf.push(tape.reel)
    showReel()
  }
  function stop() {
    if (tape.activity === 'read' && tape.reel.destination === 'boot') m.pause()
    tape.stop()
    if (!tape.bytes.length) {
      shelf.pop()
      tape.mount(shelf.at(-1)!)
      showReel()
      text('message', 'No frames punched.')
    }
  }
  function complete() {
    if (tape.mode === 'punch') {
      text('message', 'Tape ready · ' + tape.bytes.length + ' frames')
      return
    }
    if (tape.reel.destination === 'list') {
      text('message', 'Listing complete · choose Read paper to see the printout.')
    }
    if (tape.reel.destination !== 'load') return
    try {
      const src = tapeSource(tape.bytes)
      // Restore the guided UI only for an exact match to a supplied listing.
      const builtIn = Object.entries(library).find(([, job]) => tapeSource(sourceFrames(job.source)) === src)
      controls.load((builtIn?.[0] as Job) ?? 'custom', src)
      controls.notice('Loaded ' + m.image.words.size + ' words at ' + oct(m.cpu.pc, 4))
    } catch (error) {
      report(error)
    }
  }

  listen('read', startRead)
  listen('punch', punch)
  listen('pause', () => {
    tape.paused = !tape.paused
  })
  listen('stop', stop)
  listen('rewind', () => tape.rewind())
  listen('jam', () => {
    tape.jammed = !tape.jammed
  })
  listen('finish', () => {
    const listing = tape.activity === 'read' && tape.reel.destination === 'list'
    if (tape.advance(m, Infinity)) {
      if (listing) m.paper.advance(Infinity)
      complete()
    }
  })
  listen('cpu', () => {
    if (m.ttyMode !== 'line' && tape.activity !== 'record') controls.mode('line')
    else if (tape.activity === 'record' || m.running) controls.showConsole()
    else controls.run()
  })
  selector.onchange = () =>
    command(() => {
      tape.mount(shelf[selector.selectedIndex])
      showReel()
    })
  route.onchange = () =>
    command(() => {
      tape.reel.destination = route.value as Destination
    })
  from.onchange = () => controls.render()
  button('open').onclick = () => file.click()
  file.onchange = async () => {
    const selected = file.files?.[0]
    file.value = ''
    if (!selected) return
    if (selected.size > maxFrames) return report('Choose a tape of at most 65,536 frames.')
    try {
      const bytes = Array.from(new Uint8Array(await selected.arrayBuffer()))
      const reel: Reel = { name: selected.name, bytes, destination: 'list' }
      if (/\.(asm|src|s)$/i.test(selected.name) || (bytes.includes(0o223) && bytes.includes(0o377)))
        reel.destination = 'load'
      if (bytes.find((byte) => byte !== 0) === 0o20) reel.destination = 'boot'
      tape.mount(reel)
      shelf.push(reel)
      showReel()
      controls.render()
    } catch (error) {
      report(error)
    }
  }
  button('save').onclick = () => {
    const link = document.createElement('a')
    link.download = tape.reel.name.replace(/\.tap$/i, '').replace(/[^\w.-]+/g, '-') + '.tap'
    link.href = URL.createObjectURL(
      new Blob([new Uint8Array(tape.bytes)], { type: 'application/octet-stream' }),
    )
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }
  button('svg').onclick = () => downloadTapeSvg(tape.bytes, tape.reel.name)
  button('print-open').onclick = () => printTape(tape.bytes, tape.reel.name)

  let previous: number[] | undefined
  let lastFrame = -1
  function update() {
    const { activity, position, bytes, active, total, reel, jammed, paused } = tape
    const recording = activity === 'record'
    const stream = tape.streaming
    const wait = active ? tape.waiting(m) : ''
    const state =
      wait ||
      (recording
        ? 'Recording'
        : activity === 'punch'
          ? 'Punching'
          : active
            ? 'Reading'
            : position === total
              ? 'End of tape'
              : position
                ? 'Stopped'
                : 'Ready')
    const status = el('status')
    status.hidden = !active
    if (active && status.querySelector('span')!.textContent !== 'Tape · ' + state)
      status.querySelector('span')!.textContent = 'Tape · ' + state
    if (document.getElementById('tape')!.hidden) return
    selector.disabled = button('open').disabled = active
    el('busy').hidden = !active
    el('ready').hidden = el('make').hidden = el('export').hidden = active
    button('rewind').disabled = active || !position
    text('speed', controls.fast() ? '8× · 80 cps' : '1× · 10 cps')
    text('length', (total / 10).toFixed(1) + ' in')
    text('state', state)
    text('counter', recording ? position + ' frames' : position + ' / ' + total)
    el('progress').style.width = (total && !recording ? (position / total) * 100 : 0) + '%'
    const cursor = position - 1
    if (previous !== bytes || lastFrame !== cursor) {
      previous = bytes
      lastFrame = cursor
      drawStrip(el<HTMLCanvasElement>('window'), bytes, cursor)
      const frame = bytes[cursor] ?? 0
      const ch = frame & 127
      const glyph = symbols[ch] ?? (ch < 32 ? 'CTRL' : String.fromCharCode(ch))
      text('bits', position ? frame.toString(2).padStart(8, '0') + '  ·  ' + oct(frame, 3) : 'BINARY  ·  OCT')
      text('char', position ? glyph : 'ASCII')
    }
    if (active) {
      button('pause').disabled = jammed
      text('pause', paused ? 'Resume' : 'Pause')
      button('finish').hidden = recording || stream
      button('finish').disabled = !!wait
      button('jam').hidden = recording || paused
      text('jam', jammed ? 'Clear jam' : 'Simulate jam')
      const disconnected = m.ttyMode !== 'line' && !recording
      el('cpu').hidden =
        !recording &&
        !stream &&
        m.ttyMode !== 'off' &&
        !(activity === 'read' && reel.destination === 'load' && (m.running || disconnected))
      text('cpu', disconnected ? 'Select Line' : recording || m.running ? 'Console' : 'Run CPU')
      text(
        'operation',
        jammed
          ? 'Clear the jam to continue at this frame.'
          : recording
            ? 'Type locally or run a printing program. Stop to keep the tape.'
            : stream
              ? 'Device 04 · one frame per input request. Check the result in Console.'
              : activity === 'punch'
                ? 'Punching source. Stop keeps a partial strip.'
                : routes[reel.destination][1],
      )
    } else {
      const [action, hint] = routes[reel.destination]
      const label = button('read').querySelector('span')!
      if (label.textContent !== action) label.textContent = action
      if (reel.destination === 'boot' && position === total && m.source === keyInLoader) {
        text(
          'message',
          (m.cpu.error || (m.running ? 'Running' : m.phase === 'halted' ? 'Halted' : 'Paused')) +
            ' · A = ' +
            oct(m.cpu.a) +
            ' (' +
            m.cpu.a +
            ' decimal)',
        )
      }
      text('hint', hint)
      const sheets = tapePageCount(total)
      text('sheets', sheets + (sheets === 1 ? ' sheet' : ' sheets'))
      text(
        'punch-hint',
        from.value === 'output'
          ? 'Capture the next characters printed, including controls.'
          : from.value === 'editor'
            ? 'Punch the current editor text, including unsaved changes.'
            : 'Create a source tape from ' +
              (m.program === 'custom' ? 'your loaded listing' : library[m.program].title) +
              '.',
      )
    }
  }
  function physical(action: string) {
    command(() => {
      if (action === 'tape-free' && tape.activity !== 'punch' && tape.activity !== 'record') {
        if (tape.active) stop()
        tape.rewind()
      }
      if (action === 'tape-stop' && tape.activity === 'read') tape.paused = true
      if (action === 'tape-start') {
        if (tape.activity === 'read') tape.paused = false
        else if (!tape.active) startRead()
      }
      if (action === 'tape-off' && tape.mode === 'punch' && tape.active) stop()
      if (action === 'tape-on' && !tape.active) {
        from.value = 'output'
        punch()
      }
    })
  }
  return { update, complete, physical }
}
