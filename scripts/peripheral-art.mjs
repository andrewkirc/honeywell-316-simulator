// Regenerate the offline device illustrations with node scripts/peripheral-art.mjs.
import { build } from 'esbuild'
import { mkdir, writeFile } from 'node:fs/promises'
import { openBrowser } from './browser.mjs'

const { outputFiles } = await build({
  entryPoints: ['scripts/peripheral-portrait.ts'],
  bundle: true,
  globalName: 'Portraits',
  write: false,
  minify: true,
})
const browser = await openBrowser()
try {
  const page = await browser.newPage()
  await page.addScriptTag({ content: outputFiles[0].text })
  const folder = 'src/peripheral-art'
  await mkdir(folder, { recursive: true })
  for (const key of await page.evaluate(() => Object.keys(Portraits.devices))) {
    if (process.argv.length > 2 && !process.argv.slice(2).includes(key)) continue
    const url = await page.evaluate(name => Portraits.render(name), key)
    if (!url.startsWith('data:image/webp;base64,')) throw Error('Unable to render ' + key)
    await writeFile(folder + '/' + key + '.webp', Buffer.from(url.split(',')[1], 'base64'))
  }
} finally {
  await browser.close()
}
