import { readLink, readShelf, shareSite, shareSource, updateShelf, type Listing } from './catalog'
import type { Program } from './computer'
import type { Session } from './session'
import type { BenchUI } from './workbench'

export function download(name: string, bytes: BlobPart) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' }))
  a.download = name.replace(/[^\w. -]/g, '-')
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 3000)
}

function fromListing(l: Listing, description: string): Program {
  return { id: '', name: l.title, source: l.source, instructions: l.instructions, description }
}

export function benchLibrary(ui: BenchUI, s: Session, id: string) {
  const { el, on, showPage, notice } = ui
  const key = id + '.library.v1'
  const title = el<HTMLInputElement>('label')
  const source = el<HTMLTextAreaElement>('source')
  const find = el<HTMLInputElement>('find')
  const file = el<HTMLInputElement>('sourceFile')
  const library = el<HTMLDialogElement>('library')
  let original = s.program
  let saved: Listing[] = []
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
      description: 'My listing', instructions: 'Press Run or step through the program in Memory.' }
  }
  function listing(p: Program): Listing {
    return { title: p.name, source: p.source, author: '', instructions: p.instructions }
  }
  function replace(p: Program, load: boolean, incoming = false) {
    if (draft() !== original && (source.value !== p.source || title.value !== p.name) &&
        !confirm('Replace the unsaved editor draft?')) return
    if (load) s.load(p)
    edit(p)
    library.close()
    showPage(load ? 'console' : 'editor')
    if (incoming) el('error').textContent = 'Shared listing. Review the source before assembling.'
  }
  function share(p: Program) {
    const suffix = p.id ? 'program=' + p.id : shareSource(listing(p))
    const url = shareSite() + '#' + id + '/' + suffix
    const fallback = () => window.prompt('Copy this program link', url)
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => {
      if (library.open) library.querySelector('h3')!.textContent = 'Program link copied'
      else notice('Program link copied.')
    }, fallback)
    else fallback()
  }
  function render() {
    const list = el('list')
    list.replaceChildren()
    const query = find.value.trim().toLowerCase()
    for (const p of [...saved.map(l => fromListing(l, 'Saved in this browser')), ...s.cpu.programs]) {
      if (!(p.name + ' ' + p.description + ' ' + p.instructions).toLowerCase().includes(query)) continue
      const article = document.createElement('article')
      const name = document.createElement('h4')
      const desc = document.createElement('p')
      const bar = document.createElement('div')
      bar.className = 'wb-buttons'
      name.textContent = p.name
      desc.textContent = p.description
      function option(label: string, action: () => void) {
        const b = document.createElement('button')
        b.textContent = label
        b.className = label === 'Load' ? 'primary' : 'outline'
        b.onclick = () => {
          try { action() } catch (e) { window.alert((e as Error).message) }
        }
        bar.append(b)
      }
      option('Load', () => replace(p, true))
      option('View source', () => replace(p, false))
      option('Share', () => share(p))
      if (!p.id) option('Delete', () => {
        if (confirm('Remove “' + p.name + '” from saved programs?')) {
          saved = updateShelf(localStorage, p.name, undefined, key)
          render()
        }
      })
      article.append(name, desc, bar)
      list.append(article)
    }
    if (!list.children.length) list.textContent = 'No matching programs.'
  }
  find.oninput = render
  function open() {
    library.querySelector('h3')!.textContent = 'Programs'
    find.value = ''
    try { saved = readShelf(localStorage, key) } catch { saved = [] }
    render()
    library.showModal()
    library.scrollTop = 0
  }
  for (const name of ['browse', 'programs', 'choose']) on(name, open)
  on('closeList', () => library.close())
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
  on('save', () => {
    const p = draft()
    if (readShelf(localStorage, key).some(l => l.title === p.name) &&
        !confirm('Replace the saved copy of “' + p.name + '”?')) return
    saved = updateShelf(localStorage, p.name, listing(p), key)
    edit(p)
    notice('Saved to this computer’s library.')
  })
  on('share', () => share(draft()))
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
    if (link.startsWith('program=')) {
      const p = s.cpu.programs.find(p => p.id === link.slice(8))
      if (!p) throw Error('Unknown program for this computer.')
      replace(p, true)
    } else if (link.startsWith('asm=')) {
      const entry = readLink('#' + link)
      if (entry) replace(fromListing(entry, 'Shared listing'), false, true)
    } else if (link) throw Error('Unknown program link.')
  }
  return { open, visit, draft }
}
