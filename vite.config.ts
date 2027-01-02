import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { galleryData } from './scripts/machines'

export default defineConfig({
  assetsInclude: ['**/*.gz'],
  plugins: [
    viteSingleFile(),
    {
      name: 'museum-build-stamp',
      apply: (_, env) => env.command === 'build' && env.mode === 'gallery',
      enforce: 'post',
      transformIndexHtml(html) {
        // Place the stamp before the embedded exhibit catalog. Publishing the
        // gallery remains one file, with no separate version manifest to sync.
        const stamp = 'data-museum-build="' + Date.now() + '"'
        const result = html.replace(/<html\b/, '<html ' + stamp)
        if (!result.slice(0, 512).includes(stamp)) throw Error('Missing gallery build stamp')
        return result
      },
    },
    {
      name: 'computer-gallery',
      handleHotUpdate({ file, server }) {
        if (file.replaceAll('\\', '/').includes('/machines/')) {
          server.ws.send({ type: 'full-reload' })
          return []
        }
      },
      transformIndexHtml() {
        return [{ tag: 'script', attrs: { type: 'application/json', id: 'machines' }, children: galleryData() }]
      },
    },
    {
      name: 'include-license-text',
      enforce: 'post',
      transformIndexHtml(html) {
        const licenses = [
          readFileSync('LICENSE', 'utf8'),
          readFileSync('src/sounds/CREDITS.md', 'utf8'),
          readFileSync('machines/pdp-11/disks/Caldera-license.txt', 'utf8'),
          ...[
            'fflate',
            'three',
            'lucide',
            '@fontsource-variable/inter',
            '@fontsource/ibm-plex-mono',
            '@fontsource/roboto-slab',
          ].map((name) => name + '\n' + readFileSync('node_modules/' + name + '/LICENSE', 'utf8')),
        ].join('\n\n')
        return html.replace(
          '</body>',
          () => '<script type="text/plain" id="licenses">' + licenses + '</script></body>',
        )
      },
    },
  ],
  base: './',
  build: { target: 'es2022', modulePreload: false },
})
