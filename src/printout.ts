import './printout.css'
import { createElement, Download, FastForward, FilePlus2, Printer, X, type IconNode } from 'lucide'
import type { Paper } from './paper'

export function setupTranscript(m: { paper: Paper }, refreshHost: () => void) {
  let paper = m.paper, refresh = refreshHost, prefix = 'H316'
  const dialog = document.createElement('dialog')
  dialog.id = 'paper-dialog'
  dialog.setAttribute('aria-labelledby', 'paper-heading')
  dialog.innerHTML = `
    <div class="row modal-title">
      <div>
        <h3 id="paper-heading">Teletype paper</h3>
        <p id="paper-status" class="support"></p>
      </div>
      <button id="paper-close" class="square close" aria-label="Close paper" autofocus></button>
    </div>
    <div class="paper-sheet">
      <pre id="paper-text" role="region" tabindex="0" aria-label="Teletype output"></pre>
      <p id="paper-blank">
        Run a printing program or type on the keyboard in Local mode to start printing.
      </p>
    </div>
    <div class="paper-actions">
      <button id="paper-finish" class="outline" title="Print all queued characters now">Finish</button>
      <button id="paper-new" class="outline" title="Clear the paper and cancel queued output">New roll</button>
      <button id="paper-save" class="outline" title="Download this roll as a text file">Save text</button>
      <button id="paper-print" class="primary" title="Open the print dialog">Print</button>
    </div>`
  const copy = document.createElement('pre')
  copy.id = 'paper-copy'
  document.body.append(dialog, copy)
  const text = dialog.querySelector('pre')!
  const blank = dialog.querySelector<HTMLElement>('#paper-blank')!
  const status = dialog.querySelector<HTMLElement>('#paper-status')!
  function action(id: string, icon: IconNode, fn: () => void) {
    const button = dialog.querySelector<HTMLButtonElement>('#paper-' + id)!
    button.prepend(createElement(icon, { 'aria-hidden': 'true' }))
    button.onclick = fn
    return button
  }

  function finish() {
    if (!paper.pending) return
    paper.advance(paper.pending)
    refresh()
    update()
  }
  function preparePrint() {
    if (!dialog.open) return
    finish()
    copy.textContent = paper.text
  }
  // Native dialog cancellation handles Escape. Only the backdrop targets
  // the dialog element itself, as the three panels fill the entire interior.
  action('close', X, () => dialog.close())
  dialog.onclick = (e) => {
    if (e.target === dialog) dialog.close()
  }
  const flush = action('finish', FastForward, finish)
  const reset = action('new', FilePlus2, () => {
    paper.clear()
    refresh()
    update()
  })
  const save = action('save', Download, () => {
    finish()
    const link = document.createElement('a')
    link.download = prefix + '-teletype.txt'
    link.href = URL.createObjectURL(new Blob([paper.text], { type: 'text/plain;charset=utf-8' }))
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  })
  const print = action('print', Printer, () => {
    preparePrint()
    window.print()
  })
  window.addEventListener('beforeprint', preparePrint)
  window.addEventListener('afterprint', () => (copy.textContent = ''))

  let revision = -1
  let queued = -1
  let firstLine = 0
  function update() {
    if (!dialog.open || (revision === paper.revision && queued === paper.pending)) return
    if (revision !== paper.revision) {
      const top = text.scrollTop
      const follow = text.scrollHeight - text.clientHeight - top < 3
      const start = paper.feeds + 1 - paper.lines.length
      text.textContent = paper.text
      if (follow) text.scrollTop = text.scrollHeight
      else if (start > firstLine) {
        // Keep a reader on the same line when the oldest history rolls off.
        text.scrollTop = top - (start - firstLine) * parseFloat(getComputedStyle(text).lineHeight)
      }
      firstLine = start
      revision = paper.revision
    }
    queued = paper.pending
    const empty = !text.textContent && !queued
    blank.hidden = !empty
    flush.disabled = !queued
    reset.disabled = save.disabled = print.disabled = empty
    status.textContent = queued
      ? queued + ' queued · Saving or printing finishes the queue first.'
      : '72 columns · New roll clears the paper.'
  }
  function show(roll: Paper, machine: string, sync: () => void) {
    if (dialog.open) return
    paper = roll
    refresh = sync
    prefix = machine
    revision = queued = -1
    dialog.showModal()
    update()
    text.scrollLeft = 0
    text.scrollTop = text.scrollHeight
  }
  return { open: () => show(m.paper, 'H316', refreshHost), show, update, close: () => dialog.close() }
}
