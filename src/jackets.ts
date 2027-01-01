// Two-colour illustrations for the paper library sleeves. All paths and
// colours are local constants. Titles and author names stay in text nodes.
const ring = (x: number, y: number, radius: number) =>
  '<circle fill="none" stroke="currentColor" cx="' + x + '" cy="' + y + '" r="' + radius + '"/>'
const row = (n: number, part: (i: number) => string) => Array.from({ length: n }, (_, i) => part(i)).join('')

const lander = `
  <circle cx="127" cy="124" r="101" fill="#d94d31"/>
  <path d="M4 120 Q72 92 202 116V158H4Z" fill="#efc57d"/>
  <path d="M22 117 Q84 102 151 114 L143 119 201 125V159H0V137Z" fill="#fbefd2"/>
  <path d="M18 137l80 -18 23 5-72 13M143 126l60 6v6Z" fill="#c75335"/>
  <g transform="translate(113,69)" stroke="#192a37" stroke-width="3">
    <path d="M-20 12L-40 52h-8m10 0h5M20 12L40 52h9m-9 0h-6M-20 23l-16 21m55-21 17 21M0 14v37h-5" fill="none"/>
    <path fill="#e3a847" d="M-25 4H25V24H-25Z"/>
    <path d="M-18 5v-25l12-8h15l12 14V5Z" fill="#fcf1d4"/>
    <path d="M-17-15h11v10h-11zm25 0h12v10H8zM-3 4h7v19h-7zm-6 21h18l5 10h-28z" fill="#192a37"/>
    <path d="M5-30v-12l9-7m-28 26-10-10" fill="none"/>
    <path d="M-32-34q12 11 18-2l-9-9z" fill="#fcf1d4"/>
  </g>
  <path d="M37 21v10m-5-5h10m126-9v8m-4-4h8M12 62h6m-3-3v6" stroke="#ffefd0" stroke-width="2"/>`

const sonar = `
  <g opacity=".65">${row(5, (i) => ring(108, 78, 20 * i + 16))}
    <path d="M0 78H211M108 -12V180M21 -9l174 174M195 -9L21 165" stroke="currentColor"/>
  </g>
  <path d="M108 78L142 -10H212V9Z" fill="#88c9aa" opacity=".48"/>
  <path d="M108 78L204 8" stroke="currentColor" stroke-width="2"/>
  <circle cx="154" cy="44" r="5" fill="#ffb843"/>
  <path d="M26 95l18 7h32l5-13h19l3 13h46q19 1 25 12l-10 7q-39 9-94 0l-30-9-14 10z" fill="#f6e4b7"/>
  <path d="M89 92V80h8m-14 12V84" fill="none" stroke="#f6e4b7" stroke-width="4"/>
  <path d="M60 113h84" stroke="#255050" stroke-width="4" stroke-dasharray="5 6"/>`

const lab = `
  <circle cx="112" cy="69" r="65" fill="#e99843"/>
  <path fill="#f5deb0" d="M112 23a16 16 0 0 0 0 32 20 20 0 0 1 0-32Z"/>
  <path d="M11 105l95-43 91 22v76H11z" fill="#6a3633"/>
  <path d="M106 62l91 22v76h-91z" fill="#261f2a"/>
  <path d="M69 83V36m-7 3q-14 8-16-13zm-2 0l-1-13" stroke="#261f2a" fill="#261f2a" stroke-width="4"/>
  <path d="M26 108l72-29v20l-72 22zm26 13l25-8v47H52z" fill="#ffd58e"/>
  <path d="M35 105v13m12-18v17m12-23v22m12-24v18m13-24v20" stroke="#6a3633" stroke-width="3"/>
  <path d="M115 80l70 16v25l-70-10z" fill="#db5830"/>
  <path d="M128 81v34m15-31v32m16-30v33m14-27v30" stroke="#261f2a" stroke-width="3"/>
  <path d="M52 146l25-3 39 20H4Z" fill="#d95732"/>`

