import type { Program } from '../computer'
import type { MicroDrive } from '../micro-drive'
import type { BasicDisplay } from './io'
import { Basic } from './engine'
import { maxLine } from './syntax'

export function userProgram(source: string, name = 'Untitled BASIC'): Program {
  return { language: 'basic', id: '', name, source, description: 'BASIC listing',
    instructions: 'Choose Run or type RUN at the prompt. Edit the numbered lines to change the program.' }
}

// Keep the command line out of the interpreter. Only a command from the
// visitor can change a mounted image. A downloaded listing cannot issue a
// host SAVE, replace the editor or request the user's local files.
export class BasicConsole {
  readonly engine: Basic
  current = userProgram('')
  input = ''
  private clean = ''
  private previous = ''
  private elapsed = 0
  private readonly apple: boolean
  private readonly ok: string
  private untilPrompt = false

  constructor(readonly id: string, readonly io: BasicDisplay, private drives: MicroDrive[],
    private selected: () => number, private changed: (program: Program) => void) {
    this.engine = new Basic(io, id)
    this.apple = id === 'apple-ii'
    this.ok = this.apple ? ']' : id === 'osborne-1' ? 'Ok\n' : 'READY.\n'
  }

  get running() { return this.engine.state === 'running' }
  get waiting() { return this.engine.state === 'input' }
  get busy() { return this.running || this.waiting }
  get dirty() { return this.current.source !== this.clean }
  private prompt() {
    if (this.io.column()) this.io.print('\n')
    this.io.print(this.ok)
    this.io.cursor(true)
  }
  reset() {
    this.input = this.previous = ''
    this.untilPrompt = false
    this.engine.load(this.current.source)
    this.io.reset()
    this.io.print(({ 'pet-2001': 'COMMODORE PET 2001', c64: 'COMMODORE 64',
      'apple-ii': 'APPLE II', 'osborne-1': 'OSBORNE 1' } as Record<string,string>)[this.id] +
      '  /  MUSEUM BASIC\n\n')
    if (this.current.source) this.io.print(this.current.name.toUpperCase() + '\nTYPE RUN OR LIST.\n\n')
    else this.io.print('TRY  PRINT 2+2\nOR ENTER A NUMBERED LINE.\n\n')
    this.prompt()
  }
  // load() parses the entire file before replacing anything.
  load(program: Program, clean: boolean) {
    this.engine.load(program.source)
    this.current = { ...program, language: 'basic', source: this.engine.source() }
    if (clean) this.clean = this.current.source
    this.input = this.previous = ''
    this.untilPrompt = false
    this.io.reset()
    this.changed(this.current)
    if (this.current.source) this.io.print(this.current.name.toUpperCase() + '\nTYPE RUN OR LIST.\n\n')
    this.prompt()
  }
  saved(program: Program) {
    this.clean = program.source
    this.current = program
    this.changed(program)
  }
  private edited() {
    const source = this.engine.source()
    if (source === this.current.source) return
    this.current = userProgram(source, source ? this.current.name : undefined)
    this.changed(this.current)
  }
  // BASIC file names are case insensitive. An append preserves previous copies.
  // Locate the newest matching record on LOAD. Support Osborne B: and C64 ,8.
  private media(command: string) {
    const m = /^(SAVE|LOAD|DIR|CATALOG)(?:\s*"([^"]*)"|\s+([^",]+?))?(?:\s*,\s*(\d+)(?:\s*,\s*1)?)?$/i.exec(command)
    if (!m) return false
    const op = m[1].toUpperCase()
    let name = (m[2] ?? m[3] ?? '').trim()
    let unit = this.selected()
    if (this.id === 'osborne-1' && /^[AB]:/i.test(name)) {
      unit = name[0].toUpperCase() === 'B' ? 1 : 0
      name = name.slice(2).trim()
    }
    if (m[4] && Number(m[4]) !== (this.id === 'c64' ? 8 : 1)) throw Error('DEVICE NOT PRESENT')
    const drive = this.drives[unit]
    if (!drive?.mounted) throw Error('DEVICE NOT READY')
    const volume = drive.volume
    if (op === 'SAVE') {
      if (!this.current.source) throw Error('NO PROGRAM')
      if (drive.protected) throw Error('WRITE PROTECTED')
      name ||= this.current.name
      if (name.length > 64) throw Error('FILE NAME TOO LONG')
      const { source, author, instructions } = this.current
      volume.write({ language: 'basic', title: name, source, author: author ?? '', instructions })
      this.saved({ ...this.current, name, id: '' })
      this.io.print('SAVED ' + name.toUpperCase() + '\n')
    } else {
      const { files, error } = volume.catalog()
      if (error) throw Error('READ ERROR')
      const listings = files.filter(f => f.language === 'basic')
      if (op === 'LOAD' && name !== '$') {
        const item = [...listings].reverse().find(f => !name || f.title.toUpperCase() === name.toUpperCase())
        if (!item) throw Error('FILE NOT FOUND')
        this.load({ ...userProgram(item.source, item.title), author: item.author, instructions: item.instructions }, true)
        drive.seek(Math.min(drive.capacity - 1, item.start + item.blocks))
      } else {
        this.io.print('BASIC FILES\n')
        for (const item of listings) this.io.print(' "' + item.title.toUpperCase() + '"\n')
        if (!listings.length) this.io.print('NO BASIC FILES\n')
      }
      drive.transfers++
    }
    return true
  }

  // Echo through the native screen editor, including changes made by a
  // mobile keyboard that replaces a whole word in one input event.
  edit(text: string) {
    if (this.running) return
    const next = text.replace(/[^\x20-\x7e]/g, '').slice(0, maxLine)
    let same = 0
    while (same < next.length && next[same] === this.input[same]) same++
    this.io.print('\b'.repeat(this.input.length - same) + next.slice(same).toUpperCase())
    this.input = next
    this.io.cursor(true)
  }

  key(byte: number) {
    if (byte === 3 || byte === 27) return this.stop()
    if (this.running) return this.io.key(byte)
    if (byte === 13) this.submit(this.input)
    else if (byte === 8 || byte === 127 || byte === 20) this.edit(this.input.slice(0, -1))
    else if (byte === 30 && !this.waiting) this.edit(this.previous)
    else if (byte >= 32 && byte <= 126) this.edit(this.input + String.fromCharCode(byte))
  }

  submit(line: string) {
    if (this.running) return
    if (line.length > maxLine) throw Error('Line too long. Use up to ' + maxLine + ' characters.')
    const wasInput = this.waiting
    this.edit(line)
    line = this.input
    this.io.cursor(false)
    this.io.print('\n')
    this.input = ''
    const command = line.trim()
    if (!wasInput) {
      if (command) this.previous = command
      try {
        if (this.media(command)) {
          if (!/^LOAD\b/i.test(command) || command.includes('$')) this.prompt()
          return
        }
      } catch (e) {
        this.io.print('?' + (e as Error).message.toUpperCase() + '\n')
        this.prompt()
        return
      }
    }
    this.untilPrompt = wasInput || !/^\d/.test(command)
    this.engine.submit(line)
    if (this.running) this.engine.tick(8)
    this.after()
  }
  private after() {
    if (this.running) return
    if (!this.waiting) {
      this.edited()
      if (this.untilPrompt || this.apple || this.engine.error) this.prompt()
    }
    this.io.cursor(true)
    this.untilPrompt = false
    this.elapsed = 0
  }
  advance(seconds: number) {
    if (!this.running) return
    this.elapsed += Math.max(0, Math.min(.1, seconds)) * 1500
    const budget = Math.floor(this.elapsed)
    this.elapsed -= budget
    if (budget) this.engine.tick(budget)
    this.after()
  }
  stop() {
    this.io.cursor(false)
    if (this.busy) {
      if (this.io.column()) this.io.print('\n')
      this.engine.stop()
    } else this.io.print('\n')
    this.input = ''
    this.untilPrompt = true
    this.after()
  }
}
