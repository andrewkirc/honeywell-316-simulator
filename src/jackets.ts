import { basicJackets } from './basic-jackets'

// Spot-colour illustrations for the paper library sleeves. All paths and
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

const keycaps = (letters: 'ASR' | 'AQZ' | 'BAY') => row(3, i => `<g transform="translate(${10 + i * 58} ${73 - i * 31})">
  <rect width="66" height="71" rx="10" fill="${['#dc5536', '#eda945', '#fff0ce'][i]}" stroke="#252d37" stroke-width="4"/>
  <rect x="8" y="6" width="50" height="50" rx="8" fill="#252d37"/>
  <text x="33" y="45" fill="currentColor" font-size="40" font-family="monospace" font-weight="bold" text-anchor="middle">${letters[i]}</text>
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

// The artwork also runs at 35 px wide in the program picker. Keep the main
// silhouettes clear of the crop at the top and bottom of a square sleeve.
const valley = `
  <circle cx="136" cy="85" r="64" fill="#f69a49"/>
  <path d="M77 59H195M73 69H200M72 79H201M72 89H201" stroke="#ffc759" stroke-width="6"/>
  <path d="M0 61l32-19 22 21 21-4 24 22 27-26 18 11 28-21 30 22v42H0Z" fill="#9a5571"/>
  <path d="M103 78l23-23 18 11 28-21 13 10-13-3-9 10-7-1-14 12-15-10-5 7-5-1Z" fill="#ffdd9a"/>
  <path d="M0 53l41 19 28 2 50 23 43-17 39-4v35H0Z" fill="#42777a"/>
  <path d="M0 71Q32 80 46 88T112 103L163 95 201 84v51H0Z" fill="#133941"/>
  <path d="M26 103H178l-30 5 45 9-45 3 53 21v16H-1v-18l61-14-50-5 76-12Z" fill="currentColor"/>
  <path d="M70 113h68m-51 5h73m-47 7H54m46 7h53m-73 7h107" stroke="#fff2bd" stroke-width="3"/>
  <path d="M147 107l-35 9 30 4-38 6 47 7h-39l-31-8 44-6-28-2Z" fill="#e78640"/>
  ${[12, 27, 42, 57, 161, 178, 191].map((x, i) => `<path transform="translate(${x} ${[134,125,133,142,143,136,122][i]}) scale(${[1.3,.84,.62,.42,.58,1.1,.76][i]})"
    d="M0-69l-9 28h5l-10 17h8l-12 18h15V1h6v-7h15L6-24h8L4-41h5Z" fill="#102e36"/>`).join('')}
  <g transform="translate(71 53) scale(.94)">
    <path d="M-10 23l5 14H5l5-14" stroke="#fff1cd" stroke-width="1.6" fill="none"/>
    <path d="M-9 27C-17 14-31 8-29-10-28-23-17-31 0-31S28-23 29-10C31 8 17 14 9 27Z" fill="#e6563e"/>
    <path d="M-5 27C-19 5-30-31 0-31S19 5 5 27Z" fill="#ffbd49"/>
    <path d="M-2 27C-9 3-11-31 0-31S9 3 2 27Z" fill="#fff2c0"/>
    <path d="M-28-1Q0 8 28-1L24 8Q0 16-24 8Z" fill="#2f746a"/>
    <path d="M-7 35H7L5 44H-5Z" fill="#fff2c0"/>
  </g>`

const orchard = `
  <circle cx="106" cy="90" r="66" fill="#efaa42"/>
  <path d="M0 46Q76 4 203 40V66L159 48 95 51 53 43 0 72Z" fill="#6ca36c"/>
  ${[47, 102, 161].map((x, i) => `<g transform="translate(${x} ${[54,73,47][i]}) rotate(${i * 16 - 19})">
    <path d="M0-12l-6-15" stroke="#273e32" stroke-width="4"/>
    <path d="M0-14Q0-34 19-30Q19-17 0-14" fill="#163e33"/>
    <path d="M0-13C30-29 24 28 0 18C-24 28-30-29 0-13" fill="#cd3c32"/>
    <path d="M-13 1q-1-9 6-9" stroke="#ffe8ad" stroke-width="4" fill="none"/>
  </g>`).join('')}
  <path d="M64 96H144L134 131H74Z" fill="currentColor"/>
  <path d="M58 96H150M66 107H140M71 119H138M76 131H132" stroke="#925038" stroke-width="5"/>`

const train = `
  <circle cx="149" cy="85" r="60" fill="#ec8046"/>
  <path d="M5 84L49 50 92 73 143 39 202 67V100H5Z" fill="#699b91"/>
  <path d="M4 115H202" stroke="currentColor" stroke-width="8" stroke-dasharray="11 5"/>
  <path d="M4 108H202M13 96H192" stroke="#222a36" stroke-width="5"/>
  ${['#f7c957','#e85239','#84cddd','#ffebc4'].map((color,i) => `<g transform="translate(${15 + 45 * i} 70)">
    <path d="M0 0H39V27H0Z" fill="${color}" stroke="#132e3c" stroke-width="2"/>
    <path d="M4 7H34" stroke="#1c3c47" stroke-width="6" stroke-dasharray="6 2"/>
    <circle cx="9" cy="31" r="6"/><circle cx="30" cy="31" r="6"/>
  </g>`).join('')}
  <path d="M27 67V51h7v16M22 50h17" stroke="#ffe1a1" stroke-width="4"/>
  <path d="M19 44Q24 22 46 29Q61 16 79 26Q91 15 104 29Z" fill="#fff2d1"/>`

const tiles = `<g transform="rotate(-15 100 78)">
  ${row(30, i => `<g transform="translate(${28 + i % 6 * 25} ${15 + Math.floor(i / 6) * 25})">
    <rect width="23" height="23" fill="${['#ffbe58','#f5674d','#63ccc0','#ffe7b2'][i % 4]}"/>
    <path d="M0 23V0H23A23 23 0 0 1 0 23" fill="#482459" opacity=".5"/>
  </g>`)}
  <path d="M101 53l52 33-24 4-7 24Z" fill="#fff9da" stroke="#201b3c" stroke-width="3"/>
</g>`
const phase = row(15, i => `<path d="M${8 + i * 13} 0v155"
  stroke="${['#d172f1','#94db7b','#fff2cd'][i % 3]}" stroke-width="9"/>`) +
  `<circle cx="106" cy="78" r="54" fill="#1b1b31"/>${row(5, i => ring(106, 78, 10 * i + 8))}` +
  `<path d="M106 30v96M80 38v80M132 38v80" stroke="#fff4dc" stroke-width="9"/>`
const letterpress = `<g transform="translate(10 5) scale(.9) rotate(-11 105 79)" font-family="Georgia,serif" font-size="64" font-weight="bold" text-anchor="middle">
  <path d="M23 78H184V139H23Z" fill="currentColor"/>
  <text x="104" y="72" fill="#fff4da">Abc</text><text x="104" y="130" fill="#302342">Abc</text>
</g>`

// Inspection programs get the same loupe motif, with a different object
// under the lens. MC01 is the actual signature in the museum images.
function loupe(tape: boolean) {
  return `<g transform="translate(8 7) scale(.91) rotate(-10 85 75)">
    ${tape ? `<rect x="14" y="37" width="136" height="85" rx="6" fill="currentColor"/>
      <path d="M21 52H142V91H21Z" fill="#d45437"/><circle cx="51" cy="72" r="17" fill="#243942"/>
      <circle cx="51" cy="72" r="8" fill="#fff2cd"/><path d="M36 120l4-16h86l5 16Z" fill="#245052"/>` :
    `<path d="M30 24H137V46H132V54H137V131H30Z" fill="currentColor"/>
      <path d="M41 32H105V54H41Z" fill="#193544"/><path d="M47 39H96M47 46H87" stroke="#ffd598" stroke-width="3"/>
      <circle cx="84" cy="78" r="15" fill="#193544"/><path d="M84 101v21" stroke="#193544" stroke-width="10" stroke-linecap="round"/>`}
  </g><path d="M147 93l36 35" stroke="#e86139" stroke-width="15" stroke-linecap="round"/>
  <circle cx="127" cy="71" r="36" fill="#153549" stroke="#fff0c8" stroke-width="6"/>
  <text x="127" y="78" text-anchor="middle" font-family="monospace" font-size="20" fill="#fff0c8">MC01</text>
  <path d="M107 55q8-10 23-10" fill="none" stroke="currentColor" stroke-width="3"/>`
}

const portable = `
  <circle cx="105" cy="86" r="62" fill="#df6140"/>
  <path d="M0 94l17-5V70h8V56h9v13h8V49h14v12h22v24h45V64h12v-9h9V35h18v23h6v-8h13v28h23v80H0Z" fill="#38566b"/>
  <path d="M150 35V18M46 53h6m-6 6h6m98-14h7m-7 6h7m-7 6h7m-7 6h7m17-7v36" stroke="#ffa653" stroke-width="2"/>
  <g transform="translate(0 10) rotate(-17 105 41) scale(.97 .88)">
    <path d="M-18 36H128M-18 42H128M-18 48H128" stroke="currentColor" stroke-width="3"/>
    <path d="M105 40l-12-13h8l14 11 14-1-18-22h10l27 22h10q14 6 0 10h-10l-27 22h-10l18-22-14-1-14 11h-8l12-13Z" fill="#fff3cd"/>
    <path d="M155 41h6M146 42h4" stroke="#8f4332" stroke-width="2"/>
  </g>
  <path d="M0 107H201V156H0Z" fill="#162d42"/>
  <path d="M0 117H200M0 135H200" stroke="#416174" stroke-width="3"/>
  <g transform="translate(10 6) scale(.91)" stroke="#142a3b" stroke-linejoin="round" stroke-width="2.5">
    <path d="M46 67l12-11h99l14 11v44H46Z" fill="currentColor"/>
    <rect x="44" y="66" width="129" height="47" rx="4" fill="#fff0c6"/>
    <path d="M50 72H167V106H50Z" fill="#4e6871"/>
    <rect x="89" y="71" width="39" height="35" rx="3" fill="#243a50"/>
    <rect x="94" y="76" width="29" height="24" rx="5" fill="#88ddcd"/>
    <path d="M98 82h12m-12 5h18m-18 5h6" stroke-width="2"/>
    ${[54, 131].map(x => `<g transform="translate(${x} 76)">
      <rect width="32" height="24" fill="#152a3c"/>
      <path d="M3 9H29M14 6h4v10h-4Z" stroke="#d7cda8"/>
      <circle cx="27" cy="19" r="1.6" stroke="none" fill="#ff643f"/>
    </g>`).join('')}
    <path d="M44 112H173L188 133V140H29V133Z" fill="currentColor"/>
    <path d="M44 112H173L188 133H29Z" fill="#fff0c6"/>
    <path d="M50 117H165M46 122H169M42 127H173" stroke-width="3.5" stroke-dasharray="6 2"/>
    <path d="M85 127h40" stroke-width="3.5"/>
  </g>`

const arcade = `
  <circle cx="110" cy="86" r="62" fill="#734598"/>
  <path d="M-2 128L85 23 57 79 137 25 99 88 206 45 142 126Z" fill="#ef5478"/>
  <path d="M2 101H201V157H2Z" fill="#282760"/>
  <g stroke="#8075dd" stroke-width="1.6">
    ${row(11, i => `<path d="M106 92L${i * 48 - 134} 155"/>`)}
    <path d="M0 104H201M0 111H201M0 122H201M0 139H201"/>
  </g>
  <path d="M25 93L130 44 99 79 185 47 124 102Z" fill="#ffce5d"/>
  <g transform="translate(8 4) scale(.92)" stroke="#19163c" stroke-width="3" stroke-linejoin="round">
    <path d="M46 103L122 85 176 102V122L91 143 46 123Z" fill="#19163c"/>
    <path d="M46 103L122 85 176 102 91 123Z" fill="currentColor"/>
    <path d="M91 123V139L174 119V103Z" fill="#5144a0"/>
    <ellipse cx="100" cy="100" rx="23" ry="8" fill="#322f6e"/>
    <path d="M90 101L75 52 92 46 111 97Q104 104 90 101Z" fill="#171836"/>
    <path d="M99 97L82 53" stroke="currentColor" stroke-width="5"/>
    <circle cx="82" cy="51" r="29" fill="#b52565"/>
    <ellipse cx="76" cy="46" rx="22" ry="21" fill="#ff5a55" stroke="none"/>
    <path d="M61 48Q63 34 77 32" fill="none" stroke="#fff3bc" stroke-linecap="round" stroke-width="6"/>
    <path d="M133 94v7a13 5 0 0 0 26 0v-7Z" fill="#c62653"/>
    <ellipse cx="146" cy="94" rx="13" ry="5" fill="#ff7955"/>
  </g>
  <path d="M152 19l4 14 13 4-13 4-4 15-4-15-14-4 14-4ZM31 48l3 9 9 3-9 3-3 10-3-10-9-3 9-3ZM170 75l8-3 2-8 3 8 8 3-8 2-3 9-2-9Z" fill="#fff6b6"/>`

const personalComputer = `
  <circle cx="107" cy="82" r="74" fill="#e46740"/>
  <path d="M0 127L199 0V19L0 146ZM9 155L200 31V43L25 155ZM46 155L200 55V62L58 155Z" fill="#ffc25c"/>
  <g stroke="#142f36" stroke-linejoin="round" stroke-width="3">
    <path d="M56 89L63 23 78 14H143L154 87Z" fill="currentColor"/>
    <path d="M56 89L63 23H130L138 89Z" fill="#fff3ce"/>
    <path d="M130 23L143 14 154 88H138Z" fill="#5b9891"/>
    <rect x="68" y="30" width="57" height="43" rx="5" fill="#344e56"/>
    <rect x="74" y="35" width="45" height="32" rx="7" fill="#132d36"/>
    <path d="M81 43l6 5-6 5M91 54h9" stroke="currentColor" fill="none"/>
    <path d="M44 87H163L186 125V141H21V125Z" fill="#5b9891"/>
    <path d="M44 87H163L186 125H21Z" fill="#fff3ce"/>
    <path d="M45 94H78L71 119H31ZM85 94H155L171 119H79Z" fill="#172e35"/>
    <path d="M46 99H71L68 109H41Z" fill="#e46740" stroke="none"/>
    <path d="M40 114H66M90 99h37m6 0h19m-64 6h40m6 0h21m-69 6h43m7 0h22" stroke="currentColor" stroke-dasharray="4 2"/>
    <path d="M92 116h28" stroke="#fff3ce"/>
    <path d="M24 132H179" stroke-width="5"/>
  </g>
  <path d="M26 34h6v6h6v6h-6v6h-6v-6h-6v-6h6ZM172 72h6v6h6v6h-6v6h-6v-6h-6v-6h6ZM45 13h7v7h-7Z" fill="currentColor"/>`

const lagoon = `
  <circle cx="142" cy="38" r="29" fill="#fff1b8"/>
  <path d="M17 29h10m-5-5v10M91 11h8m-4-4v8M173 23h8m-4-4v8" stroke="currentColor" stroke-width="2"/>
  <path d="M0 38Q30 30 64 40T128 40T201 38V158H0Z" fill="#1b757a"/>
  <path d="M0 52Q30 44 64 54T128 54T201 52M0 69Q30 61 64 71T128 71T201 69" stroke="#359892" stroke-width="5" fill="none"/>
  <path d="M0 125Q50 105 108 131T205 104V158H0Z" fill="#113947"/>
  <path d="M153 152v-22q-20 0-16-23m16 13q19 0 17-19m-17 29V91M32 143v-43m0 29q-14 0-12-17m12 9q14 0 14-15"
    fill="none" stroke="#f1704d" stroke-width="7" stroke-linecap="round"/>
  ${[0,1].map(i => `<g transform="${i ? 'translate(95 109) scale(-.68 .68)' : 'translate(106 68)'}">
    <path d="M-27 0Q0-35 35 0Q0 35-27 0L-49 17V-17Z" fill="${i ? '#ffc052' : '#ff7954'}"/>
    <path d="M-9-13Q-15 0-9 13M6-16Q0 0 6 16" stroke="#ffe9a4" stroke-width="7" fill="none"/>
    <circle cx="20" cy="-3" r="4" fill="#113947"/>
    ${ring(43, -7, 3) + ring(49, -18, 5)}
  </g>`).join('')}`

const tower = `<path d="M46 99L52 50H69L75 99Z" fill="#fff2c9"/>
  <path d="M51 60H70L71 70H50ZM49 79H72L74 89H48ZM46 38L60 25 75 38Z" fill="#e65443"/>
  <path d="M46 48H75V53H46ZM57 89H64V99H57Z" fill="#102840"/>
  <path d="M53 39H68V48H53Z" fill="#ffcf55"/>`
const beacon = `<path d="M60 43L201 5V75Z" fill="#eee0ac"/>
  <path d="M0 80H28V99H93V157H0Z" fill="#d65c41"/>
  ${tower}
  <path d="M0 100H106V85H139V111H121V136H161V94H196M16 161V116H70V131H35V146H94V115H86M180 146V110H198"
    fill="none" stroke="currentColor" stroke-width="8"/>`
const suits = [
  'M0-22L16 0 0 22-16 0Z',
  'M0-5a11 11 0 1 0-6 14l-3 11H9L5 9A11 11 0 1 0 0-5M0-2a10 10 0 1 0-.1 0',
  'M0 20C-39-9-10-26 0-11C10-26 39-9 0 20Z',
  'M0-23C-33 1-15 18-4 8L-9 20H9L4 8C15 18 33 1 0-23Z',
]
const cards = row(4, i => `<g transform="rotate(${i * 23 - 35} 102 147) translate(102 69)">
  <rect x="-32" y="-45" width="64" height="90" rx="5" fill="#fff0c7" stroke="#321f39" stroke-width="3"/>
  <path d="${suits[i]}" transform="translate(-18 -25) scale(.53)" fill="${i % 2 ? '#162e49' : '#d64336'}"/>
  <path d="${suits[i]}" fill="${i % 2 ? '#162e49' : '#d64336'}"/>
</g>`)
const till = `<circle cx="102" cy="85" r="69" fill="#df613f"/>
  <path d="M49 84H155L178 113V138H26V113Z" fill="currentColor"/>
  <path d="M49 81V32H155V81ZM26 114H178V122H26Z" fill="#ffedc2"/>
  <path d="M60 41H144V73H60ZM80 127H124V132H80Z" fill="#1b403c"/>
  <text x="102" y="65" font-family="monospace" font-size="25" text-anchor="middle" fill="currentColor">1.20</text>
  <path d="M51 89H156M44 99H163M39 109H169" stroke="#244f47" stroke-dasharray="8 4" stroke-width="6"/>`
const lace = `<path fill="currentColor" d="${row(16, y => row(16, x =>
  (x & y) === x ? `M${100 - y * 5 + x * 10} ${12 + y * 8}l5 8h-10Z` : ''))}"/>`

