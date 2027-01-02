import './drive.css'
import { mediaGesture } from './media-sound'
import { peripheralArt } from './peripheral-art'
import { personal, type LibraryEntry } from './catalog'
import type { Library } from './library-ui'
import { Volume, type RemovableDrive } from './storage'
import { drawTransport } from './transport'
import { drivePosition, type DrivePreview } from './drive-model'
import { cameraGestures } from './camera-gestures'

const formats = {
  cartridge: { label: 'Cartridge drive', unit: 'Block', ext: '.dsk', format: 'Raw disk image' },
  cassette: { label: 'Cassette recorder', unit: 'Block', ext: '.mcm', format: 'Museum data cassette' },
  floppy: { label: '8-inch floppy drive', unit: 'Sector', ext: '.dsk', format: 'Raw 88-DCDD · 77 tracks × 32 sectors × 137 bytes' },
  dectape: { label: 'DECtape drive', unit: 'Block', ext: '.dt', format: 'PDP-8 DECtape · 1,474 blocks × 129 words' },
  reel: { label: 'Magnetic tape drive', unit: 'Record', ext: '.tap', format: 'SIMH magnetic tape · up to 8 MiB · separate from paper tape' },
}

export function driveLabel(d: RemovableDrive) {
  return d.kind === 'floppy' || d.kind === 'cartridge' ? 'disk' : d.kind === 'cassette' ? 'cassette' : 'reel'
}