const tape = `<g transform="rotate(-25 100 75)">
  ${row(3, (i) => '<rect x="-40" y="' + (i * 70 - 23) + '" width="280" height="54" fill="currentColor"/>')}
  <path d="M-40 0H245m-285 70H245m-285 70H245" stroke="#273840" stroke-width="2" stroke-dasharray="2 5"/>
  ${row(36, (x) => row(15, (y) => ((x * 13 + y * 7 + x * y) % 17 < 8 ? '' : '<circle cx="' + (x * 7 - 25) + '" cy="' + (Math.floor(y / 5) * 70 + (y % 5) * 9 - 15) + '" r="2.6" fill="#273840"/>')))}
  </g>`
const numbers = row(7, (i) =>
  row(7, (j) => {
    const n = j + i * 7 + 1
    const highlight = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47].includes(n)
    return (
      '<text x="' +
      (j * 26 + 7) +
      '" y="' +
      (i * 23 + 13) +
      '" font-family="monospace" font-weight="bold" font-size="16" fill="' +
      (highlight ? '#fff6d8' : '#e49976') +
      '">' +
      String(n).padStart(2, '0') +
      '</text>'
    )
  }),
)
const fruit = `<circle cx="136" cy="87" r="63" fill="#f3a334"/><circle cx="72" cy="114" r="54" fill="#eece8e"/>
  <path d="M81 67Q89 15 24 20Q35 65 81 67M87 60Q86 7 133 3Q133 40 87 60" fill="#323f27"/>
  <path d="M7 110H203L164 157H55Z" fill="#ffeed0"/>
  <path d="M14 122H192M32 135H183" stroke="#96392a" stroke-width="5"/>`

// Eight positions on the dial correspond to the eight possible guesses.
const vault = `
  <path d="M40 157L39 48 85 1H205V157Z" fill="#2a5563"/>
  <path d="M45 45L80 10H195M45 77V157" stroke="currentColor" fill="none"/>
  <g transform="translate(115 84)">
    <circle r="71" fill="#102632" stroke="currentColor" stroke-width="3"/>
    <circle r="64" fill="#e15732"/>
    <circle r="57" fill="#172e3a"/>
    ${row(8, i => `<g transform="rotate(${45 * i})">
      <path d="M0-56v5M0-35v5" stroke="currentColor" stroke-width="2"/>
      <text transform="translate(0 -43) rotate(${-45 * i})" y="5" text-anchor="middle"
        font-family="monospace" font-weight="bold" font-size="15" fill="#fff0cd">${i}</text>
    </g>`)}
    <circle r="26" fill="currentColor"/>
    <path d="M13-20L25-25 20-13Z" fill="#ed7442"/>
    <circle r="20" fill="#102632"/>
    <path d="M-3 1a7 7 0 1 1 6 0l3 11H-6Z" fill="#fff0cd"/>
  </g>
  <path d="M104 3H126L115 17Z" fill="#fff0cd"/>`

// Eight crates on deck and the ninth on the sling.
const crate = `<path d="M0 0H18V18H0Z" stroke="#192e3d" fill="#e77842"/>
  <path d="M3 3l12 12M3 15L15 3" stroke="#ffd996" stroke-width="2"/>`
const dock = `
  <circle cx="103" cy="78" r="69" fill="#f1a940"/>
  <path d="M18 61h68m-57-6h38M7 67h60" stroke="#ffdf9c" stroke-width="2"/>
  <path d="M163 103V13h12v91M163 48L98 13h89" fill="none" stroke="#102632" stroke-width="5"/>
  <path d="M165 27L106 14v22l-9 10h18l-9-10M173 20l10 84M168 58l-21 46" stroke="#102632" fill="none" stroke-width="2"/>
  <g transform="translate(97 46)">${crate}</g>
  <path d="M38 105V81h23v24M46 76V47m-5 5h14" fill="#102632" stroke="#102632" stroke-width="3"/>
  <path d="M30 74h33l-4 14H34Z" fill="#ffefca"/>
  <path d="M36 80h22" stroke="#193748" stroke-width="5" stroke-dasharray="5 3"/>
  ${row(8, i => `<g transform="translate(${68 + 19 * (i % 4)} ${68 + 19 * Math.floor(i / 4)})">${crate}</g>`)}
  <path d="M12 103L144 104 181 93 151 131H31Z" fill="#102632"/>
  <path d="M23 119H161L155 126H28Z" fill="#e95d34"/>
  <path d="M33 111h36" stroke="#ffefca" stroke-width="4" stroke-dasharray="4 6"/>
  <path d="M6 132H201M29 139H94m14 0h56M63 147h71" stroke="currentColor" stroke-width="3"/>`

