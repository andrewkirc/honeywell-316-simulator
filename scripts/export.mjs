import { build } from 'esbuild'
import { mkdir, writeFile } from 'node:fs/promises'
import { openBrowser } from './browser.mjs'
import validator from 'gltf-validator'

// Pass one or more IDs to regenerate only the selected models, e.g.
// npm run model -- pet-2001 apple-ii osborne-1 c64. No arguments exports the full set.
const models = [
  [null, 'models/Honeywell-316.glb'],
  ['tty', 'models/Teletype-ASR33.glb'],
  ['system', 'models/H316-with-ASR33.glb'],
  ['supper', 'models/Kitchen-Computer.glb'],
  ['harvest', 'models/Kitchen-Computer-Harvest.glb'],
  ['pdp8e', 'models/DEC-PDP-8E.glb'],
  ['pdp-11', 'models/DEC-PDP-11-40.glb'],
  ['rk05', 'models/DEC-RK05.glb'],
  ['dl11', 'models/DEC-DL11-Berg.glb'],
  ['imsai-8080', 'models/IMSAI-8080.glb'],
  ['adm-3a', 'models/Lear-Siegler-ADM-3A.glb'],
  ['altair-8800', 'models/Altair-8800.glb'],
  ['pet-2001', 'models/Commodore-PET-2001.glb'],
  ['apple-ii', 'models/Apple-II.glb'],
  ['osborne-1', 'models/Osborne-1.glb'],
  ['c64', 'models/Commodore-64.glb'],
  ['dectape', 'models/DEC-TU56H-PC04.glb'],
  ['floppy', 'models/Altair-88-DCDD.glb'],
  ['serial', 'models/Serial-Reader-Punch.glb'],
  ['reel', 'models/Honeywell-7-Track.glb'],
  ['coupling', 'models/Two-wire-coupling.glb'],
  ['mate', 'models/DEC-Mate-N-Lok.glb'],
  ['db25', 'models/Altair-DB25.glb'],
]
const selected = new Set(process.argv.slice(2))
for (const id of selected) {
  if (!models.some(([key]) => (key ?? 'h316') === id)) throw Error('Unknown model: ' + id)
}

// Texture lettering is painted with canvas, so use an isolated blank page
// as the drawing surface. No remote assets or local HTTP service are used.
const { outputFiles } = await build({
  entryPoints: ['scripts/model.ts'],
  write: false,
  bundle: true,
  loader: { '.png': 'dataurl', '.jpg': 'dataurl', '.jpeg': 'dataurl', '.webp': 'dataurl', '.gz': 'dataurl' },
  platform: 'browser',
  format: 'iife',
  globalName: 'model',
})
const browser = await openBrowser()
try {
  const p = await browser.newPage()
  p.on('console', (m) => {
    if (m.type() === 'warning' || m.type() === 'error') console.warn(m.text())
  })
  await p.addScriptTag({ content: outputFiles[0].text })
  await mkdir('models', { recursive: true })
  for (const [key, file] of models) {
    if (selected.size && !selected.has(key ?? 'h316')) continue
    const data = await p.evaluate(async (key) => {
      const glb = await model.generate(key)
      return await new Promise((resolve) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result.split(',')[1])
        reader.readAsDataURL(new Blob([glb]))
      })
    }, key)
    const bytes = Buffer.from(data, 'base64')
    const report = await validator.validateBytes(new Uint8Array(bytes))
    const { issues, info } = report
    console.log(
      file,
      bytes.length + ' bytes',
      info.totalTriangleCount + ' triangles',
      issues.numErrors + ' errors',
      issues.numWarnings + ' warnings',
    )
    if (issues.numErrors || issues.numWarnings)
      console.warn(issues.messages.filter((m) => m.severity < 2).slice(0, 4))
    if (issues.numErrors) throw Error('GLB validation failed')
    await writeFile(file, bytes)
  }
} finally {
  await browser.close()
}
