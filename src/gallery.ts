import { setPoster } from './placeholder'
import { renderHistory } from './history'
import './gallery.css'
import { definition } from './builtins'
import { workbench, type Museum } from './workbench'
import type { Exhibit, MachineTool } from './exhibits-registry'

const el = (id: string) => document.getElementById(id)!
const dialog = (id: string) => el(id) as HTMLDialogElement
const route = () => location.hash.slice(1).split('/')
const listHash = '#gallery/list'
const inGallery = () => location.hash === '#gallery' || location.hash === listHash
export const startsInGallery = !!definition(route()[0]) ||
  inGallery() || (import.meta.env.MODE === 'gallery' && !location.hash)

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

export function setupGallery(app: Museum & {
  pause: () => void
  returnToHost: () => void
  console: () => void
  history: () => void
  programs: () => void
  tapes: () => void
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
  function replace(hash: string) {
    try { history.replaceState(null, '', hash) }
    catch { location.hash = hash }
  }
  function returnToGallery(list = false) {
    active?.close()
    active = undefined
    if (guest.open) guest.close()
    enter()
    document.title = museumTitle
    const hash = list ? listHash : '#gallery'
    if (location.hash !== hash) replace(hash)
    if (list) {
      // A trip home should not overwrite the visitor's saved layout preference.
      layout(true)
      gallery.scrollTop = 0
      el('gallery-heading').focus({ preventScroll: true })
    }
  }

  // Reuse the gallery's title and artwork in every full-screen exhibit.
  const home = gallery.querySelector<HTMLAnchorElement>('.museum-name')!
  home.onclick = event => {
    if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    returnToGallery(true)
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
    active?.close()
    active = sessions.get(entry.id) ?? workbench(app, entry, def, returnToGallery, museumLink())
    sessions.set(entry.id, active)
    document.title = entry.name + ' · ' + museumTitle
    if (!link && location.hash !== '#' + entry.id) replace('#' + entry.id)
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
      if (mode === 'grid' && location.hash === listHash) replace('#gallery')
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
      if (entry.history) replace('#' + entry.id + '/history')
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
    if (!built) {
      grid.replaceChildren(...machines.map(card))
      try {
        layout(localStorage.getItem(storageKey) === 'list')
      } catch {
        layout(false)
      }
      built = true
    }
    document.title = museumTitle
    gallery.showModal()
    app.pause()
  }

  function leave(next?: () => void) {
    active?.close()
    active = undefined
    for (const d of [guide, details, guest, gallery]) if (d.open) d.close()
    document.title = consoleTitle
    if (inGallery()) replace('#h316')
    app.returnToHost()
    next?.()
  }

  el('gallery-guide').onclick = () => guide.showModal()
  gallery.oncancel = (event) => {
    event.preventDefault()
    leave()
  }
  function visit() {
    const [id, link] = route()
    const entry = machines.find(m => m.id === id && definition(id))
    if (entry) {
      enter()
      openMachine(entry, undefined, link)
    } else if (inGallery()) returnToGallery(location.hash === listHash)
    else if (gallery.open) leave()
  }
  window.addEventListener('hashchange', visit)
  if (startsInGallery) {
    enter()
    if (location.hash) visit()
  }
  return machines.find(m => m.id === 'h316')!
}
