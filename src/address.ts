/** The address names the open exhibit. An exhibit opened from the gallery gets
 * its own history entry, so Back returns to the gallery. The mark on the entry
 * lets the museum's own controls step back instead of stacking more entries. */
type Mark = { fromGallery?: boolean } | null

export const fromGallery = () => !!(history.state as Mark)?.fromGallery

export function replaceHash(hash: string) {
  if (location.hash === hash) return
  try { history.replaceState(history.state, '', hash) }
  catch { location.hash = hash }
}

export function pushHash(hash: string) {
  try { history.pushState({ fromGallery: true }, '', hash) }
  catch { location.hash = hash }
}

/** Follow the selected tab. A program link stays in place until History opens. */
export function addressTab(id: string, tab: string) {
  const story = '#' + id + '/history'
  const hash = tab === 'history' ? story : location.hash === story ? '#' + id : location.hash
  if (hash === location.hash) return
  try { history.replaceState(history.state, '', hash) }
  catch { /* The tab still works without a matching address. */ }
}
