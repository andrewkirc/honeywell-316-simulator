import type { Program } from '../computer'
import type { Micro } from '../micro'
import type { MicroDrive } from '../micro-drive'
import type { BenchUI, Museum } from '../workbench'
import { download, type benchLibrary } from '../bench-library'
import { BasicConsole, userProgram } from './console'
import { composing } from '../typing'
import { basicExamples } from './examples'
import { makeDisplay } from './host'
import { petscii } from '../petscii'
import './workspace.css'

type Shelf = ReturnType<typeof benchLibrary>
const help = 'Type PRINT 2+2 and press Return. Begin a line with a number to store it.'

export class BasicWorkspace {
  readonly programs: Program[]
  readonly terminal: BasicConsole
  private readonly title: HTMLInputElement
  private readonly source: HTMLTextAreaElement
  private readonly picker: HTMLSelectElement
  private readonly note: HTMLElement
  private readonly error: HTMLElement
  private readonly keys: HTMLInputElement
  private readonly placeholder: string
  private edited = false
  private started = false
  private blink?: number
  private on = false
  private visible = false
  private savedDraft?: Program

  constructor(private root: HTMLDialogElement, id: string, readonly machine: Micro, drives: MicroDrive[],
    private ui: BenchUI, app: Museum, library: () => Shelf, private activate: (on: boolean) => void,
    private powerOn: () => void) {
    const { el, cmd, on } = ui
    this.programs = basicExamples(id)
    this.keys = el('key')
    this.placeholder = this.keys.placeholder
    this.terminal = new BasicConsole(id, makeDisplay(id, machine), drives, () => ui.unit?.() ?? 0,
      p => this.edit(p))

    const mode = document.createElement('div')
    mode.className = 'language-mode'
    mode.setAttribute('role','group')
    mode.setAttribute('aria-label','Console mode')
    mode.innerHTML = `<button data-cmd="program-mode" aria-pressed="true">Programs</button>
      <button data-cmd="basic" aria-pressed="false">BASIC</button>`
    root.querySelector('.try-label')!.replaceWith(mode)
    const strip = document.createElement('div')
    strip.className = 'basic-strip'
    strip.innerHTML = `<div class="wb-row">
        <strong>BASIC</strong>
        <select data-el="basic-example" aria-label="BASIC examples"></select>
      </div>
      <p data-el="basic-note"></p>`
    root.querySelector('.try-program')!.after(strip)
    this.picker = el<HTMLSelectElement>('basic-example')
    this.picker.add(new Option('Try an example…', ''))
    for (const p of this.programs) this.picker.add(new Option(p.name, p.id))
    this.note = el('basic-note')
    this.note.textContent = help
    this.picker.onchange = () => {
      const program = this.programs.find(p => p.id === this.picker.value)
      this.picker.value = ''
      if (program) {
        try { this.replace(program, true) } catch (e) { ui.notice((e as Error).message) }
      }
    }
    cmd('restart').insertAdjacentHTML('afterend', `<button class="outline" data-cmd="basic-list">List</button>
      <button class="outline" data-cmd="basic-edit"><i data-icon="code"></i>Edit</button>`)
    const editor = document.createElement('div')
    editor.className = 'wb-page basic-editor'
    editor.dataset.page = 'basic'
    editor.hidden = true
    editor.innerHTML = `
      <div class="wb-row">
        <span class="wb-kicker">BASIC · Numbered lines</span>
        <button class="plain" data-cmd="basic-new">New</button>
        <button class="plain" data-cmd="basic-file">Open .bas</button>
      </div>
      <input type="file" accept=".bas,.txt,text/plain" hidden data-el="basic-file">
      <input data-el="basic-title" maxlength="64" aria-label="BASIC program title" placeholder="Program title">
      <textarea data-el="basic-source" aria-label="BASIC source" wrap="off" maxlength="65536" autocomplete="off"
        autocapitalize="characters" spellcheck="false" autocorrect="off"
        placeholder="10 FOR I=1 TO 5&#10;20 PRINT I,I*I&#10;30 NEXT I"></textarea>
      <p role="alert" data-el="basic-error"></p>
      <div class="wb-buttons">
        <button class="primary" data-cmd="basic-run"><i data-icon="play"></i>Run BASIC</button>
        <button class="outline" data-cmd="basic-load">Load</button>
        <button class="outline" data-cmd="basic-download"><i data-icon="save"></i>.bas</button>
        <button class="outline" data-cmd="basic-disk"></button>
      </div>
      <div class="row shelf-actions">
        <button class="plain" data-cmd="basic-save"><i data-icon="bookmark"></i>Save to library</button>
        <button class="plain" data-cmd="basic-browse"><i data-icon="library"></i>Library</button>
        <button class="plain" data-cmd="basic-share"><i data-icon="share"></i>Share</button>
      </div>
      <p>Return to Try it for the prompt. A line number by itself deletes that line. Use LIST to see your program or NEW to clear it.</p>`
    root.querySelector('[data-page=editor]')!.after(editor)
    this.title = el('basic-title')
    this.source = el('basic-source')
    this.error = el('basic-error')
    this.source.oninput = this.title.oninput = () => { this.edited = true; this.error.textContent = '' }
    this.source.onkeydown = e => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault()
        cmd('basic-run').click()
      }
    }
    const file = el<HTMLInputElement>('basic-file')
    file.onchange = async () => {
      const f = file.files?.[0]
      file.value = ''
      if (!f) return
      if (f.size > 65536) return ui.notice('BASIC files can be up to 64 KiB.')
      try {
        const text = await f.text()
        if (!root.open) return
        this.replace(userProgram(text, f.name.replace(/\.(bas|txt)$/i,'').slice(0,64)), false)
      } catch { ui.notice('Could not read the BASIC listing.') }
    }
    on('program-mode', () => this.select(false))
    on('basic', () => { this.select(true); this.focus() })
    on('basic-edit', () => ui.showPage('editor'))
    on('basic-list', () => this.command('LIST'))
    on('basic-file', () => file.click())
    on('basic-new', () => {
      if (this.discard()) {
        this.terminal.load(userProgram(''), true)
        this.source.focus()
      }
    })
    on('basic-run', () => { app.mechanics.effect('button'); this.execute(true) })
    on('basic-load', () => this.execute(false))
    on('basic-disk', () => cmd('drive').click())
    on('basic-browse', () => cmd('browse').click())
    on('basic-save', () => library().saveBasic(this.nonempty()))
    on('basic-share', () => library().shareBasic(this.nonempty()))
    on('basic-download', () => {
      const draft = this.nonempty()
      download(draft.name + '.bas', draft.source)
    })
    const tips = document.createElement('details')
    tips.className = 'basic-tips'
    tips.innerHTML = `<summary>BASIC commands</summary>
      <p>Type these lines one at a time. Press Return after each line.</p>
      <pre>10 FOR I=1 TO 5\n20 PRINT I,I*I\n30 NEXT I\nRUN</pre>
      <p>LIST shows the program. Enter 20 by itself to delete line 20. Use Edit for a full listing or to open a .bas file. Break interrupts a program and CONT continues it.</p>
      <p>On the mounted medium, SAVE "DEMO" appends a copy. DIR lists BASIC files and LOAD "DEMO" reads the latest copy. Save the image to keep those files after closing the page.</p>`
    if (this.terminal.io.petscii) tips.insertAdjacentHTML('beforeend', '<p>' + (id === 'c64'
      ? 'On the 3D keyboard, tap Shift or the Commodore key before a letter to type its graphic. Ctrl or the Commodore key with a number from 1 to 8 changes the ink. Shift with CLR/HOME clears the screen. LOAD "*",8 loads the first BASIC listing on the disk.'
      : 'On the 3D keyboard, tap Shift before a key to type its graphic. Shift with CLR/HOME clears the screen. OFF/RVS starts reverse letters, and Shift with OFF/RVS ends them.') + '</p>')
    root.querySelector('.try-printer')!.append(tips)
    cmd('basic-disk').textContent = drives[0].kind === 'cassette' ? 'Cassette' : 'Disk'
    this.keys.maxLength = 1024
    this.keys.setAttribute('autocorrect', 'off')
    this.keys.addEventListener('paste', e => {
      if (!this.active || this.terminal.busy) return
      const text = e.clipboardData?.getData('text')
      if (!text || !/[\r\n]/.test(text.trim())) return
      e.preventDefault()
      if (text.length > 65536) return ui.notice('Paste up to 64 KiB of BASIC source.')
      // Never run text from the clipboard automatically.
      const input = this.keys.value
      if (this.replace(userProgram(text.replace(/\r\n?/g,'\n').trim()), false) && input) this.terminal.edit('')
    })
    this.edit(this.terminal.current)
  }
  get active() { return this.on }
  private focus() {
    if (matchMedia('(pointer:fine)').matches) this.keys.focus({ preventScroll: true })
  }
  private edit(p: Program) {
    this.edited = false
    this.savedDraft = undefined
    this.title.value = p.name
    this.source.value = p.source
    this.error.textContent = ''
    this.root.querySelector('.basic-strip strong')!.textContent = p.source ? p.name : 'BASIC prompt'
    this.note.textContent = p.source ? p.brief ?? p.instructions : help
  }
  unsaved() {
    return this.edited ? this.savedDraft?.source !== this.source.value || this.savedDraft.name !== this.title.value
      : this.terminal.dirty
  }
  private discard() { return !this.unsaved() || confirm('Replace the unsaved BASIC listing?') }
  draft() {
    return this.edited ? userProgram(this.source.value, this.title.value.trim() || 'Untitled BASIC')
      : this.terminal.current
  }
  private nonempty() {
    const draft = this.draft()
    if (!draft.source.trim()) throw Error('Enter a numbered BASIC program first.')
    return draft
  }
  saved(p: Program) {
    if (this.edited) {
      this.title.value = p.name
      this.savedDraft = p
    } else this.terminal.saved(p)
    this.ui.notice('Saved to your library')
  }
  replace(p: Program, load: boolean) {
    if (!this.discard()) return false
    if (load) {
      this.powerOn()
      this.terminal.load(p, true)
    } else {
      this.pause()
      this.edit(p)
      this.edited = true
      this.savedDraft = p
    }
    this.started ||= load
    this.select(true)
    this.ui.showPage(load ? 'console' : 'editor')
    return true
  }
  select(on: boolean) {
    if (this.on === on) return
    this.on = on
    if (on && !this.started) {
      this.terminal.reset()
      this.started = true
    }
    this.root.classList.toggle('basic-mode', on)
    this.ui.cmd('program-mode').setAttribute('aria-pressed', String(!on))
    this.ui.cmd('basic').setAttribute('aria-pressed', String(on))
    this.keys.placeholder = on ? 'Type a BASIC command' : this.placeholder
    this.keys.setAttribute('aria-label', on ? 'BASIC command or input' : 'Computer keyboard')
    this.keys.value = on ? this.terminal.input : ''
    if (!on) this.pause()
    this.activate(on)
  }
  pause() {
    if (this.terminal.running) this.terminal.stop()
  }
  private apply() {
    if (!this.edited) return true
    try {
      const draft = this.nonempty()
      const saved = this.savedDraft
      const matches = saved?.name === draft.name && saved?.source === draft.source
      this.terminal.load(matches ? saved : draft, matches)
      return true
    } catch (e) {
      this.ui.showPage('editor')
      this.error.textContent = (e as Error).message
      this.source.focus()
      return false
    }
  }
  private execute(run: boolean) {
    if (!this.apply()) return
    if (!this.terminal.current.source) { this.error.textContent = 'Start each BASIC line with a number.'; return }
    if (this.terminal.busy) this.terminal.stop()
    this.powerOn()
    this.ui.showPage('console')
    if (run) this.command('RUN')
    this.focus()
  }
  command(text: string) {
    if (!this.apply()) return
    if (this.terminal.busy) this.terminal.stop()
    if (text === 'RUN' && !this.terminal.current.source) {
      if (this.terminal.input) this.terminal.key(13)
      else this.ui.notice('Enter a numbered program or choose an example first.')
      this.focus()
      return
    }
    this.terminal.submit(text)
    this.focus()
  }
  key(byte: number) {
    const advice = this.apply() && this.terminal.key(byte)
    if (advice) this.ui.notice(advice)
  }
  input(value: string) {
    if (!this.apply()) return
    // Only fold ASCII. Full case mapping would turn π into another letter.
    const next = value.replace(/[a-z]/g, c => c.toUpperCase()).replace(/[“”]/g,'"').replace(/[‘’]/g,"'")
    if (this.terminal.running) {
      for (const c of (this.terminal.io.petscii ? petscii(next) : next).slice(0,128)) this.terminal.key(c.charCodeAt(0))
    } else this.terminal.edit(next)
  }
  update(power: boolean) {
    if (this.active) {
      const t = this.terminal
      this.ui.cmd('basic-list').disabled = !power || t.busy
      this.ui.cmd('shareLoaded').disabled = !this.source.value.trim()
      this.keys.placeholder = t.waiting ? 'Type your answer' : t.running ? 'Type to the program' : 'Type a BASIC command'
      if (this.keys.value !== t.input && !composing(this.keys)) this.keys.value = t.input
    } else this.ui.cmd('shareLoaded').disabled = false
    const show = power && this.active && !this.terminal.running && this.root.open
    if (show && !this.blink) {
      this.terminal.io.cursor(this.visible = true)
      this.blink = window.setInterval(() => {
        if (document.hidden || !this.root.open) return
        this.terminal.io.cursor(this.visible = !this.visible)
        this.ui.sync()
      }, 500)
    } else if (!show && this.blink) {
      clearInterval(this.blink)
      this.blink = undefined
      this.terminal.io.cursor(false)
    }
  }
}
