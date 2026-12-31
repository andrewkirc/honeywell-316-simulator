import type { Entry } from './catalog'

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

export function illustration(entry: Entry) {
  switch (entry.id) {
    case 'lunar':
      return ['#192e3d', '#f8cf8e', lander]
    case 'sonar':
      return ['#123f42', '#83d3b2', sonar]
    case 'lab':
      return ['#382738', '#f6aa70', lab]
    case 'kitchen':
      return ['#973827', '#ffe1a3', fruit]
    case 'primes':
    case 'game':
      return ['#923d27', '#ffd2a6', numbers]
    case 'chase':
    case 'fibonacci':
      return ['#263948', '#efa048', row(11, (i) => ring(119, 76, i * 10 + 12) + ring(84, 76, i * 10 + 12))]
    default:
      return ['#273840', '#f2d6a1', tape]
  }
}
