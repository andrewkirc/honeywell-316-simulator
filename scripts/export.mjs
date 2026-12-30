import { build } from 'esbuild'
import { mkdir, writeFile } from 'node:fs/promises'
import { openBrowser } from './browser.mjs'
import validator from 'gltf-validator'

// Texture lettering is painted with canvas, so use an isolated blank page
// as the drawing surface. No remote assets or local HTTP service are used.
const { outputFiles } = await build({
  entryPoints: ['scripts/model.ts'],
  write: false,
  bundle: true,
  loader: { '.png': 'dataurl', '.jpg': 'dataurl', '.jpeg': 'dataurl', '.webp': 'dataurl' },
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
  for (const [cover, file] of [
    [null, 'models/Honeywell-316.glb'],
    ['tty', 'models/Teletype-ASR33.glb'],
    ['system', 'models/H316-with-ASR33.glb'],
    ['supper', 'models/Kitchen-Computer.glb'],
    ['harvest', 'models/Kitchen-Computer-Harvest.glb'],
  ]) {
    const data = await p.evaluate(async (cover) => {
      const glb = await model.generate(cover)
      return await new Promise((resolve) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result.split(',')[1])
        reader.readAsDataURL(new Blob([glb]))
      })
    }, cover)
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