const greeting = `
  <circle cx="108" cy="83" r="69" fill="#d35733"/>
  <rect x="52" y="50" width="112" height="39" rx="6" fill="#1b3338"/>
  <path d="M63 7H145L153 61H71Z" fill="#fff0cc"/>
  <text x="80" y="34" fill="#182f34" font-family="monospace" font-weight="bold" font-size="16">HELLO</text>
  <path d="M81 39h46" stroke="#d35733" stroke-width="3"/>
  <path d="M53 65H163L186 122V139H30V122Z" fill="currentColor"/>
  <path d="M30 123H186V139H30ZM58 61H159V70H58Z" fill="#a97449"/>
  <path d="M61 81H155L168 118H48Z" fill="#1b3338"/>
  ${row(3, i => `<path d="M${63 - i * 3} ${87 + i * 9}h${90 + i * 6}" stroke="#fff0cc" stroke-dasharray="6 4" stroke-width="5"/>`)}
  <path d="M84 113h48" stroke="#fff0cc" stroke-width="4"/>
  <path d="M34 28l11 10M28 42l13 4M166 37l11-12M172 45l14-4" stroke="currentColor" stroke-width="3"/>`

const switches = `<g transform="rotate(-18 103 78)">
  <path d="M12 16H213V138H12Z" fill="#182b35" stroke="currentColor" stroke-width="2"/>
  ${row(5, i => `<g transform="translate(${34 + 36 * i} 78)">
    <circle cy="-39" r="9" fill="${i % 2 ? '#703932' : '#fd6636'}"/>
    <circle cy="-39" r="4" fill="${i % 2 ? '#4c3433' : '#ffe398'}"/>
    <path d="M-18-20H18M-18-20v80" stroke="currentColor" fill="none"/>
    <circle cy="16" r="12" stroke="#fff1cb" fill="#192e3d" stroke-width="3"/>
    <path d="M0 16V${i % 2 ? 42 : -9}" stroke="#eaa644" stroke-width="10" stroke-linecap="round"/>
    <circle cy="${i % 2 ? 42 : -9}" r="5" fill="#fff1cb"/>
  </g>`)}
</g>`

const echo = row(3, i => `<g transform="translate(${10 + i * 58} ${73 - i * 31})">
  <rect width="66" height="71" rx="10" fill="${['#dc5536', '#eda945', '#fff0ce'][i]}" stroke="#252d37" stroke-width="4"/>
  <rect x="8" y="6" width="50" height="50" rx="8" fill="#252d37"/>
  <text x="33" y="45" fill="currentColor" font-size="40" font-family="monospace" font-weight="bold" text-anchor="middle">${'ASR'[i]}</text>
</g>`)

const stars = row(9, i => {
  const span = 4 - Math.abs(i - 4)
  return row(span * 2 + 1, j => `<path transform="translate(${105 + (j - span) * 19} ${13 + i * 16})"
    d="M0-7V7M-6-3.5L6 3.5M-6 3.5L6-3.5" stroke="${i === 4 || j === span ? '#ffead0' : 'currentColor'}" stroke-width="3"/>`)
})

const counter = `
  <path d="M111 10v19M98 7h26m24 34 13-13m-6-6 12 12" stroke="currentColor" stroke-width="8"/>
  <g transform="translate(111 87)">
    <circle r="61" fill="#212c34" stroke="currentColor" stroke-width="6"/>
    <path d="M0 0V-55A55 55 0 0 1 48 27Z" fill="#d95732"/>
    ${row(12, i => `<path transform="rotate(${i * 30})" d="M0-53v9" stroke="#fff0ce" stroke-width="3"/>`)}
    <path d="M-8 4L38-19" stroke="#fff0ce" stroke-width="4"/>
    <circle r="7" fill="#fff0ce"/>
    <text y="32" text-anchor="middle" fill="currentColor" font-family="monospace" font-size="21">0010</text>
  </g>`

