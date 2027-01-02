// Local spot-colour plates for the type-ins, in the sleeve's 200 × 155 frame.
const repeat = (n: number, draw: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => draw(i)).join('')

// Commodore PET
const moonMoth = `
  <circle cx="100" cy="77" r="64" fill="#306065"/>
  <path d="M115 17A36 36 0 1 0 149 62A41 41 0 0 1 115 17" fill="#ffe9a9"/>
  <path d="M21 18v12m-6-6h12M171 19v8m-4-4h8M184 91v10m-5-5h10M21 121v8m-4-4h8" stroke="currentColor" stroke-width="2"/>
  <g transform="translate(100 82)">
    ${repeat(2, i => `<g transform="scale(${i ? -1 : 1} 1)">
      <path d="M3 6Q60-14 59 16Q56 35 38 40L43 63Q18 56 5 25Z" fill="#ffb04b"/>
      <path d="M10 12Q34 12 50 5Q47 28 32 30Z" fill="#d95f3f"/>
      <path d="M0-11Q35-49 87-48Q82 3 56 9Q25 16 0 5Z" fill="currentColor"/>
      <path d="M14-10Q47-37 76-38L72-26Q44-25 26-6ZM43 2L71-20Q65 1 43 2" fill="#286268"/>
      <circle cx="48" cy="-15" r="15" fill="#132f3c"/>
      <circle cx="48" cy="-15" r="10" fill="#ffb04b"/>
      <circle cx="48" cy="-15" r="5" fill="#d95f3f"/>
      <path d="M2-12Q2-30 17-36" fill="none" stroke="#132f3c" stroke-width="4"/>
    </g>`)}
    <path d="M0-20Q17-10 0 38Q-17-10 0-20" fill="#132f3c"/>
    <path d="M-6 0H6M-5 9H5M-4 18H4" stroke="#ffe9a9" stroke-width="4"/>
  </g>`

const cursedDiamond = `
  <g transform="translate(100 74)">
    ${repeat(19, i => `<path transform="rotate(${i * 360 / 19})" d="M-5-44L0-78 5-44Z" fill="#b94440"/>`)}
  </g>
  <path d="M25 63L55 32H145L175 63 100 137Z" fill="currentColor"/>
  <path d="M25 63H175L100 137Z" fill="#328397"/>
  <path d="M100 137L63 63H137Z" fill="#15334b"/>
  <path d="M25 63L55 32 63 63 100 32 137 63 145 32 175 63Z" fill="#fff1c4"/>
  <path d="M25 63H63L100 137ZM137 63L145 32 100 32Z" fill="#5bc1bb"/>
  <path d="M47 72Q100 23 153 72Q100 120 47 72Z" fill="#fff1c4" stroke="#231f37" stroke-width="4"/>
  <circle cx="100" cy="72" r="20" fill="#e85637"/>
  <path d="M100 54Q116 72 100 90Q84 72 100 54M137 16l4 13 12 3-12 3-4 13-4-13-12-3 12-3Z" fill="#231f37"/>
  <circle cx="108" cy="65" r="4" fill="#fff1c4"/>`

// The two rows read 1010 0101, the listing's initial value of 165.
const byteLamps = `<g transform="rotate(-10 100 77)">
  <path d="M-10 54H210M-10 100H210" stroke="#4e9182" stroke-width="16"/>
  <rect x="16" y="24" width="168" height="112" rx="11" fill="#be623c"/>
  <rect x="16" y="18" width="168" height="110" rx="11" fill="currentColor"/>
  <rect x="21" y="23" width="158" height="100" rx="7" fill="#1a3034"/>
  ${repeat(8, i => {
    const on = 165 & (128 >> i)
    return `<g transform="translate(${43 + i % 4 * 38} ${44 + Math.floor(i / 4) * 49})">
      <circle r="16" fill="${on ? '#ed6136' : '#477167'}"/>
      <circle r="11" fill="${on ? '#ffdf75' : '#1a3034'}"/>
      <circle cx="-4" cy="-4" r="4" fill="${on ? '#fff6d5' : '#477167'}"/>
      <path d="${on ? 'M0 19v10' : 'M-3 20h6v8h-6Z'}" fill="none" stroke="currentColor" stroke-width="2.5"/>
    </g>`
  })}
</g>`

