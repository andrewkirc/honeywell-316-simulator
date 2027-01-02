import './library.css'
import {
  personal,
  readShelf,
  shareLink,
  updateShelf,
  type LibraryEntry as Entry,
  type Listing,
} from './catalog'
import { showPackage, thumbnail, mediumName } from './packaging'
import { setupDrive, driveLabel } from './drive-ui'
import type { RemovableDrive } from './storage'
import type { DrivePreview } from './drive-model'

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const input = (id: string) => el<HTMLInputElement>(id)
const dialog = (id: string) => el<HTMLDialogElement>(id)
const text = (id: string, value: string) => {
  el(id).textContent = value
}
const error = (e: unknown) => (e instanceof Error ? e.message : String(e))

export function quickPicker<T>(
  button: HTMLButtonElement,
  list: HTMLElement,
  icon: (name: string) => SVGElement,
  options: () => { item: T; title: string; glyph: string; current: boolean }[],
  choose: (item: T) => void,
) {
  const picker = button.parentElement!
  function close() {
    list.hidden = true
    button.setAttribute('aria-expanded', 'false')
    document.removeEventListener('click', outside)
    document.removeEventListener('focusin', outside)
  }
  function outside(event: Event) {
    if (!picker.contains(event.target as Node)) close()
  }
  picker.addEventListener('keydown', event => {
    if (list.hidden) return
    if (event.key === 'Escape') {
      event.preventDefault()
      close()
      button.focus()
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const rows = Array.from(list.querySelectorAll('button'))
      const index = rows.indexOf(document.activeElement as HTMLButtonElement)
      rows[event.key === 'ArrowDown' ? (index + 1) % rows.length : (index <= 0 ? rows.length : index) - 1]?.focus()
    }
  })
  button.onclick = () => {
    if (!list.hidden) return close()
    list.replaceChildren(...options().map(({ item, title, glyph, current }) => {
      const row = document.createElement('button')
      const mark = document.createElement('span')
      mark.className = 'glyph'
      mark.append(icon(glyph))
      row.append(mark, title)
      row.setAttribute('aria-pressed', String(current))
      if (current) row.append(icon('check'))
      row.onclick = () => {
        close()
        button.focus({ preventScroll: true })
        if (!current) choose(item)
      }
      return row
    }))
    list.hidden = false
    button.setAttribute('aria-expanded', 'true')
    list.scrollIntoView({ block: 'nearest' })
    document.addEventListener('click', outside)
    document.addEventListener('focusin', outside)
  }
  return close
}

export interface Library {
  storage?: { drive: RemovableDrive; unit?: number; button: HTMLButtonElement; pause(): void; draft(): Listing; preview?(): DrivePreview | undefined }
  id: string
  name: string
  catalog: Entry[]
  tape?(source: string): Uint8Array
  load(entry: Entry): void | boolean
  inspect(entry: Entry): void | boolean
  saved(entry: Entry): void
  notice(message: string): void
}

