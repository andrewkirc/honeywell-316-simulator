import { build } from 'esbuild'
import { mkdir, writeFile } from 'node:fs/promises'
import { openBrowser } from './browser.mjs'

// Full-resolution maps for external renderers. Keep PNGs out of the live
// bundle, where each WebGL context has its own memory budget.
const { outputFiles } = await build({
  entryPoints: ['src/finishes.ts'], write: false, bundle: true, globalName: 'surfaces',
})
const browser = await openBrowser()
try {
  const page = await browser.newPage()
  await page.addScriptTag({ content: outputFiles[0].text })
  const tiles = await page.evaluate(() => Object.entries(surfaces.pitch))
  await mkdir('dist/textures', { recursive: true })
  for (const [name, pitch] of tiles) {
    const pngs = await page.evaluate(name => {
      const { map, normalMap, roughnessMap } = surfaces.generate(name, 1024)
      return [map, normalMap, roughnessMap].map(t => t.image.toDataURL().split(',')[1])
    }, name)
    for (const [i, layer] of ['albedo', 'normal', 'metallic-roughness'].entries()) {
      const bytes = Buffer.from(pngs[i], 'base64')
      if (bytes.readUInt32BE(16) !== 1024 || bytes.readUInt32BE(20) !== 1024) throw Error('Invalid ' + name)
      await writeFile('dist/textures/' + name + '-' + layer + '.png', bytes)
    }
    console.log(name, (5 * pitch).toFixed(2) + ' inches per repeat')
  }
} finally {
  await browser.close()
}
