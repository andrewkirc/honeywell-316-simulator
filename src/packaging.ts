import './packaging.css'
import { illustration } from './jackets'
import { mediaObject } from './media-objects'
import { catalog, type LibraryEntry, type Medium } from './catalog'

const names: Record<Medium, string> = {
  cartridge: 'RK05 disk cartridge',
  reel: 'Magnetic tape reel', paper: 'Punched paper tape', dectape: 'DECtape reel',
  cassette: 'Data cassette', diskette: '5.25-inch floppy disk',
  floppy: '8-inch floppy disk', magazine: 'Magazine type-in', listing: 'Printed listing',
}
const notes: Record<Medium, string> = {
  cartridge: 'The removable cartridge holds Sixth Edition UNIX. Loading this listing places the ten-word disk bootstrap in memory. Choose Drive in Try it to inspect the pack or restore a fresh copy.',
  reel: 'Mount this open reel to load the program or read the records with the magnetic tape controller.',
  dectape: 'The wide hub distinguishes this DECtape reel. Mount it to read blocks with the TC08 controller.',
  paper: 'The row of small holes guides the tape through the reader. The larger holes carry data.',
  floppy: 'The flexible jacket protects the magnetic disk. Mount it to read and write sectors on the 88-DCDD.',
  diskette: 'The long slot exposes the magnetic surface to the drive head. A tab over the notch on the right protects the disk from writing.',
  cassette: 'The window shows how much magnetic tape sits on each reel. The white teeth fit over the recorder’s spindles.',
  magazine: 'Readers typed published listings into their computers by hand. Choose View source to try editing this one.',
  listing: 'The holes along the edges fed continuous paper through a printer. The sheet shows an excerpt from this listing.',
}

// The shelf, its search results and the console thumbnails share the gallery
// route. Keep the drive's "floppy" value intact when choosing the jacket size.
type Cover = Pick<LibraryEntry, 'id' | 'art'>
function activeMachine(entry: Cover) {
  // The host console also paints its thumbnail on startup behind deep links.
  if (catalog.some(item => item === entry)) return 'h316'
  return globalThis.location?.hash.slice(1).split('/')[0] ?? ''
}
function medium(entry: LibraryEntry, machine: string): Medium {
  if (!entry.id) return 'listing'
  if (machine === 'pet-2001' && !entry.medium) return 'cassette'
  if (['apple-ii', 'osborne-1', 'c64'].includes(machine) && (!entry.medium || entry.medium === 'floppy'))
    return 'diskette'
  return entry.medium ?? 'paper'
}
export function mediumName(entry: LibraryEntry, machine = activeMachine(entry)) {
  return names[medium(entry, machine)]
}

// Only local vector drawings go into the markup. All listing data, including
// text printed on the covers, labels and continuous stationery, uses textContent.
function cover(node: HTMLElement, entry: Cover, machine: string) {
  const [paper, ink, art] = entry.id ? illustration(entry.id, machine, entry.art) : illustration()
  node.style.setProperty('--stock', paper)
  node.style.setProperty('--print-ink', ink)
  node.querySelector('svg')!.innerHTML = art
}

export function thumbnail(entry: Cover, machine = activeMachine(entry)) {
  const node = document.createElement('span')
  node.className = 'mini-cover'
  node.setAttribute('aria-hidden', 'true')
  if (entry.id) {
    node.innerHTML = '<svg viewBox="0 0 200 155"></svg>'
    cover(node, entry, machine)
  } else node.classList.add('manuscript')
  return node
}

function artifact(kind: Medium) {
  if (kind === 'magazine' || kind === 'listing') return '<span class="pencil"></span>'
  if (kind === 'cassette') return `<svg class="artifact" viewBox="0 0 240 154">${cassette()}</svg>`
  return `<svg class="artifact" viewBox="0 0 240 240">
    ${kind === 'diskette' ? smallDisk() : mediaObject(kind)}
    ${kind === 'floppy' ? '<text class="disk-label" x="34" y="46"></text>' : ''}
  </svg>`
}