const sea = `<path d="M0 97H200V156H0Z" fill="#286b85"/>
  <path d="M0 100H200M15 111h46m35 0h70m-99 14h83m11 0h31M22 136h58m7 0h24" stroke="currentColor" stroke-width="3"/>`
const ferry = `
  <circle cx="129" cy="53" r="30" fill="#ffda8f"/>
  <path d="M20 28h12m-6-6v12M83 33h9m-4-5v10M171 22h10m-5-5v10" stroke="#fff4cf" stroke-width="2"/>
  <path d="M0 61H18V46H42V72H64V50H75V70H88V61H108V82H143V64H159V47H176V59H201V101H0Z" fill="#45538a"/>
  <path d="M22 51h18m-18 8h18m-18 8h18m25-10h8m24 12h10m45-1h22m-10-13h10m-10 7h10" stroke="#ffc466" stroke-width="4" stroke-dasharray="4 3"/>
  ${sea}
  <path d="M45 93H62V79H74V68H118L130 79H148L157 100H45Z" fill="#fff1cb"/>
  <path d="M90 67V47m0 2h19l-6 5 6 5H90" stroke="#e95b44" fill="#e95b44" stroke-width="3"/>
  <path d="M76 75h47M66 88h81" stroke="#142941" stroke-dasharray="9 4" stroke-width="6"/>
  <path d="M31 96H174L149 119H55Z" fill="#111f39"/>
  <path d="M41 106h119l-7 7H48Z" fill="#e95b44"/>
  <path d="M8 117H76M22 126h45m58 4h47" stroke="#ffe6ad" stroke-width="3"/>`
