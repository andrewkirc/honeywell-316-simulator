// Artwork for the one open library spread, in a 240 × 240 square.
// Cutouts let the printed matter behind the media show through.
const repeat = (n: number, draw: (i: number) => string) => Array.from({ length: n }, (_, i) => draw(i)).join('')
const gradient = (id: string, ...colors: string[]) =>
  `<linearGradient id="mo-${id}" x2="75%" y2="100%">${colors.map((c, i) =>
    `<stop offset="${i / (colors.length - 1)}" stop-color="${c}"/>`).join('')}</linearGradient>`

function circle(x: number, y: number, r: number) {
  return `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 -${r * 2} 0Z`
}

function winding(inner: number, outer: number, color: string, edge: string) {
  return `<path fill="${color}" fill-rule="evenodd" d="${circle(0, 0, outer) + circle(0, 0, inner)}"/>
    <g fill="none" stroke="${edge}" stroke-width=".65">
    ${repeat(outer - inner, i => `<circle r="${inner + i}" opacity=".${1 + i * 7 % 4}"/>`)}
    </g>`
}

function diskette() {
  const slot = 'M110 164a10 10 0 0 1 20 0v54a10 10 0 0 1-20 0Z'
  return `<defs>
    ${gradient('vinyl', '#565654', '#333539', '#26272a', '#202126', '#36373a', '#191a1d')}
    ${gradient('oxide', '#190f0c', '#775b49', '#291e1b', '#4c3a30', '#201716')}
    ${gradient('stock', '#fffbeb', '#e5dcca')}
  </defs>
  <g stroke-linejoin="round" fill-rule="evenodd">
    <path fill="url(#mo-vinyl)" stroke="#111215" stroke-width="1.6"
      d="M3 2H237Q238 2 238 4V236Q238 238 236 238H4Q2 238 2 236V4Z${circle(120, 120, 34) + slot}"/>
    <path d="M4 236V4H236M7 233H233V6" fill="none" stroke="#efeee8" stroke-opacity=".2"/>
    <path d="M7 6V232H233" fill="none" stroke="#18181b" stroke-opacity=".6"/>
    <path d="${circle(120, 120, 34) + circle(120, 120, 22) + slot}"
      fill="url(#mo-oxide)" stroke="#0c0a09" stroke-width="1.6"/>
    <path d="M85 120a35 35 0 0 0 70 0M109 218a11 11 0 0 0 22 0M97 120a23 23 0 0 1 46 0"
      fill="none" stroke="#a49d91" stroke-width=".9"/>
    <circle cx="126" cy="77" r="5" fill="#100e0d" stroke="#88867d"/>
    <circle cx="126" cy="77" r="2.6" fill="#554035"/>
  </g>
  <rect x="17" y="14" width="181" height="48" rx="3" fill="#111"/>
  <rect x="16" y="13" width="181" height="47" rx="3" fill="url(#mo-stock)"/>
  <path d="M18 14V59" stroke="#e55d30" stroke-width="4"/>
  <path d="M23 14V59" stroke="#eaaa32" stroke-width="4"/>
  <path d="M28 14V59" stroke="#236479" stroke-width="4"/>
  <path d="M34 31H172M34 51H172" stroke="#746f61" stroke-width=".7"/>
  <text x="34" y="26" fill="#222327" font-size="8" font-weight="bold" font-family="monospace">8 INCH   /   HARD SECTOR</text>
  <path fill="#bb4523" d="M178 39h4V20h5V39h4l-6.5 12Z"/>`
}