function download(app: Library, entry: Entry, tape: boolean) {
  const data = tape && app.tape ? app.tape(entry.source).slice() : entry.source
  const blob = new Blob([data], { type: tape ? 'application/octet-stream' : 'text/plain;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = (entry.title.replace(/[^\w-]+/g, '-').slice(0, 64) || app.id) + (tape ? '.tap' : entry.language === 'basic' ? '.bas' : '.asm')
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

// One set of native dialogs serves every machine. A new route closes any
// active dialog before it can apply changes to the next computer.
export function setupLibrary() {
  const { open: drive, unsaved } = setupDrive(open)
  let app: Library
  const incoming = new Map<string, Entry>()
  const key = () => app.id + '.library.v1'
  const browser = dialog('library-dialog')
  const save = dialog('keep-dialog')
  const share = dialog('share-dialog')
  const search = input('find-program')
  const filters = Array.from(el('categories').querySelectorAll('button'))
  const rows = el('entries')
  const link = input('share-url')
  let category = 'All'
  let selected: Entry
  let saved: Entry[] = []
  let helpFor: Entry | undefined
  let shelfError = ''

  function read() {
    try {
      saved = readShelf(localStorage, key()).map((item) => personal(item, 'Saved'))
      shelfError = ''
    } catch {
      shelfError = 'Saved programs are unavailable. Check storage permissions or use source files.'
      saved = []
    }
  }

  function details(entry: Entry) {
    selected = entry
    showPackage(entry, app.name, app.catalog.indexOf(entry) + 1)
    text('entry-title', entry.title)
    text('entry-credit', entry.author ? 'By ' + entry.author : 'Author not listed')
    text('goal', entry.goal)
    text(
      'instructions',
      entry.instructions || 'View the source in Workbench, then load the program and press Run.',
    )
    el('forget').hidden = entry.category !== 'Saved'
    el('library-keep').hidden = entry.category !== 'Shared'
    for (const id of ['library-mount', 'package-mount']) {
      const mount = el(id)
      mount.hidden = !app.storage || !!app.storage.drive.system
      if (app.storage && !app.storage.drive.system) {
        const device = app.storage.drive
        const label = driveLabel(device)
        mount.querySelector('span')!.textContent = (entry.medium === device.kind ? 'Mount ' : 'Make ') + label
        mount.onclick = () => {
          try { drive(app, entry) } catch (e) {
            dialog('package-dialog').close()
            text('entry-error', error(e))
          }
        }
      }
    }
    el('library-load').querySelector('span')!.textContent =
      entry === helpFor ? 'Back to console' : 'Load program'
    el('library-load').querySelector('svg')!.style.display = entry === helpFor ? 'none' : ''
    text('entry-error', '')
    el('details').hidden = false
    el('details').scrollTop = 0
  }

  function showRows() {
    const query = search.value.trim().toLowerCase()
    filters.forEach((b) => b.setAttribute('aria-pressed', String(b.textContent === category)))
    const shared = incoming.get(app.id)
    const all = [...(shared ? [shared] : []), ...app.catalog, ...saved]
    const matches = all.filter(
      (item) =>
        (category === 'All' || item.category === category) &&
        [item.title, item.goal, item.author, item.instructions, mediumName(item), item.language ?? 'assembly'].some((s) => s.toLowerCase().includes(query)),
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
      const label = document.createElement('span')
      label.textContent = item.title
      const caption = document.createElement('small')
      caption.textContent = (item.language === 'basic' ? 'BASIC · ' : '') + (item.id ? mediumName(item) : item.category + ' listing')
      caption.setAttribute('aria-hidden', 'true')
      label.append(caption)
      b.append(thumbnail(item), label)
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
  function open(library: Library, categoryName = 'All', preview?: Entry, help = false) {
    app = library
    el('library-tape').hidden = !app.tape
    text('library-heading', app.name + ' · Program library')
    if (preview?.category === 'Shared') incoming.set(app.id, preview)
    read()
    helpFor = help ? preview : undefined
    category = categoryName
    search.value = ''
    selected = preview ?? app.catalog[0]
    browser.classList.toggle('show-entry', !!preview)
    showRows()
    if (!browser.open) browser.showModal()
    browser.scrollTop = 0
    if (preview) el('library-source').focus({ preventScroll: true })
  }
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
      if (app.load(selected) !== false) browser.close()
    } catch (e) {
      text('entry-error', error(e))
    }
  }
  el('library-source').onclick = () => {
    if (app.inspect(selected) !== false) browser.close()
  }
  el('library-tape').onclick = () => {
    try {
      download(app, selected, true)
    } catch (e) {
      text('entry-error', error(e))
    }
  }
  el('forget').onclick = () => {
    if (selected.category !== 'Saved' || !confirm('Delete “' + selected.title + '” from this browser?'))
      return
    try {
      updateShelf(localStorage, selected.title, undefined, key())
      read()
      browser.classList.remove('show-entry')
      showRows()
    } catch {
      text('entry-error', 'Could not delete this listing. Check browser storage.')
    }
  }

  let draft: Entry
  function keep(library: Library, entry: Entry) {
    app = library
    draft = entry
    input('listing-name').value = entry.title
    input('listing-author').value = entry.id ? '' : entry.author
    input('listing-notes').value = entry.instructions
    text('save-error', '')
    save.showModal()
    input('listing-name').select()
  }
  el('library-keep').onclick = () => keep(app, selected)
  el('save-listing').onsubmit = (event) => {
    event.preventDefault()
    const record: Listing = {
      title: input('listing-name').value.trim(),
      author: input('listing-author').value.trim(),
      instructions: input('listing-notes').value.trim(),
      source: draft.source,
      ...(draft.language && { language: draft.language }),
    }
    if (!record.title || !record.source.trim())
      return text('save-error', 'Enter a title and some source code.')
    try {
      if (
        readShelf(localStorage, key()).some((s) => s.title === record.title) &&
        !confirm('Replace the saved copy of “' + record.title + '”?')
      )
        return
      updateShelf(localStorage, record.title, record, key())
    } catch {
      return text('save-error', 'Could not save. Check browser storage or download the source file.')
    }
    save.close()
    const item = personal(record, 'Saved')
    if (browser.open) {
      incoming.delete(app.id)
      open(app, 'Saved')
      browser.classList.add('show-entry')
    } else {
      app.saved(item)
      app.notice('Saved to your library')
    }
  }

  function shareProgram(library: Library, entry: Entry) {
    el('share-tape').hidden = !library.tape
    el('share-asm').lastChild!.textContent = entry.language === 'basic' ? 'Save .bas' : 'Save .asm'
    text('share-name', entry.title)
    text('copy-note', '')
    try {
      link.value = shareLink(entry, library.id)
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
          download(library, entry, type === 'tape')
        } catch (e) {
          text('copy-note', error(e))
        }
      }
    share.showModal()
  }
  el('library-share').onclick = () => shareProgram(app, selected)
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

  function close() {
    for (const modal of [dialog('drive-dialog'), dialog('package-dialog'), share, save, browser]) if (modal.open) modal.close()
  }
  window.addEventListener('hashchange', close)
  return { open, keep, share: shareProgram, close, drive, unsaved }
}