const lamps = `<circle cx="106" cy="81" r="64" fill="#584473"/>
  ${sea}
  <path d="M0 91H200" stroke="#1a1831" stroke-width="13"/>
  ${row(7, i => `<g transform="translate(${22 + i * 26} 65)">
    <path d="M0 0v56M-10-10H10" stroke="#1a1831" stroke-width="6"/>
    <circle r="10" fill="${i === 1 || i === 5 ? '#152a41' : '#ffd66b'}"/>
    <circle r="5" fill="${i === 1 || i === 5 ? '#49556a' : '#fff8c5'}"/>
  </g>`)}`
const envelope = `<g transform="translate(0 -6) rotate(-10 102 82)">
  <path d="M32 43H174V126H32Z" fill="#fff2cf"/>
  <path d="M32 43H174V126H32Z" fill="none" stroke="#da5339" stroke-width="7" stroke-dasharray="12 12"/>
  <path d="M36 46L103 93 170 46M36 123L87 83M170 123L119 83" stroke="#af8767" stroke-width="3" fill="none"/>
  <circle cx="103" cy="91" r="14" fill="#df5037"/>
</g><path d="M5 57h46M0 67h35M8 77h18" stroke="currentColor" stroke-width="4"/>`
const racer = `<path d="M106 46L9 153H187Z" fill="#4f9da0"/>
  <path d="M88 89L34 148H59L96 91M123 87L180 145H155L117 91" fill="#f4efa9"/>
  <path d="M84 103L90 61 106 27 122 61 128 103Z" fill="#fff1cc"/>
  <path d="M90 59L106 27 122 59ZM92 86H120V103H92Z" fill="#d94833"/>
  <path d="M96 65H116L119 78H93Z" fill="#193041"/>
  ${[35,69,145,179].map((x,i) => `<g transform="translate(${x} ${i === 0 || i === 3 ? 87 : 43})">
    <path d="M-13 8L-5-10H5L13 8Z" fill="currentColor"/><path d="M-10 2H10" stroke="#de4836" stroke-width="5"/>
  </g>`).join('')}`

