import type { HistoryView } from './exhibits-registry'

// The thumbnails are bundled with both offline editions. A machine-specific
// portrait can override the shared Model 33 by using <id>-printer.webp.
const images = import.meta.glob<string>('./peripheral-art/*.webp', {
  eager: true, query: '?url', import: 'default',
})

const stock = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 104">' +
  '<path fill="#a79e89" d="M7 39l18-20h91l5 9v48l-16 10H7Z"/>' +
  '<path fill="#e1d9be" d="M7 39l18-20h91l-11 20Z"/>' +
  '<rect x="7" y="39" width="98" height="47" rx="3" fill="#cfc4a8"/>' +
  '<path fill="#423f3b" d="M12 44h88v37H12z"/>' +
  '<path stroke="#f4e9cb" stroke-width="4" d="M21 54h38m-38 8h20"/>' +
  '<circle cx="88" cy="70" r="4" fill="#ffb74b"/></svg>',
)

export function peripheralArt(id: string, view: HistoryView): string {
  return images['./peripheral-art/' + id + '-' + view + '.webp'] ??
    (view === 'printer' ? images['./peripheral-art/asr-33.webp'] :
      view === 'crt' ? images['./peripheral-art/adm-3a.webp'] :
      view === 'tape' && (id === 'imsai-8080' || id === 'pdp-11') ? images['./peripheral-art/h316-tape.webp'] : undefined) ?? stock
}