function magneticReel(dec: boolean, empty: boolean) {
  // DECtape has an unusually large open hub and narrow ivory flanges.
  const bore = dec ? 76 : 36
  const rim = (inside: number, outside: number, fill: string) =>
    `<path fill="${fill}" fill-rule="evenodd" d="${circle(0, 0, outside) + circle(0, 0, inside)}"/>`
  return `<defs>
    ${gradient('flange', '#838a8b', '#fffefa', '#afaca0', '#e6e2d7', '#989591', '#fff', '#69665a')}
    ${gradient('foil', '#524f49', '#eee8da', '#696260', '#fcfcf7', '#696763')}
    ${gradient('inner', '#453d35', '#887c6a', '#eae6d6', '#8f816e')}
    ${gradient('tape', '#4f3830', '#231c19', '#412f26', '#211817')}
    <path id="mo-label" d="M-87 0a87 87 0 0 1 174 0"/>
    <path id="mo-lower" d="M-97 0a97 97 0 0 0 194 0"/>
  </defs>
  <g transform="translate(120 120)">
    ${rim(bore - 4, empty ? bore + 8 : 118, 'url(#mo-inner)')}
    ${empty ? '' : winding(bore + 10, dec ? 113 : 105, 'url(#mo-tape)', '#c38c5a')}
    ${dec ? `
      ${rim(76, 117, '#eee7d1')}
      ${rim(108, 116, '#214979')}
      ${rim(103, 106, '#3274ac')}
      ${rim(77, 80, 'url(#mo-foil)')}
      ${repeat(2, i => `<path transform="rotate(${i * 180})" d="M88-18v36M93-18v36M98-18v36" stroke="#ca5832" stroke-width="3"/>`)}
      ${rim(81, 91, '#f5f1e4')}
      <g fill="#1b3551" font-family="Arial,sans-serif" font-weight="bold" text-anchor="middle">
        <text font-size="17" letter-spacing="1"><textPath href="#mo-label" startOffset="50%">DECtape</textPath></text>
        <text font-size="12" letter-spacing="2"><textPath href="#mo-lower" startOffset="50%">PDP-8/E</textPath></text>
      </g>` : `
      ${rim(37, 49, 'url(#mo-foil)')}
      ${rim(47, 53, '#dbd9c9')}
      ${rim(106, 116, '#b4b8ae')}
      <g opacity=".31">${rim(47, 116, 'url(#mo-flange)')}</g>
      ${repeat(3, i => `<g transform="rotate(${i * 120 + 34})">
        <path d="M-22-98Q0-104 22-98L10-53Q0-50-10-53Z" fill="#f6f6e8" opacity=".16"/>
        <circle cy="-43" r="3.2" fill="#3f3c37" stroke="#f3eee4"/>
        <path d="M-2-43H2" stroke="#eee9dc"/>
      </g>`)}
      <rect x="-43" y="-94" width="86" height="31" rx="2" fill="#f2ead5" stroke="#887963"/>
      <path d="M-42-89H42" stroke="#b8401d" stroke-width="8"/>
      <text text-anchor="middle" y="-72" fill="#2c2c25" font-size="10" font-weight="bold" font-family="monospace">DATA TAPE</text>
      <path d="M-67 80Q0 132 67 80" fill="none" stroke="#fff" opacity=".32" stroke-width="3"/>`}
    ${rim(115, 118, 'url(#mo-flange)')}
    <g fill="none" stroke="#26251e" stroke-opacity=".6">
      <circle r="118"/><circle r="${bore}"/><circle r="${bore - 4}"/>
    </g>
  </g>`
}