const harbor = `
  <circle cx="138" cy="70" r="47" fill="#ffae4e"/>
  <path d="M92 52h95M89 64h97M90 76h96M94 88h86" stroke="#f35f65" stroke-width="6"/>
  <path d="M0 69L19 55 32 63 58 65 105 93 158 82 177 57 201 42V106H0Z" fill="#845298"/>
  ${sea + tower}
  <path d="M0 79L74 94 98 112H0Z" fill="#191938"/>
  <path d="M136 40V105M108 118L98 103H173L161 118Z" stroke="#191938" fill="#191938" stroke-width="4"/>
  <path d="M131 49L104 96H131ZM141 57V96H163Z" fill="#fff1ba"/>
  <path d="M121 66H131V75H116ZM141 71H149L154 80H141Z" fill="#f05b55"/>
  <path d="M82 39l6 4 6-5m-17-8 5 3 5-4" stroke="#fff1ba" fill="none" stroke-width="2"/>
  <path d="M108 126h49" stroke="#ffad4b" stroke-width="4"/>`
const waveforms = `
  <path d="M15 45H192M15 77H192M15 109H192" stroke="#674a8e" stroke-width="20" stroke-dasharray="2 7"/>
  <g stroke-width="4" stroke-linejoin="round" fill="none">
    <path d="M15 56l18-22 24 22 24-22 24 22 24-22 24 22 24-22 15 15" stroke="#f8c764"/>
    <path d="M15 88l30-22v22l36-22v22l36-22v22l36-22v22l39-22" stroke="#fe7476"/>
    <path d="M15 120h18V98h23v22h25V98h23v22h25V98h23v22h26V98h14" stroke="currentColor"/>
  </g>`