const addition = `<g transform="rotate(-9 105 75)">
  <path d="M33-12H175V170H33Z" fill="#ffebc6"/>
  <path d="M43-12V170M165-12V170" stroke="#943d29" stroke-width="7" stroke-dasharray="6 7"/>
  <path d="M61 94H148" stroke="#943d29" stroke-width="3"/>
  <g font-family="monospace" font-size="43" font-weight="bold" fill="#222e37">
    <text x="92" y="43">28</text><text x="62" y="84">+47</text><text x="92" y="136" fill="#bc4124">75</text>
  </g>
</g>`

export function illustration(key?: string) {
  switch (key) {
    case 'vault':
      return ['#172e3a', '#91d4c4', vault]
    case 'dock':
      return ['#1e4654', '#ffdc91', dock]
    case 'hello':
      return ['#19413f', '#f4d399', greeting]
    case 'switches':
      return ['#384955', '#f4d399', switches]
    case 'echo':
      return ['#252d37', '#ffe1a3', echo]
    case 'orbit':
      return ['#172b43', '#ffcd84', `
        <path d="M24 28h10m-5-5v10M168 115h12m-6-6v12M121 15h6m-3-3v6M32 132h6m-3-3v6" stroke="#fff3d5" stroke-width="2"/>
        <g transform="translate(102,79) rotate(-22)">
          <ellipse rx="98" ry="16" fill="none" stroke="#f09855" stroke-width="5"/>
          <circle r="52" fill="#ffce82"/>
          <path d="M-49-17Q0-4 49-17L52-7Q0 7-52-7ZM-44 27Q0 38 44 27Q0 77-44 27" fill="#e37647"/>
          <path d="M-95 0a95 16 0 0 0 190 0" fill="none" stroke="#172b43" stroke-width="14"/>
          <path d="M-99 0a99 17 0 0 0 198 0M-83 0a83 11 0 0 0 166 0" fill="none" stroke="#f5d69c" stroke-width="4"/>
        </g>
        <circle cx="160" cy="28" r="10" fill="#e37444"/>`]
    case 'stars':
      return ['#293258', '#ef8954', stars]
    case 'interrupt':
      return ['#4d3034', '#ffce7a', counter]
    case 'add':
      return ['#943d29', '#ffe2ae', addition]
    case 'lunar':
      return ['#192e3d', '#f8cf8e', lander]
    case 'sonar':
      return ['#123f42', '#83d3b2', sonar]
    case 'lab':
      return ['#382738', '#f6aa70', lab]
    case 'kitchen':
      return ['#973827', '#ffe1a3', fruit]
    case 'primes':
      return ['#923d27', '#ffd2a6', numbers]
    case 'game':
      return ['#243755', '#ffd172', `<circle cx="107" cy="81" r="69" fill="#dd562b"/>
        <text x="107" y="130" font-family="monospace" font-weight="bold" font-size="145" text-anchor="middle" fill="#fff0d1">?</text>
        <path d="M14 91V63L32 77ZM193 91V63L175 77Z" fill="currentColor"/>`]
    case 'chase':
      return ['#263948', '#efa048', row(11, (i) => ring(119, 76, i * 10 + 12) + ring(84, 76, i * 10 + 12))]
    case 'fibonacci':
      return ['#164744', '#edce93', `<path d="M20 122V23H179V122ZM119 23V122M119 62H179M142 62V23M119 48H142" fill="none" stroke="#92c2a8"/>
        <path d="M20 122A99 99 0 0 1 119 23A60 60 0 0 1 179 83A39 39 0 0 1 140 122A21 21 0 0 1 119 101A18 18 0 0 1 137 83" fill="none" stroke="currentColor" stroke-width="6"/>`]
    case 'tape':
      return ['#273840', '#f2d6a1', tape]
    default:
      // Blank stock jacket for a new listing, independent of its medium.
      return ['#284846', '#f2dfb8', `<rect x="16" y="12" width="171" height="128" rx="2" fill="#f2dfb8"/>
        <path d="M16 28H187" stroke="#c75034" stroke-width="12"/>
        <path d="M32 59H171M32 81H171M32 103H171M32 125H119" stroke="#a59b82" stroke-width="1.8"/>
        <path d="M147 121h9m4 0h9" stroke="#284846" stroke-width="9"/>`]
  }
}
