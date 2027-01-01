// A release is a single HTML file. The gallery build puts its timestamp in
// the opening tag, before the catalog, fonts, 3D models and sounds.
const parameter = 'museum-build'
const interval = 5 * 60 * 1000

function updatedUrl(build: string) {
  const url = new URL(location.href)
  // A stale edge can cache the versioned URL itself during a deployment.
  const retry = url.searchParams.get(parameter)?.split('-')[0] === build
  url.searchParams.set(parameter, retry ? build + '-' + Date.now() : build)
  return url.href
}

async function publishedBuild() {
  // Never send a shared listing, query string or referrer with a probe.
  const url = new URL('index.html', location.href)
  url.searchParams.set('museum-check', String(Date.now()))
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 8000)
  try {
    const response = await fetch(url, {
      cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
      headers: { Range: 'bytes=0-511' }, signal: controller.signal,
    })
    // A host that ignores Range must not turn the check into an 11 MB download.
    if (response.status !== 206 || !response.headers.get('Content-Range')?.startsWith('bytes 0-511/')) return
    const prefix = await response.text()
    return prefix.match(/<html\s+data-museum-build="(\d{13})"/)?.[1]
  } finally {
    clearTimeout(timer)
    controller.abort()
  }
}

function updateNotice(icon: (name: string) => SVGElement) {
  const banner = document.createElement('div')
  banner.className = 'museum-update'
  banner.setAttribute('role', 'status')
  const link = document.createElement('a')
  link.id = 'museum-update'
  link.target = '_blank'
  link.rel = 'noopener noreferrer'
  link.append('Open in new tab', icon('launch'))
  const dismiss = document.createElement('button')
  dismiss.setAttribute('aria-label', 'Dismiss update')
  dismiss.append(icon('x'))
  banner.append('Update ready', link, dismiss)
  let latest = ''

  // The gallery and computers use modal dialogs. Keep the link inside
  // the active surface so it remains accessible without taking focus.
  function position() {
    const surface = document.activeElement?.closest('dialog[open]') ??
      Array.from(document.querySelectorAll('dialog[open]')).at(-1) ?? document.body
    if (banner.parentElement !== surface) surface.firstElementChild?.after(banner)
    link.href = updatedUrl(latest)
  }
  link.onclick = () => { link.href = updatedUrl(latest) }
  dismiss.onclick = () => {
    banner.remove()
    document.removeEventListener('focusin', position)
    document.removeEventListener('close', position, true)
  }
  return (build: string) => {
    if (build <= latest) return
    latest = build
    position()
    document.addEventListener('focusin', position)
    document.addEventListener('close', position, true)
  }
}

export function setupUpdates(icon: (name: string) => SVGElement) {
  const current = document.documentElement.dataset.museumBuild ?? ''
  if (!current || !/^https?:$/.test(location.protocol)) return
  const request = new URL(location.href)
  const attempted = request.searchParams.get(parameter)?.split('-')[0]
  const retryAfter = Date.now() + interval
  if (attempted === current) {
    request.searchParams.delete(parameter)
    try { history.replaceState(history.state, '', request) } catch { /* The versioned URL also works. */ }
  }

  // All built-ins start stopped. After any interaction, even in a different
  // computer, assume the tab may contain unsaved memory, drafts or media.
  let inUse = false
  const markUsed = () => { inUse = true }
  for (const event of ['pointerdown', 'click', 'keydown', 'input', 'change'])
    document.addEventListener(event, markUsed, { capture: true, once: true })

  const offer = updateNotice(icon)
  let checking = false
  async function check() {
    if (checking || document.hidden) return
    checking = true
    try {
      const latest = await publishedBuild()
      if (!latest || latest <= current || document.hidden) return
      // Wait a full check interval before retrying an inconsistent deployment.
      if (latest === attempted && Date.now() < retryAfter) return
      if (inUse) offer(latest)
      else location.replace(updatedUrl(latest))
    } catch {
      // A failed check leaves the current museum usable. Retry on resume.
    } finally {
      checking = false
    }
  }
  window.addEventListener('pageshow', event => { if (event.persisted) void check() })
  window.addEventListener('online', check)
  document.addEventListener('visibilitychange', check)
  window.setInterval(check, interval)
  void check()
}
