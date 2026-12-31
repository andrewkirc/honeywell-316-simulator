import './library.css'
import {
  catalog,
  personal,
  readLink,
  readShelf,
  shareLink,
  updateShelf,
  type Entry,
  type Listing,
} from './catalog'
import { illustration } from './jackets'
import { sourceFrames } from '../machines/h316/tapes'

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const input = (id: string) => el<HTMLInputElement>(id)
const dialog = (id: string) => el<HTMLDialogElement>(id)
const text = (id: string, value: string) => {
  el(id).textContent = value
}
const error = (e: unknown) => (e instanceof Error ? e.message : String(e))

function download(entry: Entry, tape: boolean) {
  const data = tape ? new Uint8Array(sourceFrames(entry.source)) : entry.source
  const blob = new Blob([data], { type: tape ? 'application/octet-stream' : 'text/plain;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = (entry.title.replace(/[^\w-]+/g, '-').slice(0, 64) || 'H316') + (tape ? '.tap' : '.asm')
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

export function setupLibrary(app: {
  icon: (name: string) => SVGElement
  loaded: () => Entry
  draft: () => Entry
  load: (entry: Entry) => void
  inspect: (entry: Entry) => void
  saved: (entry: Entry) => void
  notice: (message: string) => void
}) {
  const browser = dialog('library-dialog')
  const save = dialog('keep-dialog')
  const share = dialog('share-dialog')
  const search = input('find-program')
  const filters = Array.from(el('categories').querySelectorAll('button'))
  const rows = el('entries')
  const link = input('share-url')
  let category = 'All'
  let selected = catalog[0]
  let saved: Entry[] = []
  let incoming: Entry | undefined
  let helpFor: Entry | undefined
  let shelfError = ''

  function read() {
    try {
      saved = readShelf(localStorage).map((item) => personal(item, 'Saved'))
      shelfError = ''
    } catch {
      shelfError = 'Saved programs are unavailable. Check storage permissions or use .asm files.'
      saved = []
    }
  }

  function details(entry: Entry) {
    selected = entry
    const [paper, ink, art] = illustration(entry)
    const sleeve = el('sleeve')
    sleeve.style.backgroundColor = paper
    sleeve.style.setProperty('--ink-color', ink)
    document.getElementById('art')!.innerHTML = art
    text('entry-title', entry.title)
    sleeve.classList.toggle('long-title', entry.title.length > 23)
    text(
      'series',
      entry.id ? 'H316  /  ' + String(catalog.indexOf(entry) + 1).padStart(2, '0') : 'H316  /  ASM',
    )
    text(
      'entry-type',
      entry.category === 'Games'
        ? 'Game'
        : entry.category === 'Demos'
          ? 'Demonstration'
          : entry.category + ' program',
    )
    text('entry-credit', entry.author ? 'By ' + entry.author : 'Author not listed')
    text('goal', entry.goal)
    text(
      'instructions',
      entry.instructions || 'Inspect the assembly in Editor, then load the program and press Run.',
    )
    el('forget').hidden = entry.category !== 'Saved'
    el('library-keep').hidden = entry.category !== 'Shared'
    el('library-load').querySelector('span')!.textContent =
      entry === helpFor ? 'Back to console' : 'Load program'
    el('library-load').querySelector('svg')!.style.display = entry === helpFor ? 'none' : ''
    text('entry-error', '')
    el('details').hidden = false
  }

  function showRows() {
    const query = search.value.trim().toLowerCase()
    filters.forEach((b) => b.setAttribute('aria-pressed', String(b.textContent === category)))
    const all = [...(incoming ? [incoming] : []), ...catalog, ...saved]
    const matches = all.filter(
      (item) =>
        (category === 'All' || item.category === category) &&
        [item.title, item.goal, item.author, item.instructions].some((s) => s.toLowerCase().includes(query)),
    )
    rows.replaceChildren()
    el('empty-shelf').hidden = !!matches.length
    if (!matches.length) {
      el('details').hidden = true
      browser.classList.remove('show-entry')
      el('empty-shelf').textContent =
        category === 'Saved' && !saved.length
          ? shelfError || 'In Editor, choose Save to library to keep a listing in this browser.'
          : 'No matches. Try another search or category.'
      return
    }
    details(matches.includes(selected) ? selected : matches[0])
    for (const item of matches) {
      const b = document.createElement('button')
      const glyph = document.createElement('span')
      glyph.className = 'glyph'
      glyph.append(app.icon(item.id ?? 'custom'))
      const label = document.createElement('span')
      label.textContent = item.title
      b.append(glyph, label)
      b.setAttribute('aria-pressed', String(selected === item))
      b.onclick = () => {
        details(item)
        for (const row of rows.children) row.setAttribute('aria-pressed', String(row === b))
        browser.classList.add('show-entry')
        browser.scrollTop = 0
        if (matchMedia('(max-width: 660px)').matches) el('back-to-shelf').focus()
      }
      rows.append(b)
    }
    rows.scrollTop = 0
  }
  function open(categoryName: string, preview?: Entry, help = false) {
    read()
    helpFor = help ? preview : undefined
    category = categoryName
    search.value = ''
    selected = preview ?? catalog[0]
    browser.classList.toggle('show-entry', !!preview)
    showRows()
    if (!browser.open) browser.showModal()
    browser.scrollTop = 0
    if (preview) el('library-source').focus({ preventScroll: true })
  }
  el('browse').onclick = () => open('All')
  el('browse-saved').onclick = () => open('Saved')
  el('back-to-shelf').onclick = () => {
    browser.classList.remove('show-entry')
    rows.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus()
  }
  search.oninput = showRows
  for (const button of filters)
    button.onclick = () => {
      category = button.textContent!
      showRows()
    }
  el('library-load').onclick = () => {
    if (selected === helpFor) return browser.close()
    try {
      app.load(selected)
      browser.close()
    } catch (e) {
      text('entry-error', error(e))
    }
  }
  el('library-source').onclick = () => {
    app.inspect(selected)
    browser.close()
  }
  el('library-tape').onclick = () => {
    try {
      download(selected, true)
    } catch (e) {
      text('entry-error', error(e))
    }
  }
  el('forget').onclick = () => {
    if (selected.category !== 'Saved' || !confirm('Delete “' + selected.title + '” from this browser?'))
      return
    try {
      updateShelf(localStorage, selected.title)
      read()
      browser.classList.remove('show-entry')
      showRows()
    } catch {
      text('entry-error', 'Could not delete this listing. Check browser storage.')
    }
  }

  let draft: Entry
  function keep(entry: Entry) {
    draft = entry
    input('listing-name').value = entry.title
    input('listing-author').value = entry.id ? '' : entry.author
    input('listing-notes').value = entry.instructions
    text('save-error', '')
    save.showModal()
    input('listing-name').select()
  }
  el('keep').onclick = () => keep(app.draft())
  el('library-keep').onclick = () => keep(selected)
  el('save-listing').onsubmit = (event) => {
    event.preventDefault()
    const record: Listing = {
      title: input('listing-name').value.trim(),
      author: input('listing-author').value.trim(),
      instructions: input('listing-notes').value.trim(),
      source: draft.source,
    }
    if (!record.title || !record.source.trim())
      return text('save-error', 'Enter a title and some assembly source.')
    try {
      if (
        readShelf(localStorage).some((s) => s.title === record.title) &&
        !confirm('Replace the saved copy of “' + record.title + '”?')
      )
        return
      updateShelf(localStorage, record.title, record)
    } catch {
      return text('save-error', 'Could not save. Check browser storage or download an .asm file.')
    }
    save.close()
    const item = personal(record, 'Saved')
    if (browser.open) {
      incoming = undefined
      open('Saved')
      browser.classList.add('show-entry')
    } else {
      app.saved(item)
      app.notice('Saved to your library')
    }
  }

  function shareProgram(entry: Entry) {
    text('share-name', entry.title)
    text('copy-note', '')
    try {
      link.value = shareLink(entry)
      text(
        'share-note',
        entry.id
          ? 'This opens the built-in program, ready to run. Current progress stays here.'
          : 'Anyone with this link can read the source, author and notes. The program opens for review. No account is required.',
      )
    } catch (e) {
      link.value = ''
      text('share-note', error(e))
    }
    el('copy-link').hidden = link.hidden = !link.value
    for (const type of ['asm', 'tape'])
      el('share-' + type).onclick = () => {
        try {
          download(entry, type === 'tape')
        } catch (e) {
          text('copy-note', error(e))
        }
      }
    share.showModal()
  }
  el('library-share').onclick = () => shareProgram(selected)
  el('share').onclick = () => shareProgram(app.loaded())
  el('share-editor').onclick = () => shareProgram(app.draft())
  el('copy-link').onclick = async () => {
    try {
      await navigator.clipboard.writeText(link.value)
      text('copy-note', 'Link copied')
    } catch {
      link.focus()
      link.select()
      text('copy-note', 'Link selected. Use Copy to put it on your clipboard.')
    }
  }
  link.onclick = () => link.select()

  function visit(firstVisit: boolean) {
    try {
      if (location.hash === '#library' || location.hash === '#games') {
        open(location.hash === '#games' ? 'Games' : 'All')
        return
      }
      const entry = readLink(location.hash)
      if (!entry) return
      if (entry.id && firstVisit) {
        app.load(entry)
      } else {
        if (!entry.id) incoming = entry
        open('All', entry)
      }
    } catch (e) {
      app.notice(error(e))
    }
  }
  visit(true)
  window.addEventListener('hashchange', () => visit(false))
  return () => open('All', app.loaded(), true)
}