const prism = `<g transform="translate(102 78) scale(1.5 1) rotate(45)">
  ${['#6753ce','#f94877','#ff8c40','#ffdc6f','#61dab6','#3f9dde','#2c1a57','#fff0ba'].map((color,i) =>
    `<rect x="-${65 - i * 8}" y="-${65 - i * 8}" width="${130 - i * 16}" height="${130 - i * 16}" fill="${color}"/>`).join('')}
</g>`
const loom = row(4, i => `<g transform="translate(105 78) scale(${i & 1 ? -1 : 1} ${i & 2 ? -1 : 1})" stroke-width="8" fill="none">
  <path d="M0 48H24V28H54V11H76" stroke="#eb5a93"/>
  <path d="M0 28H11V11H40V0M54 0V13" stroke="#ffcb68"/>
  <path d="M0 11H10V0M36 52H60V41H76V30" stroke="currentColor"/>
</g>`)
const signal = `<circle cx="107" cy="51" r="31" fill="#ff7663"/>
  <circle cx="107" cy="51" r="17" fill="#fff3c7"/>
  <path d="M0 47H58M12 56H70M43 65H64" stroke="#f78687" stroke-width="4"/>
  <path d="M15 103H193" stroke="#756add" stroke-width="26" stroke-dasharray="9 4"/>
  <path d="M84 103H132" stroke="currentColor" stroke-width="26"/>
  <path d="M107 88v29" stroke="#fff0be" stroke-width="4"/>`

