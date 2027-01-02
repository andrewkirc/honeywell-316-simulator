import { personal, readLink, type LibraryEntry } from './catalog'
import { quickPicker, type Library } from './library-ui'
import type { Program } from './computer'
import { Session, type Execution } from './session'
import type { BenchUI, Museum } from './workbench'
import type { Exhibit } from './exhibits-registry'

export function download(name: string, bytes: BlobPart) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' }))
  a.download = name.replace(/[^\w. -]/g, '-')
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 3000)
}

export function programIcon(p: Program) {
  return p.art || p.id || (p.source ? 'custom' : 'tape')
}

function listing(p: Program): LibraryEntry {
  const fields = { ...(p.language && { language: p.language }), title: p.name, source: p.source, author: p.author ?? '', instructions: p.instructions }
  return p.id ? { ...fields, id: p.id, category: p.category ?? 'Demos', goal: p.description,
    medium: p.medium, art: p.art, author: p.author ?? '3D Museum of Computing project' } : personal(fields, 'Saved')
}

export interface BasicShelf {
  programs: Program[]
  active: boolean
  select(active: boolean): void
  pause(): void
  replace(program: Program, load: boolean): boolean
  saved(program: Program): void
  draft(): Program
}

export function benchLibrary(ui: BenchUI, s: Execution, entry: Exhibit, app: Museum, basic?: BasicShelf) {
  const { el, on, showPage, notice, cmd } = ui
  const { programsUI } = app
  const title = el<HTMLInputElement>('label')
  const source = el<HTMLTextAreaElement>('source')
  const file = el<HTMLInputElement>('sourceFile')
  const programs = basic ? [...s.cpu.programs, ...basic.programs] : s.cpu.programs
  let original = s.program
  // Assembling keeps the draft in memory only. Downloads count as a copy.
  let assembled = false, downloaded = ''
  function edit(p: Program) {
    original = p
    assembled = false
    title.value = p.name
    source.value = p.source
    el('error').textContent = ''
  }
  edit(s.program)
  function draft(): Program {
    if (title.value === original.name && source.value === original.source) return original
    return { id: '', source: source.value, name: title.value.trim() || 'Untitled',
      description: 'My listing', author: original.id ? '' : original.author,
      instructions: original.id ? 'Run the program or step through it in Workbench.' : original.instructions }
  }
  function replace(p: Program, load: boolean) {
    if (p.language === 'basic') {
      if (!basic) throw Error('BASIC is unavailable on this computer.')
      return basic.replace(p, load)
    }
    if (draft() !== original && (source.value !== p.source || title.value !== p.name) &&
        !confirm('Replace the unsaved editor draft?')) return false
    if (load) s.load(p)
    else basic?.select(false)
    edit(p)
    showPage(load ? 'console' : 'editor')
    return true
  }
  function program(item: LibraryEntry): Program {
    if (item.id) return programs.find(p => p.id === item.id)!
    return { id: '', language: item.language, name: item.title, source: item.source, description: item.goal,
      instructions: item.instructions, author: item.author }
  }
  const library: Library = {
    id: entry.id, name: entry.name, catalog: programs.map(listing),
    storage: s.cpu.drive && {
      get drive() { return s.cpu.drive! }, get unit() { return ui.unit?.() },
      button: cmd('drive'), draft: () => listing(basic?.active ? basic.draft() : draft()), preview: ui.preview,
      pause() { if (basic?.active) basic.pause(); else if (ui.suspend) ui.suspend(); else s.pause(); ui.sync() },
    },
    tape: s instanceof Session ? source => s.cpu.encodeTape(s.cpu.assemble(source)) : undefined,
    load: item => replace(program(item), true),
    inspect: item => replace(program(item), false),
    saved(item) {
      const saved = program(item)
      if (basic && saved.language === 'basic') return basic.saved(saved)
      edit(saved)
      if (!s.program.id && s.program.source === saved.source) s.program = saved
    },
    notice,
  }
  const list = el('quick-list')
  list.id = entry.id + '-programs'
  cmd('choose').setAttribute('aria-controls', list.id)
  const closeList = quickPicker(cmd('choose'), list, app.icon, () => {
    const options = [...s.cpu.programs]
    if (!s.program.id) options.push(s.program)
    return options.map(item => ({ item, title: item.name, glyph: programIcon(item), current: s.program === item }))
  }, item => replace(item, true))
  const open = () => programsUI.open(library)
  for (const name of ['drive', 'tapeDrive']) {
    cmd(name).hidden = !library.storage
    on(name, () => programsUI.drive(library))
  }
  el('drive-help').hidden = !library.storage
  if (library.storage?.drive.system) el('drive-help').textContent =
    'The RK05 holds a live UNIX filesystem. Choose Drive to inspect blocks, download a disk image or mount a fresh copy. Save assembly listings through the library or paper tape. Save work inside UNIX to a disk image before closing the page.'
  on('programs', open)
  on('browse', () => programsUI.open(library, 'Saved'))
  on('save', () => programsUI.keep(library, listing(draft())))
  on('share', () => programsUI.share(library, listing(draft())))
  on('shareLoaded', () => programsUI.share(library, listing(basic?.active ? basic.draft() : s.program)))
  on('assemble', () => {
    try {
      const p = draft()
      const changed = assembled || p !== original
      s.load(p)
      edit(p)
      assembled = changed
      showPage('console')
      notice('Loaded at ' + s.address(s.cpu.pc) + '.')
    } catch (e) {
      el('error').textContent = (e as Error).message
    }
  })
  on('download', () => {
    download(draft().name + '.asm', source.value)
    downloaded = source.value
  })
  on('file', () => file.click())
  file.onchange = async () => {
    const f = file.files?.[0]
    file.value = ''
    if (!f) return
    if (f.size > 1024 * 1024) return notice('Source files can be up to 1 MiB.')
    try {
      const text = await f.text()
      replace({ language: basic && /\.bas$/i.test(f.name) ? 'basic' : undefined, name: f.name.replace(/\.[^.]+$/, '').slice(0, 64), id: '', description: 'Imported source',
        source: text, instructions: 'Press Run to begin.' }, false)
    } catch { notice('Could not read the source file.') }
  }
  function visit(link: string) {
    if (link === 'drive' && library.storage) {
      programsUI.drive(library)
    } else if (link === 'library' || link === 'games') {
      programsUI.open(library, link === 'games' ? 'Games' : 'All')
    } else if (link.startsWith('program=')) {
      const p = programs.find(p => p.id === link.slice(8))
      if (!p) throw Error('Unknown program for this computer.')
      replace(p, true)
    } else if (link.startsWith('asm=') || (basic && link.startsWith('bas='))) {
      const shared = readLink('#' + link)
      if (shared) programsUI.open(library, 'All', shared)
    } else if (link) throw Error('Unknown program link.')
  }
  return { open, visit, draft, closeList, replace,
    unsaved: () => ((assembled || draft() !== original) && source.value !== downloaded) ||
      (!!library.storage && programsUI.unsaved(library.storage.drive)),
    saveBasic: (p: Program) => programsUI.keep(library, listing(p)),
    shareBasic: (p: Program) => programsUI.share(library, listing(p)),
  }
}
