import { builtIns, type Exhibit, type HistoryView } from './exhibits-registry'
import './history.css'

const symbols = { crt: 'crt', printer: 'printer', tape: 'tape', transport: 'drive', cable: 'cable',
  keyboard: 'keyboard', controller: 'controller', inside: 'cpu', media1: 'drive', packed: 'box' }

// Use native disclosures so each citation stays with the passage it supports.
// The exhibit itself, including the bibliography, is part of the offline page.
export function renderHistory(
  host: HTMLElement, entry: Exhibit, icon: (name: string) => SVGElement,
  inspect?: (view: HistoryView) => void,
  tryIt?: () => void,
) {
  host.replaceChildren()
  if (!entry.history) return
  // Phones stack the model above the article. Offer a way back to the
  // selected object without making readers search for their place again.
  const resume = document.createElement('button')
  resume.className = 'history-resume'
  resume.hidden = true
  host.append(resume)
  const label = (title: string) => {
    const line = document.createElement('div')
    line.className = 'history-label'
    line.textContent = title
    host.append(line)
  }
  // A contributed exhibit already has its name above the picture in the dialog.
  const native = builtIns.some(id => id === entry.id)
  const specs = [entry.year, entry.bits && entry.bits + '-bit', entry.memory].filter(Boolean)
  if (specs.length) label(specs.join('  /  '))
  entry.history.forEach(({ title: story, text, sources, view }, index) => {
    if (index === 1) label('Accessories')
    const section = document.createElement('section')
    const heading = document.createElement(index ? 'h3' : 'h2')
    if (view) heading.append(icon(symbols[view]))
    const title = !index && native ? entry.name : story
    if (!index && native) heading.className = 'history-name'
    if (!index && entry.id === 'h316' && title.includes(' ')) {
      const split = title.lastIndexOf(' ')
      const model = document.createElement('b')
      model.textContent = title.slice(split + 1)
      heading.append(title.slice(0, split + 1), model)
    } else heading.append(title)
    section.append(heading)
    for (const paragraph of text.split(/\n\s*\n/)) {
      const p = document.createElement('p')
      p.textContent = paragraph
      section.append(p)
    }
    const notes = document.createElement('details')
    const summary = document.createElement('summary')
    summary.setAttribute('aria-label', 'Sources for ' + title)
    summary.append(icon('book'), sources.length === 1 ? 'Source' : 'Sources (' + sources.length + ')', icon('down'))
    notes.append(summary)
    for (const { label, url } of sources) {
      const a = document.createElement('a')
      a.href = url
      a.target = '_blank'
      a.rel = 'noopener noreferrer'
      a.append(label, icon('launch'))
      notes.append(a)
    }
    const actions = document.createElement('div')
    actions.className = 'history-actions'
    actions.append(notes)
    if (!index && tryIt) {
      const start = document.createElement('button')
      start.append('Try it', icon('right'))
      start.onclick = tryIt
      actions.append(start)
    }
    if (view && inspect) {
      const button = document.createElement('button')
      button.type = 'button'
      button.dataset.inspect = view
      button.setAttribute('aria-label', 'View in 3D · ' + title)
      button.append(icon('box'), 'View in 3D')
      button.onclick = () => {
        inspect(view)
        if (!matchMedia('(max-width:800px)').matches) return
        resume.replaceChildren(icon('down'), 'Return to ' + title)
        resume.hidden = false
        resume.onclick = () => {
          resume.hidden = true
          heading.tabIndex = -1
          heading.focus({ preventScroll: true })
          section.scrollIntoView({ block: 'start' })
        }
        resume.focus({ preventScroll: true })
        const viewport = host.closest('dialog') ?? window
        viewport.scrollTo(0, 0)
      }
      actions.append(button)
    }
    section.append(actions)
    host.append(section)
  })
}