// A single spread moves between the shelf and the inspection dialog, so
// these paint servers have one owner. The jacket art itself is ID-free.
function finish(id: string, ...stops: string[]) {
  return `<linearGradient id="pkg-${id}" x2="64%" y2="100%">${stops.map((color, i) =>
    `<stop offset="${i / (stops.length - 1)}" stop-color="${color}"/>`).join('')}</linearGradient>`
}
function hole(x: number, y: number, r: number) {
  return `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 -${2 * r} 0Z`
}

function cassette() {
  const reels = hole(70, 64, 11) + hole(170, 64, 11)
  const guides = hole(51, 138, 4.5) + hole(189, 138, 4.5) +
    'M71 131h9v9h-9ZM160 131h9v9h-9Z'
  const ridge = 'M32 151l8-36q1-3 4-3h152q3 0 4 3l8 36Z'
  const ticks = Array.from({ length: 11 }, (_, i) =>
    `M${95 + 5 * i} 80v${i % 5 ? 2 : 4}`).join('')
  return `<defs>
    ${finish('case', '#656663', '#3c3d3b', '#222326', '#363533', '#17181b')}
    ${finish('hub', '#fffbed', '#d9d3c1', '#a79b84')}
    ${finish('foil', '#afa99d', '#fffceb', '#827c72', '#d2c6b1')}
    ${finish('card', '#fffbee', '#f6edcf', '#e1d3ae')}
    <clipPath id="pkg-glass"><rect x="91" y="52" width="58" height="24" rx="3"/></clipPath>
    <clipPath id="pkg-label"><path clip-rule="evenodd" d="M18 43H222V82H18Z${reels}"/></clipPath>
    <pattern id="pkg-ribs" width="3" height="3" patternUnits="userSpaceOnUse">
      <path d="M.5 0V3" stroke="#000" stroke-width=".9"/>
      <path d="M1.5 0V3" stroke="#fff" stroke-width=".65"/>
    </pattern>
  </defs>
  <g fill-rule="evenodd" stroke-width="1">
    <path d="M8 2H232q6 0 6 6v138q0 6-6 6H8q-6 0-6-6V8Q2 2 8 2Z${reels + guides}"
      fill="url(#pkg-case)" stroke="#131416" stroke-width="2"/>
    <path d="M5 144V9q0-4 4-4H232M235 8V145q0 4-4 4H9" fill="none" stroke="#ecece2" opacity=".4"/>
    <path d="M6 17H234V110H6ZM16 18H224V106H16ZM18 111H33V143H18ZM207 111H222V143H207Z"
      fill="url(#pkg-ribs)" opacity=".24"/>
    <path d="M23 12H217Q225 12 225 20V98Q225 106 217 106H23Q15 106 15 98V20Q15 12 23 12Z
      M70 44a20 20 0 0 0 0 40H170a20 20 0 0 0 0-40Z"
      fill="url(#pkg-card)" stroke="#1b1b1c" stroke-width="2"/>
    <g clip-path="url(#pkg-label)">
      <path d="M18 43H222V51H18Z" fill="#cb492d"/>
      <path d="M18 51H222V58H18Z" fill="#f29933"/>
      <path d="M18 58H222V65H18Z" fill="#f3c250"/>
      <path d="M18 65H222V82H18Z" fill="#266668"/>
    </g>
    <path d="M70 43a21 21 0 0 0 0 42H170a21 21 0 0 0 0-42Z${reels}"
      fill="#242323" stroke="#121314" stroke-width="2"/>
    <path d="M49 65a21 21 0 0 0 21 21H170a21 21 0 0 0 21-21" fill="none" stroke="#fff" opacity=".7"/>
    <g clip-path="url(#pkg-glass)">
      <rect x="91" y="52" width="58" height="24" fill="#ae9975"/>
      <circle cx="70" cy="64" r="47" fill="#3b261e"/>
      <circle cx="170" cy="64" r="31" fill="#3b261e"/>
      <path d="M108 51Q113 64 108 77M103 51Q108 64 103 77M97 51Q102 64 97 77M147 51Q141 64 147 77"
        fill="none" stroke="#997055" opacity=".46"/>
      <path d="M122 51h14l-15 26H107ZM140 51h4l-15 26h-4Z" fill="#fff" opacity=".18"/>
    </g>
    <rect x="91" y="52" width="58" height="24" rx="3" fill="none" stroke="#060709" stroke-width="1.8"/>
    <path d="${ticks}" stroke="#e9dec6"/>
    ${[70, 170].map((x, i) => `<g transform="translate(${x} 64) rotate(${i ? 14 : -8})">
      <path d="${hole(0, 0, 16) + hole(0, 0, 11)}" fill="url(#pkg-hub)" stroke="#0d0e10"/>
      <circle r="14" fill="none" stroke="#968c78"/>
      ${Array.from({ length: 6 }, (_, j) => `<path transform="rotate(${j * 60})" d="M-2-12H2V-8H-2Z" fill="#f3ecd9"/>`).join('')}
    </g>`).join('')}
    <path d="${ridge + guides}" fill="url(#pkg-case)" stroke="#131416" stroke-width="1.6"/>
    <path d="M34 150l8-35H198l8 35M47 141a5 5 0 0 0 8 0M185 141a5 5 0 0 0 8 0M71 141h9M160 141h9"
      fill="none" stroke="#c6c0b3" opacity=".55"/>
    ${[[10, 10], [230, 10], [10, 144], [230, 144], [120, 119]].map(([x, y], i) =>
      `<g transform="translate(${x} ${y}) rotate(${17 * i})">
        <circle r="4.2" fill="#161619" stroke="#75746c"/><circle r="2.9" fill="url(#pkg-foil)"/>
        <path d="M-2 0H2M0-2V2" stroke="#242428" stroke-width="1.3"/>
      </g>`).join('')}
  </g>
  <g font-family="Arial, sans-serif" font-weight="bold">
    <rect x="23" y="19" width="19" height="19" rx="2" fill="#25272a"/>
    <text x="32.5" y="34" font-size="15" text-anchor="middle" fill="#fff3d5">A</text>
    <text class="media-title" x="50" y="33"/>
    <path d="M50 37H214" stroke="#8d8371" stroke-width=".8"/>
    <text class="media-code" x="24" y="98" fill="#245152"/>
    <text x="215" y="99" fill="#25272a" font-size="13" text-anchor="end">C-10</text>
    <path d="M29 77l9-5-9-5ZM41 77l9-5-9-5Z" fill="#fff5d9"/>
  </g>`
}