// Apple II
const iceGiant = `
  <path d="M28 23v16m-8-8h16M59 11v8m-4-4h8M152 122v12m-6-6h12M175 92v8m-4-4h8M36 74v6m-3-3h6" stroke="#fff1ce" stroke-width="2"/>
  <circle cx="174" cy="116" r="11" fill="#ed8353"/>
  <path d="M10 121C-4 94 173 3 190 34" fill="none" stroke="currentColor" stroke-width="4"/>
  <circle cx="100" cy="77" r="57" fill="#6452a4"/>
  <path d="M43 77A57 57 0 0 1 157 77Z" fill="#67cdd5"/>
  <path d="M51 48A57 57 0 0 1 149 48Z" fill="#dcf6e4"/>
  <path d="M45 62H155L157 77H43ZM55 112H145L137 120H63Z" fill="#347cb3"/>
  <path d="M44 86H156L153 97H47ZM70 125H130Q100 143 70 125" fill="#403978"/>
  <path d="M10 121C24 151 206 62 190 34" stroke="#e47c3e" fill="none" stroke-width="12"/>
  <path d="M9 118C23 148 205 59 189 31" stroke="currentColor" fill="none" stroke-width="6"/>
  <path d="M131 66l4 17 16 4-16 4-4 17-4-17-16-4 16-4Z" fill="#fff8d5"/>`

const pondHop = `
  <circle cx="123" cy="73" r="57" fill="#f6a354"/>
  <path d="M0 97H200V155H0Z" fill="#286675"/>
  <path d="M10 112H91M102 130H189M21 142H112" stroke="#75c4ae" stroke-width="3"/>
  <path d="M42 126C-16 115 0 145 42 138L72 131ZM156 107C105 96 102 124 166 121C204 120 204 100 170 104Z" fill="currentColor"/>
  <path d="M35 116Q58 42 103 52T161 100" fill="none" stroke="#fff2bc" stroke-width="4" stroke-dasharray="5 6"/>
  <g transform="translate(99 56) rotate(-19)" stroke="#183936" stroke-linejoin="round" stroke-width="3">
    <path d="M-10 1L-52 20-73 13-62 26-75 30-50 32-3 22ZM4 9L51 25 67 20 59 29 65 36 45 34-5 20Z" fill="currentColor"/>
    <path d="M-33 17Q-32-11-3-17Q31-30 42-9Q49 12 11 18Q-16 32-33 17Z" fill="currentColor"/>
    <path d="M2-3Q21 4 42-5Q37 13 12 17Z" fill="#ffefb2"/>
    <circle cx="14" cy="-17" r="13" fill="#fff5d1"/>
    <circle cx="19" cy="-18" r="5" fill="#183936"/>
    <path d="M-34 13Q-11-9-7 10L-25 19" fill="#659745"/>
  </g>
  <path d="M18 105l-5-13m16 8 1-15m-7 23-12-4" stroke="#fff2bc" stroke-width="3"/>`

// Connect all 120 pins to their doubles. Group the chords by ink to keep
// the thumbnail to a handful of paths even on a shelf full of copies.
const pin = (i: number) => {
  const a = i * Math.PI / 60
  return `${Math.round(86 * Math.cos(a))} ${Math.round(65 * Math.sin(a))}`
}
const orbitMath = `<g transform="translate(100 77)">
  <ellipse rx="86" ry="65" fill="#232344" stroke="currentColor" stroke-width="3"/>
  ${['#ff885a', '#ffe597', '#7ed7bf', '#c997ee'].map((ink, k) =>
    `<path stroke="${ink}" stroke-width="1.35" d="${repeat(30, j => {
      const i = 30 * k + j
      return `M${pin(i)}L${pin(2 * i)}`
    })}"/>`).join('')}
  <ellipse rx="92" ry="70" fill="none" stroke="currentColor" stroke-width="3" stroke-dasharray="2 8"/>
