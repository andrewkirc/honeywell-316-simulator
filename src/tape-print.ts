// SVG coordinates are thousandths of an inch. USAS X3.18-1967 §§2.4–2.7
// places the feed track .392" from the three-track edge, slightly off grid.
// https://nvlpubs.nist.gov/nistpubs/Legacy/FIPS/fipspub26.pdf#page=7
const pitch = 100
const feed = 1000 - 392
const framesPerStrip = 64
const stripsPerSheet = 7
const framesPerSheet = stripsPerSheet * framesPerStrip
const sheetHeight = 9600
const accent = '#ad3320'

export function tapePageCount(frames: number) {
  return Math.ceil(frames / framesPerSheet)
}

// Combine the circles into one vector path per strip. A long tape can
// contain hundreds of thousands of holes, too many for one element each.
function holes(bytes: ArrayLike<number>, start: number, end: number) {
  let path = ''
  function hole(x: number, y: number, r: number) {
    path += `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 -${2 * r} 0z`
  }
  for (let i = start; i < end; i++) {
    const x = (i - start + 0.5) * pitch
    hole(x, feed, 23)
    for (let bit = 0; bit < 8; bit++) {
      if (bytes[i] & (1 << bit)) hole(x, feed + (bit < 3 ? 3 - bit : 2 - bit) * pitch, 36)
    }
  }
  return path
}

function strip(bytes: ArrayLike<number>, start: number, index: number) {
  const end = Math.min(start + framesPerStrip, bytes.length)
  const width = (end - start) * pitch
  const number = start / framesPerStrip + 1
  const next = end === bytes.length ? 'END OF TAPE' : 'JOIN TO STRIP ' + String(number + 1).padStart(2, '0')
  // ECMA-10 (1965), fig. 1. First frame to the left, track 1 at bottom.
  const tracks = '87654F321'.split('').map((track, i) =>
    `<text x="-152" y="${feed + (i - 5) * pitch + 30}">${track}</text>`,
  )
  return `<g transform="translate(300 ${870 + index * 1220})">
    <text y="-60" font-weight="bold" fill="${accent}">STRIP ${String(number).padStart(2, '0')}</text>
    <text x="870" y="-60">FRAMES ${start + 1}–${end}</text>
    <text x="6400" y="-60" text-anchor="end">${next}</text>
    <g font-size="90" text-anchor="middle" fill="#525252">${tracks.join('')}</g>
    <g stroke="#999" fill="none" stroke-width="5">
      <rect width="${width}" height="1000"/>
      <path d="M-85 0H-30M-85 1000H-30M${width + 30} 0h55M${width + 30} 1000h55"/>
    </g>
    <path d="${holes(bytes, start, end)}"/>
  </g>`
}

function escapeLabel(name: string) {
  return name
    .slice(0, 32)
    .replace(/[\p{Cc}\p{Cs}\uFFFE\uFFFF]/gu, ' ')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
}

function sheets(bytes: ArrayLike<number>, name: string, machine = 'Honeywell 316') {
  const title = escapeLabel(name)
  const count = tapePageCount(bytes.length)
  return Array.from({ length: count }, (_, page) => {
    const first = page * framesPerSheet
    const strips = Math.min(stripsPerSheet, Math.ceil((bytes.length - first) / framesPerStrip))
    return `<g fill="#181818" font-family="Courier New,monospace" font-size="115">
      <text x="80" y="195" font-family="Georgia,serif" font-size="220" font-weight="bold" fill="${accent}">${escapeLabel(machine)}</text>
      <text x="80" y="380" letter-spacing="14">ASR-33  /  PAPER TAPE</text>
      <text x="6920" y="170" text-anchor="end" font-size="142" font-weight="bold">${title}</text>
      <text x="6920" y="380" text-anchor="end">${bytes.length} FRAMES · ${(bytes.length / 10).toFixed(1)} IN · SHEET ${page + 1} OF ${count}</text>
      <path d="M80 505H6920M80 9320H6920" stroke="${accent}" stroke-width="10"/>
      ${Array.from({ length: strips }, (_, i) => strip(bytes, first + i * framesPerStrip, i)).join('')}
      <text x="80" y="9520" font-family="Arial,sans-serif" font-size="124">Print at 100% · Cut on gray lines · Join ends flush · Feed left end first · F marks the feed track</text>
      <path d="M5900 9490h1000m0 -60v120m-1000 0v-120" stroke="#181818" stroke-width="8"/>
      <text x="6400" y="9450" text-anchor="middle" font-size="95">1 INCH</text>
    </g>`
  })
}

function svg(pages: string[]) {
  const height = sheetHeight * pages.length
  return `<svg xmlns="http://www.w3.org/2000/svg" width="7in" height="${height / 1000}in" viewBox="0 0 7000 ${height}">
    ${pages.map((page, i) => `<g transform="translate(0 ${i * sheetHeight})">${page}</g>`).join('')}
  </svg>`
}

export function tapeSvg(bytes: ArrayLike<number>, name: string, machine?: string) {
  return svg(sheets(bytes, name, machine))
}

export function downloadTapeSvg(bytes: ArrayLike<number>, name: string, machine?: string) {
  if (!bytes.length) return
  const link = document.createElement('a')
  link.download = (name.replace(/[^\w.-]+/g, '-').slice(0, 64) || 'H316-tape') + '.svg'
  link.href = URL.createObjectURL(new Blob([tapeSvg(bytes, name, machine)], { type: 'image/svg+xml;charset=utf-8' }))
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

export function printTape(bytes: ArrayLike<number>, name: string, machine?: string) {
  if (!bytes.length) return
  // Keep the simulator's dialog, canvas and printout styles out of the
  // pagination context. Each sheet fits portrait A4 and US Letter at 1:1.
  document.getElementById('tape-print')?.remove()
  const frame = document.createElement('iframe')
  frame.id = 'tape-print'
  frame.title = 'Paper tape print template'
  frame.tabIndex = -1
  frame.style.cssText = 'position:fixed;left:-10in;top:0;width:8in;height:10in;border:none'
  document.body.append(frame)
  const doc = frame.contentDocument!
  doc.title = (machine ?? 'H316') + ' paper tape'
  const style = doc.createElement('style')
  style.textContent = `
    @page { size: portrait; margin: 0.5in }
    body { margin: 0 }
    svg { display: block; margin: auto; break-inside: avoid }
    svg + svg { break-before: page }`
  doc.head.append(style)
  doc.body.innerHTML = sheets(bytes, name, machine).map((page) => svg([page])).join('')
  frame.contentWindow!.addEventListener('afterprint', () => setTimeout(() => frame.remove(), 0))
  frame.contentWindow!.print()
}