const editions = new Map([
  ...basicJackets,
  ['pdp-11/unix', ['#50203b', '#ffdbad', `
    <path fill="#da4245" d="M0 130L130 0h36L11 155H0ZM35 155L190 0h10v20L65 155Z"/>
    <path fill="#ffad6b" d="M82 155L200 37v8L90 155Z"/>
    <rect x="35" y="20" width="129" height="92" rx="9" fill="currentColor"/>
    <rect x="43" y="28" width="113" height="76" rx="11" fill="#1b3031"/>
    <path d="M70 43L62 77M85 43L77 77M54 55H94M52 67H92M99 74H125" fill="none" stroke="#a1e2c0" stroke-width="5"/>
    <path fill="currentColor" d="M35 116H164L182 137H17Z"/>
    <path stroke="#50203b" stroke-dasharray="7 3" stroke-width="4" d="M43 122h115M37 129h127"/>
    <path stroke="#da4245" stroke-width="5" d="M17 141h165"/>`]],
  ['apple-ii/game', ['#244734', '#ffdc8a', orchard]],
  ['apple-ii/train', ['#1b4254', '#ffd570', train]],
  ['apple-ii/ledger', ['#883e2c', '#ffdea1', fruit + `<g transform="translate(139 85) rotate(12)">
    <path d="M-23-22H27V13H-23Z" fill="#fff1d0"/>
    <text x="2" y="4" fill="#7b2b22" font-family="monospace" font-size="22" text-anchor="middle">$50</text></g>`]],
  ['apple-ii/paint', ['#492e57', '#ffd679', tiles]],
  ['apple-ii/phase', ['#1b1b31', '#9de69c', phase]],
  ['apple-ii/echo', ['#662e43', '#ffb677', letterpress]],
  ['apple-ii/sector', ['#234555', '#8ad9c9', loupe(false)]],
  ['pet-2001/lagoon', ['#133347', '#86dfc9', lagoon]],
  ['pet-2001/lighthouse', ['#213856', '#94ddc8', beacon]],
  ['pet-2001/pairs', ['#6f2c43', '#ffcc7e', cards]],
  ['pet-2001/till', ['#21423d', '#ffce75', till]],
  ['pet-2001/cassette', ['#2a3e56', '#ffcf7a', loupe(true)]],
  ['pet-2001/matrix', ['#3c3455', '#ffdb90', `<g transform="translate(16 12) scale(.84)">${keycaps('AQZ')}</g>`]],
  ['pet-2001/pattern', ['#164849', '#ffe29c', lace]],
  ['osborne-1/ferry', ['#182344', '#83decf', ferry]],
  ['osborne-1/orders', ['#1a4356', '#ffda8a', `<g transform="translate(12 12) scale(.89)">${dock}</g>`]],
  ['osborne-1/pier', ['#292445', '#91ccdc', lamps]],
  ['osborne-1/disk-loupe', ['#753738', '#f0bd6d', loupe(false)]],
  ['osborne-1/pouch', ['#244f62', '#f5cd82', envelope]],
  ['osborne-1/buoy', ['#20546a', '#ffcc73', racer]],
  ['osborne-1/wire', ['#26453d', '#ffcf74', keycaps('BAY')]],
  ['c64/hello', ['#342858', '#79e1ed', harbor]],
  ['c64/signal', ['#25204e', '#74e3a3', signal]],
  ['c64/loom', ['#422659', '#84e5ec', loom]],
  ['c64/sid', ['#23234e', '#86eee8', waveforms]],
  ['c64/post', ['#483968', '#ffd37a', sea + envelope]],
  ['c64/disk', ['#292260', '#eb79ba', loupe(false)]],
  ['c64/prism', ['#2c1a57', '#f8b660', prism]],
])

export function illustration(key?: string, machine?: string, art?: string) {
  // Program IDs are local to a machine. A shared key such as "hello" should
  // never put the ASR-33 printer on a home computer's box.
  const edition = editions.get(machine + '/' + key)
  if (edition) return edition
  switch (machine) {
    case 'apple-ii': return ['#143942', '#88debf', valley]
    case 'osborne-1': return ['#162d42', '#ffc46e', portable]
    case 'c64': return ['#25194d', '#82e6f5', arcade]
    case 'pet-2001': return ['#16383b', '#95e0c8', personalComputer]
  }
  switch (art ?? key) {
    case 'vault':
      return ['#172e3a', '#91d4c4', vault]
    case 'dock':
      return ['#1e4654', '#ffdc91', dock]
    case 'hello':
      return ['#19413f', '#f4d399', greeting]
    case 'switches':
      return ['#384955', '#f4d399', switches]
    case 'echo':
      return ['#252d37', '#ffe1a3', keycaps('ASR')]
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