</g>`

// Osborne 1
const terminalBloom = `
  <rect x="12" y="13" width="176" height="130" rx="14" fill="#bb7247"/>
  <rect x="12" y="8" width="176" height="129" rx="14" fill="#ffe2ae"/>
  <rect x="20" y="16" width="139" height="113" rx="19" fill="#102f35"/>
  <path d="M165 30H182M165 37H182M165 44H182M165 51H182M165 58H182M165 65H182" stroke="#7f533d" stroke-width="4"/>
  <circle cx="173" cy="109" r="9" fill="#7f533d"/>
  <path d="M168 114l10-10" stroke="#ffcc76" stroke-width="3"/>
  <g transform="translate(90 73)">
    ${repeat(8, i => `<g transform="rotate(${i * 45})">
      <path d="M0 0C-42-64 42-64 0 0" fill="${i % 2 ? '#287568' : '#18484b'}" stroke="currentColor" stroke-width="3" stroke-dasharray="3 2"/>
      <path d="M0-42v13m-6-10 12 7m-12 0 12-7" stroke="#fff2bb" stroke-width="2"/>
    </g>`)}
    <circle r="9" fill="#ffba52"/>
  </g>
  <path d="M135 111h13v7h-13Z" fill="currentColor"/>`

const localExpress = `
  <circle cx="145" cy="52" r="39" fill="#f55e3c"/>
  <circle cx="145" cy="52" r="32" fill="#fff1c4"/>
  <g transform="translate(145 52)" stroke="#143243" stroke-width="4">
    ${repeat(12, i => `<path transform="rotate(${30 * i})" d="M0-29v5"/>`)}
    <path d="M-14-8L0 0 9-20" fill="none"/>
  </g>
  <path d="M0 73L30 47 46 64 70 42 153 100 178 81 200 90V124H0Z" fill="#478584"/>
  <path d="M0 122L200 99V155H0Z" fill="#122b3d"/>
  <path d="M0 155L170 109 35 155ZM96 155L178 109 129 155Z" fill="#fff1c4"/>
  <path d="M76 68L200 97V111L76 127Z" fill="#dfa444"/>
  <path d="M76 77L200 99V104L76 99Z" fill="#18394a"/>
  <path d="M104 81v20m20-16v16m17-13v14m14-11v11m12-9v10m10-9v9m8-7v7" stroke="#dfa444" stroke-width="4"/>
  <path d="M17 122L24 79Q26 61 46 61H74Q92 61 95 79L102 122 85 133H32Z" fill="#fff1c4"/>
  <path d="M31 78H88L91 96H28ZM41 116H78V133H41Z" fill="#143243"/>
  <path d="M59 77v21" stroke="#fff1c4" stroke-width="4"/>
  <path d="M20 100L59 114 99 100 102 119 59 129 17 119Z" fill="#e64c32"/>
  <circle cx="59" cy="108" r="8" fill="currentColor" stroke="#143243" stroke-width="3"/>
  <path d="M0 104H41M5 113H29M0 90H18" stroke="#fff1c4" stroke-width="3"/>`

const pocketCalendar = `<g transform="rotate(-9 100 77)">
  <path d="M39 29H169V146H39Z" fill="#102e36"/>
  <path d="M32 23H162V137H32Z" fill="currentColor"/>
  <path d="M32 23H162V108L135 131H32Z" fill="#fff0cb"/>
  <path d="M32 23H162V55H32Z" fill="#d74834"/>
  <path d="M135 131V108H162Z" fill="#db9354"/>
  ${repeat(2, i => `<g transform="translate(${51 + 92 * i} 27)">
    <circle cy="7" r="8" fill="#8c322b"/>
    <rect x="-4" y="-15" width="8" height="24" rx="4" fill="#fff0cb"/>
  </g>`)}
  <text x="97" y="47" font-family="monospace" font-weight="bold" font-size="24" text-anchor="middle" fill="#fff0cb">FEB</text>
  <path d="M55 80V66H91V94H66V110H91M134 94H105V66H134V116H105" fill="none" stroke="#183b42" stroke-width="11"/>
