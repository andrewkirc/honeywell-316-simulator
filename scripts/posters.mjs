import { build } from 'esbuild'
import { writeFile } from 'node:fs/promises'
import { openBrowser } from './browser.mjs'
const browser = await openBrowser()
try {
  const { outputFiles } = await build({
    stdin: { contents: `export { createViewer } from './src/scene'
      export { MagneticReel } from './machines/h316/drive'
      export { portraits } from './scripts/micro-portraits'
      export { microIds } from './src/exhibits-registry'
      export { portrait } from './scripts/portrait'`, resolveDir: process.cwd() },
    bundle: true,
    loader: { '.png': 'dataurl', '.jpg': 'dataurl', '.jpeg': 'dataurl', '.webp': 'dataurl', '.gz': 'dataurl' },
    globalName: 'Scene',
    write: false,
    minify: true,
  })
  const page = await browser.newPage({ viewport: { width: 1000, height: 900 }, reducedMotion: 'reduce' })
  await page.setContent('<body style="margin:0"><canvas style="width:1000px;height:900px"></canvas><span data-drive-status hidden></span></body>')
  await page.addScriptTag({ content: outputFiles[0].text })
  const selected = process.argv.slice(2)
  for (const id of ['h316', 'pdp8e', 'pdp-11', 'altair-8800', 'imsai-8080']) {
    if (selected.length && !selected.includes(id)) continue
    const url = await page.evaluate(id => Scene.portrait(id), id)
    if (!url.startsWith('data:image/webp;base64,')) throw Error('Unable to render ' + id)
    await writeFile('machines/' + id + '/poster.webp', Buffer.from(url.split(',')[1], 'base64'))
  }
  for (const id of await page.evaluate(() => Scene.microIds)) {
    if (selected.length && !selected.includes(id)) continue
    const images = await page.evaluate(id => Scene.portraits(id, true, true), id)
    for (const [path, url] of Object.entries(images)) {
      if (!url.startsWith('data:image/webp;base64,')) throw Error('Unable to render ' + path)
      await writeFile(path, Buffer.from(url.split(',')[1], 'base64'))
    }
    console.log(id, Object.keys(images).length + ' portraits')
  }
  if (!selected.length || selected.includes('h316')) {
    await page.evaluate(() => {
      const noop = () => {}
      const reel = new Scene.MagneticReel()
      reel.mount()
      window.viewer = Scene.createViewer(document.querySelector('canvas'), noop, noop, noop, reel)
      window.state = { word: 0, senses: 0, register: 0, power: false, running: false, mode: 0, pressed: '' }
    })
    for (const [cover, path] of [
      [null, 'src/standard.png'],
      ['supper', 'src/kitchen.png'],
      ['harvest', 'src/kitchen-harvest.png'],
    ]) {
      await page.evaluate(async (cover) => {
        if (cover) await viewer.setCover(cover)
        viewer.update(state, cover !== null)
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      }, cover)
      await page.screenshot({ path, omitBackground: true })
    }
  }
} finally {
  await browser.close()
}
