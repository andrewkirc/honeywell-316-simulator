import { setPoster } from './placeholder'
import { renderHistory } from './history'
import { indexCollection } from './collection'
import './gallery.css'
import { fromGallery, pushHash, replaceHash } from './address'
import { definition } from './builtins'
import { workbench, type Museum } from './workbench'
import type { Exhibit, MachineTool } from './exhibits-registry'

const el = (id: string) => document.getElementById(id)!
const dialog = (id: string) => el(id) as HTMLDialogElement
const route = () => location.hash.slice(1).split('/')
const listHash = '#gallery/list'
// The gallery edition also opens here without a fragment.
const inGallery = () => location.hash === '#gallery' || location.hash === listHash ||
  (import.meta.env.MODE === 'gallery' && !location.hash)
export const startsInGallery = !!definition(route()[0]) || inGallery()

function span(className: string, text = '') {
  const item = document.createElement('span')
  item.className = className
  item.textContent = text
  return item
}

function portrait(entry: Exhibit) {
  const art = span('gallery-art')
  art.dataset.color = entry.color || 'green'
  const img = new Image()
  img.alt = ''
  setPoster(img, entry)
  art.append(img)
  if (entry.year) art.append(span('gallery-year', String(entry.year)))
  return art
}

function setupCollection(
  gallery: HTMLDialogElement, machines: Exhibit[], card: (entry: Exhibit) => HTMLElement, icon: Museum['icon'],
) {
  const grid = el('computers')
  const heading = gallery.querySelector('.gallery-heading')!
  const count = span('gallery-count')
  count.setAttribute('role', 'status')
  heading.querySelector('p')!.append(count)

  const field = span('gallery-search')
  const search = document.createElement('input')
  search.id = 'gallery-search'
  search.type = 'search'
  search.autocomplete = 'off'
  search.spellcheck = false
  search.placeholder = 'Search by name, year, CPU or history'
  search.setAttribute('aria-label', 'Search computers by name, year, CPU, hardware or history')
  search.setAttribute('aria-keyshortcuts', '/')
  search.setAttribute('aria-controls', grid.id)
  const clear = document.createElement('button')
  clear.setAttribute('aria-label', 'Clear search')
  clear.append(icon('x'))
  const key = document.createElement('kbd')
  key.textContent = '/'
  field.append(icon('search'), search, key, clear)

  function select(id: string, label: string) {
    const wrapper = span(id)
    const menu = document.createElement('select')
    menu.id = id
    menu.setAttribute('aria-label', label)
    menu.setAttribute('aria-controls', grid.id)
    wrapper.append(menu, icon('down'))
    return { wrapper, menu }
  }
  const category = select('gallery-category', 'Filter by category')
  const sort = select('gallery-sort', 'Sort computers')
  sort.menu.append(new Option('Oldest first', 'year'), new Option('Name A–Z', 'name'))
  const filters = document.createElement('div')
  filters.className = 'gallery-filters'
  filters.setAttribute('role', 'group')
  filters.setAttribute('aria-label', 'Filter by category')
  heading.querySelector('.gallery-views')!.before(field, filters, category.wrapper, sort.wrapper)

  const index = indexCollection(machines)
  const cards = new Map(machines.map(entry => [entry, card(entry)]))
  const choices = ['', ...index.categories].map(value => {
    const button = document.createElement('button')
    const number = span('gallery-number')
    button.append((value || 'All') + ' ', number)
    button.setAttribute('aria-controls', grid.id)
    button.onclick = () => {
      category.menu.value = value
      update()
    }
    filters.append(button)
    const option = new Option('', value)
    category.menu.append(option)
    return { value, button, number, option }
  })
  const empty = document.createElement('div')
  empty.className = 'gallery-empty'
  const message = document.createElement('h3')
  message.textContent = 'No matching computers'
  const hint = document.createElement('p')
  const reset = document.createElement('button')
  reset.append(icon('reset'), 'Show all computers')
  empty.append(message, hint, reset)
  grid.after(empty)

  function update() {
    const selected = category.menu.value
    const { matches, counts } = index.search(search.value, selected, sort.menu.value === 'name' ? 'name' : 'year')
    for (const { value, button, number, option } of choices) {
      const n = String(counts.get(value) ?? 0)
      button.setAttribute('aria-pressed', String(value === selected))
      if (number.textContent !== n) {
        number.textContent = n
        option.text = (value || 'All categories') + ' (' + n + ')'
      }
    }
    const total = machines.length
    const shown = matches.length === total ? total : matches.length + ' of ' + total
    const label = shown + (total === 1 ? ' computer' : ' computers')
    if (count.textContent !== label) count.textContent = label
    key.hidden = !!search.value
    clear.hidden = !search.value
    empty.hidden = !!matches.length
    if (!matches.length) hint.textContent = counts.get('')
      ? 'Try another category or clear your search.'
      : 'Try a different name, year or keyword.'
    // Reuse each article, its decoded poster and all of its original actions.
    const items = matches.map(entry => cards.get(entry)!)
    if (items.length !== grid.childElementCount || items.some((item, i) => grid.children[i] !== item))
      grid.replaceChildren(...items)
  }
  function clearSearch() {
    search.value = ''
    update()
    search.focus()
  }
  search.oninput = category.menu.onchange = sort.menu.onchange = update
  clear.onclick = clearSearch
  reset.onclick = () => {
    category.menu.value = ''
    clearSearch()
  }
  gallery.addEventListener('keydown', event => {
    if (event.isComposing || event.ctrlKey || event.altKey || event.metaKey) return
    if (event.key === 'Escape' && event.target === search && search.value) {
      event.preventDefault()
      clearSearch()
    } else if (event.key === '/' && event.target !== search && !(event.target instanceof HTMLSelectElement)) {
      event.preventDefault()
      search.focus()
      search.select()
    }
  })
  update()
}

