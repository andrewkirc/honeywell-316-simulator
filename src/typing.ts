const active = new WeakSet<EventTarget>()
/** True while a phone keyboard or input method is still composing a word. */
export const composing = (field: HTMLInputElement) => active.has(field)

/** Deliver text from a keyboard field. Many phone keyboards compose a word in
 * the field and commit it with compositionend instead of a plain input event.
 * take() receives the text once per commit. flush() commits early for Return. */
export function typedInput(field: HTMLInputElement, take: (value: string) => void,
  { erase, preview }: { erase?: () => void; preview?: (value: string) => void } = {}) {
  let pending = false, settled = ''
  function settle() {
    active.delete(field)
    pending = false
    take(field.value)
    settled = field.value
  }
  field.addEventListener('compositionstart', () => active.add(field))
  field.addEventListener('input', event => {
    const e = event as InputEvent
    if (e.isComposing) {
      active.add(field)
      pending = true
      preview?.(field.value)
    // Firefox reports the committed text again after compositionend.
    } else if (e.inputType !== 'insertCompositionText' || field.value !== settled) settle()
  })
  field.addEventListener('compositionend', () => {
    active.delete(field)
    if (pending) settle()
  })
  // Some touch keyboards report Backspace only as an edit, even in an empty field.
  if (erase) field.addEventListener('beforeinput', e => {
    if (e.inputType !== 'deleteContentBackward' || field.value || active.has(field)) return
    e.preventDefault()
    erase()
  })
  return { flush() { if (pending) settle() } }
}

/** A line of pasted text ends with the terminal's Return key. */
export function pastedText(e: ClipboardEvent) {
  return (e.clipboardData?.getData('text/plain') ?? '').replace(/\r\n?|\n/g, '\r')
}

/** A tap on these buttons must not close the phone keyboard the visitor is using. */
export function keepKeyboard(area: HTMLElement) {
  area.addEventListener('mousedown', e => { if ((e.target as HTMLElement).closest('button')) e.preventDefault() })
}

/** Ctrl and a letter, except the browser's own paste shortcut. */
export function controlCode(e: KeyboardEvent) {
  if (e.ctrlKey && !e.altKey && !e.metaKey && /^[a-uw-z]$/i.test(e.key))
    return String.fromCharCode(e.key.toUpperCase().charCodeAt(0) & 31)
}
