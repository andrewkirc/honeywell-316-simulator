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
  const fields = { title: p.name, source: p.source, author: p.author ?? '', instructions: p.instructions }
  return p.id ? { ...fields, id: p.id, category: p.category ?? 'Demos', goal: p.description,
    medium: p.medium, art: p.art, author: p.author ?? '3D Museum of Computing project' } : personal(fields, 'Saved')
}

export function benchLibrary(ui: BenchUI, s: Execution, entry: Exhibit, app: Museum) {
  const { el, on, showPage, notice, cmd } = ui
  const { programsUI } = app
  const title = el<HTMLInputElement>('label')
  const source = el<HTMLTextAreaElement>('source')
  const file = el<HTMLInputElement>('sourceFile')
  let original = s.program
  function edit(p: Program) {
    original = p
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
    if (draft() !== original && (source.value !== p.source || title.value !== p.name) &&
        !confirm('Replace the unsaved editor draft?')) return false
    if (load) s.load(p)
    edit(p)
    showPage(load ? 'console' : 'editor')
    return true
  }
  function program(item: LibraryEntry): Program {
    if (item.id) return s.cpu.programs.find(p => p.id === item.id)!
    return { id: '', name: item.title, source: item.source, description: item.goal,
      instructions: item.instructions, author: item.author }
  }
  const library: Library = {
    id: entry.id, name: entry.name, catalog: s.cpu.programs.map(listing),
    storage: s.cpu.drive && {
      get drive() { return s.cpu.drive! }, get unit() { return ui.unit?.() },
      button: cmd('drive'), draft: () => listing(draft()), preview: ui.preview,
      pause() { s.pause(); ui.sync() },
    },
    tape: s instanceof Session ? source => s.cpu.encodeTape(s.cpu.assemble(source)) : undefined,
    load: item => replace(program(item), true),
    inspect: item => replace(program(item), false),
    saved(item) {
      const saved = program(item)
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
  on('programs', open)
  on('browse', () => programsUI.open(library, 'Saved'))
  on('save', () => programsUI.keep(library, listing(draft())))
  on('share', () => programsUI.share(library, listing(draft())))
  on('shareLoaded', () => programsUI.share(library, listing(s.program)))
  on('assemble', () => {
    try {
      const p = draft()
      s.load(p)
      edit(p)
      showPage('console')
      notice('Loaded at ' + s.address(s.cpu.pc) + '.')
    } catch (e) {
      el('error').textContent = (e as Error).message
    }
  })
  on('download', () => download(draft().name + '.asm', source.value))
  on('file', () => file.click())
  file.onchange = async () => {
    const f = file.files?.[0]
    file.value = ''
    if (!f) return
    if (f.size > 1024 * 1024) return notice('Source files can be up to 1 MiB.')
    try {
      const text = await f.text()
      replace({ name: f.name.replace(/\.[^.]+$/, '').slice(0, 64), id: '', description: 'Imported source',
        source: text, instructions: 'Press Run to begin.' }, false)
    } catch { notice('Could not read the source file.') }
  }
  function visit(link: string) {
    if (link === 'drive' && library.storage) {
      programsUI.drive(library)
    } else if (link === 'library' || link === 'games') {
      programsUI.open(library, link === 'games' ? 'Games' : 'All')
    } else if (link.startsWith('program=')) {
      const p = s.cpu.programs.find(p => p.id === link.slice(8))
      if (!p) throw Error('Unknown program for this computer.')
      replace(p, true)
    } else if (link.startsWith('asm=')) {
      const shared = readLink('#' + link)
      if (shared) programsUI.open(library, 'All', shared)
    } else if (link) throw Error('Unknown program link.')
  }
  return { open, visit, draft, closeList, replace }
}