export function setupGallery(app: Museum & {
  pause: () => void
  returnToHost: () => void
  console: () => void
  history: () => void
  programs: () => void
  tapes: () => void
  unsaved: () => boolean
}) {
  const gallery = dialog('gallery')
  const guide = dialog('museum-guide')
  const details = dialog('exhibit-dialog')
  const guest = dialog('guest-console')
  const grid = el('computers')
  const museumTitle = document.title
  const consoleTitle = 'Honeywell 316 Simulator · ' + museumTitle
  document.title = consoleTitle
  const machines: Exhibit[] = JSON.parse(el('machines').textContent!)
  const storageKey = 'core-memory.gallery.layout'
  let built = false
  const sessions = new Map<string, ReturnType<typeof workbench>>()
  let active: ReturnType<typeof workbench> | undefined
  let scroll = 0
  // Set while the browser steps back to the gallery's own history entry.
  let returning: { list: boolean } | undefined
  const go = (hash: string) => (inGallery() ? pushHash : replaceHash)(hash)
  function goHome(list = false) {
    if (returning) return
    if (!fromGallery()) return returnToGallery(list)
    returning = { list }
    history.back()
  }
  function returnToGallery(list = false, top = list) {
    active?.close()
    app.mechanics.select('gallery')
    active = undefined
    if (guest.open) guest.close()
    enter()
    document.title = museumTitle
    replaceHash(list ? listHash : '#gallery')
    // A trip home should not overwrite the visitor's saved layout preference.
    if (list) layout(true)
    if (top) {
      gallery.scrollTop = 0
      el('gallery-heading').focus({ preventScroll: true })
    }
  }

  // Ask before closing a page that holds unsaved work. Visitors who stay in
  // the gallery never register the handler, which can disable page caching.
  function warn(event: BeforeUnloadEvent) {
    if (app.unsaved() || [...sessions.values()].some(s => s.unsaved())) event.preventDefault()
  }
  const guardWork = () => window.addEventListener('beforeunload', warn)

  // Reuse the gallery's title and artwork in every full-screen exhibit.
  const home = gallery.querySelector<HTMLAnchorElement>('.museum-name')!
  home.onclick = event => {
    if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    goHome(true)
  }
  function museumLink() {
    const link = home.cloneNode(true) as HTMLAnchorElement
    link.onclick = home.onclick
    return link
  }
  const hostLink = museumLink()
  hostLink.id = 'gallery-open'
  document.querySelector('body > header h1')!.append(hostLink)
  guest.querySelector('h1')!.append(museumLink())

  function openMachine(entry: Exhibit, tool?: MachineTool, link?: string) {
    const def = definition(entry.id)!
    guardWork()
    active?.close()
    active = sessions.get(entry.id) ?? workbench(app, entry, def, goHome, museumLink())
    sessions.set(entry.id, active)
    document.title = entry.name + ' · ' + museumTitle
    if (!link) go('#' + entry.id)
    active.open(tool, link)
  }

  function layout(list: boolean) {
    grid.classList.toggle('as-list', list)
    el('gallery-grid').setAttribute('aria-pressed', String(!list))
    el('gallery-list').setAttribute('aria-pressed', String(list))
  }

  for (const mode of ['grid', 'list']) {
    el('gallery-' + mode).onclick = () => {
      layout(mode === 'list')
      if (mode === 'grid' && location.hash === listHash) replaceHash('#gallery')
      try {
        localStorage.setItem(storageKey, mode)
      } catch {
        // Local files can still switch views without storage.
      }
    }
  }

  function inspect(entry: Exhibit) {
    el('exhibit-name').textContent = entry.name
    el('exhibit-preview').replaceChildren(portrait(entry))
    el('exhibit-summary').textContent = entry.summary
    renderHistory(el('exhibit-history'), entry, app.icon)
    el('exhibit-display').hidden = !!entry.html
    const play = el('exhibit-console')
    play.hidden = !entry.html || guest.open
    play.onclick = () => {
      details.close()
      openGuest(entry)
    }
    el('exhibit-credit').textContent = entry.author + ' · ' + entry.license
    const source = el('exhibit-source') as HTMLAnchorElement
    source.hidden = !entry.source
    if (entry.source) source.href = entry.source
    else source.removeAttribute('href')
    details.showModal()
    details.scrollTop = 0
  }

  function openGuest(entry: Exhibit, tool?: MachineTool) {
    // Each opt-in guest gets its own document, keyboard scope and lifetime.
    const frame = document.createElement('iframe')
    // Only pass the requested view. The guest owns all software and media.
    frame.name = 'core-memory:' + (tool ?? 'console')
    frame.title = entry.name
    frame.setAttribute('sandbox', 'allow-scripts')
    frame.srcdoc = entry.html!
    el('guest-name').textContent = entry.name
    el('guest-history').hidden = !entry.history
    el('guest-history').onclick = () => inspect(entry)
    guest.append(frame)
    guest.showModal()
    guest.addEventListener('close', () => frame.remove(), { once: true })
  }

  function card(entry: Exhibit) {
    const host = entry.id === 'h316'
    const native = host || !!definition(entry.id)
    const item = document.createElement('article')
    item.className = 'machine-card'
    item.dataset.machine = entry.id
    item.setAttribute('aria-label', entry.name)
    const art = portrait(entry)
    const info = span('gallery-info')
    const specs = [entry.bits && entry.bits + '-bit', entry.memory].filter(Boolean)
    if (specs.length) info.append(span('gallery-spec', specs.join('  /  ')))
    info.append(span('gallery-name', entry.name), span('gallery-intro', entry.intro || entry.summary))
    const actions = span('gallery-actions')
    const action = document.createElement('button')
    action.className = 'gallery-action'
    action.textContent = !entry.history && (native || entry.html) ? 'Open console' : 'View exhibit'
    action.setAttribute('aria-label', action.textContent + ' · ' + entry.name)
    action.append(app.icon('launch'))
    actions.append(action)
    item.append(art, info, actions)
    action.onclick = () => {
      if (!native) {
        if (entry.history || !entry.html) inspect(entry)
        else openGuest(entry)
        return
      }
      // Selecting a card opens the story. Bare machine links still open the console.
      if (entry.history) go('#' + entry.id + '/history')
      if (host) leave(entry.history ? app.history : app.console)
      else openMachine(entry, undefined, entry.history ? 'history' : undefined)
    }
    for (const tool of entry.tools ?? []) {
      const shortcut = document.createElement('button')
      const native = host || definition(entry.id)
      const name = tool === 'programs' ? 'Programs' : native ? 'Peripherals' : 'Tapes'
      shortcut.dataset.tool = tool
      shortcut.className = 'machine-tool'
      shortcut.title = entry.name + ' · ' + name
      shortcut.setAttribute('aria-label', entry.name + ' ' + name)
      shortcut.append(app.icon(tool === 'programs' ? 'library' : native ? 'cable' : 'tape'), name)
      shortcut.onclick = () => host ? leave(app[tool]) :
        definition(entry.id) ? openMachine(entry, tool) : openGuest(entry, tool)
      actions.append(shortcut)
    }
    return item
  }

  function enter() {
    if (gallery.open) return
    // Browser Back can leave the Honeywell console with a dialog in front.
    for (const open of document.querySelectorAll<HTMLDialogElement>('dialog[open]')) open.close()
    if (!built) {
      setupCollection(gallery, machines, card, app.icon)
      try {
        layout(localStorage.getItem(storageKey) === 'list')
      } catch {
        layout(false)
      }
      built = true
    }
    document.title = museumTitle
    gallery.showModal()
    gallery.scrollTop = scroll
    app.pause()
    app.mechanics.select('gallery')
  }

  function leave(next?: () => void) {
    active?.close()
    active = undefined
    guardWork()
    if (gallery.open) scroll = gallery.scrollTop
    for (const d of [guide, details, guest, gallery]) if (d.open) d.close()
    document.title = consoleTitle
    if (inGallery()) pushHash('#h316')
    app.returnToHost()
    next?.()
  }

  el('gallery-guide').onclick = () => guide.showModal()
  // The gallery is the front door, so Escape has nowhere to go. An idle exhibit
  // returns here. Nested dialogs, and exhibits that use the key, come first.
  // closedby also stops browsers that force a dialog shut on a second Escape.
  gallery.setAttribute('closedby', 'none')
  gallery.oncancel = event => event.preventDefault()
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented || !gallery.open) return
    const exhibit = document.querySelector('.workbench[open]')
    for (const open of document.querySelectorAll('dialog[open]')) if (open !== gallery && open !== exhibit) return
    event.preventDefault()
    if (exhibit) goHome()
  })
  function visit() {
    const [id, link] = route()
    const home = returning
    returning = undefined
    const entry = machines.find(m => m.id === id && definition(id))
    if (entry) {
      enter()
      openMachine(entry, undefined, link)
    } else if (inGallery()) {
      // Stepping back with the browser keeps the visitor's place in the list.
      if (home) returnToGallery(home.list)
      else returnToGallery(location.hash === listHash, location.hash === listHash && !active && gallery.open)
    } else if (gallery.open) leave()
  }
  window.addEventListener('hashchange', visit)
  if (startsInGallery) {
    enter()
    if (location.hash) visit()
  } else guardWork()
  return machines.find(m => m.id === 'h316')!
}