function paperRoll() {
  // The leader twists from edge-on to flat. Eight data tracks plus a smaller feed hole.
  const leader = 'M-20-50Q-14 0 30 0H200V70H20Q-19 53-20-50Z'
  const message = 'PAPER TAPE  PROGRAM LISTING'
  const holes = repeat(message.length, i => repeat(9, j => {
    const bit = j < 3 ? j : j - 1
    if (j !== 3 && !(message.charCodeAt(i) & (1 << bit))) return ''
    return circle(7 * i + 12, 7 * j + 7, j === 3 ? 1.4 : 2.5)
  }))
  return `<defs>
    ${gradient('paper', '#ffe594', '#e3af3c', '#ffdb76', '#d99427')}
    ${gradient('core', '#532b12', '#a35d1b', '#fee7a8')}
    <linearGradient id="mo-leader"><stop stop-color="#985912"/><stop offset=".23" stop-color="#f2be40"/>
      <stop offset=".75" stop-color="#ffdc72"/><stop offset="1" stop-color="#ebb336"/></linearGradient>
  </defs>
  <g transform="translate(104 104)">
    ${winding(35, 101, 'url(#mo-paper)', '#6b3d0c')}
    ${winding(29, 35, 'url(#mo-core)', '#442708')}
    <g fill="none"><circle r="101" stroke="#b6761f" stroke-width="1.4"/>
      <circle r="99" stroke="#fff1b6"/><circle r="35" stroke="#ffedb4"/>
      <circle r="28" stroke="#6e4118" stroke-width="2"/></g>
  </g>
  <g transform="translate(34 175) rotate(-6)">
    <path fill="#49260e" fill-opacity=".45" d="${leader}"/>
    <path fill="url(#mo-leader)" stroke="#955514" stroke-width=".85" fill-rule="evenodd"
      d="${leader + holes}"/>
    <path d="M30 1H199" stroke="#fff4bd" stroke-width="1.2"/>
  </g>`
}

// DECpack cartridge, with the hinged carrying handle folded flat.
function cartridge() {
  return `<defs>
    <linearGradient id="mo-pack" x2=".12" y2="1">
      <stop stop-color="#fffdf1"/><stop offset=".65" stop-color="#e5ddc8"/><stop offset="1" stop-color="#b0a998"/>
    </linearGradient>
  </defs>
  <ellipse cx="120" cy="135" rx="114" ry="90" fill="#625e58"/>
  <path fill="#b7b2a2" stroke="#736c5f" d="M6 102H234V124a114 92 0 0 1-228 0Z"/>
  <ellipse cx="120" cy="104" rx="114" ry="91" fill="url(#mo-pack)" stroke="#898577"/>
  <ellipse cx="120" cy="103" rx="106" ry="84" fill="none" stroke="#bdb6a4" stroke-width="2"/>
  <ellipse cx="120" cy="103" rx="100" ry="79" fill="none" stroke="#fff9eb" stroke-width="2"/>
  <rect x="67" y="41" width="106" height="38" rx="2" fill="#fffbeb" stroke="#a19a86"/>
  <path d="M68 46h104" stroke="#9f274d" stroke-width="9"/>
  <text x="120" y="63" font-family="monospace" font-weight="bold" font-size="11" text-anchor="middle" fill="#292629">UNIX · V6</text>
  <text x="120" y="73" font-family="monospace" font-size="8" text-anchor="middle" fill="#514a41">RK0   /   ROOT</text>
  <path d="M38 97h164v17H38z" fill="#aaa596" stroke="#736c5f"/>
  <path d="M48 105v19q0 14 17 14h110q17 0 17-14v-19" fill="none" stroke="#757268" stroke-width="11"/>
  <path d="M48 103v19q0 14 17 14h110q17 0 17-14v-19" fill="none" stroke="#f4eedc" stroke-width="8"/>
  <rect x="75" y="128" width="90" height="15" rx="5" fill="#393a39"/>
  <rect x="48" y="98" width="144" height="11" rx="2" fill="#e5decc"/>
  <path d="M65 186q54 17 110 0v21q-55 18-110 0Z" fill="#c56936"/>
  <path d="M68 189q52 15 104 0" fill="none" stroke="#ffdfa2" stroke-width="2"/>`
}

export function mediaObject(kind: 'floppy' | 'reel' | 'paper' | 'dectape' | 'cartridge', empty = false): string {
  if (kind === 'cartridge') return cartridge()
  if (kind === 'floppy') return diskette()
  if (kind === 'paper') return paperRoll()
  return magneticReel(kind === 'dectape', empty)
}
