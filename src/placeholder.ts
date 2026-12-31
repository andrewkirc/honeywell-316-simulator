import type { Exhibit } from './exhibits-registry'

// A stock catalog card until a contributor has a portrait or 3D model.
// Use a data URL to keep the gallery and fallback console fully offline.
export function setPoster(image: HTMLImageElement, entry: Pick<Exhibit, 'name' | 'poster'>) {
  function fallback() {
    image.onerror = null
    image.dataset.placeholder = 'true'
    const letters = entry.name.trim().split(/\s+/).slice(0, 3).map(s => Array.from(s)[0]).join('').toUpperCase()
    const xml = letters.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 210">
      <g transform="rotate(-6 160 105)">
        <path d="M48 33h225v155H48z" fill="#b4a98d"/>
        <rect x="47" y="29" width="225" height="155" rx="3" fill="#fff5d8" stroke="#ac9b78"/>
        <path d="M47 50h225" stroke="#b84b2b" stroke-width="10"/>
        <path d="M63 147h192m-192 13h145" stroke="#b0ae99" stroke-width="2"/>
        <text x="160" y="125" text-anchor="middle" font-size="74" font-weight="bold" font-family="monospace" fill="#254445">${xml}</text>
        <path d="M231 157h9m4 0h9" stroke="#254445" stroke-width="9"/>
      </g></svg>`
    image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  }
  if (!entry.poster) return fallback()
  image.onerror = fallback
  image.src = entry.poster
}