export function setupDrive(browse: (app: Library) => void) {
  const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById('drive-' + id) as T
  const button = (id: string) => el<HTMLButtonElement>(id)
  const input = (id: string) => el<HTMLInputElement>(id)
  const modal = el<HTMLDialogElement>('dialog')
  const choices = el<HTMLSelectElement>('files')
  const protect = input('protect')
  const file = input('file')
  const address = input('address')
  const inspector = el<HTMLDetailsElement>('inspect')
  const model = el('fallback')
  const canvas = el<HTMLCanvasElement>('canvas')
  let preview: DrivePreview | undefined
  cameraGestures(canvas, () => '', () => {}, () => {}, f => preview?.zoom(f), (x, y) => preview?.orbit(x, y))
  button('expand').onclick = () => {
    modal.close()
    preview?.reveal()
  }
  button('reset').onclick = () => preview?.reset()
  modal.addEventListener('close', () => {
    if (!modal.open) { preview?.hide(); preview = undefined }
  })
  function draw(d: RemovableDrive, motion: Parameters<typeof drawTransport>[2]) {
    if (preview) preview.refresh()
    else if (d.format) {
      const img = new Image()
      img.src = peripheralArt(library.id, library.storage?.unit === 1 ? 'media1' : 'transport')
      img.alt = d.format.label
      img.style.width = '100%'
      model.replaceChildren(img)
    } else drawTransport(model, d, motion)
  }
  const volumes = new WeakMap<RemovableDrive, Volume>()
  let library: Library, volume: Volume
  let changes = 0

  function message(value: string, warning = false) {
    el('message').textContent = value
    el('message').classList.toggle('warning', warning)
  }
  function fail(error: unknown) {
    message(error instanceof Error ? error.message : String(error), true)
    el('message').scrollIntoView({ block: 'nearest' })
  }
  function action(key: string, fn: () => void) {
    button(key).onclick = () => {
      try { fn() } catch (error) { fail(error) }
    }
  }
  function replaceable(v: Volume) {
    return !v.dirty || confirm('Discard unsaved changes to “' + v.name + '”? Save image first to keep them.')
  }
  function inspect() {
    const d = volume.drive, n = d.position
    if (!d.mounted) return
    const atEnd = n === d.length
    address.max = String(d.length ?? d.capacity - 1)
    address.value = String(n)
    el('position').textContent = drivePosition(d)
    const bytes = el('bytes')
    bytes.scrollTop = 0
    if (atEnd) {
      bytes.textContent = 'End of recorded tape'
      return
    }
    const data = d.readWords?.(n) ?? d.readBlock(n)
    const words = data instanceof Uint16Array
    const display = (v: number) => v.toString(words ? 8 : 16).toUpperCase().padStart(words ? 4 : 2, '0')
    const lines = []
    const count = words ? 6 : 8
    for (let i = 0; i < data.length; i += count) {
      const row = Array.from(data.subarray(i, i + count))
      lines.push(row.map(display).join(' ') + '  ' + row.map(v => v >= 32 && v < 127 ? String.fromCharCode(v) : '.').join(''))
    }
    bytes.textContent = lines.join('\n') || 'File mark'
  }
  function move(reverse = false) {
    const d = volume.drive
    inspect()
    draw(d, reverse ? 'reverse' : 'forward')
  }
  function render(selected = 0, note = '') {
    const d = volume.drive, fmt = d.format ?? formats[d.kind], medium = driveLabel(d)
    const { files, used, error } = d.system ? { files: [], used: 0, error: '' } : volume.catalog()
    button('write').hidden = button('browse').hidden = !!d.system
    button('restore').hidden = !d.system
    if (d.system) button('restore').textContent = 'Mount fresh ' + d.system.label
    el('state').textContent = !d.mounted ? 'Empty' : volume.dirty ? 'Unsaved changes' : 'Mounted'
    el('name').textContent = d.mounted ? volume.name : 'No ' + medium + ' mounted'
    protect.checked = d.protected
    protect.disabled = !d.mounted
    for (const key of ['home','save','eject']) button(key).disabled = !d.mounted
    button('write').disabled = !d.mounted || d.protected || !!error
    button('write').querySelector('span')!.textContent = 'Write editor to ' + medium
    el('contents').hidden = !files.length
    choices.replaceChildren(...files.map(item => new Option(item.title + (item.language ? ' · BASIC' : '') + '  ·  ' + fmt.unit + ' ' + item.start, String(item.start))))
    if (files.length) choices.value = String(selected)
    inspector.hidden = !d.mounted
    if (!d.mounted) inspector.open = false
    el('position').textContent = 'Offline'
    inspect()
    draw(d, 'still')
    const trigger = library.storage!.button
    trigger.classList.toggle('has-medium', d.mounted)
    trigger.title = d.mounted ? fmt.label + ' · ' + volume.name : fmt.label
    const usage = used + ' of ' + d.capacity.toLocaleString('en-US') + ' ' + fmt.unit.toLowerCase() + 's used.'
    const native = d.system && (d.mounted
      ? 'Use UNIX commands to manage files. Run sync before saving an image. Turn off write protection before booting.'
      : 'Open a saved image or mount a fresh system disk.')
    message(error || note || native || (!d.mounted ? 'Choose a program, open an image or start with a blank ' + medium + '.' :
      files.length ? usage + ' Load a program, then press Run.' : 'Write the listing in Editor or use the CPU to record data.'), !!error)
  }

  function open(app: Library, entry?: LibraryEntry) {
    if (!app.storage) return
    const d = app.storage.drive
    const next = d.volume ?? volumes.get(d) ?? new Volume(d, app.id)
    if (entry && !replaceable(next)) return
    app.storage.pause()
    if (entry) { next.write(entry, true); mediaGesture(d, 'mount') }
    volumes.set(d, next)
    library = app
    volume = next
    changes++
    const fmt = d.format ?? formats[d.kind]
    el('title').textContent = app.name + ' · ' + fmt.label
    el('format').textContent = fmt.ext + ' · ' + fmt.format + '. Save image before closing the page.'
    file.accept = fmt.ext + ',.bin,.img'
    button('home').querySelector('span')!.textContent = driveLabel(d) === 'disk' ? 'Home' : 'Rewind'
    el('seek').querySelector('label')!.textContent = d.kind === 'floppy' ? 'Linear sector' : fmt.unit
    el('result').textContent = (d.format ? '' : 'Read the first ' + (d.kind === 'floppy' ? 'byte' : 'word') + ' by running a short program. ') + d.example.result
    button('example').hidden = !d.example.source
    inspector.open = false
    modal.dataset.medium = d.kind
    preview?.hide()
    preview = app.storage.preview?.()
    model.hidden = !!preview
    canvas.hidden = el('camera').hidden = !preview
    render()
    if (entry) {
      for (const id of ['package-dialog','library-dialog']) (document.getElementById(id) as HTMLDialogElement).close()
    }
    modal.showModal()
    modal.scrollTop = 0
    preview?.show(canvas)
    if (entry) draw(d, 'mount')
  }

  action('home', () => {
    volume.drive.seek(0)
    mediaGesture(volume.drive, driveLabel(volume.drive) === 'disk' ? 'seek' : 'rewind')
    move(true)
  })
  el('seek').onsubmit = event => {
    event.preventDefault()
    try {
      const position = address.valueAsNumber, old = volume.drive.position
      volume.drive.seek(position)
      if (position !== old) mediaGesture(volume.drive, 'seek')
      move(position < old)
    } catch (error) { fail(error) }
  }
  protect.onchange = () => {
    volume.drive.protected = protect.checked
    mediaGesture(volume.drive, 'switch')
    render(Number(choices.value))
  }
  action('restore', () => {
    if (!volume.drive.system || !replaceable(volume)) return
    volume.drive.system.restore()
    mediaGesture(volume.drive, 'mount')
    changes++
    render(0, 'Fresh disk mounted. Run the UNIX bootstrap in Try it.')
  })
  action('new', () => {
    if (!replaceable(volume)) return
    volume.mount('Blank ' + driveLabel(volume.drive))
    mediaGesture(volume.drive, 'mount')
    changes++
    render()
    draw(volume.drive, 'mount')
  })
  action('eject', () => {
    if (!replaceable(volume)) return
    volume.drive.eject()
    mediaGesture(volume.drive, 'eject')
    changes++
    render()
  })
  action('open', () => { mediaGesture(volume.drive); file.click() })
  file.onchange = async () => {
    const f = file.files?.[0]
    file.value = ''
    if (!f) return
    const token = ++changes
    try {
      if (f.size > 8 * 1024 * 1024) throw Error('Choose an image up to 8 MiB.')
      const data = new Uint8Array(await f.arrayBuffer())
      if (!modal.open || changes !== token || !replaceable(volume)) return
      volume.mount(f.name, data)
      mediaGesture(volume.drive, 'mount')
      render()
      draw(volume.drive, 'mount')
    } catch (error) { if (modal.open && changes === token) fail(error) }
  }
  action('save', () => {
    const link = document.createElement('a')
    const ext = (volume.drive.format ?? formats[volume.drive.kind]).ext
    const name = volume.name.replace(/[^\w. -]/g, '-')
    link.download = name.toLowerCase().endsWith(ext) ? name : name + (volume.drive.kind === 'reel' ? '.reel.tap' : ext)
    link.href = URL.createObjectURL(new Blob([volume.drive.exportImage().slice()], { type: 'application/octet-stream' }))
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 3000)
    volume.saved()
    render(Number(choices.value), 'Image download requested. Keep the file to open it again.')
  })
  action('write', () => {
    const draft = library.storage!.draft()
    const start = volume.write(draft)
    mediaGesture(volume.drive, 'write')
    if (start === 0 && volume.name === 'Blank ' + driveLabel(volume.drive)) volume.name = draft.title
    changes++
    render(start, 'Appended “' + draft.title + '”. Save image to keep your changes.')
    move()
  })
  function use(load: boolean) {
    const item = volume.read(Number(choices.value))
    const d = volume.drive
    d.seek(Math.min(item.start + item.blocks, d.length ?? d.capacity - 1))
    mediaGesture(d, 'read')
    move()
    const entry = library.catalog.find(p => p.language === item.language && p.source === item.source && p.title === item.title) ?? personal(item, 'Shared')
    if ((load ? library.load(entry) : library.inspect(entry)) !== false) modal.close()
  }
  action('load', () => use(true))
  action('source', () => use(false))
  action('browse', () => { modal.close(); browse(library) })
  action('example', () => {
    const sample = volume.drive.example
    if (library.load(personal({ title: 'Drive read test', author: '3D Museum of Computing', source: sample.source,
      instructions: 'Press Run. ' + sample.result }, 'Shared')) !== false) modal.close()
  })
  /** Writes count once the visitor has opened the drive. A guest system can
   * touch its own disk without any work to keep. */
  const unsaved = (d: RemovableDrive) => !!(d.volume ?? volumes.get(d))?.dirty
  return { open, unsaved }
}
