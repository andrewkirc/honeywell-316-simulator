export type MachineTool = 'programs' | 'tapes'

// Only reviewed modules linked into the app can use the museum's document.
export const panelIds = ['h316', 'pdp8e', 'pdp-11', 'altair-8800', 'imsai-8080'] as const
export const microIds = ['pet-2001', 'apple-ii', 'osborne-1', 'c64'] as const
export const builtIns = [...panelIds, ...microIds] as const

const panelViews = ['printer', 'tape', 'transport', 'cable', 'crt'] as const
const views = [...panelViews, 'keyboard', 'controller', 'inside', 'media1', 'packed'] as const
export type PanelView = typeof panelViews[number]
export type HistoryView = typeof views[number]
export function panelView(view: HistoryView): view is PanelView {
  return panelViews.some(v => v === view)
}
export interface HistorySection {
  title: string
  text: string
  sources: { label: string; url: string }[]
  view?: HistoryView
}

export interface Exhibit {
  id: string
  version: 1
  name: string
  summary: string
  author: string
  license: string
  year?: number
  bits?: number
  source?: string
  memory?: string
  color?: 'coral' | 'ochre' | 'blue' | 'green'
  intro?: string
  collection?: string
  keywords?: string
  history?: HistorySection[]
  poster?: string
  html?: string
  tools?: MachineTool[]
}

const limits = { name: 56, summary: 240, author: 80, license: 120, memory: 30, intro: 120, collection: 40, keywords: 240 }
const fields = new Set([...Object.keys(limits), 'version', 'year', 'bits', 'source', 'color', 'tools', 'history'])
const reserved = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])$/

function machineId(path: string, file: RegExp) {
  const match = /^\.\.\/machines\/([a-z][a-z0-9]*(?:-[a-z0-9]+)*)\/([^/]+)$/.exec(path)
  if (!match || !file.test(match[2]) || match[1].length > 48 || reserved.test(match[1]))
    throw Error('Invalid machine path or nonportable ID: ' + path)
  return match[1]
}

function sourceUrl(id: string, value: unknown) {
  const invalid = Error(id + ': Use an HTTPS source URL without credentials.')
  if (typeof value !== 'string' || value.length > 512 || !/^https:\/\/[^/]/.test(value) ||
      /[\s\\]/.test(value)) throw invalid
  let url: URL
  try {
    url = new URL(value)
  } catch {
    throw invalid
  }
  if (url.username || url.password) throw invalid
  return url.href
}

function readHistory(id: string, value: unknown): HistorySection[] {
  if (!Array.isArray(value) || !value.length) throw Error(id + ': history needs at least one section.')
  function required(text: unknown, field: string) {
    if (typeof text !== 'string' || !text.trim()) throw Error(id + ': history requires ' + field + '.')
    return text.trim()
  }
  return value.map(part => {
    if (!Array.isArray(part?.sources) || !part.sources.length)
      throw Error(id + ': each history section needs sources.')
    if (part.view !== undefined && !views.includes(part.view))
      throw Error(id + ': unknown history camera view.')
    return {
      title: required(part.title, 'a title'), text: required(part.text, 'text'),
      sources: part.sources.map((ref: { label?: unknown; url?: unknown }) => ({
        label: required(ref?.label, 'a source label'), url: sourceUrl(id + ' history', ref?.url),
      })),
      ...(part.view && { view: part.view }),
    }
  })
}

function readManifest(id: string, value: unknown): Exhibit {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error(id + ': Expected a JSON object.')
  const m = value as Record<string, unknown>
  if (m.version !== 1) throw Error(id + ': Expected version 1.')
  for (const key of Object.keys(m)) if (!fields.has(key)) throw Error(id + ': Unknown field ' + key)
  function text(key: keyof typeof limits) {
    const field = m[key]
    if (typeof field !== 'string' || !field.trim() || field.length > limits[key])
      throw Error(id + ': ' + key + ' requires 1 to ' + limits[key] + ' characters.')
    return field.trim()
  }
  const entry: Exhibit = {
    id, version: 1, name: text('name'), summary: text('summary'), author: text('author'), license: text('license'),
  }
  if ('intro' in m) entry.intro = text('intro')
  if ('collection' in m) entry.collection = text('collection')
  if ('keywords' in m) entry.keywords = text('keywords')
  if ('history' in m) entry.history = readHistory(id, m.history)
  if ('memory' in m) entry.memory = text('memory')
  if ('tools' in m) {
    const tools = m.tools
    if (!Array.isArray(tools) || tools.some((t) => t !== 'programs' && t !== 'tapes') ||
        new Set(tools).size !== tools.length)
      throw Error(id + ': tools must list programs and/or tapes without duplicates.')
    entry.tools = tools
  }
  if ('color' in m) {
    const c = m.color
    if (c !== 'coral' && c !== 'ochre' && c !== 'blue' && c !== 'green') throw Error(id + ': Invalid color.')
    entry.color = c
  }
  if (m.year != null) {
    if (typeof m.year !== 'number' || !Number.isInteger(m.year) || m.year < 1 || m.year > 9999)
      throw Error(id + ': Invalid year.')
    entry.year = m.year
  }
  if ('bits' in m) {
    if (typeof m.bits !== 'number' || !Number.isSafeInteger(m.bits) || m.bits < 1)
      throw Error(id + ': Invalid bits.')
    entry.bits = m.bits
  }
  if ('source' in m) entry.source = sourceUrl(id, m.source)
  return entry
}

// Only local files discovered at build time can supply artwork or executable documents.
export function buildRegistry(
  manifests: Record<string, unknown>,
  posters: Record<string, string>,
  consoles: Record<string, string>,
): Exhibit[] {
  const registry = new Map<string, Exhibit>()
  for (const [path, data] of Object.entries(manifests)) {
    const id = machineId(path, /^machine\.json$/)
    registry.set(id, readManifest(id, data))
  }
  for (const [path, url] of Object.entries(posters)) {
    const entry = registry.get(machineId(path, /^poster\.(svg|png|webp|jpg)$/))
    if (!entry) throw Error('Missing machine.json for ' + path)
    if (entry.poster) throw Error(entry.id + ': Choose one poster format.')
    const local = /^(?:\/(?!\/)|\.\.?\/|[a-z0-9_-])/i.test(url) && !/[:\\\s]/.test(url)
    if (!local && !/^data:image\/(png|webp|jpeg|svg\+xml)[;,]/i.test(url))
      throw Error('Invalid poster URL for ' + path)
    entry.poster = url
  }
  for (const [path, html] of Object.entries(consoles)) {
    const id = machineId(path, /^index\.html$/)
    if (builtIns.some(key => id === key)) throw Error(id + ' uses a built-in simulator and cannot supply index.html.')
    const entry = registry.get(id)
    if (!entry) throw Error('Missing machine.json for ' + path)
    if (html.trim()) entry.html = html
  }
  for (const entry of registry.values()) {
    if (entry.tools?.length && !builtIns.some(key => entry.id === key) && !entry.html)
      throw Error(entry.id + ': a tools list requires a working index.html.')
  }
  return [...registry.values()].sort((a, b) =>
    (a.year ?? Infinity) - (b.year ?? Infinity) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  )
}
