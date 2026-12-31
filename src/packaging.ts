import './packaging.css'
import { illustration } from './jackets'
import { mediaObject } from './media-objects'
import type { LibraryEntry, Medium } from './catalog'

const names: Record<Medium, string> = {
  reel: 'Magnetic tape reel', paper: 'Punched paper tape', dectape: 'DECtape reel',
  floppy: '8-inch floppy disk', magazine: 'Magazine type-in', listing: 'Printed listing',
}
const notes: Record<Medium, string> = {
  reel: 'A large open reel of magnetic tape sits beside the program box. The simulator uses paper tape for transfers.',
  dectape: 'The wide hub and narrow rim distinguish this small DECtape reel. The simulated reader takes paper tape.',
  paper: 'The row of small holes guides the tape through the reader. The larger holes carry data.',
  floppy: 'An 8-inch diskette sits inside a flexible black jacket. This simulator uses paper tape for transfers.',
  magazine: 'Readers typed published listings into their computers by hand. Choose View source to try editing this one.',
  listing: 'The holes along the edges fed continuous paper through a printer. The sheet shows an excerpt from this listing.',
}

function medium(entry: LibraryEntry) {
  return entry.id ? entry.medium ?? 'paper' : 'listing'
}
export function mediumName(entry: LibraryEntry) {
  return names[medium(entry)]
}

// Only local vector drawings go into the markup. All listing data, including
// text printed on the covers, labels and continuous stationery, uses textContent.
function cover(node: HTMLElement, entry: LibraryEntry) {
  const [paper, ink, art] = illustration(entry.art ?? entry.id)
  node.style.setProperty('--stock', paper)
  node.style.setProperty('--print-ink', ink)
  node.querySelector('svg')!.innerHTML = art
}

export function thumbnail(entry: LibraryEntry) {
  const node = document.createElement('span')
  node.className = 'mini-cover'
  node.setAttribute('aria-hidden', 'true')
  if (entry.id) {
    node.innerHTML = '<svg viewBox="0 0 200 155"></svg>'
    cover(node, entry)
  } else node.classList.add('manuscript')
  return node
}

const tray = document.querySelector<HTMLElement>('#sleeve')!
const spread = tray.querySelector<HTMLElement>('.spread')!
const inspect = document.querySelector<HTMLDialogElement>('#package-dialog')!
const text = (selector: string, value: string) => {
  document.querySelector(selector)!.textContent = value
}
tray.onclick = () => {
  document.getElementById('package-view')!.append(spread)
  inspect.showModal()
  inspect.scrollTop = 0
}
inspect.onclose = () => tray.prepend(spread)

export function showPackage(entry: LibraryEntry, machine: string, number: number) {
  const kind = medium(entry)
  const magazine = kind === 'magazine'
  const serial = number ? String(number).padStart(2, '0') : 'ASM'
  const type = entry.category === 'Demos' ? 'Demo' : entry.category === 'Games' ? 'Game' : entry.category
  spread.dataset.medium = kind
  spread.innerHTML = `
    <span class="stationery">
      <span class="sheet-name"></span>
      <span class="excerpt"></span>
    </span>
    <span class="carton">
      <span class="imprint"></span>
      <span class="masthead"></span>
      <span class="box-title"></span>
      <svg viewBox="0 0 200 155" preserveAspectRatio="xMidYMid slice"></svg>
      <span class="box-foot"></span>
    </span>
    ${magazine || kind === 'listing' ? '<span class="pencil"></span>' :
      `<svg class="artifact" viewBox="0 0 240 240">${mediaObject(kind)}
        ${kind === 'floppy' ? '<text class="disk-label" x="34" y="46"></text>' : ''}
      </svg>`}`
  spread.setAttribute('aria-hidden', 'true')
  const box = spread.querySelector<HTMLElement>('.carton')!
  cover(box, entry)
  box.classList.toggle('long', entry.title.length > 14)
  box.querySelector('.box-title')!.classList.toggle('very-long', entry.title.length > 28)
  text('.carton .imprint', machine + (magazine ? '   VOL. ' : '   /   ') + serial)
  text('.carton .masthead', magazine ? 'Computing' : '')
  text('.carton .box-title', entry.title)
  text('.carton .box-foot', magazine ? 'TYPE-IN SERIES     •     ' + machine : names[kind])
  text('.sheet-name', machine + '   /   ' + entry.title)
  const lines = entry.source.slice(0, 3000).trim().split(/\r?\n/).slice(0, 18)
  text('.excerpt', lines.map((line, i) => String(i + 1).padStart(3, '0') + '  ' + line).join('\n'))
  if (kind === 'floppy') text('.disk-label', entry.title.slice(0, 20))
  text('#entry-type', type + '   /   ' + names[kind])
  text('#series', machine + '   № ' + serial)
  text('#package-heading', entry.title)
  text('#package-note', 'Museum illustration · ' + notes[kind])
}
