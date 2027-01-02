import type { Exhibit } from './exhibits-registry'

// Keep model numbers intact across spelling variants like PDP-8/E, PDP8E
// and PDP‑8/E. Join units too, so "8 bit" doesn't find an unrelated 8.
function normalize(text: string) {
  return text.normalize('NFKD').toLowerCase()
    .replace(/[\p{M}\p{Pd}/]/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
    .replace(/(\d) (bit|[kmg](?:i?b)?)\b/g, '$1$2')
}

function searchable(fields: (string | number | undefined)[]) {
  const text = normalize(fields.join(' '))
  // Index Apple 2 and Intel 8080 both with and without the space.
  const compact = text.match(/(?:^| )\p{L}+ \d+\p{L}*/gu)?.map(part => part.replaceAll(' ', '')) ?? []
  return ' ' + [text, ...compact].join(' ')
}

export function indexCollection(exhibits: readonly Exhibit[]) {
  // Build once when the gallery opens. Never index the embedded consoles,
  // artwork or source URLs bundled with each exhibit.
  const records = exhibits.map(entry => {
    const category = entry.collection || 'Other'
    const metadata = searchable([
      entry.id, entry.name, entry.keywords, category, entry.year, entry.bits && entry.bits + '-bit', entry.memory,
    ])
    const story = searchable([
      entry.intro, entry.summary, ...(entry.history?.flatMap(s => [s.view, s.title, s.text]) ?? []),
    ])
    return { entry, category, metadata, story }
  })
  const names = new Intl.Collator('en', { numeric: true, sensitivity: 'base' })
  const byYear = records.sort(({ entry: a }, { entry: b }) =>
    (a.year ?? Infinity) - (b.year ?? Infinity) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  const byName = [...byYear].sort((a, b) => names.compare(a.entry.name, b.entry.name))
  const categories = [...new Set(byYear.map(r => r.category))]
  const years = new Set(exhibits.map(e => e.year).filter(Boolean).map(String))

  function search(query: string, category = '', order: 'year' | 'name' = 'year') {
    // Match narrative words and quantities from the start: DEC should not
    // match "hexadecimal", nor 4 KB match 64 KB. Prioritize release years
    // over dates that happen to appear in another computer's story.
    const terms = normalize(query).split(' ').filter(Boolean).map(term => ({
      key: /^(?:\p{L}+|\d+(?:bit|[kmg](?:i?b)?))$/u.test(term) ? ' ' + term : term,
      word: years.has(term) ? '' : ' ' + term,
    }))
    const counts = new Map<string, number>()
    const matches: Exhibit[] = []
    for (const record of order === 'name' ? byName : byYear) {
      if (!terms.every(({ key, word }) => record.metadata.includes(key) || (word && record.story.includes(word))))
        continue
      // Counts show what switching category would reveal for the same search.
      counts.set('', (counts.get('') ?? 0) + 1)
      counts.set(record.category, (counts.get(record.category) ?? 0) + 1)
      if (!category || record.category === category) matches.push(record.entry)
    }
    return { matches, counts }
  }
  return { categories, search }
}
