import { mediaObject } from './media-objects'
import type { RemovableDrive } from './storage'

// Front elevations for the drive window. These describe the mounted device,
// not the paper reader in the ASR-33. All paths and text here are local.
function pair(dec: boolean, mounted: boolean, ratio: number) {
  const face = dec ? '#303134' : '#423b32'
  const accent = dec ? '#e88736' : '#cd442e'
  const rim = dec ? 37 : 21
  const ends: string[] = []
  const wheels = [111, 295].map((cx, i) => {
    const fill = i ? ratio : 1 - ratio
    // Tape area, rather than its radius, is proportional to the length wound.
    const radius = Math.sqrt(rim ** 2 + fill * (72 ** 2 - rim ** 2))
    // The tape leaves each pack on a tangent to its first guide roller.
    const angle = Math.acos((radius - 11) / Math.hypot(37, 96)) - Math.atan2(96, 37)
    ends.push([cx + (i ? 1 : -1) * Math.cos(angle) * radius, 135 - Math.sin(angle) * radius].join(' '))
    return `<g transform="translate(${cx} 135)">
      <circle r="83" fill="#151619" stroke="#5f5e57" stroke-width="3"/>
      <circle r="${radius}" fill="url(#drive-tape)" stroke="#98785a" opacity="${mounted ? 1 : 0}"/>
      <g class="turntable" transform="rotate(${i ? -10 : 25})">
        <g transform="translate(-82 -82) scale(.6833)">
          ${i || mounted ? mediaObject(dec ? 'dectape' : 'reel', true).replaceAll('mo-', 'deck' + i + '-') : ''}
        </g>
        <circle r="${rim}" fill="url(#drive-metal)" stroke="#111"/>
        <circle r="${rim - 5}" fill="#292b2c" stroke="#5b5856" stroke-width="2"/>
        <path d="M-10-5H10V5H-10Z" fill="url(#drive-metal)" stroke="#222"/>
      </g>
    </g>`
  }).join('')
  return `<rect x="10" y="15" width="386" height="248" rx="6" fill="url(#drive-metal)"/>
    <rect x="16" y="20" width="374" height="237" rx="2" fill="${face}" stroke="#191614" stroke-width="2"/>
    <path d="M17 23H389V45H17Z" fill="${accent}"/>
    <text x="29" y="39" font-size="14" letter-spacing="1" font-weight="bold" fill="#fff5de">${dec ? 'DECtape     /     TU56' : 'HONEYWELL     /     MAGNETIC TAPE'}</text>
    <circle cx="367" cy="34" r="6" fill="${mounted ? '#ffda76' : '#60331f'}" stroke="#78351d"/>
    ${wheels}
    ${mounted ? `<path d="M${ends[0]} L63 231 Q63 242 74 242 H332 Q343 242 343 231 L${ends[1]}" stroke="#b2855e" stroke-width="3" fill="none"/>` : ''}
    <path d="M142 218H264V248H142Z" fill="#16191c" stroke="#746452"/>
    <path d="M164 221H242V239H164Z" fill="url(#drive-metal)"/>
    <path d="M192 222H214V240H192Z" fill="#313133"/>
    ${[74, 125, 281, 332].map(cx => `<circle cx="${cx}" cy="231" r="11" fill="url(#drive-metal)" stroke="#0c0e0f"/><circle cx="${cx}" cy="231" r="5" fill="#292b2b"/>`).join('')}`
}

function disk(mounted: boolean, position: number) {
  return `<rect x="7" y="48" width="392" height="182" rx="5" fill="#205c87" stroke="#163448" stroke-width="2"/>
    <rect x="15" y="56" width="376" height="166" rx="2" fill="#25292e" stroke="#101b22" stroke-width="3"/>
    <rect x="26" y="69" width="99" height="26" rx="1" fill="#ece6d4"/>
    <text x="34" y="87" font-size="15" fill="#262931" font-weight="bold">Altair 8800</text>
    <text x="27" y="113" font-size="11" fill="#f5edd5" letter-spacing="1.2">88-DCDD</text>
    <path d="M28 127H119" stroke="#c8bdac"/>
    <circle cx="41" cy="155" r="9" fill="${mounted ? '#f04324' : '#541f1e'}" stroke="#090909" stroke-width="3"/>
    <text x="60" y="159" fill="#e4dccb" font-size="10">DISK 0</text>
    <rect x="138" y="68" width="241" height="141" rx="4" fill="url(#drive-metal)" stroke="#0f1113" stroke-width="3"/>
    <path d="M150 93H369" stroke="#424241" stroke-width="33" stroke-dasharray="3 3"/>
    <path d="M146 125H371" stroke="#0f1010" stroke-width="14"/>
    <path d="M149 119H368" stroke="${mounted ? '#655948' : '#111'}" stroke-width="4"/>
    <rect x="150" y="144" width="216" height="52" fill="#3a3936" stroke="#cdcabc"/>
    <rect x="162" y="${mounted ? 152 : 136}" width="192" height="28" rx="4" fill="url(#drive-metal)" stroke="#202022"/>
    <path d="M176 ${mounted ? 164 : 148}h164" stroke="#45433d" stroke-width="7" stroke-dasharray="2 3"/>
    <path d="M32 198h84" stroke="#131619" stroke-width="10"/>
    <path d="M32 198h${mounted ? 3 + Math.floor(position / 32) : 0}" stroke="#e8ac49" stroke-width="5"/>
    ${mounted ? '<g class="inserting" transform="translate(161 123) scale(.81 .45)">' +
      mediaObject('floppy').replaceAll('mo-', 'drive-disk-') + '</g>' : ''}`
}

export function drawTransport(node: HTMLElement, drive: RemovableDrive, motion: 'mount' | 'forward' | 'reverse' | 'still') {
  const diskette = drive.kind === 'floppy'
  const ratio = drive.position / Math.max(1, drive.length ?? drive.capacity - 1)
  node.innerHTML = `<svg viewBox="0 0 406 280">
    <defs>
      <linearGradient id="drive-metal" x2=".2" y2="1">
        <stop stop-color="#f0ebdd"/><stop offset=".24" stop-color="#b9b6b0"/>
        <stop offset=".65" stop-color="#dbd7cb"/><stop offset="1" stop-color="#818180"/>
      </linearGradient>
      <radialGradient id="drive-tape" spreadMethod="repeat" cx="0" cy="0" r="2.2" gradientUnits="userSpaceOnUse">
        <stop stop-color="#31201b"/><stop offset=".86" stop-color="#563424"/><stop offset="1" stop-color="#80533c"/>
      </radialGradient>
    </defs>
    ${diskette ? disk(drive.mounted, drive.position) : pair(drive.kind === 'dectape', drive.mounted, ratio)}
  </svg>`
  if (motion === 'still' || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  if (diskette) {
    if (motion !== 'mount') return
    node.querySelector('.inserting')?.animate([{ opacity: .85, transform: 'translate(161px,123px) scale(.81,.45)' },
      { opacity: 0, transform: 'translate(161px,123px) scale(.81,0)' }], 520)
  } else {
    for (const wheel of node.querySelectorAll('.turntable'))
      wheel.animate([{ rotate: '0deg' }, { rotate: motion === 'reverse' ? '360deg' : '-360deg' }], { duration: 870, easing: 'ease-in-out' })
  }
}