</g>`

// Commodore 64. Each half wave changes which ribbon passes over the other.
const spectrum = ['#b659d9', '#fa6389', '#ff9951', '#ffe472', '#91e49a', '#61dddf', '#6188ec']
const neonTwist = `<g transform="rotate(-12 100 77)" fill="none" stroke-width="5.5">
  ${repeat(4, i => `<g transform="translate(${i * 65 - 30} 77)">
    ${[1, -1].map(sign => `<g transform="scale(1 ${sign})">
      <path d="M0 40C32 40 33-40 65-40" stroke="#231747" stroke-width="44"/>
      ${spectrum.map((ink, j) => `<path transform="translate(0 ${(j - 3) * (i % 2 ? -5 : 5)})" d="M0 40C32 40 33-40 65-40" stroke="${ink}"/>`).join('')}
    </g>`).join('')}
  </g>`)}
</g>`

const cometCamera = `
  <path d="M0 7H200M0 148H200" stroke="#9a80c6" stroke-width="7" stroke-dasharray="11 8"/>
  <path d="M0 17H200M0 138H200" stroke="#9a80c6" stroke-width="2"/>
  <path d="M18 61V32H47M153 32H182V61M18 94V123H47M153 123H182V94" fill="none" stroke="currentColor" stroke-width="5"/>
  <path d="M41 59h12m-6-6v12M147 92h14m-7-7v14M105 39h8m-4-4v8M31 86h7m-3-4v8" stroke="#fff3ce" stroke-width="3"/>
  <path d="M61 71L170 39 94 89 169 66 91 106Z" fill="#ed526e"/>
  <path d="M69 68L142 48 81 86 134 75 80 104Z" fill="#ff983e"/>
  <circle cx="78" cy="86" r="21" fill="#ffda59"/>
  <circle cx="73" cy="90" r="12" fill="#fff6c4"/>
  <path d="M54 118H105" stroke="currentColor" stroke-width="9" stroke-dasharray="9 1.5"/>`

// One master, three impressions. Each square is a set bit in the DATA line.
const heart = [102, 255, 255, 255, 126, 60, 24, 0].map((bits, y) =>
  repeat(8, x => bits & (128 >> x) ? `M${6 * x} ${6 * y}h6v6h-6Z` : '')).join('')
const spriteStamp = `<g transform="rotate(-19 100 77)">
  <path d="M-20 43H220M-20 111H220" stroke="#934c84" stroke-width="14"/>
  ${['currentColor', '#94dc80', '#ffdb61'].map((ink, i) => `<g transform="translate(${i * 62 + 7} 37)">
    <rect width="62" height="80" fill="#fff1ca" stroke="#442657" stroke-dasharray="1 7" stroke-linecap="round" stroke-width="5"/>
    <path d="M6 8H56V72H6Z" fill="#2b214b"/>
    <path d="${heart}" transform="translate(11 22) scale(.84)" fill="${ink}"/>
    <path d="M11 15H51M11 65H51" stroke="${ink}" stroke-width="2" stroke-dasharray="5 2"/>
  </g>`).join('')}
</g>`

export const basicJackets: [string, string[]][] = [
  ['pet-2001/basic-moon-moth', ['#132f3c', '#9fe2bd', moonMoth]],
  ['pet-2001/basic-cursed-diamond', ['#492637', '#9fe8da', cursedDiamond]],
  ['pet-2001/basic-byte-lamps', ['#20504d', '#ffcf81', byteLamps]],
  ['apple-ii/basic-ice-giant', ['#1b2549', '#ffda6c', iceGiant]],
  ['apple-ii/basic-pond-hop', ['#154441', '#bcdb69', pondHop]],
  ['apple-ii/basic-orbit-math', ['#3d2855', '#ffc279', orbitMath]],
  ['osborne-1/basic-terminal-bloom', ['#254749', '#9ce4ad', terminalBloom]],
  ['osborne-1/basic-local-express', ['#20415b', '#ffcb56', localExpress]],
  ['osborne-1/basic-pocket-calendar', ['#256562', '#f6c578', pocketCalendar]],
  ['c64/basic-neon-twist', ['#231747', '#f584a6', neonTwist]],
  ['c64/basic-comet-camera', ['#211d4a', '#73e1a4', cometCamera]],
  ['c64/basic-sprite-stamp', ['#442657', '#77e5ef', spriteStamp]],
]