function smallDisk() {
  const slot = 'M109 167a11 11 0 0 1 22 0v49a11 11 0 0 1-22 0Z'
  const hub = hole(120, 120, 35)
  const index = hole(133, 78, 5)
  return `<defs>
    ${finish('jacket', '#56565a', '#313339', '#1f2126', '#28292e', '#1a1b20')}
    ${finish('oxide', '#37211d', '#84604b', '#36211c', '#523b2f', '#271915')}
    ${finish('ring', '#b3a793', '#f7eed8', '#a6a196', '#f6f1dd')}
    ${finish('paper', '#fffcec', '#eee3cb')}
  </defs>
  <g fill-rule="evenodd" stroke-width="1" stroke-linejoin="round">
    <path fill="url(#pkg-jacket)" stroke="#101114" stroke-width="1.8"
      d="M4 2H236Q238 2 238 4V51H231V63H238V236L236 238H207V233H201V238H39V233H33V238H4L2 236V4Z${hub + index + slot}"/>
    <path d="M4 233V4H235M236 50H230V64H236M40 236H200M209 236H235V66M31 236H5"
      stroke="#b3b4b0" stroke-opacity=".38" fill="none"/>
    <path d="M9 231V8H230M233 69V231H43" stroke="#0c0d10" stroke-opacity=".55" fill="none"/>
    <path d="${hub + hole(120, 120, 25) + slot + index}" fill="url(#pkg-oxide)" stroke="#100d0c" stroke-width="2"/>
    <path d="${hole(120, 120, 30) + hole(120, 120, 25)}" fill="url(#pkg-ring)" stroke="#211f1f"/>
    <path d="M84 120a36 36 0 0 0 72 0M108 216a12 12 0 0 0 24 0M128 78a5 5 0 0 0 10 0"
      stroke="#e6d9be" opacity=".55" fill="none"/>
    <path d="M109 197Q120 199 131 197M109 183Q120 185 131 183M109 211Q120 213 131 211"
      stroke="#dfb08b" opacity=".26" stroke-width=".6" fill="none"/>
  </g>
  <rect x="16" y="15" width="190" height="48" rx="2" fill="#101012"/>
  <rect x="15" y="13" width="190" height="48" rx="2" fill="url(#pkg-paper)"/>
  <path d="M15 15q0-2 2-2H203q2 0 2 2V29H15Z" fill="var(--stock)"/>
  <path d="M16 14H203" stroke="#fff" opacity=".4" stroke-width=".8"/>
  <path d="M23 14h7l-6 14h-7zm10 0h7l-6 14h-7zm10 0h7l-6 14h-7z" fill="var(--print-ink)"/>
  <text class="media-code" x="57" y="24" fill="#fff6df"/>
  <path d="M23 52H194M23 55H194" stroke="#8a796b" stroke-width=".7"/>
  <text class="media-title" x="23" y="47"/>
  <path d="M214 16h15v29h-15z" fill="#ede0c1"/>
  <path d="M219 19h5v14h3l-5.5 9-5.5-9h3z" fill="#c24026"/>
  <g fill="#d1c7ac" font-family="Arial, sans-serif" font-weight="bold">
    <text x="18" y="217" font-size="18">5¼</text>
    <text x="46" y="217" font-size="8" letter-spacing="1.1">INCH</text>
  </g>
  <path d="M18 222H70" stroke="var(--print-ink)" stroke-width="2"/>`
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

export function showPackage(entry: LibraryEntry, machine: string, number: number, machineId = activeMachine(entry) || machine) {
  const kind = medium(entry, machineId)
  const magazine = kind === 'magazine'
  const model = machineId === 'pet-2001' ? 'PET 2001' : machineId === 'c64' ? 'C64' : machine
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
    ${artifact(kind)}`
  spread.setAttribute('aria-hidden', 'true')
  const box = spread.querySelector<HTMLElement>('.carton')!
  cover(spread, entry, machineId)
  box.classList.toggle('long', entry.title.length > 14)
  box.querySelector('.box-title')!.classList.toggle('very-long', entry.title.length > 28)
  text('.carton .imprint', model + (magazine ? '   VOL. ' : '   /   ') + serial)
  text('.carton .masthead', magazine ? 'Computing' : '')
  text('.carton .box-title', entry.title)
  text('.carton .box-foot', magazine ? 'TYPE-IN SERIES     •     ' + model : names[kind])
  text('.sheet-name', machine + '   /   ' + entry.title)
  const lines = entry.source.slice(0, 3000).trim().split(/\r?\n/).slice(0, 18)
  text('.excerpt', lines.map((line, i) => String(i + 1).padStart(3, '0') + '  ' + line).join('\n'))
  if (kind === 'floppy') text('.disk-label', entry.title.slice(0, 20))
  if (kind === 'cassette' || kind === 'diskette') {
    text('.media-title', entry.title.length > 24 ? entry.title.slice(0, 23) + '…' : entry.title)
    text('.media-code', machine + ' / ' + serial)
  }
  text('#entry-type', type + '   /   ' + names[kind])
  text('#series', machine + '   № ' + serial)
  text('#package-heading', entry.title)
  text('#package-note', 'Museum illustration · ' + notes[kind])
}
