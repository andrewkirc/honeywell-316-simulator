import { build } from 'esbuild'
import { openBrowser } from './browser.mjs'
const browser = await openBrowser()
try {
  const { outputFiles } = await build({
    entryPoints: ['src/scene.ts'],
    bundle: true,
    loader: { '.png': 'dataurl', '.jpg': 'dataurl', '.jpeg': 'dataurl', '.webp': 'dataurl' },
    globalName: 'Scene',
    write: false,
    minify: true,
  })
  const page = await browser.newPage({ viewport: { width: 1000, height: 900 }, reducedMotion: 'reduce' })
  await page.setContent('<body style="margin:0"><canvas style="width:1000px;height:900px"></canvas></body>')
  await page.addScriptTag({ content: outputFiles[0].text })
  await page.evaluate(() => {
    const noop = () => {}
    window.viewer = Scene.createViewer(document.querySelector('canvas'), noop, noop, noop)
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
} finally {
  await browser.close()
}
